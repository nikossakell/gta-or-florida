import { utcDate, type ChallengeResponse } from '@gof/core';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryHistory, createRootRoute, createRoute, createRouter, Outlet, RouterProvider, type AnyRoute } from '@tanstack/react-router';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ArcadeBar } from '../src/arcade/components/ArcadeBar.tsx';
import { Garage } from '../src/arcade/garage/Garage.tsx';
import { CrocHop } from '../src/arcade/jump/CrocHop.tsx';
import { MemoryFiles } from '../src/arcade/memory/MemoryFiles.tsx';
import { CARDS, CENTER_TILE, EVIDENCE_POOL, flip, LEVEL_COLS, newCase, resolveMismatch, shuffle } from '../src/arcade/memory/logic.ts';
import { grantDailyDriveReward } from '../src/arcade/progression/actions.ts';
import type { GarageTab, Look } from '../src/arcade/progression/catalog.ts';
import { resetPresentationForTests, isDailyFresh, useHeldCredits } from '../src/arcade/progression/presentation.ts';
import { defaultProfile, type PlayerProfile } from '../src/arcade/progression/profile.ts';
import { getProfile, PROFILE_KEY, resetProfileStoreForTests } from '../src/arcade/progression/store.ts';
import { provideSprites, type SpriteRenderer } from '../src/arcade/sprites/render.ts';
import { seeded } from '../src/arcade/sprites/scenery.ts';
import { Skeeter, skeeterAlt } from '../src/daily-drive/components/Skeeter.tsx';
import { DriveMap } from '../src/daily-drive/components/DriveMap.tsx';
import { Postcard } from '../src/daily-drive/components/Postcard.tsx';
import { provideEngine, type Engine } from '../src/daily-drive/engine.ts';
import { DriveLanding } from '../src/daily-drive/screens/DriveLanding.tsx';
import { DriveResults } from '../src/daily-drive/screens/DriveResults.tsx';
import { saveResult, type StoredResult } from '../src/lib/storage.ts';

// ---- a fake sprite renderer: URLs that spell out the key, so tests can see what is worn ----
const fakeCanvas = (key: string) => ({ key }) as unknown as CanvasImageSource;
const fakeSprites: SpriteRenderer = {
  skeeterUrl: (s, f, l) => `data:skeeter/${s}/${f}/${l.skin}.${l.head}.${l.eyes}.${l.outfit}`,
  skeeterCanvas: (s, f, l) => fakeCanvas(`skeeter/${s}/${f}/${l.skin}.${l.head}.${l.eyes}.${l.outfit}`),
  carUrl: (f, p, s, m = 'convertible') => `data:car/${f}/${p}.${s}${m === 'convertible' ? '' : `.${m}`}`,
  carCanvas: (f, p, s, m = 'convertible') => fakeCanvas(`car/${f}/${p}.${s}${m === 'convertible' ? '' : `.${m}`}`),
};

let engine: { DriveMap: ReturnType<typeof vi.fn>; drawArt: ReturnType<typeof vi.fn>; setCarFrames: ReturnType<typeof vi.fn> };
function fakeEngine(): Engine {
  const setCarFrames = vi.fn();
  class FakeDriveMap {
    drive = vi.fn();
    setMark = vi.fn();
    jump = vi.fn();
    setTurbo = vi.fn();
    layout = vi.fn();
    destroy = vi.fn();
    reset = vi.fn();
    marks = [];
    setCarFrames = setCarFrames;
  }
  const drawArt = vi.fn();
  engine = { DriveMap: vi.fn(), drawArt, setCarFrames };
  return { DriveMap: FakeDriveMap, SPR: {}, drawArt, setReducedMotion: vi.fn() } as unknown as Engine;
}

beforeEach(() => {
  resetProfileStoreForTests();
  resetPresentationForTests();
  provideSprites(fakeSprites);
  provideEngine(fakeEngine());
  document.body.classList.add('rm'); // reduced motion: no count-ups or flights to wait for
});
afterEach(() => {
  provideSprites(null);
  provideEngine(null);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.body.classList.remove('rm');
});

function seedProfile(patch: Partial<PlayerProfile>) {
  localStorage.setItem(PROFILE_KEY, JSON.stringify({ ...defaultProfile(), ...patch }));
  resetProfileStoreForTests();
}

function renderApp(ui: () => ReactNode, path = '/', opts: { garage?: boolean; queryClient?: QueryClient } = {}) {
  const queryClient = opts.queryClient ?? new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const rootRoute = createRootRoute({
    component: () => (
      <>
        <ArcadeBar />
        <Outlet />
      </>
    ),
  });
  const page = createRoute({ getParentRoute: () => rootRoute, path, component: ui });
  const routes: AnyRoute[] = [page];
  if (opts.garage && path !== '/garage') {
    routes.push(createRoute({ getParentRoute: () => rootRoute, path: '/garage', component: Garage }));
  }
  if (path === '/garage') {
    routes[0] = createRoute({
      getParentRoute: () => rootRoute,
      path: '/garage',
      validateSearch: (s: Record<string, unknown>): { tab?: GarageTab } => (s.tab === 'skeeter' || s.tab === 'ride' ? { tab: s.tab } : {}),
      component: ui,
    });
  }
  const router = createRouter({ routeTree: rootRoute.addChildren(routes), history: createMemoryHistory({ initialEntries: [path] }) });
  const view = render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { ...view, router, queryClient };
}

const today = utcDate();
const challenge: ChallengeResponse = {
  challengeId: today,
  date: today,
  number: 12,
  today,
  timeLimitSeconds: 60,
  sample: false,
  questions: [1, 2, 3, 4, 5].map((i) => ({ id: `h${i}`, headline: `Headline ${i}` })),
};
const result = (patch: Partial<StoredResult> = {}): StoredResult => ({
  date: today,
  number: 12,
  mode: 'daily',
  score: 4,
  total: 5,
  cells: [true, true, true, true, false],
  choices: ['gta', 'gta', 'gta', 'gta', 'gta'],
  seconds: 30,
  timedOut: false,
  completedAt: new Date().toISOString(),
  sample: false,
  questions: [],
  ...patch,
});

// ------------------------------------------------------------------ landing, wallet & sidebar

describe('Daily Drive landing: arcade extras and sidebar', () => {
  function landingWithToday(opts: { garage?: boolean } = {}) {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    queryClient.setQueryData(['challenge', 'today', today], challenge);
    return renderApp(DriveLanding, '/', { queryClient, ...opts });
  }

  it('keeps the Daily Drive first, with plain links to the three mini-games below it', async () => {
    landingWithToday();
    // The balance is display only, not a link.
    expect((await screen.findByText('W Credits: 0')).closest('.wallet')).toHaveTextContent('0W');
    expect(screen.queryByRole('link', { name: /W Credits/ })).toBeNull();
    expect(screen.getByRole('heading', { level: 1 }).textContent?.replace(/\s+/g, '')).toBe('WASTEDORFLORIDA');
    expect(screen.getByRole('link', { name: /START DRIVE/ })).toHaveAttribute('href', '/play');
    const nav = screen.getByRole('navigation', { name: 'Arcade extras' });
    const links = within(nav).getAllByRole('link');
    expect(links.map((l) => [l.className, l.getAttribute('href')])).toEqual([
      ['entry mini jump', '/croc-hop'],
      ['entry mini mem', '/memory-files'],
      ['entry mini teeth', '/croc-teeth'],
    ]);
    expect(links[0]).toHaveTextContent(/CROC HOP.*BEST — M.*UP TO 25 W/);
    expect(links[1]).toHaveTextContent(/WASTED FILES.*NO BEST YET.*UP TO 40 W/);
    expect(links[2]).toHaveTextContent(/CROC TEETH.*NO BEST YET.*UP TO 15 W/);
    // Skeeter’s Garage is the store, not a mini-game.
    expect(nav.textContent).not.toMatch(/GARAGE/);
    // No PLAY / ENTER buttons on the extras: the Daily Drive is the one call to action.
    expect(nav.textContent).not.toMatch(/\bPLAY\b|\bENTER\b/);
    // The extras come after the Daily Drive in reading order.
    const start = screen.getByRole('link', { name: /START DRIVE/ });
    expect(start.compareDocumentPosition(nav) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('has a home icon link, a store icon link and no logo in the nav bar', async () => {
    landingWithToday();
    const bar = (await screen.findByRole('button', { name: 'Open menu' })).closest('header')!;
    expect(within(bar).getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
    expect(within(bar).getByRole('link', { name: 'Store: Skeeter’s Garage' })).toHaveAttribute('href', '/garage');
    expect(within(bar).queryByRole('img')).toBeNull();
  });

  it('opens a sidebar with the games, the store, past rounds, stats, about and privacy', async () => {
    landingWithToday();
    const toggle = await screen.findByRole('button', { name: 'Open menu' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const side = screen.getByRole('dialog', { name: 'MENU' });
    const hrefs = within(side)
      .getAllByRole('link')
      .map((l) => [l.textContent, l.getAttribute('href')]);
    expect(hrefs).toEqual([
      ['Daily Drive', '/'],
      ['Croc Hop', '/croc-hop'],
      ['Wasted Memory Files', '/memory-files'],
      ['Croc Teeth', '/croc-teeth'],
      ['Skeeter’s Garage', '/garage'],
      ['Past rounds', '/archive'],
      ['About', '/about'],
      ['Privacy policy', '/about#privacy'],
    ]);
    // The garage sits under STORE, after the games.
    expect(within(side).getByText('STORE').nextElementSibling).toContainElement(within(side).getByRole('link', { name: 'Skeeter’s Garage' }));
    expect(within(side).getByText('PLAY').nextElementSibling).not.toHaveTextContent('Garage');
    expect(within(side).getByRole('button', { name: 'Close menu' })).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(toggle).toHaveFocus();
  });

  it('closes the sidebar when a game is picked', async () => {
    landingWithToday({ garage: true });
    await userEvent.click(await screen.findByRole('button', { name: 'Open menu' }));
    await userEvent.click(within(screen.getByRole('dialog', { name: 'MENU' })).getByRole('link', { name: 'Skeeter’s Garage' }));
    expect(await screen.findByRole('tablist')).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'MENU' })).toBeNull();
  });

  it('shows real player stats from the sidebar', async () => {
    seedProfile({ credits: 1234, jump: { best: 812, runs: 3 }, memory: { best: 9, bestMedium: null, bestHard: null, cases: 2 }, owned: ['pink', 'classic', 'sig', 'cap', 'swamp'] });
    saveResult(result({ score: 3 }));
    landingWithToday();
    await userEvent.click(await screen.findByRole('button', { name: 'Open menu' }));
    await userEvent.click(screen.getByRole('button', { name: 'Player stats' }));
    const dialog = screen.getByRole('dialog', { name: 'PLAYER STATS' });
    const text = dialog.textContent!;
    expect(text).toMatch(/DRIVES PLAYED1/);
    expect(text).toMatch(/DRIVE STREAK1 DAY/);
    expect(text).toMatch(/BEST DRIVE3\/5/);
    expect(text).toMatch(/TODAY3\/5/);
    expect(text).toMatch(/JUMP BEST812 M/);
    expect(text).toMatch(/FILES BEST9 MOVES/);
    expect(text).toMatch(/W CREDITS1,234/);
    expect(text).toMatch(/COSMETICS2\/18/);
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('opens each mini-game on its lobby, not mid-game', async () => {
    const j = renderApp(CrocHop, '/croc-hop');
    expect(await screen.findByRole('button', { name: /START RUN/ })).toBeInTheDocument();
    expect(screen.queryByText('WASTED')).toBeNull();
    j.unmount();
    renderApp(MemoryFiles, '/memory-files');
    expect(await screen.findByRole('button', { name: /OPEN THE FILES/ })).toBeInTheDocument();
    expect(getProfile()).toMatchObject({ credits: 0, jump: { runs: 0 }, memory: { cases: 0 } });
  });
});

// ------------------------------------------------------------------ Daily Drive rewards on the results screen

describe('Daily Drive results: W Credits panel', () => {
  it('reveals a fresh claim and then releases the wallet hold', async () => {
    const stored = saveResult(result({ score: 5, cells: [true, true, true, true, true] }));
    const outcome = grantDailyDriveReward(stored, today);
    expect(outcome.status).toBe('granted');
    expect(getProfile().credits).toBe(90); // committed before any animation
    let held = -1;
    function Probe() {
      held = useHeldCredits();
      return null;
    }
    renderApp(() => (
      <>
        <DriveResults result={stored} />
        <Probe />
      </>
    ));
    const panel = await screen.findByRole('region', { name: 'W CREDITS EARNED' });
    await waitFor(() => expect(panel).toHaveTextContent('✓ Collected'));
    expect(panel).toHaveTextContent(/Drive completed\+20 W.*Correct answers 5\/5\+50 W.*Perfect score bonus\+20 W.*TOTAL\+90 W/);
    expect(held).toBe(0);
    expect(isDailyFresh(today)).toBe(false);
    expect(screen.getByText('W Credits: 90')).toBeInTheDocument();
  });

  it('shows an earlier claim as already collected, without paying again', async () => {
    const stored = saveResult(result({ score: 2, cells: [true, true, false, false, false] }));
    grantDailyDriveReward(stored, today);
    resetPresentationForTests(); // a later visit (e.g. after a refresh)
    renderApp(() => <DriveResults result={stored} />);
    const panel = await screen.findByRole('region', { name: 'W CREDITS EARNED' });
    expect(panel).toHaveTextContent(/TOTAL\+40 W/);
    expect(panel).toHaveTextContent('✓ Collected');
    expect(getProfile().credits).toBe(40);
  });

  it('pays nothing for replays, archive rounds or drives finished before the update', async () => {
    const r = renderApp(() => <DriveResults result={result()} practice />);
    expect(await screen.findByRole('region', { name: /REPLAY · \+0 W/ })).toBeInTheDocument();
    r.unmount();
    const a = renderApp(() => <DriveResults result={result({ mode: 'archive', date: '2026-01-02' })} />);
    expect(await screen.findByRole('region', { name: /PAST ROUND · \+0 W/ })).toBeInTheDocument();
    a.unmount();
    renderApp(() => <DriveResults result={result()} />);
    expect(await screen.findByRole('region', { name: 'NO W CREDITS FOR THIS DRIVE' })).toBeInTheDocument();
    expect(getProfile().credits).toBe(0);
  });

  it('links back to the arcade and on to the garage', async () => {
    renderApp(() => <DriveResults result={result()} />);
    expect(await screen.findByRole('link', { name: 'Back to arcade' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: 'Spend in Skeeter’s Garage' })).toHaveAttribute('href', '/garage');
  });
});

// ------------------------------------------------------------------ garage

describe('Skeeter’s Garage', () => {
  it('previews without saving, confirms with balance / price / remaining, then unlocks without equipping', async () => {
    seedProfile({ credits: 1000, earnedTotal: 1000 });
    const user = userEvent.setup();
    renderApp(Garage, '/garage');
    await user.click(await screen.findByRole('button', { name: /^Ocean Blue, Paint, locked, 450 W, affordable/ }));
    expect(screen.getByText('PREVIEW · NOT EQUIPPED')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /Preview: Beach Convertible · Ocean Blue · Classic Skeeter/ })).toBeInTheDocument();
    expect(getProfile().equipped.paint).toBe('pink'); // preview never persists
    expect(localStorage.getItem(PROFILE_KEY)).toContain('"paint":"pink"');

    await user.click(screen.getByRole('button', { name: /BUY · 450 W/ }));
    const confirm = screen.getByRole('dialog', { name: 'CONFIRM PURCHASE' });
    expect(confirm).toHaveTextContent(/Balance1,000 W/);
    expect(confirm).toHaveTextContent(/Price−450 W/);
    expect(confirm).toHaveTextContent(/After purchase550 W/);
    expect(getProfile().credits).toBe(1000); // nothing spent until confirmed

    await user.click(within(confirm).getByRole('button', { name: /BUY · 450 W/ }));
    const unlocked = await screen.findByRole('dialog', { name: 'UNLOCKED!' });
    expect(getProfile()).toMatchObject({ credits: 550, spentTotal: 450 });
    expect(getProfile().owned).toContain('ocean');
    expect(getProfile().equipped.paint).toBe('pink'); // buying doesn't equip

    await user.click(within(unlocked).getByRole('button', { name: 'EQUIP NOW' }));
    expect(getProfile().equipped.paint).toBe('ocean');
    expect(getProfile().credits).toBe(550); // equipping is free
    expect(screen.getByRole('button', { name: /^Ocean Blue, Paint, equipped/ })).toBeInTheDocument();
  });

  it('sells car models under CARS; a new car drives off in its factory colours', async () => {
    seedProfile({ credits: 2000, earnedTotal: 2000 });
    const user = userEvent.setup();
    renderApp(Garage, '/garage');
    await user.click(await screen.findByRole('button', { name: 'CARS' }));
    const items = screen.getAllByRole('button', { name: /, Car, / }).map((b) => b.getAttribute('aria-label')!.split(',')[0]);
    expect(items).toEqual(['Beach Convertible', 'Downtown Cab', 'Desert Rattler', 'Big Block', 'Bounce King', 'Neon Wedge', 'Pursuit Special', 'Swamp Stomper']);
    expect(screen.queryByRole('button', { name: /, Paint, / })).toBeNull();
    expect(screen.getByRole('button', { name: /^Beach Convertible, Car, equipped/ })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Desert Rattler, Car, locked, 1500 W, affordable/ }));
    const stage = screen.getByRole('img', { name: /^Preview: Desert Rattler · Factory Colours · Classic Skeeter/ });
    expect(stage.querySelector('.gcar')).toHaveAttribute('src', expect.stringMatching(/^data:car\/[01]\/stock\.classic\.rattler$/));
    expect(screen.getByText(/Arrives in its factory colours/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /BUY · 1,500 W/ }));
    await user.click(within(screen.getByRole('dialog', { name: 'CONFIRM PURCHASE' })).getByRole('button', { name: /BUY · 1,500 W/ }));
    await user.click(within(await screen.findByRole('dialog', { name: 'UNLOCKED!' })).getByRole('button', { name: 'EQUIP NOW' }));
    expect(getProfile()).toMatchObject({ credits: 500, equipped: { model: 'rattler', paint: 'stock' } });

    await user.click(screen.getByRole('button', { name: 'PAINT' }));
    await user.click(screen.getByRole('button', { name: /^Vice Pink, Paint, owned/ }));
    await user.click(screen.getByRole('button', { name: /^EQUIP/ }));
    expect(getProfile().equipped).toMatchObject({ model: 'rattler', paint: 'pink' });
  });

  it('explains exactly how much is missing and where to earn it', async () => {
    seedProfile({ credits: 100, earnedTotal: 100 });
    const user = userEvent.setup();
    renderApp(Garage, '/garage');
    await user.click(await screen.findByRole('button', { name: /^Golden Cruiser, Paint, locked, 3000 W, not enough credits/ }));
    expect(screen.getByText('NEED 2,900 MORE W')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /BUY · 3,000 W/ }));
    const poor = screen.getByRole('dialog', { name: 'NOT ENOUGH W CREDITS' });
    expect(poor).toHaveTextContent('Golden Cruiser costs 3,000 W. You have 100 W, so you need 2,900 W more.');
    expect(within(poor).getByRole('link', { name: 'DAILY DRIVE' })).toHaveAttribute('href', '/');
    expect(within(poor).getByRole('link', { name: 'CROC HOP' })).toHaveAttribute('href', '/croc-hop');
    expect(within(poor).getByRole('link', { name: 'MEMORY FILES' })).toHaveAttribute('href', '/memory-files');
    expect(getProfile().credits).toBe(100);
    expect(getProfile().owned).not.toContain('gold');
  });

  it('greys out Daily Drive in the missing-credits dialog once today’s drive is done', async () => {
    saveResult(result());
    const user = userEvent.setup();
    renderApp(Garage, '/garage');
    await user.click(await screen.findByRole('button', { name: /^Swamp Green/ }));
    await user.click(screen.getByRole('button', { name: /BUY · 250 W/ }));
    const poor = screen.getByRole('dialog', { name: 'NOT ENOUGH W CREDITS' });
    expect(within(poor).queryByRole('link', { name: 'DAILY DRIVE' })).toBeNull();
    expect(poor).toHaveTextContent('Done today');
  });

  it('switches tabs with the arrow keys, filters Skeeter items, and removes headwear', async () => {
    seedProfile({ owned: ['pink', 'classic', 'sig', 'cap'], equipped: { model: 'convertible', paint: 'pink', skin: 'classic', head: 'cap', eyes: 'sig', outfit: 'none' } });
    const user = userEvent.setup();
    const { router } = renderApp(Garage, '/garage');
    const ride = await screen.findByRole('tab', { name: 'YOUR RIDE' });
    expect(ride).toHaveAttribute('aria-selected', 'true');
    ride.focus();
    await user.keyboard('{ArrowRight}');
    await waitFor(() => expect(screen.getByRole('tab', { name: 'YOUR SKEETER' })).toHaveAttribute('aria-selected', 'true'));
    expect(router.state.location.search).toEqual({ tab: 'skeeter' });
    await user.click(screen.getByRole('button', { name: 'HEADWEAR' }));
    expect(screen.getAllByRole('button', { name: /, Headwear, / })).toHaveLength(2);
    expect(screen.queryByRole('button', { name: /Purple Skeeter/ })).toBeNull();
    await user.click(screen.getByRole('button', { name: /^Baseball Cap, Headwear, equipped/ }));
    await user.click(screen.getByRole('button', { name: 'REMOVE' }));
    expect(getProfile().equipped.head).toBe('none');
    expect(getProfile().owned).toContain('cap');
  });

  it('can’t take off the paint or the skin', async () => {
    const user = userEvent.setup();
    renderApp(Garage, '/garage');
    await user.click(await screen.findByRole('button', { name: /^Vice Pink, Paint, equipped/ }));
    expect(screen.queryByRole('button', { name: 'REMOVE' })).toBeNull();
    expect(screen.getByRole('button', { name: 'EQUIPPED' })).toBeDisabled();
  });
});

// ------------------------------------------------------------------ memory files

describe('Memory Files: logic', () => {
  it('deals six random exhibits from the twelve, each twice', () => {
    const c = newCase('mem:a', seeded(3));
    expect(c.deck).toHaveLength(CARDS);
    const counts = new Map<string, number>();
    for (const id of c.deck) counts.set(id, (counts.get(id) ?? 0) + 1);
    expect(counts.size).toBe(6);
    expect([...counts.values()].every((n) => n === 2)).toBe(true);
    expect([...counts.keys()].every((k) => (EVIDENCE_POOL as readonly string[]).includes(k))).toBe(true);
    expect(newCase('mem:b', seeded(4)).deck).not.toEqual(c.deck);
    expect(shuffle([1, 2, 3], seeded(1)).sort()).toEqual([1, 2, 3]);
  });

  it('counts a move per pair, keeps matches up and locks input during a mismatch', () => {
    let c = newCase('mem:c', seeded(5));
    const a = 0;
    const same = c.deck.indexOf(c.deck[a]!, 1);
    const other = c.deck.findIndex((id) => id !== c.deck[a]);
    let r = flip(c, a);
    expect(r.result).toBe('first');
    c = r.state;
    expect(flip(c, a).result).toBe('ignored'); // already face up
    r = flip(c, other);
    expect(r.result).toBe('mismatch');
    c = r.state;
    expect(c.moves).toBe(1);
    expect(flip(c, same).result).toBe('ignored'); // locked while the mismatch shows
    c = resolveMismatch(c);
    expect(c.up.filter(Boolean)).toHaveLength(0);
    c = flip(c, a).state;
    r = flip(c, same);
    expect(r.result).toBe('match');
    c = r.state;
    expect(c.matched[a] && c.matched[same]).toBe(true);
    expect(c.moves).toBe(2);
    expect(flip(c, a).result).toBe('ignored');
  });

  it('completes in exactly six moves with perfect memory', () => {
    let c = newCase('mem:d', seeded(8));
    const done = new Set<number>();
    let last = '';
    for (let i = 0; i < CARDS; i++) {
      if (done.has(i)) continue;
      const j = c.deck.indexOf(c.deck[i]!, i + 1);
      c = flip(c, i).state;
      const r = flip(c, j);
      c = r.state;
      last = r.result;
      done.add(i).add(j);
    }
    expect(last).toBe('complete');
    expect(c.completed).toBe(true);
    expect(c.moves).toBe(6);
    expect(flip(c, 0).result).toBe('ignored');
  });

  it('deals 12 pairs on Medium and every one of the 18 exhibits on Hard', () => {
    const m = newCase('mem:m', seeded(2), 'medium');
    expect(m).toMatchObject({ level: 'medium' });
    expect(m.deck).toHaveLength(24);
    expect(new Set(m.deck).size).toBe(12);
    // 24 cards and the fixed centre tile fill the 5×5 board.
    expect(m.deck.length + 1).toBe(LEVEL_COLS.medium ** 2);
    expect(CENTER_TILE.medium).toBe(12);
    const h = newCase('mem:h', seeded(2), 'hard');
    expect(h.deck).toHaveLength(LEVEL_COLS.hard ** 2);
    expect(new Set(h.deck)).toEqual(new Set(EVIDENCE_POOL));
    expect(EVIDENCE_POOL).toHaveLength(18);
    expect(newCase('mem:e', seeded(2)).level).toBe('easy');
  });
});

describe('Memory Files: screen', () => {
  function deckOf(container: HTMLElement): string[] {
    return [...container.querySelectorAll('.mcard .front b')].map((b) => b.textContent!);
  }

  it('pays 10 W once for a perfect case, before the CASE CLOSED reveal', async () => {
    const user = userEvent.setup();
    const { container } = renderApp(MemoryFiles, '/memory-files');
    expect(await screen.findByRole('img', { name: 'Detective Skeeter in a fedora and trench coat' })).toHaveAttribute('src', 'data:skeeter/idle/0/classic.fedora.sig.detective');
    await user.click(await screen.findByRole('button', { name: /OPEN THE FILES/ }));
    const deck = deckOf(container);
    expect(deck).toHaveLength(12);
    const cards = screen.getAllByRole('button', { name: /^Evidence file/ });
    const seen = new Set<number>();
    for (let i = 0; i < 12; i++) {
      if (seen.has(i)) continue;
      const j = deck.indexOf(deck[i]!, i + 1);
      seen.add(i).add(j);
      await user.click(cards[i]!);
      await user.click(cards[j]!);
    }
    // Granted the moment the last pair matched, independently of the reveal.
    expect(getProfile()).toMatchObject({ credits: 10, memory: { best: 6, cases: 1 } });
    expect(await screen.findByText('CASE CLOSED')).toBeInTheDocument();
    expect(screen.getByText('★ NEW PERSONAL BEST ★')).toBeInTheDocument();
    expect(screen.getByText('ALL FILES RECOVERED').parentElement).toHaveTextContent('+10 W');
    // More clicks on the finished board change nothing.
    await user.click(cards[0]!);
    expect(getProfile().credits).toBe(10);
    await user.click(screen.getByRole('button', { name: 'NEW CASE' }));
    expect(screen.getAllByRole('button', { name: /face down/ })).toHaveLength(12);
    expect(getProfile().credits).toBe(10);
  });

  it('flips a mismatch back after a pause, and leaving mid-case pays nothing', async () => {
    const user = userEvent.setup();
    const { container, unmount } = renderApp(MemoryFiles, '/memory-files');
    await user.click(await screen.findByRole('button', { name: /OPEN THE FILES/ }));
    const deck = deckOf(container);
    const other = deck.findIndex((d) => d !== deck[0]);
    const cards = screen.getAllByRole('button', { name: /^Evidence file/ });
    await user.click(cards[0]!);
    await user.click(cards[other]!);
    expect(screen.getByText('MOVES 1')).toBeInTheDocument();
    expect(cards[0]).toHaveAttribute('aria-disabled', 'true');
    const third = deck.findIndex((_, k) => k !== 0 && k !== other);
    await user.click(cards[third]!); // locked
    expect(cards[third]).toHaveAccessibleName(/face down/);
    await waitFor(() => expect(cards[0]).toHaveAccessibleName(/face down/), { timeout: 2000 });
    unmount();
    expect(getProfile().credits).toBe(0);
    expect(getProfile().memory.cases).toBe(0);
  });

  it('plays a Medium case on a 5×5 board with a centre tile and pays the Medium reward', async () => {
    seedProfile({ memory: { best: 9, bestMedium: null, bestHard: null, cases: 1 } });
    const user = userEvent.setup();
    const { container } = renderApp(MemoryFiles, '/memory-files');
    const medium = await screen.findByRole('button', { name: /MEDIUM/ });
    expect(screen.getByRole('button', { name: /EASY/ })).toHaveAttribute('aria-pressed', 'true');
    await user.click(medium);
    expect(medium).toHaveAttribute('aria-pressed', 'true');
    expect(medium).toHaveTextContent('5×5 · 12 pairs');
    expect(screen.getByText('≤ 18 moves').parentElement).toHaveTextContent('+25 W');
    expect(screen.getByText(/MEDIUM best:/)).toHaveTextContent('MEDIUM best: none yet');
    await user.click(screen.getByRole('button', { name: /OPEN THE FILES/ }));
    const board = container.querySelector('.board.lv-medium')!;
    expect(board.children).toHaveLength(25);
    expect(board.children[12]).toHaveClass('mcentre');
    const deck = deckOf(container);
    const cards = screen.getAllByRole('button', { name: /^Evidence file/ });
    expect(cards).toHaveLength(24);
    const seen = new Set<number>();
    for (let i = 0; i < 24; i++) {
      if (seen.has(i)) continue;
      const j = deck.indexOf(deck[i]!, i + 1);
      seen.add(i).add(j);
      await user.click(cards[i]!);
      await user.click(cards[j]!);
    }
    expect(getProfile()).toMatchObject({ credits: 25, memory: { best: 9, bestMedium: 12, bestHard: null, cases: 2 } });
    expect(await screen.findByText('CASE CLOSED')).toBeInTheDocument();
    expect(screen.getByText('ALL FILES RECOVERED').parentElement).toHaveTextContent('+25 W');
    await user.click(screen.getByRole('button', { name: 'Change level' }));
    await user.click(screen.getByRole('button', { name: /HARD/ }));
    await user.click(screen.getByRole('button', { name: /OPEN THE FILES/ }));
    expect(container.querySelector('.board.lv-hard')!.children).toHaveLength(36);
    expect(screen.getAllByRole('button', { name: /face down/ })).toHaveLength(36);
  });

  it('shows Skeeter and the car evidence in the equipped cosmetics', async () => {
    seedProfile({ owned: ['pink', 'classic', 'sig', 'purple', 'midnight'], equipped: { model: 'convertible', paint: 'midnight', skin: 'purple', head: 'none', eyes: 'sig', outfit: 'none' } });
    const { container } = renderApp(MemoryFiles, '/memory-files');
    await userEvent.click(await screen.findByRole('button', { name: /OPEN THE FILES/ }));
    for (const img of container.querySelectorAll<HTMLImageElement>('img.ev-skeeter')) expect(img.src).toContain('purple.none.sig.none');
    for (const img of container.querySelectorAll<HTMLImageElement>('img.ev-car')) expect(img.getAttribute('src')).toBe('data:car/0/midnight.purple');
  });
});

// ------------------------------------------------------------------ croc jump

describe('Croc Hop: screen', () => {
  let frames: FrameRequestCallback[] = [];
  let now = 0;
  beforeEach(() => {
    frames = [];
    now = 1000;
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => frames.push(cb));
    vi.stubGlobal('cancelAnimationFrame', () => {
      frames = [];
    });
    vi.spyOn(performance, 'now').mockImplementation(() => now);
  });
  function pump(seconds: number) {
    const end = now + seconds * 1000;
    while (now < end && frames.length) {
      now += 16;
      const due = frames;
      frames = [];
      act(() => due.forEach((cb) => cb(now)));
    }
  }

  it('runs, pauses with P, and pays exactly once when Skeeter crashes', async () => {
    const user = userEvent.setup({ delay: null });
    renderApp(CrocHop, '/croc-hop');
    await user.click(await screen.findByRole('button', { name: /START RUN/ }));
    pump(1);
    const dist = screen.getByText(/^\d{4} M$/);
    expect(Number(dist.textContent!.slice(0, 4))).toBeGreaterThan(10);
    fireEvent.keyDown(window, { key: 'p' });
    expect(await screen.findByText('PAUSED')).toBeInTheDocument();
    const before = dist.textContent;
    now += 60_000; // a long pause never turns into a big step
    fireEvent.keyDown(window, { key: 'p' });
    pump(0.05);
    expect(Number(dist.textContent!.slice(0, 4)) - Number(before!.slice(0, 4))).toBeLessThan(5);
    pump(30); // never jumps: the first obstacle ends the run
    expect(await screen.findByText('WASTED')).toBeInTheDocument();
    const p = getProfile();
    expect(p.jump.runs).toBe(1);
    expect(p.jump.best).toBeGreaterThan(0);
    expect(p.recentRuns).toHaveLength(1);
    expect(await screen.findByText('PLAY AGAIN')).toBeInTheDocument();
    expect(getProfile().jump.runs).toBe(1);
  });

  it('pauses itself when the tab is hidden', async () => {
    renderApp(CrocHop, '/croc-hop');
    await userEvent.click(await screen.findByRole('button', { name: /START RUN/ }));
    pump(0.5);
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(await screen.findByText('PAUSED')).toBeInTheDocument();
    expect(frames).toHaveLength(0);
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
  });

  it('leaving an unfinished run pays nothing and stops the loop', async () => {
    const { unmount } = renderApp(CrocHop, '/croc-hop');
    await userEvent.click(await screen.findByRole('button', { name: /START RUN/ }));
    pump(2);
    unmount();
    expect(frames).toHaveLength(0);
    expect(getProfile()).toMatchObject({ credits: 0, jump: { best: 0, runs: 0 } });
  });
});

// ------------------------------------------------------------------ cosmetics everywhere

describe('cosmetics on every screen', () => {
  const look: Look = { model: 'convertible', paint: 'gold', skin: 'golden', head: 'cowboy', eyes: 'shades', outfit: 'detective' };
  beforeEach(() => {
    seedProfile({ owned: ['pink', 'classic', 'sig', 'gold', 'golden', 'cowboy', 'shades', 'detective'], equipped: look });
  });

  it('Skeeter (Daily Drive reactions, menu, results) wears the equipped look', () => {
    renderApp(() => <Skeeter state="nervous" />);
    return waitFor(() => expect(screen.getByRole('img', { name: skeeterAlt('nervous') })).toHaveAttribute('src', 'data:skeeter/nervous/0/golden.cowboy.shades.detective'));
  });

  it('the road-trip car and the postcard use the equipped paint and skin', async () => {
    renderApp(() => (
      <>
        <DriveMap label="map" />
        <Postcard score={5} total={5} cells={[true, true, true, true, true]} timeText="30s" number={1} dateShort="1 JAN" hidden={false} entering={false} />
      </>
    ));
    await waitFor(() => expect(engine.setCarFrames).toHaveBeenCalledWith(['data:car/0/gold.golden', 'data:car/1/gold.golden'], [30, 15]));
    await waitFor(() => expect(engine.drawArt).toHaveBeenCalled());
    const opts = engine.drawArt.mock.calls.at(-1)![2] as { car: { key: string }; skeeterLow: { key: string } };
    expect(opts.car.key).toBe('car/0/gold.golden');
    expect(opts.skeeterLow.key).toBe('skeeter/low/0/golden.cowboy.shades.detective');
  });

  it('the road-trip car and the postcard drive the equipped car model, at its own size', async () => {
    seedProfile({ owned: ['pink', 'classic', 'sig', 'stomper'], equipped: { ...look, model: 'stomper', paint: 'stock', skin: 'classic', head: 'none', eyes: 'sig', outfit: 'none' } });
    renderApp(() => (
      <>
        <DriveMap label="map" />
        <Postcard score={5} total={5} cells={[true, true, true, true, true]} timeText="30s" number={1} dateShort="1 JAN" hidden={false} entering={false} />
      </>
    ));
    await waitFor(() => expect(engine.setCarFrames).toHaveBeenCalledWith(['data:car/0/stock.classic.stomper', 'data:car/1/stock.classic.stomper'], [34, 24]));
    await waitFor(() => expect(engine.drawArt).toHaveBeenCalled());
    expect((engine.drawArt.mock.calls.at(-1)![2] as { car: { key: string } }).car.key).toBe('car/0/stock.classic.stomper');
  });

  it('the garage stage shows the equipped look until something is previewed', async () => {
    renderApp(Garage, '/garage');
    const stage = await screen.findByRole('img', { name: /^Preview: Beach Convertible · Golden Cruiser · Golden Skeeter · Cowboy Hat · Neon Sunglasses · Detective Set/ });
    expect(stage.querySelector('.gcar')).toHaveAttribute('src', expect.stringMatching(/^data:car\/[01]\/gold\.golden$/));
    expect(stage.querySelector('.gskeeter')).toHaveAttribute('src', expect.stringMatching(/golden\.cowboy\.shades\.detective$/));
  });
});
