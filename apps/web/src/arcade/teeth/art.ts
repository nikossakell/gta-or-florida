/**
 * Croc Teeth pixel art: Skeeter face-on with his mouth wide open, drawn procedurally into a palette
 * grid (the approved design, 112 × 106 pixels). Pure: no DOM, so scenes are unit-testable; the screen
 * paints them into a canvas with drawGrid().
 *
 * Teeth are numbered 0–11 around the lower jaw: two up the left side (back, front), the left corner,
 * six along the front from left to right, the right corner, then two up the right side (front, back).
 */
import { grid, outline, P, R, type Grid } from '../sprites/grid.ts';

/** Colours used only by this art, layered over the shared PAL keys. */
export const TEETH_PAL: Readonly<Record<string, string>> = {
  M: '#5E1027', // throat
  N: '#A51F3C', // mouth
  Q: '#7A1530', // tongue groove
  T: '#E8485F', // tongue
  U: '#FF8A9A', // tongue light
  G: '#D9344F', // gums
  F: '#F5C9A0', // skin
  H: '#D99A6C', // skin shade
  E: '#D9D3EA', // robot
  J: '#6C6388', // robot shade
  D: '#2E4C1C', // deep olive
  L: '#D6E8A0', // gloss
  S: '#0B0819', // ground shadow
};

export const ART_W = 112;
export const ART_H = 106;
export const TOOTH_COUNT = 12;

export type ToothState = 'idle' | 'aim' | 'pressed' | 'sore';
export type HandKind = 'p1' | 'p2' | 'cpu' | 'bitten';

// ------------------------------------------------------------------ helpers

function stamp(dst: Grid, src: Grid, x: number, y: number): void {
  src.forEach((row, j) =>
    row.forEach((c, i) => {
      const r = dst[y + j];
      if (c && r && x + i >= 0 && x + i < r.length) r[x + i] = c;
    }),
  );
}
const from = (rows: readonly string[]): Grid => rows.map((r) => [...r].map((c) => (c === '.' ? '' : c)));
const recolor = (g: Grid, map: Readonly<Record<string, string>>): Grid => g.map((r) => r.map((c) => map[c] ?? c));
/** A 1px outline (in `edge`) around a sprite. */
function framed(inner: Grid, edge = 'o'): Grid {
  const g = grid(inner[0]!.length + 2, inner.length + 2);
  stamp(g, inner, 1, 1);
  return recolor(outline(g), { o: edge });
}
const inE = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) => ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1;
function fill(g: Grid, c: string, test: (x: number, y: number) => boolean): void {
  for (let y = 0; y < g.length; y++) for (let x = 0; x < g[0]!.length; x++) if (test(x, y)) g[y]![x] = c;
}
/** Paint `c` over cells already painted `on` (shading inside a shape). */
function shade(g: Grid, on: string, c: string, test: (x: number, y: number) => boolean): void {
  fill(g, c, (x, y) => g[y]![x] === on && test(x, y));
}

// ------------------------------------------------------------------ teeth

type Kind = 'front' | 'side';
const INNER: Record<Kind, Grid> = {
  front: from(['.wwww.', 'wwwwwc', 'wwwwwc', 'wwwwwc', 'wwwwcc', 'wwwccs', '.wccs.']),
  side: from(['.ww.', 'wwwc', 'wwwc', 'wwwc', 'wwcc', 'wwcs', '.cs.']),
};

export function toothArt(kind: Kind, state: ToothState): Grid {
  const inner = INNER[kind];
  if (state === 'pressed') return framed(inner.slice(0, 3).map((r, j) => (j === 2 ? r.map((c) => (c ? 's' : c)) : r)));
  if (state === 'aim') return framed(inner, 't');
  if (state === 'sore') {
    const c = inner.map((r) => r.slice());
    const m = Math.floor(inner[0]!.length / 2);
    c[1]![m] = 'r';
    c[2]![m - 1] = 'r';
    c[3]![m] = 'r';
    c[4]![m - 1] = 'r';
    return framed(c, 'r');
  }
  return framed(inner);
}
const UPPER = framed(from(['wwwwwcs', 'wwwwwcs', '.wwwcs.', '.wwwc..', '..wc...', '..w....']));

/** Each lower tooth: its shape and the top-left of its idle sprite. */
export const TEETH: readonly { kind: Kind; x: number; y: number }[] = [
  { kind: 'side', x: 17, y: 57 },
  { kind: 'side', x: 17, y: 67 },
  { kind: 'side', x: 23, y: 72 },
  ...[33, 42, 51, 61, 70, 79].map((cx, i) => ({ kind: 'front' as Kind, x: cx - 4, y: [76, 79, 80, 80, 79, 76][i]! })),
  { kind: 'side', x: 83, y: 72 },
  { kind: 'side', x: 89, y: 67 },
  { kind: 'side', x: 89, y: 57 },
];

function toothAt(i: number, state: ToothState) {
  const t = TEETH[i]!;
  const art = toothArt(t.kind, state);
  const full = INNER[t.kind].length + 2;
  return { art, x: t.x, y: t.y + (full - art.length) - (state === 'aim' ? 1 : 0) };
}

type Box = { x: number; y: number; w: number; h: number };
/** Tap targets for the left half (teeth 0–5), in art pixels: bigger than the sprites, never overlapping. */
const LEFT_BOXES: readonly Box[] = [
  { x: 15, y: 56, w: 8, h: 10 },
  { x: 15, y: 66, w: 7, h: 10 },
  { x: 22, y: 70, w: 7, h: 12 },
  { x: 29, y: 73, w: 9, h: 14 },
  { x: 38, y: 76, w: 9, h: 14 },
  { x: 47, y: 77, w: 9, h: 14 },
];
/** The right half mirrors the left: tooth 11 − i mirrors tooth i. */
const BOXES: readonly Box[] = [...LEFT_BOXES, ...[...LEFT_BOXES].reverse().map((b) => ({ ...b, x: ART_W - b.x - b.w }))];

/** The tap target around tooth `i`, in art pixels. */
export function toothBox(i: number): Box {
  return BOXES[i]!;
}

// ------------------------------------------------------------------ the croc

function lowerJaw(g: Grid, open: boolean): void {
  fill(g, 'g', (x, y) => y >= 42 && inE(x, y, 56, 62, 47, 37));
  R(g, 10, 42, 92, 20, 'g');
  shade(g, 'g', 'd', (x, y) => !inE(x, y, 54, 60, 44, 35));
  shade(g, 'g', 'l', (x, y) => y > 86 && inE(x, y, 56, 98, 26, 8)); // pale chin
  shade(g, 'g', 'L', (x, y) => x < 20 && y > 48 && y < 74 && !inE(x, y, 58, 62, 44, 36)); // gloss on the left cheek
  if (!open) return;
  fill(g, 'G', (x, y) => y >= 44 && inE(x, y, 56, 60, 40, 31));
  fill(g, 'N', (x, y) => y >= 44 && inE(x, y, 56, 60, 37, 28));
  fill(g, 'M', (x, y) => y >= 44 && inE(x, y, 56, 49, 34, 11));
  fill(g, 'T', (x, y) => inE(x, y, 56, 75, 21, 11));
  fill(g, 'U', (x, y) => inE(x, y, 49, 70, 8, 3));
  R(g, 56, 66, 1, 13, 'Q');
}

type Mood = 'cool' | 'shut';

/** An eye bump with a heavy brow. `side` is -1 for the left eye, 1 for the right (pupils glance inwards). */
function eye(g: Grid, cx: number, d: number, side: -1 | 1, mood: Mood): void {
  fill(g, 'g', (x, y) => inE(x, y, cx, 14 + d, 13, 12));
  shade(g, 'g', 'd', (x, y) => inE(x, y, cx, 14 + d, 13, 12) && !inE(x, y, cx - 1, 13 + d, 12, 11.5) && y > 10 + d && y < 20 + d);
  shade(g, 'g', 'L', (x, y) => inE(x, y, cx - 5, 5 + d, 4, 1.6));
  if (mood === 'shut') {
    const lid: [number, number][] = [];
    for (let k = -4; k <= 4; k++) lid.push([cx + k, 14 + d - (Math.abs(k) >= 3 ? 1 : 0)]);
    P(g, lid, 'o');
    P(g, side < 0 ? [[cx + 3, 11 + d], [cx + 4, 12 + d]] : [[cx - 3, 11 + d], [cx - 4, 12 + d]], 'o');
    return;
  }
  const px = cx + side * 2;
  fill(g, 'w', (x, y) => inE(x, y, cx, 15 + d, 9, 8));
  fill(g, 'B', (x, y) => inE(x, y, px, 16 + d, 5.5, 5.5));
  fill(g, 'y', (x, y) => inE(x, y, px - 1, 15 + d, 3.5, 3.5));
  fill(g, 'k', (x, y) => inE(x, y, px, 16 + d, 1.6, 3.6));
  P(g, [[px - 2, 13 + d], [px - 1, 13 + d]], 'w');
  // Skeeter's cool, half-closed lid
  fill(g, 'g', (x, y) => inE(x, y, cx, 15 + d, 9.5, 8.5) && y < 12 + d);
  R(g, cx - 8, 12 + d, 17, 1, 'o');
  fill(g, 'D', (x, y) => y < 11 + d && inE(x, y, cx, 15 + d, 11, 10.5) && !inE(x, y, cx, 16 + d, 10, 9.5));
}

function upperTeeth(g: Grid, d: number): void {
  for (let i = 0; i < 9; i++) {
    const x = 12 + i * 10;
    stamp(g, UPPER, x, 49 + d - Math.round(((x + 4 - 56) / 50) ** 2 * 3));
  }
}

/** Head, snout and upper teeth, dropped `d` pixels towards the lower jaw. */
function upperHalf(g: Grid, d: number, mood: Mood): void {
  fill(g, 'g', (x, y) => inE(x, y, 56, 31 + d, 38, 19));
  fill(g, 'g', (x, y) => inE(x, y, 56, 36 + d, 51, 15));
  R(g, 7, 38 + d, 98, 11, 'g');
  P(g, [[7, 48 + d], [104, 48 + d]], '');
  shade(g, 'g', 'l', (x, y) => x < 50 && y < 34 + d && inE(x, y, 56, 36 + d, 51, 15) && !inE(x, y, 57, 38 + d, 50, 14));
  shade(g, 'g', 'L', (x, y) => x > 14 && x < 30 && y < 31 + d && inE(x, y, 56, 36 + d, 51, 15) && !inE(x, y, 57, 37 + d, 51, 14.5));
  shade(g, 'g', 'd', (x, y) => y > 43 + d || (y > 26 + d && x > 56 && !inE(x, y, 53, 35 + d, 50, 14.5)));
  R(g, 9, 48 + d, 94, 1, 'D');
  for (const nx of [40, 72]) {
    fill(g, 'D', (x, y) => inE(x, y, nx, 33 + d, 8, 5.5));
    fill(g, 'o', (x, y) => inE(x, y, nx, 33.5 + d, 6, 4));
    shade(g, 'D', 'l', (x, y) => y < 30 + d);
  }
  P(g, [[24, 40 + d], [30, 44 + d], [88, 40 + d], [82, 44 + d], [56, 42 + d], [50, 26 + d], [62, 26 + d]], 'd');
  eye(g, 38, d, -1, mood);
  eye(g, 74, d, 1, mood);
  upperTeeth(g, d);
}

function shadow(g: Grid): void {
  fill(g, 'S', (x, y) => !g[y]![x] && inE(x, y, 56, 102, 50, 4));
}

// ------------------------------------------------------------------ hands (pointing down at a tooth)

const HAND_UP = [
  '....FFF......',
  '...FFcFH.....',
  '...FFFFH.....',
  '...FFFFH.....',
  '...FFFFH.....',
  '...FFFFHFFH..',
  '...FFFFHFFHFH',
  '.FFFFFFHFFHFH',
  'FFFFFFFFFFFFH',
  'FFFFFFFFFFFFH',
  'HFFFFFFFFFFFH',
  '.FFFFFFFFFFFH',
  '.HFFFFFFFFFH.',
  '..HFFFFFFFH..',
  '...CCCCCCC...',
  '...CCCCCCC...',
  '...KKKKKKK...',
];
const HAND_TIP_X = 6;
const HAND_H = HAND_UP.length + 2;
const hand = (cuff: string, dark: string, map: Record<string, string> = {}) => framed(recolor(from([...HAND_UP].reverse()), { C: cuff, K: dark, ...map }));

export const HANDS: Readonly<Record<HandKind, Grid>> = {
  p1: hand('p', 'q'),
  p2: hand('t', 'u'),
  cpu: (() => {
    const g = hand('y', 'A', { F: 'E', H: 'J', c: 't' });
    P(g, [[3, 7], [10, 7], [6, 12]], 'J');
    P(g, [[5, 5], [8, 5]], 't');
    return g;
  })(),
  bitten: (() => {
    const g = hand('p', 'q');
    R(g, 4, 12, 4, 2, 'w');
    P(g, [[5, 12], [6, 13]], 's');
    P(g, [[7, 16], [6, 17]], 'r');
    P(g, [[1, 13], [11, 12], [12, 15], [2, 16]], 'y');
    return g;
  })(),
};

/** A hand after the bite: a plaster on the fingertip, a red tip and stars (for the results card). */
export function bittenHandGrid(kind: Exclude<HandKind, 'bitten'>): Grid {
  const g = HANDS[kind].map((r) => r.slice());
  R(g, 4, 12, 4, 2, 'w');
  P(g, [[5, 12], [6, 13]], 's');
  P(g, [[7, 16], [6, 17]], 'r');
  P(g, [[1, 13], [11, 12], [12, 15], [2, 16]], 'y');
  return g;
}

// ------------------------------------------------------------------ scenes

export type Scene =
  /** Mouth open; `pointer` draws a hand over a tooth. */
  | { kind: 'open'; teeth: readonly ToothState[]; pointer?: { hand: HandKind; tooth: number } }
  /** Closing: the head has dropped `drop` pixels (0–26). */
  | { kind: 'closing'; teeth: readonly ToothState[]; drop: number }
  /** Shut on the finger. */
  | { kind: 'chomp'; caught: HandKind };

/** Draw one scene. Missing tooth states are idle. */
export function sceneGrid(scene: Scene): Grid {
  const g = grid(ART_W, ART_H);
  if (scene.kind === 'chomp') {
    const d = 27;
    lowerJaw(g, false);
    fill(g, '', (_x, y) => y < 54); // the lowered head hides the jaw's top corners
    R(g, 16, 72, 80, 10, 'M');
    for (let i = 3; i < 9; i++) {
      const b = toothAt(i, 'idle');
      stamp(g, b.art, b.x, b.y);
    }
    upperHalf(g, d, 'shut');
    stamp(g, HANDS[scene.caught], 61 - HAND_TIP_X, 82 - HAND_H);
    upperTeeth(g, d); // the jaws close over the fingertip
    for (const i of [5, 6]) {
      const b = toothAt(i, 'idle');
      stamp(g, b.art, b.x, b.y + 1);
    }
    const o = outline(g);
    shadow(o);
    return o;
  }

  const states = scene.teeth;
  lowerJaw(g, true);
  for (let i = 0; i < TOOTH_COUNT; i++) {
    const b = toothAt(i, states[i] ?? 'idle');
    stamp(g, b.art, b.x, b.y);
  }
  upperHalf(g, scene.kind === 'closing' ? Math.max(0, Math.min(26, scene.drop)) : 0, 'cool');
  const o = outline(g);
  if (scene.kind === 'open') {
    states.forEach((s, i) => {
      if (s !== 'sore') return;
      const b = toothAt(i, 'sore');
      const cx = b.x + Math.floor(b.art[0]!.length / 2);
      for (const [dx, dy] of [[-5, 0], [5, 0], [-6, 4], [6, 4], [0, -3], [-3, -2], [3, -2]] as const) {
        const r = o[b.y + dy];
        if (r && cx + dx >= 0 && cx + dx < r.length) r[cx + dx] = 'y';
      }
    });
    if (scene.pointer && scene.pointer.tooth >= 0 && scene.pointer.tooth < TOOTH_COUNT) {
      const b = toothAt(scene.pointer.tooth, 'aim');
      stamp(o, HANDS[scene.pointer.hand], b.x + Math.floor(b.art[0]!.length / 2) - HAND_TIP_X, b.y + 2 - HAND_H);
    }
  }
  shadow(o);
  return o;
}

/** The CHOMP! starburst behind the word (56 × 28). */
export function burstGrid(): Grid {
  const g = grid(56, 28);
  for (let y = 0; y < 28; y++)
    for (let x = 0; x < 56; x++) {
      const dx = (x + 0.5 - 28) / 2;
      const dy = y + 0.5 - 14;
      const r = Math.hypot(dx, dy);
      const r0 = 9.5 + 3.8 * (0.5 + 0.5 * Math.cos(12 * Math.atan2(dy, dx)));
      if (r <= r0) g[y]![x] = r <= r0 - 2.2 ? 'y' : 'v';
    }
  return outline(g);
}
