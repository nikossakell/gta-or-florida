import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryHistory, createRootRoute, createRoute, createRouter, Outlet, RouterProvider } from '@tanstack/react-router';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ArcadeBar } from '../src/arcade/components/ArcadeBar.tsx';
import { claimTeethMatch, claimTeethRun } from '../src/arcade/progression/ledger.ts';
import { resetPresentationForTests } from '../src/arcade/progression/presentation.ts';
import { defaultProfile, parseProfile } from '../src/arcade/progression/profile.ts';
import { TEETH_CPU_WIN_W, TEETH_MAX_W, teethRunReward } from '../src/arcade/progression/rewards.ts';
import { getProfile, resetProfileStoreForTests } from '../src/arcade/progression/store.ts';
import { ART_H, ART_W, sceneGrid, TOOTH_COUNT, toothBox } from '../src/arcade/teeth/art.ts';
import { CrocTeeth } from '../src/arcade/teeth/CrocTeeth.tsx';
import { cpuPick, newGame, nextRound, press, teethLeft, type TeethGame } from '../src/arcade/teeth/logic.ts';
import { crocFaceGrid, CROC_FACE_H, CROC_FACE_W } from '../src/arcade/sprites/crocFace.ts';

beforeEach(() => {
  resetProfileStoreForTests();
  resetPresentationForTests();
  document.body.classList.add('rm'); // reduced motion: short pauses, no closing frames
});
afterEach(() => {
  vi.restoreAllMocks();
  document.body.classList.remove('rm');
});

/** A random source that returns `v` every time. */
const always = (v: number) => () => v;
/** Press a list of teeth in order; every press must be accepted. */
function pressAll(g: TeethGame, teeth: number[]): TeethGame {
  for (const t of teeth) {
    const r = press(g, t, always(0));
    expect(r.result).not.toBe('ignored');
    g = r.state;
  }
  return g;
}

// ------------------------------------------------------------------ rules

describe('Croc Teeth: rules', () => {
  it('starts with twelve unpressed teeth and one sore tooth', () => {
    const g = newGame('solo', 'teeth:1', always(0.42));
    expect(g.pressed).toEqual(Array(TOOTH_COUNT).fill(false));
    expect(g.sore).toBe(5);
    expect(teethLeft(g)).toBe(12);
    expect(newGame('solo', 'x', always(0.999999)).sore).toBe(11);
  });

  it('ignores pressed teeth, bad indexes and presses after the game ends', () => {
    let g = newGame('solo', 'teeth:1', always(0));
    g = press(g, 3).state;
    for (const i of [3, -1, 12, 2.5]) expect(press(g, i).result).toBe('ignored');
    g = press(g, 0).state; // the sore tooth
    expect(g.status).toBe('over');
    expect(press(g, 5).result).toBe('ignored');
  });

  it('Avoid the Bite: a fresh mouth after eleven safe teeth, the streak keeps counting, one bite ends the run', () => {
    let g = newGame('solo', 'teeth:1', always(0.95)); // sore: tooth 11
    for (let i = 0; i < 10; i++) {
      const r = press(g, i);
      expect(r.result).toBe('safe');
      g = r.state;
    }
    const fresh = press(g, 10, always(0.2));
    expect(fresh.result).toBe('fresh-mouth');
    g = fresh.state;
    expect(g).toMatchObject({ streak: 11, mouth: 2, sore: 2, status: 'play' });
    expect(teethLeft(g)).toBe(12);
    g = pressAll(g, [0, 1]);
    const bite = press(g, 2);
    expect(bite.result).toBe('bite');
    expect(bite.state).toMatchObject({ streak: 13, status: 'over', bitten: { side: 0, tooth: 2 } });
  });

  it('matches: turns alternate, the bitten side loses the round and goes first next, best of three', () => {
    let g = newGame('pvp', 'teeth:1', always(0)); // sore: tooth 0
    g = pressAll(g, [5]);
    expect(g.turn).toBe(1);
    let r = press(g, 0); // P2 is bitten
    expect(r.result).toBe('bite');
    g = r.state;
    expect(g).toMatchObject({ score: [1, 0], status: 'round-over', winner: null, bitten: { side: 1 } });
    expect(press(g, 3).result).toBe('ignored');
    g = nextRound(g, always(0.5)); // sore: tooth 6
    expect(g).toMatchObject({ round: 2, turn: 1, sore: 6, status: 'play', bitten: null });
    expect(teethLeft(g)).toBe(12);
    r = press(g, 6); // P2 again
    expect(r.state).toMatchObject({ score: [2, 0], status: 'over', winner: 0 });
    expect(nextRound(r.state)).toBe(r.state);
  });

  it('the CPU picks only teeth that are left, the sore one included', () => {
    let g = newGame('cpu', 'cpu:1', always(0.95)); // sore: 11
    expect(cpuPick(g, always(0))).toBe(0);
    expect(cpuPick(g, always(0.999))).toBe(11);
    g = { ...g, pressed: g.pressed.map((_, i) => i !== 11) };
    expect(cpuPick(g, always(0))).toBe(11);
  });
});

// ------------------------------------------------------------------ rewards, ledger, profile

describe('Croc Teeth: W Credits', () => {
  it.each([
    [0, 0],
    [1, 1],
    [9, 9],
    [15, 15],
    [40, 15],
  ])('Avoid the Bite with %i safe teeth pays %i W', (safe, w) => {
    expect(teethRunReward(safe)).toBe(w);
  });

  it('pays nothing for invalid input', () => {
    for (const v of [-3, Number.NaN, Number.POSITIVE_INFINITY]) expect(teethRunReward(v)).toBe(0);
    expect(teethRunReward(4.9)).toBe(4);
  });

  it('records a run once per run id and keeps the best streak', () => {
    const a = claimTeethRun(defaultProfile(), { runId: 'teeth:a', safeTeeth: 12 });
    expect(a.outcome).toEqual({ status: 'granted', amount: 12, personalBest: true, best: 12 });
    expect(a.profile).toMatchObject({ credits: 12, earnedTotal: 12, teeth: { best: 12, runs: 1 } });
    expect(claimTeethRun(a.profile, { runId: 'teeth:a', safeTeeth: 12 })).toEqual({ profile: a.profile, outcome: { status: 'duplicate' } });
    const b = claimTeethRun(a.profile, { runId: 'teeth:b', safeTeeth: 30 });
    expect(b.outcome).toMatchObject({ amount: TEETH_MAX_W, personalBest: true, best: 30 });
    const c = claimTeethRun(b.profile, { runId: 'teeth:c', safeTeeth: 0 });
    expect(c.outcome).toMatchObject({ amount: 0, personalBest: false, best: 30 });
    expect(c.profile.teeth).toMatchObject({ best: 30, runs: 3 });
    expect(claimTeethRun(c.profile, { runId: '', safeTeeth: 5 }).outcome).toEqual({ status: 'invalid' });
  });

  it('pays only for a match won against the CPU', () => {
    const won = claimTeethMatch(defaultProfile(), { runId: 'cpu:a', won: true });
    expect(won.outcome).toMatchObject({ status: 'granted', amount: TEETH_CPU_WIN_W, best: 1 });
    const lost = claimTeethMatch(won.profile, { runId: 'cpu:b', won: false });
    expect(lost.outcome).toMatchObject({ status: 'granted', amount: 0, best: 1 });
    expect(lost.profile).toMatchObject({ credits: 10, teeth: { cpuMatches: 2, cpuWins: 1 } });
    expect(claimTeethMatch(lost.profile, { runId: 'cpu:a', won: true }).outcome).toEqual({ status: 'duplicate' });
  });

  it('parses stored teeth stats field by field', () => {
    expect(parseProfile({ teeth: { best: 7, runs: 3, cpuMatches: 4, cpuWins: 9 } }).teeth).toEqual({ best: 7, runs: 3, cpuMatches: 4, cpuWins: 4 });
    expect(parseProfile({ teeth: 'nope' }).teeth).toEqual({ best: 0, runs: 0, cpuMatches: 0, cpuWins: 0 });
    expect(parseProfile({ teeth: { best: -2, runs: 1.5 } }).teeth).toEqual({ best: 0, runs: 0, cpuMatches: 0, cpuWins: 0 });
  });
});

// ------------------------------------------------------------------ art

describe('Croc Teeth: art', () => {
  it('draws every scene at 112 × 106 and keeps the tooth buttons on the board, apart', () => {
    for (const scene of [
      { kind: 'open', teeth: [] },
      { kind: 'open', teeth: ['pressed', 'sore', 'aim'], pointer: { hand: 'cpu', tooth: 9 } },
      { kind: 'closing', teeth: [], drop: 18 },
      { kind: 'chomp', caught: 'p2' },
    ] as const) {
      const g = sceneGrid(scene);
      expect(g).toHaveLength(ART_H);
      for (const row of g) expect(row).toHaveLength(ART_W);
    }
    const boxes = Array.from({ length: TOOTH_COUNT }, (_, i) => toothBox(i));
    for (const b of boxes) {
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.y).toBeGreaterThanOrEqual(0);
      expect(b.x + b.w).toBeLessThanOrEqual(ART_W);
      expect(b.y + b.h).toBeLessThanOrEqual(ART_H);
    }
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const [a, b] = [boxes[i]!, boxes[j]!];
        const overlap = a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
        expect(overlap, `teeth ${i} and ${j}`).toBe(false);
      }
    // Left and right mirror each other, and every target is at least 7 × 10 art pixels (21 × 30 px at 3×).
    for (let i = 0; i < TOOTH_COUNT; i++) {
      const [a, b] = [boxes[i]!, boxes[TOOTH_COUNT - 1 - i]!];
      expect(b).toEqual({ ...a, x: ART_W - a.x - a.w });
      expect(a.w).toBeGreaterThanOrEqual(7);
      expect(a.h).toBeGreaterThanOrEqual(10);
    }
  });

  it('shows the state of a tooth and the hand over it', () => {
    const idle = sceneGrid({ kind: 'open', teeth: [] });
    const flat = (g: string[][]) => g.flat().join('');
    expect(flat(sceneGrid({ kind: 'open', teeth: ['pressed'] }))).not.toBe(flat(idle));
    expect(flat(sceneGrid({ kind: 'open', teeth: [], pointer: { hand: 'p1', tooth: 4 } }))).toContain('p'); // pink cuff
    expect(flat(sceneGrid({ kind: 'open', teeth: [], pointer: { hand: 'p2', tooth: 4 } }))).not.toContain('p');
  });

  it('has a small face for the menu link', () => {
    const g = crocFaceGrid();
    expect(g).toHaveLength(CROC_FACE_H);
    expect(g[0]).toHaveLength(CROC_FACE_W);
  });
});

// ------------------------------------------------------------------ screen

function renderTeeth() {
  const rootRoute = createRootRoute({
    component: () => (
      <>
        <ArcadeBar />
        <Outlet />
      </>
    ),
  });
  const page = createRoute({ getParentRoute: () => rootRoute, path: '/croc-teeth', component: CrocTeeth });
  const home = createRoute({ getParentRoute: () => rootRoute, path: '/', component: () => <p>home</p> });
  const router = createRouter({ routeTree: rootRoute.addChildren([page, home]), history: createMemoryHistory({ initialEntries: ['/croc-teeth'] }) });
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

const tooth = (n: number) => screen.getByRole('button', { name: new RegExp(`^Tooth ${n}(,|$)`) });
const WAIT = { timeout: 3000 };

describe('Croc Teeth: screen', () => {
  it('opens on the lobby with three modes, and nothing starts until START', async () => {
    renderTeeth();
    expect(await screen.findByRole('heading', { level: 1, name: 'CROC TEETH' })).toBeInTheDocument();
    const modes = within(screen.getByRole('group', { name: 'PICK A MODE' })).getAllByRole('radio');
    expect(modes.map((m) => m.closest('label')!.querySelector('b')!.textContent)).toEqual(['AVOID THE BITE', 'PLAYER VS CPU', 'PLAYER V PLAYER']);
    expect(modes[0]).toBeChecked();
    expect(screen.getByText(/1 W per safe tooth, up to 15 W a run/)).toBeInTheDocument();
    await userEvent.click(modes[1]!);
    expect(screen.getByText(/10 W for winning the match/)).toBeInTheDocument();
    await userEvent.click(modes[2]!);
    expect(screen.getByText(/No W Credits/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Tooth/ })).toBeNull();
    expect(screen.getByRole('button', { name: /START/ })).toBeInTheDocument();
    expect(getProfile().teeth).toEqual({ best: 0, runs: 0, cpuMatches: 0, cpuWins: 0 });
  });

  it('Avoid the Bite: counts safe teeth across a fresh mouth and pays once when bitten', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.95); // the sore tooth is always tooth 12
    const user = userEvent.setup();
    renderTeeth();
    await user.click(await screen.findByRole('button', { name: /START/ }));
    expect(screen.getByRole('heading', { level: 1, name: 'AVOID THE BITE' })).toBeInTheDocument();
    for (let n = 1; n <= 11; n++) await user.click(tooth(n));
    expect(screen.getByText('SAFE 11')).toBeInTheDocument();
    expect(screen.getByText(/12 TEETH LEFT · 1 IS SORE · MOUTH 2/)).toBeInTheDocument();
    await user.click(tooth(1));
    await user.click(tooth(1)); // already pressed: ignored
    expect(screen.getByText('SAFE 12')).toBeInTheDocument();
    await user.click(tooth(12));
    // Paid the moment it bit, before the animation.
    expect(getProfile()).toMatchObject({ credits: 12, teeth: { best: 12, runs: 1 } });
    expect(screen.getByText('YOU GOT BITTEN!')).toBeInTheDocument();
    const again = await screen.findByRole('button', { name: 'PLAY AGAIN' }, WAIT);
    expect(tooth(12)).toHaveAccessibleName('Tooth 12, the sore one');
    expect(screen.getByText('★ NEW PERSONAL BEST ★')).toBeInTheDocument();
    expect(screen.getByText(/12 safe teeth → 12 W/).parentElement).toHaveTextContent('+12 W');
    await user.click(tooth(4));
    expect(getProfile().credits).toBe(12);
    await user.click(again);
    expect(screen.getByText('SAFE 0')).toBeInTheDocument();
    expect(getProfile().teeth.runs).toBe(1);
  });

  it('Player vs CPU: the robot takes its turn, the loser goes first, and a match win pays 10 W once', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0); // the sore tooth is tooth 1, and the CPU picks the first tooth left
    const user = userEvent.setup();
    renderTeeth();
    await user.click(await screen.findByRole('radio', { name: /PLAYER VS CPU/ }));
    await user.click(screen.getByRole('button', { name: /START/ }));
    expect(screen.getByText('YOUR TURN')).toBeInTheDocument();
    await user.click(tooth(2));
    expect(screen.getByText('CPU IS PICKING…')).toBeInTheDocument();
    await user.click(tooth(3)); // not the player's turn
    expect(tooth(3)).toHaveAccessibleName('Tooth 3');
    // The CPU presses tooth 1, the sore one.
    expect(await screen.findByText('CPU GOT BITTEN!', undefined, WAIT)).toBeInTheDocument();
    expect(await screen.findByText('YOU LEAD 1–0', undefined, WAIT)).toBeInTheDocument();
    expect(screen.getByText('CPU goes first next round.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /NEXT ROUND/ }));
    expect(screen.getByText('CPU IS PICKING…')).toBeInTheDocument(); // the bitten CPU goes first
    expect(await screen.findByRole('button', { name: 'REMATCH' }, WAIT)).toBeInTheDocument();
    expect(screen.getByText('YOU WIN 2–0')).toBeInTheDocument();
    expect(getProfile()).toMatchObject({ credits: 10, teeth: { cpuMatches: 1, cpuWins: 1 } });
  });

  it('Player v Player: turns pass between players, best of three, and pays nothing', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0); // the sore tooth is always tooth 1
    const user = userEvent.setup();
    renderTeeth();
    await user.click(await screen.findByRole('radio', { name: /PLAYER V PLAYER/ }));
    await user.click(screen.getByRole('button', { name: /START/ }));
    expect(screen.getByText('P1’S TURN', { exact: false })).toHaveTextContent('PASS THE DEVICE');
    await user.click(tooth(1));
    expect(screen.getByText('P1 GOT BITTEN!')).toBeInTheDocument();
    await screen.findByText('P2 LEADS 1–0', undefined, WAIT);
    expect(screen.getByText('P1 goes first next round.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /NEXT ROUND/ }));
    expect(screen.getByText('ROUND 2/3')).toBeInTheDocument();
    await user.click(tooth(2));
    expect(screen.getByText('P2’S TURN', { exact: false })).toBeInTheDocument();
    await user.click(tooth(1));
    await screen.findByText('1–1 · DECIDER NEXT', undefined, WAIT);
    await user.click(screen.getByRole('button', { name: /NEXT ROUND/ }));
    expect(screen.getByText('DECIDER')).toBeInTheDocument();
    await user.click(tooth(1)); // P2 goes first and is bitten
    expect(await screen.findByText('P1 WINS 2–1', undefined, WAIT)).toBeInTheDocument();
    expect(screen.getByText('Player v Player earns no W Credits.')).toBeInTheDocument();
    expect(getProfile()).toMatchObject({ credits: 0, teeth: { runs: 0, cpuMatches: 0 } });
    await user.click(screen.getByRole('button', { name: 'Lobby' }));
    expect(screen.getByRole('heading', { level: 1, name: 'CROC TEETH' })).toBeInTheDocument();
  });

  it('quitting or leaving mid-game pays nothing', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.95);
    const user = userEvent.setup();
    const { unmount } = renderTeeth();
    await user.click(await screen.findByRole('button', { name: /START/ }));
    for (let n = 1; n <= 5; n++) await user.click(tooth(n));
    await user.click(screen.getByRole('button', { name: 'Quit to lobby' }));
    expect(screen.getByRole('button', { name: /START/ })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /START/ }));
    await user.click(tooth(1));
    unmount();
    expect(getProfile()).toMatchObject({ credits: 0, teeth: { runs: 0 } });
  });
});
