/**
 * Croc Teeth: pure game state, deterministic given a random source. No timers and no React here:
 * the screen owns the timing (the CPU's pause, the chomp animation) and calls these transitions.
 *
 *  - Avoid the Bite (solo): press safe teeth to grow a streak. Clearing all eleven safe teeth opens a
 *    fresh mouth with a new sore tooth; the streak keeps counting. One bite ends the run.
 *  - Player vs CPU and Player v Player: two sides press one tooth each, in turn. Whoever presses the
 *    sore tooth loses the round. Best of three; the loser of a round goes first in the next.
 */
import { TOOTH_COUNT } from './art.ts';

export type Mode = 'solo' | 'cpu' | 'pvp';
/** Whose turn: 0 is the player (solo, vs CPU) or Player 1; 1 is the CPU or Player 2. */
export type Side = 0 | 1;

export const ROUNDS_TO_WIN = 2;

export type TeethGame = {
  /** Stable id for this run or match: the reward transaction id. */
  id: string;
  mode: Mode;
  /** The one tooth that bites (hidden from the players). */
  sore: number;
  pressed: boolean[];
  turn: Side;
  /** Solo: safe teeth pressed in this run, across mouths. */
  streak: number;
  /** Solo: mouths opened in this run (1 for the first). */
  mouth: number;
  /** Matches: round wins for each side. */
  score: [number, number];
  round: number;
  /** Who pressed the sore tooth and which tooth it was, once someone has. */
  bitten: { side: Side; tooth: number } | null;
  /**
   * play: waiting for a press. round-over: a match round ended (call nextRound). over: the run or the
   * match is finished.
   */
  status: 'play' | 'round-over' | 'over';
  /** Matches: the side that won, once the match is over. */
  winner: Side | null;
};

export type PressResult = 'ignored' | 'safe' | 'fresh-mouth' | 'bite';

const other = (s: Side): Side => (s === 0 ? 1 : 0);
const pickSore = (rnd: () => number) => Math.min(TOOTH_COUNT - 1, Math.floor(rnd() * TOOTH_COUNT));
const freshTeeth = () => Array<boolean>(TOOTH_COUNT).fill(false);

export function newGame(mode: Mode, id: string, rnd: () => number = Math.random): TeethGame {
  return {
    id,
    mode,
    sore: pickSore(rnd),
    pressed: freshTeeth(),
    turn: 0,
    streak: 0,
    mouth: 1,
    score: [0, 0],
    round: 1,
    bitten: null,
    status: 'play',
    winner: null,
  };
}

/** Teeth that haven't been pressed yet (the sore one included). */
export function teethLeft(g: TeethGame): number {
  return g.pressed.filter((p) => !p).length;
}

/** The side whose turn it is presses tooth `i`. */
export function press(g: TeethGame, i: number, rnd: () => number = Math.random): { state: TeethGame; result: PressResult } {
  if (g.status !== 'play' || !Number.isInteger(i) || i < 0 || i >= TOOTH_COUNT || g.pressed[i]) return { state: g, result: 'ignored' };
  const pressed = g.pressed.slice();
  pressed[i] = true;

  if (i === g.sore) {
    const bitten = { side: g.turn, tooth: i };
    if (g.mode === 'solo') return { state: { ...g, pressed, bitten, status: 'over' }, result: 'bite' };
    const score: [number, number] = [g.score[0], g.score[1]];
    const won = other(g.turn);
    score[won] += 1;
    const over = score[won] >= ROUNDS_TO_WIN;
    return { state: { ...g, pressed, bitten, score, status: over ? 'over' : 'round-over', winner: over ? won : null }, result: 'bite' };
  }

  if (g.mode === 'solo') {
    const streak = g.streak + 1;
    // Every safe tooth pressed: a fresh mouth with a new sore tooth.
    if (pressed.every((p, k) => p || k === g.sore)) return { state: { ...g, streak, mouth: g.mouth + 1, sore: pickSore(rnd), pressed: freshTeeth() }, result: 'fresh-mouth' };
    return { state: { ...g, streak, pressed }, result: 'safe' };
  }
  return { state: { ...g, pressed, turn: other(g.turn) }, result: 'safe' };
}

/** Start the next round of a match: a fresh mouth, and the side that was bitten goes first. */
export function nextRound(g: TeethGame, rnd: () => number = Math.random): TeethGame {
  if (g.status !== 'round-over' || !g.bitten) return g;
  return { ...g, sore: pickSore(rnd), pressed: freshTeeth(), turn: g.bitten.side, round: g.round + 1, bitten: null, status: 'play' };
}

/** The CPU doesn't know which tooth is sore: it picks at random among the teeth left. */
export function cpuPick(g: TeethGame, rnd: () => number = Math.random): number {
  const left = g.pressed.flatMap((p, i) => (p ? [] : [i]));
  return left[Math.min(left.length - 1, Math.floor(rnd() * left.length))] ?? -1;
}
