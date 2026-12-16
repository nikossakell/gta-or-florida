/**
 * Pixel palette (keys used by the sprite grids) and the cosmetic palette swaps.
 * Shared with the CSS tokens in arcade.css: night #140F2B, pink #FF5FA2, teal #2DE2C8, gold #FFD25A, cream #FFF1D6.
 */
import type { PaintId, SkinId } from '../progression/catalog.ts';

export const PAL: Readonly<Record<string, string>> = {
  o: '#140F2B', // outline / night
  g: '#6FA03F', // croc olive
  d: '#3F6526', // croc dark
  l: '#B9D27E', // croc light (jaw)
  c: '#FFF1D6', // cream
  s: '#E6C796', // belly shade
  k: '#0B0816', // black
  p: '#FF5FA2', // pink (car paint)
  q: '#B8236B', // pink dark (car paint)
  t: '#2DE2C8', // teal
  w: '#FFFFFF',
  r: '#D93A55',
  y: '#FFD25A',
  b: '#8EE6FF',
  e: '#9A8FB5',
  n: '#C9A46A', // trench coat
  m: '#7A4A2A', // brown
  h: '#A8743F', // hat brown
  z: '#3A2A4A', // fedora
  u: '#2F80ED',
  v: '#FF8A3D',
  A: '#C98A12', // coin
  B: '#F2B630',
  C: '#FFD25A',
  D: '#FFF4B8',
};

/** Skin swaps the three Skeeter greens (also the driver in the car). */
export const SKINS: Readonly<Record<SkinId, Record<'g' | 'd' | 'l', string>>> = {
  classic: { g: '#6FA03F', d: '#3F6526', l: '#B9D27E' },
  purple: { g: '#9B5DE5', d: '#5B2A9E', l: '#CFAAF8' },
  golden: { g: '#F2B630', d: '#A8700F', l: '#FFE48A' },
};

/** Paint swaps the car body pink and its dark trim. */
export const PAINTS: Readonly<Record<PaintId, Record<'p' | 'q', string>>> = {
  // Factory colours: the convertible's are Vice Pink; other models use STOCK_PAINT (cars.ts) via carPaint().
  stock: { p: '#FF5FA2', q: '#B8236B' },
  pink: { p: '#FF5FA2', q: '#B8236B' },
  swamp: { p: '#4E9F3D', q: '#2C5E22' },
  ocean: { p: '#2F80ED', q: '#1B4C94' },
  sunset: { p: '#FF8A3D', q: '#B9541C' },
  midnight: { p: '#6A35B8', q: '#35186A' },
  gold: { p: '#F2B630', q: '#A8700F' },
};

export function colorOf(key: string, over?: Readonly<Record<string, string>>): string {
  return over?.[key] ?? PAL[key] ?? key;
}
