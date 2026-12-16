/**
 * Wasted Memory Files: pure, deterministic-given-a-RNG game state. No timers and no React here:
 * the screen owns the timers (keyed by caseId) and calls these transitions.
 */

export const EVIDENCE_POOL = ['skeeter', 'car', 'shades', 'donut', 'palm', 'orange', 'cone', 'siren', 'flamingo', 'umbrella', 'duck', 'cowboy'] as const;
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
};

export const PAIRS = 6;
export const CARDS = PAIRS * 2;

export type MemoryCase = {
  /** Stable id for this case: the reward transaction id. */
  caseId: string;
  caseNo: number;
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

/** Six random exhibits from the pool of twelve, each twice, shuffled. */
export function newCase(caseId: string, rnd: () => number = Math.random): MemoryCase {
  const six = shuffle(EVIDENCE_POOL, rnd).slice(0, PAIRS);
  return {
    caseId,
    caseNo: 1000 + Math.floor(rnd() * 9000),
    deck: shuffle([...six, ...six], rnd),
    up: Array<boolean>(CARDS).fill(false),
    matched: Array<boolean>(CARDS).fill(false),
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
