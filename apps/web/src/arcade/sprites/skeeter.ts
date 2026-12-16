/**
 * Skeeter the crocodile, 32×32, with cosmetic layers on the same body (ported from the arcade reference prototype).
 * Cosmetics are drawn as layers: skin is a palette swap applied at render time; headwear, eyewear and the
 * detective outfit are drawn here, in the same position for every state so they stay aligned in motion.
 * Pure: returns a palette-key grid, no DOM.
 */
import type { Look } from '../progression/catalog.ts';
import { FX, grid, outline, P, R, spark, type Grid } from './grid.ts';

export const SKEETER_STATES = ['idle', 'correct', 'wrong', 'streak', 'nervous', 'perfect', 'low', 'run', 'jump', 'fall', 'dead', 'duck'] as const;
export type SkeeterState = (typeof SKEETER_STATES)[number];

/** Layer options. `head` also accepts the fedora worn on the Memory Files case art (not a catalog item). */
export type SkeeterLayers = Pick<Look, 'skin' | 'eyes' | 'outfit'> & { head: Look['head'] | 'fedora' };

type Legs = 'stand' | 'runA' | 'runB' | 'tuck' | 'dangle';
type EyeOpts = { drop?: number; skew?: boolean; f?: number; shine?: boolean };

function gBody(g: Grid, t: boolean, legs: Legs) {
  R(g, 3, 25, 6, 3, 'g');
  R(g, 4, 27, 4, 1, 'd');
  R(g, 1, t ? 23 : 22, 2, 4, 'g');
  R(g, 8, 16, 10, 11, 'g');
  R(g, 8, 16, 2, 11, 'd');
  P(g, [[7, 18], [7, 21], [7, 24], [4, 24], [6, 24], [2, 21]], 'g');
  P(g, [[9, 17], [9, 20], [9, 23], [5, 26], [7, 26]], 'd');
  R(g, 11, 17, 6, 9, 'c');
  R(g, 11, 19, 6, 1, 's');
  R(g, 11, 22, 6, 1, 's');
  const L: Record<Legs, [number, number][]> = {
    stand: [[8, 27], [14, 27]],
    runA: [[6, 27], [16, 27]],
    runB: [[10, 27], [13, 27]],
    tuck: [[7, 25], [15, 25]],
    dangle: [[8, 28], [14, 28]],
  };
  for (const [x, y] of L[legs]) {
    R(g, x, y, 4, 2, 'g');
    P(g, [[x, y + 1], [x + 2, y + 1]], 'l');
  }
}

/** Croc Hop's crouch: belly to the road, legs scuttling, so the head sits 11 px lower than standing. */
function gDuckBody(g: Grid, t: boolean, detective: boolean) {
  R(g, 1, 25, 2, 2, 'g');
  R(g, 2, 24, 7, 3, 'g');
  R(g, 3, 26, 5, 1, 'd');
  R(g, 7, 21, 12, 6, 'g');
  R(g, 7, 21, 2, 6, 'd');
  P(g, [[4, 24], [6, 24], [9, 22], [9, 25]], 'd');
  R(g, 10, 24, 8, 2, 'c');
  R(g, 10, 25, 8, 1, 's');
  if (detective) {
    R(g, 7, 21, 11, 5, 'n');
    R(g, 7, 21, 2, 5, 'h');
    R(g, 7, 24, 11, 1, 'm');
  }
  for (const x of t ? [8, 15] : [10, 17]) {
    R(g, x, 27, 4, 2, 'g');
    P(g, [[x, 28], [x + 2, 28]], 'l');
  }
}

/** Croc head: a long, slim snout that tapers to a nostril knob, a thin lower jaw. */
function gHead(g: Grid, dy: number) {
  R(g, 8, 5 + dy, 9, 11, 'g');
  R(g, 9, 3 + dy, 6, 2, 'g');
  R(g, 17, 8 + dy, 6, 1, 'g');
  R(g, 17, 9 + dy, 13, 3, 'g');
  R(g, 18, 8 + dy, 4, 1, 'l');
  R(g, 23, 9 + dy, 5, 1, 'l');
  R(g, 27, 8 + dy, 2, 1, 'g');
  P(g, [[28, 8 + dy]], 'd');
  R(g, 16, 12 + dy, 13, 1, 'l');
  R(g, 16, 13 + dy, 9, 1, 'l');
  R(g, 15, 11 + dy, 2, 3, 'g');
  P(g, [[10, 13 + dy], [12, 14 + dy], [9, 11 + dy], [14, 4 + dy], [11, 3 + dy], [13, 3 + dy]], 'd');
}

/** Interlocking croc teeth on a closed mouth: upper ones over the lower jaw, lower ones (and the big fourth fang) over the upper. */
function teeth(g: Grid, dy: number, up: number[], down: number[]) {
  P(g, up.map((x) => [x, 12 + dy] as [number, number]), 'w');
  P(g, down.map((x) => [x, 10 + dy] as [number, number]), 'w');
  P(g, [[26, 9 + dy], [26, 10 + dy]], 'w');
}

function smirk(g: Grid, dy: number) {
  R(g, 17, 11 + dy, 12, 1, 'd');
  P(g, [[17, 10 + dy]], 'd');
  teeth(g, dy, [20, 24, 28], [22]);
}
function grin(g: Grid, dy: number) {
  R(g, 17, 11 + dy, 12, 1, 'd');
  P(g, [[17, 10 + dy], [16, 10 + dy]], 'd');
  teeth(g, dy, [18, 20, 22, 24, 28], [19, 21, 23]);
}
function frown(g: Grid, dy: number) {
  R(g, 18, 11 + dy, 11, 1, 'd');
  P(g, [[17, 12 + dy], [16, 13 + dy]], 'd');
  teeth(g, dy, [22, 28], []);
}
function openMouth(g: Grid, dy: number) {
  R(g, 16, 12 + dy, 13, 1, 'r');
  R(g, 16, 13 + dy, 12, 2, 'l');
  R(g, 17, 11 + dy, 12, 1, 'd');
  P(g, [[19, 12 + dy], [22, 12 + dy], [25, 12 + dy], [28, 12 + dy], [20, 13 + dy], [23, 13 + dy], [26, 13 + dy]], 'w');
  P(g, [[26, 9 + dy], [26, 10 + dy]], 'w');
}
function clench(g: Grid, dy: number) {
  R(g, 17, 11 + dy, 12, 1, 'd');
  P(g, [[19, 10 + dy], [23, 10 + dy]], 'd');
  for (let x = 18; x < 29; x++) P(g, [[x, 12 + dy]], x % 2 ? 'w' : 'd');
  P(g, [[26, 9 + dy], [26, 10 + dy]], 'w');
}

/** Signature Shades: Skeeter's own black shades. */
function signatureShades(g: Grid, dy: number, o: EyeOpts = {}) {
  const d = o.drop ?? 0;
  const k = o.skew ? 1 : 0;
  const f = o.f ?? 0;
  R(g, 9, 6 + dy + d, 4, 3, 'k');
  R(g, 14, 6 + dy + d + k, 4, 3, 'k');
  P(g, [[13, 7 + dy + d], [8, 7 + dy + d]], 'k');
  P(g, [[10 + f, 6 + dy + d], [11 + f, 7 + dy + d]], 'p');
  P(g, [[15 + f, 6 + dy + d + k], [16 + f, 7 + dy + d + k]], 't');
  if (o.shine) P(g, [[9, 8 + dy + d], [10, 7 + dy + d], [11, 6 + dy + d], [14, 8 + dy + d], [15, 7 + dy + d], [16, 6 + dy + d]], 'w');
}
function neonShades(g: Grid, dy: number, o: EyeOpts = {}) {
  const d = o.drop ?? 0;
  const k = o.skew ? 1 : 0;
  R(g, 8, 5 + dy + d, 10, 1, 'w');
  R(g, 9, 6 + dy + d, 4, 3, 'p');
  R(g, 14, 6 + dy + d + k, 4, 3, 't');
  P(g, [[13, 6 + dy + d], [8, 6 + dy + d], [8, 7 + dy + d]], 'w');
  P(g, [[10, 7 + dy + d], [15, 7 + dy + d + k]], 'w');
  if (o.shine) P(g, [[11, 6 + dy + d], [16, 6 + dy + d + k], [9, 8 + dy + d]], 'y');
}
function bareEyes(g: Grid, dy: number, o: EyeOpts = {}) {
  const k = o.skew ? 1 : 0;
  R(g, 10, 6 + dy, 2, 2, 'w');
  R(g, 15, 6 + dy + k, 2, 2, 'w');
  P(g, [[11, 7 + dy], [16, 7 + dy + k]], 'k');
  R(g, 10, 5 + dy, 2, 1, 'd');
  R(g, 15, 5 + dy, 2, 1, 'd');
}

function headwear(g: Grid, type: SkeeterLayers['head'], dy: number) {
  if (type === 'cap') {
    R(g, 9, 1 + dy, 7, 3, 't');
    R(g, 10, 0 + dy, 5, 1, 't');
    R(g, 15, 3 + dy, 6, 1, 't');
    P(g, [[12, 0 + dy]], 'w');
    P(g, [[12, 2 + dy]], 'p');
  } else if (type === 'cowboy') {
    R(g, 8, 0 + dy, 8, 4, 'h');
    P(g, [[11, 0 + dy], [12, 0 + dy]], '');
    R(g, 8, 3 + dy, 8, 1, 'p');
    R(g, 4, 4 + dy, 16, 1, 'h');
    P(g, [[4, 3 + dy], [19, 3 + dy]], 'h');
  } else if (type === 'fedora') {
    R(g, 8, 1 + dy, 8, 3, 'z');
    P(g, [[11, 1 + dy], [12, 1 + dy]], '');
    R(g, 8, 3 + dy, 8, 1, 'n');
    R(g, 6, 4 + dy, 13, 1, 'z');
  }
}

function coat(g: Grid) {
  R(g, 8, 16, 10, 10, 'n');
  R(g, 8, 16, 2, 10, 'h');
  P(g, [[12, 16], [13, 16], [14, 16], [13, 17]], 'c');
  R(g, 8, 21, 10, 1, 'm');
  P(g, [[13, 21]], 'y');
  P(g, [[15, 18], [15, 23]], 'm');
}
function magnifier(g: Grid) {
  P(g, [[19, 22], [20, 23]], 'm');
  P(g, [[21, 19], [22, 19], [20, 20], [23, 20], [20, 21], [23, 21], [21, 22], [22, 22]], 'e');
  R(g, 21, 20, 2, 2, 'b');
}

const armRest = (g: Grid) => {
  R(g, 16, 18, 3, 4, 'g');
  R(g, 17, 22, 2, 1, 'l');
};
const armThumb = (g: Grid) => {
  R(g, 17, 18, 4, 2, 'g');
  R(g, 21, 17, 3, 3, 'l');
  R(g, 22, 15, 2, 2, 'l');
};
const armFist = (g: Grid) => {
  R(g, 17, 18, 4, 2, 'g');
  R(g, 21, 16, 3, 3, 'l');
};
const armBackUp = (g: Grid) => {
  R(g, 6, 15, 2, 2, 'g');
  R(g, 4, 7, 2, 9, 'g');
  R(g, 3, 4, 4, 3, 'l');
};
const armScratch = (g: Grid) => {
  R(g, 6, 15, 2, 2, 'g');
  R(g, 5, 8, 2, 8, 'g');
  R(g, 6, 3, 4, 3, 'l');
};

/** Skeeter in `state`, animation frame 0 or 1, wearing `layers`. Palette keys; skin colours are swapped at render time. */
export function skeeterGrid(state: SkeeterState, frame: 0 | 1, layers: SkeeterLayers): Grid {
  let g = grid(32, 32);
  const t = frame === 1;
  let rest = false;
  const body = (legs: Legs, tt: boolean) => {
    gBody(g, tt, legs);
    if (layers.outfit === 'detective') coat(g);
  };
  const eyes = (dy: number, o: EyeOpts) => {
    if (layers.eyes === 'none') bareEyes(g, dy, o);
    else if (layers.eyes === 'shades') neonShades(g, dy, o);
    else signatureShades(g, dy, o);
  };
  const hat = (dy: number) => {
    if (layers.head !== 'none') headwear(g, layers.head, dy);
  };
  switch (state) {
    case 'idle':
      body('stand', t);
      gHead(g, t ? 1 : 0);
      smirk(g, t ? 1 : 0);
      eyes(t ? 1 : 0, { f: t ? 1 : 0 });
      hat(t ? 1 : 0);
      armRest(g);
      rest = true;
      break;
    case 'correct':
      body('stand', t);
      gHead(g, 0);
      grin(g, 0);
      eyes(0, { f: t ? 1 : 0 });
      hat(0);
      armThumb(g);
      break;
    case 'wrong':
      body('stand', false);
      gHead(g, 0);
      frown(g, 0);
      eyes(0, { skew: true });
      hat(0);
      armScratch(g);
      break;
    case 'streak':
      body('stand', t);
      gHead(g, 0);
      openMouth(g, 0);
      eyes(0, { shine: !t, f: t ? 1 : 0 });
      hat(0);
      armFist(g);
      armBackUp(g);
      break;
    case 'nervous':
      body('stand', false);
      gHead(g, 0);
      clench(g, 0);
      eyes(0, { f: t ? 1 : 0 });
      hat(0);
      armRest(g);
      rest = true;
      break;
    case 'perfect':
      body('stand', t);
      gHead(g, 0);
      openMouth(g, 0);
      eyes(0, { shine: true });
      hat(0);
      armFist(g);
      armBackUp(g);
      break;
    case 'low':
      body('stand', false);
      gHead(g, 1);
      frown(g, 1);
      if (layers.eyes !== 'none') eyes(1, { drop: 2 });
      P(g, [[10, 8], [11, 8], [15, 8], [16, 8]], 'w');
      P(g, [[10, 7], [11, 7], [15, 7], [16, 7]], 'd');
      P(g, [[11, 8], [16, 8]], 'k');
      hat(1);
      armRest(g);
      rest = true;
      break;
    case 'run':
      body(t ? 'runB' : 'runA', t);
      gHead(g, t ? 1 : 0);
      smirk(g, t ? 1 : 0);
      eyes(t ? 1 : 0, {});
      hat(t ? 1 : 0);
      if (t) R(g, 16, 18, 3, 3, 'g');
      else armRest(g);
      break;
    case 'jump':
      body('tuck', true);
      gHead(g, 0);
      grin(g, 0);
      eyes(0, { shine: true });
      hat(0);
      armBackUp(g);
      armFist(g);
      break;
    case 'fall':
      body('dangle', false);
      gHead(g, 0);
      openMouth(g, 0);
      eyes(0, {});
      hat(0);
      armBackUp(g);
      break;
    case 'duck':
      gDuckBody(g, t, layers.outfit === 'detective');
      gHead(g, 11);
      smirk(g, 11);
      eyes(11, {});
      hat(11);
      break;
    case 'dead':
      body('stand', false);
      gHead(g, 0);
      frown(g, 0);
      eyes(0, { skew: true });
      hat(0);
      armRest(g);
      rest = true;
      break;
  }
  if (rest && layers.outfit === 'detective') magnifier(g);
  g = outline(g);
  if (state === 'correct') FX(g, t ? spark(29, 15) : spark(28, 16), 'y');
  if (state === 'wrong') FX(g, ([[1, 0], [2, 0], [0, 1], [3, 1], [3, 2], [2, 3], [2, 5]] as const).map(([x, y]) => [x + 21, y + (t ? 0 : 1)] as [number, number]), 'y');
  if (state === 'streak') FX(g, [...spark(t ? 29 : 2, t ? 3 : 11), ...spark(t ? 2 : 29, t ? 12 : 2)], 'y');
  if (state === 'nervous') FX(g, t ? [[6, 5], [6, 6], [19, 5], [19, 6]] : [[6, 3], [6, 4], [19, 3], [20, 4]], 'b');
  if (state === 'perfect') {
    const A: [number, number, string][] = t
      ? [[2, 2, 'p'], [28, 3, 't'], [24, 1, 'y'], [1, 12, 'y'], [29, 17, 'p'], [5, 0, 't'], [30, 9, 'y']]
      : [[3, 1, 't'], [29, 2, 'y'], [23, 2, 'p'], [1, 10, 'p'], [29, 14, 't'], [6, 1, 'y'], [30, 6, 'p']];
    for (const [x, y, c] of A) FX(g, [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]], c);
  }
  if (state === 'low') {
    FX(g, [[19, 0], [20, 0], [21, 0], [22, 0], [23, 0], [18, 1], [19, 1], [20, 1], [21, 1], [22, 1], [23, 1], [24, 1]], 'e');
    FX(g, t ? [[20, 3], [23, 4]] : [[20, 4], [23, 3]], 'b');
  }
  if (state === 'dead') FX(g, [...spark(t ? 4 : 7, t ? 2 : 0), ...spark(t ? 22 : 20, t ? 1 : 3)], 'y');
  if (state === 'run' && !t) FX(g, [[2, 29], [3, 29], [1, 28]], 'e');
  if (layers.skin === 'golden') FX(g, t ? spark(28, 20) : spark(3, 16), 'D');
  return g;
}

/** The convertible, 30×15, two wheel frames. Paint swaps 'p'/'q'; the croc driver (long snout, one tooth) wears the skin swap. */
export function carGrid(frame: 0 | 1): Grid {
  const g = grid(30, 15);
  const f = frame === 1;
  R(g, 2, 8, 26, 3, 'p');
  R(g, 2, 11, 26, 1, 'q');
  R(g, 2, 6, 7, 2, 'p');
  R(g, 20, 7, 8, 1, 'p');
  R(g, 3, 9, 24, 1, 'c');
  P(g, [[27, 8]], 'y');
  P(g, [[2, 8]], 'r');
  R(g, 19, 4, 1, 3, 't');
  P(g, [[18, 3]], 't');
  R(g, 9, 5, 2, 3, 'c');
  R(g, 12, 2, 4, 5, 'g');
  R(g, 16, 4, 4, 1, 'g');
  R(g, 16, 5, 3, 1, 'l');
  P(g, [[19, 3]], 'g');
  P(g, [[18, 5]], 'w');
  R(g, 13, 3, 3, 1, 'k');
  P(g, [[15, 3]], 'p');
  for (const x of [4, 20]) {
    R(g, x, 11, 5, 4, 'k');
    P(g, [[x, 11], [x + 4, 11], [x, 14], [x + 4, 14]], '');
    R(g, x + 1, 12, 3, 2, 'e');
    P(g, [[x + 1 + (f ? 2 : 0), 12 + (f ? 1 : 0)]], 'w');
  }
  return outline(g);
}
