/**
 * A small Skeeter face-on with his mouth open (44 × 36): the Croc Teeth menu thumbnail. A hand-scaled
 * version of the game's board art (arcade/teeth/art.ts), kept separate so the landing doesn't load it.
 * Uses the shared PAL keys plus the extra keys below.
 */
import { grid, outline, P, R, type Grid } from './grid.ts';

export const CROC_FACE_PAL: Readonly<Record<string, string>> = {
  M: '#5E1027', // throat
  N: '#A51F3C', // mouth
  T: '#E8485F', // tongue
  G: '#D9344F', // gums
  D: '#2E4C1C', // deep olive
  L: '#D6E8A0', // gloss
};

const inE = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) => ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1;
function fill(g: Grid, c: string, test: (x: number, y: number) => boolean): void {
  for (let y = 0; y < g.length; y++) for (let x = 0; x < g[0]!.length; x++) if (test(x, y)) g[y]![x] = c;
}
function shade(g: Grid, on: string, c: string, test: (x: number, y: number) => boolean): void {
  fill(g, c, (x, y) => g[y]![x] === on && test(x, y));
}

export const CROC_FACE_W = 44;
export const CROC_FACE_H = 36;

export function crocFaceGrid(): Grid {
  const g = grid(CROC_FACE_W, CROC_FACE_H);
  // lower jaw and the open mouth
  fill(g, 'g', (x, y) => y >= 17 && inE(x, y, 22, 23, 19, 13));
  R(g, 4, 17, 36, 7, 'g');
  shade(g, 'g', 'd', (x, y) => !inE(x, y, 21, 22, 18, 12.5));
  shade(g, 'g', 'l', (x, y) => y > 32 && inE(x, y, 22, 36, 10, 3));
  fill(g, 'G', (x, y) => y >= 18 && inE(x, y, 22, 22, 16, 11));
  fill(g, 'N', (x, y) => y >= 18 && inE(x, y, 22, 22, 15, 10));
  fill(g, 'M', (x, y) => y >= 18 && inE(x, y, 22, 19, 13, 4));
  fill(g, 'T', (x, y) => inE(x, y, 22, 28, 8, 4));
  // lower teeth around the U
  for (const [x, y] of [[8, 21], [8, 25], [12, 29], [16, 30], [20, 31], [24, 31], [28, 30], [32, 29], [35, 25], [35, 21]] as const) {
    R(g, x, y, 2, 3, 'w');
    P(g, [[x + 1, y + 2]], 'c');
  }
  // head, eye bumps and the snout
  for (const cx of [14, 30]) fill(g, 'g', (x, y) => inE(x, y, cx, 6, 6, 5.5));
  fill(g, 'g', (x, y) => inE(x, y, 22, 12, 15, 8));
  fill(g, 'g', (x, y) => inE(x, y, 22, 14, 21, 6));
  R(g, 2, 15, 40, 4, 'g');
  P(g, [[2, 18], [41, 18]], '');
  shade(g, 'g', 'l', (x, y) => x < 20 && y > 9 && y < 13 && inE(x, y, 22, 14, 21, 6));
  shade(g, 'g', 'd', (x, y) => y > 16 || (x > 34 && y > 10));
  for (const cx of [14, 30]) {
    shade(g, 'g', 'L', (x, y) => inE(x, y, cx - 2, 2, 2, 1));
    fill(g, 'w', (x, y) => inE(x, y, cx, 7, 4, 3.5));
    fill(g, 'y', (x, y) => inE(x, y, cx + (cx < 22 ? 1 : -1), 8, 2, 2));
    R(g, cx + (cx < 22 ? 1 : -1), 7, 1, 2, 'k');
    R(g, cx - 4, 5, 9, 1, 'o');
    fill(g, 'g', (x, y) => y < 5 && inE(x, y, cx, 7, 4.5, 4));
    R(g, cx - 3, 3, 7, 1, 'D');
  }
  for (const nx of [17, 27]) {
    R(g, nx - 1, 12, 3, 2, 'o');
    P(g, [[nx - 1, 11], [nx, 11], [nx + 1, 11]], 'D');
  }
  R(g, 3, 19, 38, 1, 'D');
  // upper teeth hanging from the lip
  for (let x = 6; x <= 36; x += 5) {
    R(g, x, 20, 3, 1, 'w');
    P(g, [[x + 1, 21]], 'w');
  }
  return outline(g);
}
