/**
 * Wasted Memory Files: pure, deterministic-given-a-RNG game state. No timers and no React here:
 * the screen owns the timers (keyed by caseId) and calls these transitions.
 *
 * Three levels: Easy is a 4×3 board (6 pairs), Medium 5×5 (12 pairs around a fixed case-file tile in
 * the centre, since 25 is odd) and Hard 6×6 (18 pairs, every exhibit in the pool).
 */
import { MEMORY_PAIRS, type MemoryLevel } from '../progression/rewards.ts';

export const EVIDENCE_POOL = [
  'skeeter', 'car', 'shades', 'donut', 'palm', 'orange', 'cone', 'siren', 'flamingo', 'umbrella', 'duck', 'cowboy',
  'shell', 'surfboard', 'sunscreen', 'cash', 'icecream', 'crab',
] as const;
export type EvidenceId = (typeof EVIDENCE_POOL)[number];

export const EVIDENCE_NAME: Record<EvidenceId, string> = {
  skeeter: 'Skeeter',
  car: 'Convertible',
  shades: 'Sunglasses',
  donut: 'Donut',
  palm: 'Palm tree',
  orange: 'Orange',
  cone: 'Traffic cone',
  siren: 'Police siren',
  flamingo: 'Flamingo',
  umbrella: 'Beach umbrella',
  duck: 'Rubber duck',
  cowboy: 'Cowboy hat',
  shell: 'Seashell',
  surfboard: 'Surfboard',
  sunscreen: 'Sunscreen',
  cash: 'Bag of cash',
  icecream: 'Ice cream',
  crab: 'Crab',
};

/** Easy: the original board. */
export const PAIRS = MEMORY_PAIRS.easy;
export const CARDS = PAIRS * 2;

export const LEVEL_COLS: Record<MemoryLevel, number> = { easy: 4, medium: 5, hard: 6 };
/** Medium's 5×5 board has one fixed, unflippable tile in the centre. */
export const CENTER_TILE: Record<MemoryLevel, number | null> = { easy: null, medium: 12, hard: null };

export type MemoryCase = {
  /** Stable id for this case: the reward transaction id. */
  caseId: string;
  caseNo: number;
  level: MemoryLevel;
  deck: EvidenceId[];
  up: boolean[];
  matched: boolean[];
  /** The first card of the current pair, or -1. */
  first: number;
  /** A mismatched pair still face up; input is locked until it's resolved. */
  pending: [number, number] | null;
  moves: number;
  completed: boolean;
};

export type FlipResult = 'ignored' | 'first' | 'match' | 'mismatch' | 'complete';

export function shuffle<T>(items: readonly T[], rnd: () => number): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** A level's worth of random exhibits from the pool, each twice, shuffled. The deck holds cards only (no centre tile). */
export function newCase(caseId: string, rnd: () => number = Math.random, level: MemoryLevel = 'easy'): MemoryCase {
  const pairs = MEMORY_PAIRS[level];
  const picked = shuffle(EVIDENCE_POOL, rnd).slice(0, pairs);
  return {
    caseId,
    caseNo: 1000 + Math.floor(rnd() * 9000),
    level,
    deck: shuffle([...picked, ...picked], rnd),
    up: Array<boolean>(pairs * 2).fill(false),
    matched: Array<boolean>(pairs * 2).fill(false),
    first: -1,
    pending: null,
    moves: 0,
    completed: false,
  };
}

/** Turn card `i` face up. Ignored while a mismatch is showing, for face-up / matched cards and after completion. */
export function flip(s: MemoryCase, i: number): { state: MemoryCase; result: FlipResult } {
  if (s.completed || s.pending || i < 0 || i >= s.deck.length || s.up[i] || s.matched[i]) return { state: s, result: 'ignored' };
  const up = s.up.slice();
  up[i] = true;
  if (s.first < 0) return { state: { ...s, up, first: i }, result: 'first' };
  const a = s.first;
  const moves = s.moves + 1;
  if (s.deck[a] === s.deck[i]) {
    const matched = s.matched.slice();
    matched[a] = matched[i] = true;
    const completed = matched.every(Boolean);
    return { state: { ...s, up, matched, first: -1, moves, completed }, result: completed ? 'complete' : 'match' };
  }
  return { state: { ...s, up, first: -1, moves, pending: [a, i] }, result: 'mismatch' };
}

/** Turn a mismatched pair face down again and unlock input. */
export function resolveMismatch(s: MemoryCase): MemoryCase {
  if (!s.pending) return s;
  const up = s.up.slice();
  for (const k of s.pending) up[k] = false;
  return { ...s, up, pending: null };
}
