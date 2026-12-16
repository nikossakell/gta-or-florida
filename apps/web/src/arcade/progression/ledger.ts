/**
 * Wallet transactions. Every function is pure: (profile, input) → { profile, outcome }.
 * A function that changes nothing returns the SAME profile object, which the store treats as "no write".
 *
 * Invariants:
 *  - credits never go negative;
 *  - a Daily Drive reward is keyed by its challenge date, a mini-game reward by its run id,
 *    so replaying the same completion (double clicks, Strict Mode, remounts, refreshes) grants nothing;
 *  - purchases check ownership, the catalog price and the balance;
 *  - only owned cosmetics can be equipped; equipping is free; removing keeps ownership.
 */
import { isRemovableSlot, itemOf, type CosmeticId, type CosmeticItem, type RemovableSlot } from './catalog.ts';
import { RECENT_RUNS_LIMIT, type DailyClaim, type PlayerProfile } from './profile.ts';
import { dailyDriveReward, crocHopReward, memoryReward, type MemoryLevel, TEETH_CPU_WIN_W, teethRunReward, wholeMeters, type DailyBreakdown } from './rewards.ts';

export type Tx<T> = { profile: PlayerProfile; outcome: T };

const unchanged = <T>(profile: PlayerProfile, outcome: T): Tx<T> => ({ profile, outcome });

function credit(p: PlayerProfile, amount: number): Pick<PlayerProfile, 'credits' | 'earnedTotal'> {
  return { credits: p.credits + amount, earnedTotal: p.earnedTotal + amount };
}

// ---------------------------------------------------------------- Daily Drive

export type DailyCompletion = {
  date: string;
  challengeId: string;
  number: number;
  score: number;
  total: number;
  /** Only today's scored daily round ('daily') is eligible; archive rounds and replays never are. */
  mode: 'daily' | 'archive' | 'practice';
};

export type DailyOutcome =
  | { status: 'granted'; claim: DailyClaim }
  | { status: 'already-claimed'; claim: DailyClaim }
  | { status: 'ineligible'; reason: 'not-daily' | 'invalid-score' };

export function claimDailyDrive(p: PlayerProfile, c: DailyCompletion, now: Date): Tx<DailyOutcome> {
  if (c.mode !== 'daily') return unchanged(p, { status: 'ineligible', reason: 'not-daily' });
  const existing = p.daily[c.date];
  if (existing) return unchanged(p, { status: 'already-claimed', claim: existing });
  const r: DailyBreakdown | null = dailyDriveReward(c.score, c.total);
  if (!r) return unchanged(p, { status: 'ineligible', reason: 'invalid-score' });
  const claim: DailyClaim = {
    date: c.date,
    challengeId: c.challengeId,
    number: c.number,
    score: c.score,
    total: c.total,
    completion: r.completion,
    correct: r.correct,
    perfect: r.perfect,
    amount: r.total,
    claimedAt: now.toISOString(),
  };
  return { profile: { ...p, ...credit(p, r.total), daily: { ...p.daily, [c.date]: claim } }, outcome: { status: 'granted', claim } };
}

// ---------------------------------------------------------------- mini-games

export type RunOutcome =
  | { status: 'granted'; amount: number; personalBest: boolean; best: number }
  | { status: 'duplicate' }
  | { status: 'invalid' };

const validRunId = (id: unknown): id is string => typeof id === 'string' && id.length > 0 && id.length <= 100;

function rememberRun(p: PlayerProfile, runId: string): string[] {
  return [...p.recentRuns, runId].slice(-RECENT_RUNS_LIMIT);
}

/** A finished Croc Hop run (the player crashed). Unfinished runs are never submitted. */
export function claimJumpRun(p: PlayerProfile, run: { runId: string; meters: number }): Tx<RunOutcome> {
  if (!validRunId(run.runId)) return unchanged(p, { status: 'invalid' });
  if (p.recentRuns.includes(run.runId)) return unchanged(p, { status: 'duplicate' });
  const meters = wholeMeters(run.meters);
  const amount = crocHopReward(meters);
  const personalBest = meters > p.jump.best;
  const best = Math.max(p.jump.best, meters);
  return {
    profile: { ...p, ...credit(p, amount), jump: { best, runs: p.jump.runs + 1 }, recentRuns: rememberRun(p, run.runId) },
    outcome: { status: 'granted', amount, personalBest, best },
  };
}

const MEMORY_BEST_KEY = { easy: 'best', medium: 'bestMedium', hard: 'bestHard' } as const;

/** A completed Memory Files case at `level` (Easy when omitted). Each level keeps its own best. */
export function claimMemoryCase(p: PlayerProfile, run: { runId: string; moves: number; level?: MemoryLevel }): Tx<RunOutcome> {
  const level = run.level ?? 'easy';
  if (!validRunId(run.runId)) return unchanged(p, { status: 'invalid' });
  if (p.recentRuns.includes(run.runId)) return unchanged(p, { status: 'duplicate' });
  const amount = memoryReward(run.moves, level);
  if (amount === 0) return unchanged(p, { status: 'invalid' });
  const key = MEMORY_BEST_KEY[level];
  const prev = p.memory[key];
  const personalBest = prev === null || run.moves < prev;
  const best = personalBest ? run.moves : prev;
  return {
    profile: { ...p, ...credit(p, amount), memory: { ...p.memory, [key]: best, cases: p.memory.cases + 1 }, recentRuns: rememberRun(p, run.runId) },
    outcome: { status: 'granted', amount, personalBest, best },
  };
}

/** A finished Avoid the Bite run (the player got bitten). Unfinished runs are never submitted. */
export function claimTeethRun(p: PlayerProfile, run: { runId: string; safeTeeth: number }): Tx<RunOutcome> {
  if (!validRunId(run.runId)) return unchanged(p, { status: 'invalid' });
  if (p.recentRuns.includes(run.runId)) return unchanged(p, { status: 'duplicate' });
  const safe = Number.isFinite(run.safeTeeth) && run.safeTeeth > 0 ? Math.floor(run.safeTeeth) : 0;
  const amount = teethRunReward(safe);
  const personalBest = safe > p.teeth.best;
  const best = Math.max(p.teeth.best, safe);
  return {
    profile: { ...p, ...credit(p, amount), teeth: { ...p.teeth, best, runs: p.teeth.runs + 1 }, recentRuns: rememberRun(p, run.runId) },
    outcome: { status: 'granted', amount, personalBest, best },
  };
}

/** A finished best-of-three match against the CPU. Only a win pays; `best` is the total of matches won. */
export function claimTeethMatch(p: PlayerProfile, match: { runId: string; won: boolean }): Tx<RunOutcome> {
  if (!validRunId(match.runId)) return unchanged(p, { status: 'invalid' });
  if (p.recentRuns.includes(match.runId)) return unchanged(p, { status: 'duplicate' });
  const won = match.won === true;
  const amount = won ? TEETH_CPU_WIN_W : 0;
  const cpuWins = p.teeth.cpuWins + (won ? 1 : 0);
  return {
    profile: { ...p, ...credit(p, amount), teeth: { ...p.teeth, cpuMatches: p.teeth.cpuMatches + 1, cpuWins }, recentRuns: rememberRun(p, match.runId) },
    outcome: { status: 'granted', amount, personalBest: false, best: cpuWins },
  };
}

// ---------------------------------------------------------------- garage

export type PurchaseOutcome =
  | { status: 'purchased'; item: CosmeticItem; balance: number }
  | { status: 'already-owned'; item: CosmeticItem }
  | { status: 'insufficient'; item: CosmeticItem; missing: number }
  | { status: 'unknown-item' };

export function purchase(p: PlayerProfile, id: string): Tx<PurchaseOutcome> {
  const item = itemOf(id);
  if (!item) return unchanged(p, { status: 'unknown-item' });
  if (p.owned.includes(item.id)) return unchanged(p, { status: 'already-owned', item });
  if (p.credits < item.price) return unchanged(p, { status: 'insufficient', item, missing: item.price - p.credits });
  const credits = p.credits - item.price;
  return {
    profile: { ...p, credits, spentTotal: p.spentTotal + item.price, owned: [...p.owned, item.id] },
    outcome: { status: 'purchased', item, balance: credits },
  };
}

export type EquipOutcome = { status: 'equipped' | 'already-equipped' | 'not-owned' | 'unknown-item' | 'removed' | 'not-removable' };

export function equip(p: PlayerProfile, id: CosmeticId | string): Tx<EquipOutcome> {
  const item = itemOf(id);
  if (!item) return unchanged(p, { status: 'unknown-item' });
  if (!p.owned.includes(item.id)) return unchanged(p, { status: 'not-owned' });
  if (p.equipped[item.slot] === item.id) return unchanged(p, { status: 'already-equipped' });
  return { profile: { ...p, equipped: { ...p.equipped, [item.slot]: item.id } }, outcome: { status: 'equipped' } };
}

/** Take off headwear, eyewear or the outfit. Ownership is kept. */
export function unequip(p: PlayerProfile, slot: RemovableSlot | string): Tx<EquipOutcome> {
  if (!isRemovableSlot(slot as RemovableSlot)) return unchanged(p, { status: 'not-removable' });
  const s = slot as RemovableSlot;
  if (p.equipped[s] === 'none') return unchanged(p, { status: 'already-equipped' });
  return { profile: { ...p, equipped: { ...p.equipped, [s]: 'none' } }, outcome: { status: 'removed' } };
}
