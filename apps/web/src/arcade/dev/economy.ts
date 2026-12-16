/**
 * Debug transactions for the dev panel: move W Credits and inventory around to test the garage and
 * the reward paths by hand. Development builds only (imported by the dev panel, which boot.ts loads
 * under `import.meta.env.DEV`), so none of this ships.
 *
 * Every change goes through the same commit() as real play: one localStorage write, `rev` bumped,
 * other tabs notified, and the wallet guard (whole number, never negative) still applies.
 */
import { CATALOG, DEFAULT_LOOK, FREE_ITEM_IDS, PAID_ITEMS, REMOVABLE_SLOTS, type CosmeticItem, type Look } from '../progression/catalog.ts';
import { claimDailyDrive, type DailyOutcome, type Tx } from '../progression/ledger.ts';
import { defaultProfile, type PlayerProfile } from '../progression/profile.ts';
import { commit } from '../progression/store.ts';

/** Keeps debug balances well inside Number.MAX_SAFE_INTEGER. */
export const DEV_MAX_CREDITS = 1_000_000_000;

const clampCredits = (n: number) => Math.min(DEV_MAX_CREDITS, Math.max(0, Math.trunc(Number.isFinite(n) ? n : 0)));

/** Add (or with a negative amount, take) credits. Grants count towards `earnedTotal`, like real rewards. */
export function devAdjustCredits(p: PlayerProfile, amount: number): Tx<{ credits: number }> {
  const credits = clampCredits(p.credits + amount);
  const delta = credits - p.credits;
  if (delta === 0) return { profile: p, outcome: { credits } };
  return { profile: { ...p, credits, earnedTotal: p.earnedTotal + Math.max(0, delta) }, outcome: { credits } };
}

/** Set the balance exactly; earned and spent totals are left alone. */
export function devSetCredits(p: PlayerProfile, value: number): Tx<{ credits: number }> {
  const credits = clampCredits(value);
  if (credits === p.credits) return { profile: p, outcome: { credits } };
  return { profile: { ...p, credits }, outcome: { credits } };
}

/** The cheapest paid item the player doesn't own yet. */
export function nextLockedItem(p: PlayerProfile): CosmeticItem | undefined {
  return [...PAID_ITEMS].filter((i) => !p.owned.includes(i.id)).sort((a, b) => a.price - b.price)[0];
}

/** What every locked item costs together. */
export function lockedTotal(p: PlayerProfile): number {
  return PAID_ITEMS.filter((i) => !p.owned.includes(i.id)).reduce((sum, i) => sum + i.price, 0);
}

/** Own every cosmetic without paying (equipped look unchanged). */
export function devUnlockAll(p: PlayerProfile): Tx<{ owned: number }> {
  if (CATALOG.every((i) => p.owned.includes(i.id))) return { profile: p, outcome: { owned: p.owned.length } };
  const owned = CATALOG.map((i) => i.id);
  return { profile: { ...p, owned }, outcome: { owned: owned.length } };
}

/** Back to the free starter items only; anything equipped that is no longer owned goes back to the default. */
export function devLockPaid(p: PlayerProfile): Tx<{ owned: number }> {
  const owned = [...FREE_ITEM_IDS];
  const free = new Set<string>(owned);
  const equipped: Look = { ...p.equipped };
  if (!free.has(equipped.model)) equipped.model = DEFAULT_LOOK.model;
  if (!free.has(equipped.paint)) equipped.paint = DEFAULT_LOOK.paint;
  if (!free.has(equipped.skin)) equipped.skin = DEFAULT_LOOK.skin;
  for (const slot of REMOVABLE_SLOTS) {
    const id = equipped[slot];
    if (id !== 'none' && !free.has(id)) (equipped as Record<string, string>)[slot] = DEFAULT_LOOK[slot];
  }
  return { profile: { ...p, owned, equipped }, outcome: { owned: owned.length } };
}

/** Equip the starter look (every item in it is always owned). */
export function devResetLook(p: PlayerProfile): Tx<null> {
  return { profile: { ...p, equipped: { ...DEFAULT_LOOK } }, outcome: null };
}

/** Forget every Daily Drive claim so the once-per-day payout can be earned again. */
export function devClearDailyClaims(p: PlayerProfile): Tx<{ cleared: number }> {
  const cleared = Object.keys(p.daily).length;
  if (cleared === 0) return { profile: p, outcome: { cleared } };
  return { profile: { ...p, daily: {} }, outcome: { cleared } };
}

/** A brand-new player: 0 W, starter items, no claims or bests. */
export function devResetProfile(_p: PlayerProfile): Tx<null> {
  return { profile: defaultProfile(), outcome: null };
}

// ---------------------------------------------------------------- committed actions

export const addCredits = (amount: number) => commit((p) => devAdjustCredits(p, amount));
export const setCredits = (value: number) => commit((p) => devSetCredits(p, value));
export const unlockAll = () => commit(devUnlockAll);
export const lockPaid = () => commit(devLockPaid);
export const resetLook = () => commit(devResetLook);
export const clearDailyClaims = () => commit(devClearDailyClaims);
export const resetProfile = () => commit(devResetProfile);

/** Pay today's Daily Drive reward for `score` through the real claim rules (once per date). */
export function claimDailyForScore(date: string, score: number, total = 5): DailyOutcome {
  return commit((p) => claimDailyDrive(p, { date, challengeId: date, number: 0, score, total, mode: 'daily' }, new Date()));
}
