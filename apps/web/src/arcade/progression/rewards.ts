/**
 * W Credits reward rules. Pure functions: no storage, no clock.
 *
 *  Daily Drive  : 20 W for completing + 10 W per correct answer + 20 W for a perfect score (max 90 W),
 *                 once per daily challenge, first eligible completion only.
 *  Gator Jump   : 1 W per completed 100 m, max 25 W per run.
 *  Memory Files : 10 W in ≤ 8 moves, 7 W in 9–12, 5 W in 13+ (completed cases only).
 */

export const DAILY_COMPLETION_W = 20;
export const DAILY_PER_CORRECT_W = 10;
export const DAILY_PERFECT_W = 20;
/** The Daily Drive is always five headlines (one per checkpoint). */
export const DAILY_QUESTIONS = 5;
export const DAILY_MAX_W = DAILY_COMPLETION_W + DAILY_PER_CORRECT_W * DAILY_QUESTIONS + DAILY_PERFECT_W;

export const JUMP_METERS_PER_W = 100;
export const JUMP_MAX_W = 25;

export const MEMORY_TIERS = [
  { maxMoves: 8, reward: 10, label: '≤ 8 moves' },
  { maxMoves: 12, reward: 7, label: '9–12 moves' },
  { maxMoves: Infinity, reward: 5, label: '13+ moves' },
] as const;
export const MEMORY_MAX_W = 10;
/** Six pairs can't be matched in fewer than six moves. */
export const MEMORY_MIN_MOVES = 6;

export type DailyBreakdown = { completion: number; correct: number; perfect: number; total: number };

const isWhole = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n);

/** Reward for a completed Daily Drive, or null for an invalid score. */
export function dailyDriveReward(score: number, total: number = DAILY_QUESTIONS): DailyBreakdown | null {
  if (!isWhole(score) || !isWhole(total) || total !== DAILY_QUESTIONS || score < 0 || score > total) return null;
  const completion = DAILY_COMPLETION_W;
  const correct = DAILY_PER_CORRECT_W * score;
  const perfect = score === total ? DAILY_PERFECT_W : 0;
  return { completion, correct, perfect, total: completion + correct + perfect };
}

/** Whole meters reached; invalid or negative input counts as 0. */
export function wholeMeters(distanceMeters: number): number {
  return Number.isFinite(distanceMeters) && distanceMeters > 0 ? Math.floor(distanceMeters) : 0;
}

export function gatorJumpReward(distanceMeters: number): number {
  return Math.min(JUMP_MAX_W, Math.floor(wholeMeters(distanceMeters) / JUMP_METERS_PER_W));
}

/** Reward for a completed case, or 0 for an impossible move count. */
export function memoryReward(moves: number): number {
  if (!isWhole(moves) || moves < MEMORY_MIN_MOVES) return 0;
  return MEMORY_TIERS.find((t) => moves <= t.maxMoves)!.reward;
}
