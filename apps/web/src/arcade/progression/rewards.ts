/**
 * W Credits reward rules. Pure functions: no storage, no clock.
 *
 *  Daily Drive  : 20 W for completing + 10 W per correct answer + 20 W for a perfect score (max 90 W),
 *                 once per daily challenge, first eligible completion only.
 *  Croc Hop   : 1 W per completed 100 m, max 25 W per run.
 *  Memory Files : by level, completed cases only.
 *                 Easy (4×3, 6 pairs)    : 10 W in ≤ 8 moves, 7 W in 9–12, 5 W in 13+.
 *                 Medium (5×5, 12 pairs) : 25 W in ≤ 18 moves, 18 W in 19–26, 12 W in 27+.
 *                 Hard (6×6, 18 pairs)   : 40 W in ≤ 27 moves, 30 W in 28–38, 20 W in 39+.
 *  Croc Teeth   : Avoid the Bite pays 1 W per safe tooth, max 15 W per run; winning a match against
 *                 the CPU pays 10 W; Player v Player pays nothing (one person could play both sides).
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
/** Six pairs can't be matched in fewer than six moves. */
export const MEMORY_MIN_MOVES = 6;

export const MEMORY_LEVELS = ['easy', 'medium', 'hard'] as const;
export type MemoryLevel = (typeof MEMORY_LEVELS)[number];
/** Pairs on the board; also the fewest moves a case can take. */
export const MEMORY_PAIRS: Record<MemoryLevel, number> = { easy: 6, medium: 12, hard: 18 };
export const MEMORY_LEVEL_TIERS: Record<MemoryLevel, readonly { maxMoves: number; reward: number; label: string }[]> = {
  easy: MEMORY_TIERS,
  medium: [
    { maxMoves: 18, reward: 25, label: '≤ 18 moves' },
    { maxMoves: 26, reward: 18, label: '19–26 moves' },
    { maxMoves: Infinity, reward: 12, label: '27+ moves' },
  ],
  hard: [
    { maxMoves: 27, reward: 40, label: '≤ 27 moves' },
    { maxMoves: 38, reward: 30, label: '28–38 moves' },
    { maxMoves: Infinity, reward: 20, label: '39+ moves' },
  ],
};
/** Top reward for one case, at any level. */
export const MEMORY_MAX_W = 40;

export const TEETH_SAFE_W = 1;
export const TEETH_MAX_W = 15;
export const TEETH_CPU_WIN_W = 10;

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

export function crocHopReward(distanceMeters: number): number {
  return Math.min(JUMP_MAX_W, Math.floor(wholeMeters(distanceMeters) / JUMP_METERS_PER_W));
}

/** Avoid the Bite: whole safe teeth pressed; invalid or negative input counts as 0. */
export function teethRunReward(safeTeeth: number): number {
  const safe = Number.isFinite(safeTeeth) && safeTeeth > 0 ? Math.floor(safeTeeth) : 0;
  return Math.min(TEETH_MAX_W, safe * TEETH_SAFE_W);
}

/** Reward for a completed case at `level`, or 0 for an impossible move count or an unknown level. */
export function memoryReward(moves: number, level: MemoryLevel = 'easy'): number {
  const tiers = MEMORY_LEVEL_TIERS[level];
  if (!tiers || !isWhole(moves) || moves < MEMORY_PAIRS[level]) return 0;
  return tiers.find((t) => moves <= t.maxMoves)!.reward;
}
