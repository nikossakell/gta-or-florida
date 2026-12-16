import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CATALOG, DEFAULT_LOOK, FREE_ITEM_IDS, PAID_ITEMS, PAID_TOTAL_PRICE } from '../src/arcade/progression/catalog.ts';
import { claimDailyDrive, claimJumpRun, claimMemoryCase, equip, purchase, unequip, type DailyCompletion } from '../src/arcade/progression/ledger.ts';
import { defaultProfile, parseProfile, PROFILE_VERSION, RECENT_RUNS_LIMIT, type PlayerProfile } from '../src/arcade/progression/profile.ts';
import { DAILY_MAX_W, dailyDriveReward, crocHopReward, MEMORY_LEVEL_TIERS, MEMORY_MAX_W, memoryReward } from '../src/arcade/progression/rewards.ts';
import { commit, getProfile, isProfilePersistent, PROFILE_KEY, refreshProfile, resetProfileStoreForTests } from '../src/arcade/progression/store.ts';
import { holdWallet, isDailyFresh, markDailyFresh, markDailyPresented, releaseWallet, resetPresentationForTests } from '../src/arcade/progression/presentation.ts';
import { grantDailyDriveReward, finishJumpRun, finishMemoryCase, buyCosmetic } from '../src/arcade/progression/actions.ts';
import type { StoredResult } from '../src/lib/storage.ts';

const NOW = new Date('2026-12-14T12:00:00Z');
const daily = (score: number, extra: Partial<DailyCompletion> = {}): DailyCompletion => ({
  date: '2026-12-14',
  challengeId: 'c-2026-12-14',
  number: 147,
  score,
  total: 5,
  mode: 'daily',
  ...extra,
});
const withCredits = (credits: number, p: PlayerProfile = defaultProfile()): PlayerProfile => ({ ...p, credits });

beforeEach(() => {
  resetProfileStoreForTests();
  resetPresentationForTests();
});

describe('W Credits: reward rules', () => {
  it.each([
    [0, 20],
    [1, 30],
    [2, 40],
    [3, 50],
    [4, 60],
    [5, 90],
  ])('Daily Drive %i/5 pays %i W', (score, amount) => {
    expect(dailyDriveReward(score)!.total).toBe(amount);
    expect(claimDailyDrive(defaultProfile(), daily(score), NOW).profile.credits).toBe(amount);
  });

  it('breaks the Daily Drive reward into completion, correct answers and the perfect bonus', () => {
    expect(dailyDriveReward(4)).toEqual({ completion: 20, correct: 40, perfect: 0, total: 60 });
    expect(dailyDriveReward(5)).toEqual({ completion: 20, correct: 50, perfect: 20, total: 90 });
    expect(DAILY_MAX_W).toBe(90);
  });

  it('rejects invalid Daily Drive scores', () => {
    for (const [score, total] of [[-1, 5], [6, 5], [2.5, 5], [Number.NaN, 5], [3, 4], [3, 10]] as const) {
      expect(dailyDriveReward(score, total)).toBeNull();
      expect(claimDailyDrive(defaultProfile(), daily(score, { total }), NOW).outcome).toEqual({ status: 'ineligible', reason: 'invalid-score' });
    }
  });

  it.each([
    [0, 0],
    [99, 0],
    [100, 1],
    [750, 7],
    [2499, 24],
    [2500, 25],
    [2501, 25],
    [99_999, 25],
  ])('Croc Hop %i m pays %i W', (m, w) => {
    expect(crocHopReward(m)).toBe(w);
  });

  it('treats invalid or negative distances as 0 m', () => {
    for (const m of [-50, Number.NaN, Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY]) expect(crocHopReward(m)).toBe(0);
    expect(crocHopReward(199.9)).toBe(1);
  });

  it.each([
    [6, 10],
    [8, 10],
    [9, 7],
    [12, 7],
    [13, 5],
    [40, 5],
  ])('Memory Files in %i moves pays %i W', (moves, w) => {
    expect(memoryReward(moves)).toBe(w);
  });

  it('pays nothing for impossible move counts', () => {
    for (const moves of [0, 5, -3, 7.5, Number.NaN]) expect(memoryReward(moves)).toBe(0);
  });

  it.each([
    ['medium', 12, 25],
    ['medium', 18, 25],
    ['medium', 19, 18],
    ['medium', 26, 18],
    ['medium', 27, 12],
    ['hard', 18, 40],
    ['hard', 27, 40],
    ['hard', 28, 30],
    ['hard', 38, 30],
    ['hard', 39, 20],
    ['hard', 90, 20],
  ] as const)('Memory Files %s in %i moves pays %i W', (level, moves, w) => {
    expect(memoryReward(moves, level)).toBe(w);
  });

  it('pays more on harder boards, and nothing below a level\'s pair count', () => {
    expect(memoryReward(6, 'medium')).toBe(0);
    expect(memoryReward(11, 'medium')).toBe(0);
    expect(memoryReward(17, 'hard')).toBe(0);
    expect(memoryReward(30, 'nope' as never)).toBe(0);
    // Every tier of a harder level beats the same tier one level down.
    for (const [lo, hi] of [['easy', 'medium'], ['medium', 'hard']] as const)
      MEMORY_LEVEL_TIERS[lo].forEach((t, i) => expect(MEMORY_LEVEL_TIERS[hi][i]!.reward).toBeGreaterThan(t.reward));
    expect(MEMORY_MAX_W).toBe(40);
  });
});

describe('W Credits: Daily Drive claims', () => {
  it('pays once per challenge date; a second claim for the same day grants 0', () => {
    const first = claimDailyDrive(defaultProfile(), daily(4), NOW);
    expect(first.outcome.status).toBe('granted');
    const again = claimDailyDrive(first.profile, daily(5), NOW);
    expect(again.outcome).toMatchObject({ status: 'already-claimed', claim: { score: 4, amount: 60 } });
    expect(again.profile).toBe(first.profile);
    expect(again.profile.credits).toBe(60);
  });

  it('never pays archive rounds or replays', () => {
    for (const mode of ['archive', 'practice'] as const) {
      const tx = claimDailyDrive(defaultProfile(), daily(5, { mode }), NOW);
      expect(tx.outcome).toEqual({ status: 'ineligible', reason: 'not-daily' });
      expect(tx.profile.credits).toBe(0);
    }
  });

  it('keys claims by the UTC challenge date: the next day’s round pays again', () => {
    let p = claimDailyDrive(defaultProfile(), daily(3, { date: '2026-12-14' }), new Date('2026-12-14T23:59:00Z')).profile;
    p = claimDailyDrive(p, daily(1, { date: '2026-12-15', challengeId: 'c-15' }), new Date('2026-12-15T00:01:00Z')).profile;
    expect(p.credits).toBe(50 + 30);
    expect(Object.keys(p.daily)).toEqual(['2026-12-14', '2026-12-15']);
  });

  it('records the original breakdown for later visits', () => {
    const { outcome } = claimDailyDrive(defaultProfile(), daily(5), NOW);
    expect(outcome).toMatchObject({ claim: { completion: 20, correct: 50, perfect: 20, amount: 90, number: 147, claimedAt: NOW.toISOString() } });
  });
});

describe('W Credits: mini-game runs', () => {
  it('pays every legitimate run with no daily cap', () => {
    let p = defaultProfile();
    for (let i = 0; i < 40; i++) p = claimJumpRun(p, { runId: `jump-${i}`, meters: 2600 }).profile;
    for (let i = 0; i < 40; i++) p = claimMemoryCase(p, { runId: `case-${i}`, moves: 8 }).profile;
    expect(p.credits).toBe(40 * 25 + 40 * 10);
    expect(p.jump.runs).toBe(40);
    expect(p.memory.cases).toBe(40);
  });

  it('ignores duplicate completion events for the same run', () => {
    const a = claimJumpRun(defaultProfile(), { runId: 'r1', meters: 750 });
    const b = claimJumpRun(a.profile, { runId: 'r1', meters: 750 });
    expect(b.outcome).toEqual({ status: 'duplicate' });
    expect(b.profile).toBe(a.profile);
    expect(b.profile.credits).toBe(7);
    const c = claimMemoryCase(b.profile, { runId: 'm1', moves: 10 });
    const d = claimMemoryCase(c.profile, { runId: 'm1', moves: 10 });
    expect(d.outcome).toEqual({ status: 'duplicate' });
    expect(d.profile.credits).toBe(14);
  });

  it('tracks personal bests (longest jump, fewest moves)', () => {
    let p = claimJumpRun(defaultProfile(), { runId: 'a', meters: 300 }).profile;
    const longer = claimJumpRun(p, { runId: 'b', meters: 1234 });
    expect(longer.outcome).toMatchObject({ personalBest: true, best: 1234 });
    const shorter = claimJumpRun(longer.profile, { runId: 'c', meters: 90 });
    expect(shorter.outcome).toMatchObject({ amount: 0, personalBest: false, best: 1234 });
    p = claimMemoryCase(defaultProfile(), { runId: 'x', moves: 12 }).profile;
    expect(claimMemoryCase(p, { runId: 'y', moves: 9 }).outcome).toMatchObject({ personalBest: true, best: 9 });
    expect(claimMemoryCase(p, { runId: 'z', moves: 20 }).outcome).toMatchObject({ personalBest: false, best: 12 });
    // Each level keeps its own best; a Hard case never touches the Easy best.
    const h = claimMemoryCase(p, { runId: 'h1', moves: 30, level: 'hard' });
    expect(h.outcome).toMatchObject({ status: 'granted', amount: 30, personalBest: true, best: 30 });
    expect(h.profile.memory).toMatchObject({ best: 12, bestMedium: null, bestHard: 30, cases: 2 });
    const m = claimMemoryCase(h.profile, { runId: 'm1', moves: 16, level: 'medium' });
    expect(m.outcome).toMatchObject({ amount: 25, personalBest: true, best: 16 });
    expect(m.profile.memory).toEqual({ best: 12, bestMedium: 16, bestHard: 30, cases: 3 });
  });

  it('rejects invalid runs without touching the wallet', () => {
    expect(claimJumpRun(defaultProfile(), { runId: '', meters: 500 }).outcome).toEqual({ status: 'invalid' });
    expect(claimMemoryCase(defaultProfile(), { runId: 'm', moves: 3 }).outcome).toEqual({ status: 'invalid' });
    expect(claimMemoryCase(defaultProfile(), { runId: 'm', moves: 10, level: 'hard' }).outcome).toEqual({ status: 'invalid' });
    expect(claimJumpRun(defaultProfile(), { runId: 'n', meters: -100 }).outcome).toMatchObject({ status: 'granted', amount: 0 });
  });

  it('keeps a bounded de-duplication window', () => {
    let p = defaultProfile();
    for (let i = 0; i < RECENT_RUNS_LIMIT + 25; i++) p = claimJumpRun(p, { runId: `r${i}`, meters: 0 }).profile;
    expect(p.recentRuns).toHaveLength(RECENT_RUNS_LIMIT);
    expect(p.recentRuns.at(-1)).toBe(`r${RECENT_RUNS_LIMIT + 24}`);
  });
});

describe('Skeeter’s Garage: catalog, purchases and equipment', () => {
  it('matches the approved catalog: 18 paid items worth 28,950 W', () => {
    expect(CATALOG).toHaveLength(23);
    expect(PAID_ITEMS).toHaveLength(18);
    expect(PAID_TOTAL_PRICE).toBe(28_950);
    expect(Object.fromEntries(CATALOG.map((i) => [i.id, i.price]))).toEqual({
      convertible: 0, cab: 800, rattler: 1500, muscle: 1800, lowrider: 2000, wedge: 2500, pursuit: 3000, stomper: 4000,
      stock: 0, pink: 0, swamp: 250, ocean: 450, sunset: 650, midnight: 1000, gold: 3000,
      classic: 0, purple: 1200, golden: 3500, cap: 450, cowboy: 750, sig: 0, shades: 300, detective: 1800,
    });
    expect(FREE_ITEM_IDS).toEqual(['convertible', 'stock', 'pink', 'classic', 'sig']);
  });

  it('starts new players with 0 W and only the free originals', () => {
    const p = defaultProfile();
    expect(p.credits).toBe(0);
    expect(p.owned).toEqual(['convertible', 'stock', 'pink', 'classic', 'sig']);
    expect(p.equipped).toEqual({ model: 'convertible', paint: 'pink', skin: 'classic', head: 'none', eyes: 'sig', outfit: 'none' });
  });

  it('equips a car in its factory colours; a respray and switching back work as usual', () => {
    let p = purchase(withCredits(7000), 'stomper').profile;
    p = purchase(p, 'gold').profile;
    p = equip(p, 'gold').profile;
    expect(p.equipped).toMatchObject({ model: 'convertible', paint: 'gold' });
    p = equip(p, 'stomper').profile;
    expect(p.equipped).toMatchObject({ model: 'stomper', paint: 'stock' });
    p = equip(p, 'gold').profile;
    expect(p.equipped).toMatchObject({ model: 'stomper', paint: 'gold' });
    // Picking the car already equipped changes nothing, the paint included.
    expect(equip(p, 'stomper').outcome.status).toBe('already-equipped');
    expect(equip(p, 'stomper').profile.equipped.paint).toBe('gold');
    expect(equip(p, 'convertible').profile.equipped).toMatchObject({ model: 'convertible', paint: 'stock' });
    expect(equip(withCredits(5000), 'wedge').outcome.status).toBe('not-owned');
  });

  it('gives profiles saved before car models the convertible, and never an unowned car', () => {
    const old = parseProfile({ version: 1, owned: ['pink', 'gold'], equipped: { paint: 'gold', skin: 'classic', head: 'none', eyes: 'sig', outfit: 'none' } });
    expect(old.equipped).toMatchObject({ model: 'convertible', paint: 'gold' });
    expect(old.owned).toEqual(expect.arrayContaining(['convertible', 'stock']));
    expect(parseProfile({ equipped: { model: 'stomper', paint: 'stock' } }).equipped).toMatchObject({ model: 'convertible', paint: 'stock' });
    expect(parseProfile({ owned: ['stomper'], equipped: { model: 'stomper', paint: 'stock' } }).equipped.model).toBe('stomper');
    expect(parseProfile({ equipped: { model: 'spaceship' } }).equipped.model).toBe('convertible');
  });

  it('buys with enough credits, and with the exact balance', () => {
    const a = purchase(withCredits(1000), 'ocean');
    expect(a.outcome).toMatchObject({ status: 'purchased', balance: 550 });
    expect(a.profile.owned).toContain('ocean');
    const exact = purchase(withCredits(450), 'ocean');
    expect(exact.outcome).toMatchObject({ status: 'purchased', balance: 0 });
    expect(exact.profile.credits).toBe(0);
    expect(exact.profile.spentTotal).toBe(450);
  });

  it('refuses when credits are short and reports the exact missing amount', () => {
    const tx = purchase(withCredits(850), 'gold');
    expect(tx.outcome).toMatchObject({ status: 'insufficient', missing: 2150 });
    expect(tx.profile.credits).toBe(850);
    expect(tx.profile.owned).not.toContain('gold');
  });

  it('never charges twice for an owned item (repeat confirmations, free items)', () => {
    const first = purchase(withCredits(1000), 'swamp');
    const second = purchase(first.profile, 'swamp');
    expect(second.outcome.status).toBe('already-owned');
    expect(second.profile).toBe(first.profile);
    expect(second.profile.credits).toBe(750);
    expect(purchase(withCredits(10), 'sig').outcome.status).toBe('already-owned');
    expect(purchase(withCredits(10), 'nope').outcome.status).toBe('unknown-item');
  });

  it('does not equip on purchase; equipping owned items is free', () => {
    const bought = purchase(withCredits(500), 'cap').profile;
    expect(bought.equipped.head).toBe('none');
    const eq = equip(bought, 'cap');
    expect(eq.outcome.status).toBe('equipped');
    expect(eq.profile.equipped.head).toBe('cap');
    expect(eq.profile.credits).toBe(bought.credits);
  });

  it('rejects unowned items', () => {
    const tx = equip(withCredits(5000), 'golden');
    expect(tx.outcome.status).toBe('not-owned');
    expect(tx.profile.equipped.skin).toBe('classic');
  });

  it('removes accessories but keeps ownership; paint and skin always have a value', () => {
    let p = purchase(withCredits(2000), 'detective').profile;
    p = equip(p, 'detective').profile;
    const off = unequip(p, 'outfit');
    expect(off.outcome.status).toBe('removed');
    expect(off.profile.equipped.outfit).toBe('none');
    expect(off.profile.owned).toContain('detective');
    expect(unequip(p, 'eyes').profile.equipped.eyes).toBe('none');
    expect(unequip(p, 'paint').outcome.status).toBe('not-removable');
    expect(unequip(p, 'skin').outcome.status).toBe('not-removable');
  });

  it('allows compatible combinations: Purple Skeeter + Baseball Cap + Neon Sunglasses', () => {
    let p = withCredits(5000);
    for (const id of ['purple', 'cap', 'shades', 'midnight']) p = equip(purchase(p, id).profile, id).profile;
    expect(p.equipped).toEqual({ model: 'convertible', paint: 'midnight', skin: 'purple', head: 'cap', eyes: 'shades', outfit: 'none' });
    expect(p.credits).toBe(5000 - 1200 - 450 - 300 - 1000);
  });
});

describe('player profile persistence', () => {
  it('starts from defaults with empty storage', () => {
    expect(getProfile()).toEqual(defaultProfile());
  });

  it('writes credits, claim and stats in one storage write, and survives a reload', () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem');
    commit((p) => claimDailyDrive(p, daily(4), NOW));
    const writes = spy.mock.calls.filter(([k]) => k === PROFILE_KEY);
    spy.mockRestore();
    expect(writes).toHaveLength(1);
    const stored = JSON.parse(writes[0]![1] as string);
    expect(stored.credits).toBe(60);
    expect(stored.daily['2026-12-14'].amount).toBe(60);
    resetProfileStoreForTests(); // "refresh"
    expect(getProfile().credits).toBe(60);
    expect(getProfile().version).toBe(PROFILE_VERSION);
  });

  it('writes nothing for no-op transactions', () => {
    commit((p) => claimDailyDrive(p, daily(4), NOW));
    const rev = getProfile().rev;
    const spy = vi.spyOn(Storage.prototype, 'setItem');
    commit((p) => claimDailyDrive(p, daily(4), NOW));
    commit((p) => purchase(p, 'gold'));
    expect(spy.mock.calls.filter(([k]) => k === PROFILE_KEY)).toHaveLength(0);
    spy.mockRestore();
    expect(getProfile().rev).toBe(rev);
  });

  it('re-reads storage before each write, so a stale tab cannot overwrite newer progress', () => {
    commit((p) => claimJumpRun(p, { runId: 'tab-a', meters: 500 })); // 5 W
    const staleView = getProfile();
    // Another tab buys something and earns more meanwhile.
    const other = claimMemoryCase(purchase({ ...staleView, credits: 300 }, 'shades').profile, { runId: 'tab-b', moves: 8 }).profile;
    localStorage.setItem(PROFILE_KEY, JSON.stringify({ ...other, rev: staleView.rev + 5 }));
    // This tab now commits based on what it last saw; the store must apply it on top of the newer data.
    commit((p) => claimJumpRun(p, { runId: 'tab-a-2', meters: 100 }));
    const now = getProfile();
    expect(now.owned).toContain('shades');
    expect(now.credits).toBe(0 + 10 + 1);
    expect(now.rev).toBe(staleView.rev + 6);
  });

  it('recovers from corrupted storage and keeps a copy', () => {
    localStorage.setItem(PROFILE_KEY, '{not json');
    expect(getProfile()).toEqual(defaultProfile());
    expect(localStorage.getItem(`${PROFILE_KEY}:corrupt`)).toBe('{not json');
  });

  it('keeps valid fields and repairs invalid ones', () => {
    const p = parseProfile({
      version: 1,
      credits: -40,
      owned: ['ocean', 'cap', 'hacked', 42],
      equipped: { model: 'convertible', paint: 'ocean', skin: 'golden', head: 'cap', eyes: 'laser', outfit: 'none' },
      daily: { '2026-12-01': { score: 4, total: 5, amount: 60, challengeId: 'x' }, nope: { score: 1 }, '2026-12-02': { score: 9, total: 5, amount: 1 } },
      jump: { best: 812.5, runs: 3 },
      memory: { best: 9, cases: 2 },
      recentRuns: ['a', 3, ''],
    });
    expect(p.credits).toBe(0);
    expect(p.owned.sort()).toEqual(['cap', 'classic', 'convertible', 'ocean', 'pink', 'sig', 'stock']);
    expect(p.equipped).toEqual({ model: 'convertible', paint: 'ocean', skin: 'classic', head: 'cap', eyes: 'sig', outfit: 'none' });
    expect(Object.keys(p.daily)).toEqual(['2026-12-01']);
    expect(p.jump).toEqual({ best: 0, runs: 3 });
    expect(p.memory).toEqual({ best: 9, bestMedium: null, bestHard: null, cases: 2 });
    // A level best below that level's pair count is impossible, so it is dropped.
    expect(parseProfile({ memory: { best: 9, bestMedium: 11, bestHard: 18, cases: 3 } }).memory).toEqual({ best: 9, bestMedium: null, bestHard: 18, cases: 3 });
    expect(p.recentRuns).toEqual(['a']);
  });

  it('handles garbage of any shape', () => {
    for (const v of [null, 42, 'x', [], { credits: '9999' }]) expect(parseProfile(v).credits).toBe(0);
  });

  it('keeps working in memory when storage is unavailable', () => {
    resetProfileStoreForTests();
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    try {
      commit((p) => claimJumpRun(p, { runId: 'r', meters: 300 }));
      expect(getProfile().credits).toBe(3);
      expect(isProfilePersistent()).toBe(false);
    } finally {
      spy.mockRestore();
      resetProfileStoreForTests();
    }
  });

  it('picks up changes made by other tabs', () => {
    expect(getProfile().credits).toBe(0);
    localStorage.setItem(PROFILE_KEY, JSON.stringify({ ...defaultProfile(), credits: 77, rev: 3 }));
    refreshProfile();
    expect(getProfile().credits).toBe(77);
  });
});

describe('reward presentation never controls the transaction', () => {
  const result = (over: Partial<StoredResult> = {}): StoredResult => ({
    date: '2026-12-14',
    number: 147,
    mode: 'daily',
    score: 4,
    total: 5,
    cells: [true, true, false, true, true],
    choices: ['gta', 'gta', 'gta', 'gta', 'gta'],
    seconds: 41,
    timedOut: false,
    completedAt: NOW.toISOString(),
    sample: false,
    questions: [],
    ...over,
  });

  it('commits the Daily Drive reward before any animation, and a refresh mid-animation keeps it exactly once', () => {
    const outcome = grantDailyDriveReward(result(), 'c-147');
    expect(outcome.status).toBe('granted');
    expect(isDailyFresh('2026-12-14')).toBe(true);
    expect(JSON.parse(localStorage.getItem(PROFILE_KEY)!).credits).toBe(60);
    // Refresh during the coin animation: presentation state is gone, the credits are not.
    resetPresentationForTests();
    resetProfileStoreForTests();
    expect(getProfile().credits).toBe(60);
    expect(grantDailyDriveReward(result(), 'c-147').status).toBe('already-claimed');
    expect(getProfile().credits).toBe(60);
  });

  it('archive results never pay, even through the action', () => {
    expect(grantDailyDriveReward(result({ mode: 'archive' }), 'c').status).toBe('ineligible');
    expect(getProfile().credits).toBe(0);
  });

  it('fresh flags and wallet holds are display-only', () => {
    markDailyFresh('2026-12-14');
    markDailyPresented('2026-12-14');
    expect(isDailyFresh('2026-12-14')).toBe(false);
    holdWallet('x', 50);
    releaseWallet('x');
    releaseWallet('x');
    expect(getProfile().credits).toBe(0);
  });

  it('a full journey adds up: 4/5 drive + 750 m + 10-move case = 74 W, then a purchase debits exactly once', () => {
    grantDailyDriveReward(result(), 'c-147');
    finishJumpRun('run-1', 750);
    finishJumpRun('run-1', 750);
    finishMemoryCase('case-1', 10);
    finishMemoryCase('case-1', 10);
    expect(getProfile().credits).toBe(74);
    // Keep playing (no caps) until a cosmetic is affordable.
    for (let i = 0; i < 8; i++) finishJumpRun(`more-${i}`, 2500);
    expect(getProfile().credits).toBe(274);
    expect(buyCosmetic('swamp').status).toBe('purchased');
    expect(buyCosmetic('swamp').status).toBe('already-owned');
    expect(getProfile().credits).toBe(24);
    expect(getProfile().equipped.paint).toBe(DEFAULT_LOOK.paint);
  });
});
