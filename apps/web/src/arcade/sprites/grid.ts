/**
 * Pixel grids: string[row][col] holding palette keys ('' = transparent).
 * Pure helpers ported from the arcade reference prototype; no DOM needed, so sprites are unit-testable.
 */
export type Grid = string[][];

export const grid = (w: number, h: number): Grid => Array.from({ length: h }, () => Array<string>(w).fill(''));

/** Filled rectangle. */
export function R(g: Grid, x: number, y: number, w: number, h: number, c: string): void {
  for (let j = y; j < y + h; j++) {
    const row = g[j];
    if (!row) continue;
    for (let i = x; i < x + w; i++) if (i >= 0 && i < row.length) row[i] = c;
  }
}

/** Points. */
export function P(g: Grid, pts: readonly (readonly [number, number])[], c: string): void {
  for (const [x, y] of pts) {
    const row = g[y];
    if (row && x >= 0 && x < row.length) row[x] = c;
  }
}

/** Points, only where the grid is still empty (effects drawn behind the outline). */
export function FX(g: Grid, pts: readonly (readonly [number, number])[], c: string): void {
  for (const [x, y] of pts) {
    const row = g[y];
    if (row && x >= 0 && x < row.length && !row[x]) row[x] = c;
  }
}

/** Filled disc centred on (cx, cy) in pixel-centre coordinates. */
export function disc(g: Grid, cx: number, cy: number, r: number, c: string): void {
  for (let y = 0; y < g.length; y++) for (let x = 0; x < g[0]!.length; x++) if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r) g[y]![x] = c;
}

/** One-pixel 'o' (night) outline around everything drawn. */
export function outline(g: Grid): Grid {
  const o = g.map((r) => r.slice());
  for (let y = 0; y < g.length; y++)
    for (let x = 0; x < g[0]!.length; x++) {
      if (g[y]![x]) continue;
      if (g[y]![x - 1] || g[y]![x + 1] || g[y - 1]?.[x] || g[y + 1]?.[x]) o[y]![x] = 'o';
    }
  return o;
}

export const spark = (x: number, y: number): [number, number][] => [
  [x, y],
  [x - 1, y],
  [x + 1, y],
  [x, y - 1],
  [x, y + 1],
];
