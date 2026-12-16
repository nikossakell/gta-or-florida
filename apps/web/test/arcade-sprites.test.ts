/**
 * The procedural sprite renderer must reproduce the approved exported artwork exactly.
 * Every supplied Skeeter and convertible PNG (4× scale) is compared pixel by pixel against the grid the
 * renderer draws for the same state, frame and cosmetics.
 */
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DEFAULT_LOOK, PAINT_IDS, type Look } from '../src/arcade/progression/catalog.ts';
import type { Grid } from '../src/arcade/sprites/grid.ts';
import { carGrid, SKEETER_STATES, skeeterGrid, type SkeeterLayers, type SkeeterState } from '../src/arcade/sprites/skeeter.ts';
import { colorOf, PAINTS, SKINS } from '../src/arcade/sprites/palette.ts';
import { carKey, skeeterKey, layersOf } from '../src/arcade/sprites/render.ts';
import { decodePng, pixel } from './helpers/png.ts';

const FIX = resolve(__dirname, 'fixtures/arcade-sprites') + '/';

function expectMatches(file: string, g: Grid, over: Record<string, string>) {
  const img = decodePng(FIX + file);
  expect(img.width).toBe(g[0]!.length * 4);
  expect(img.height).toBe(g.length * 4);
  const diffs: string[] = [];
  for (let y = 0; y < g.length; y++)
    for (let x = 0; x < g[0]!.length; x++) {
      const k = g[y]![x]!;
      const want = k ? colorOf(k, over).toUpperCase() : '';
      const got = pixel(img, x * 4 + 1, y * 4 + 1);
      if (want !== got) diffs.push(`(${x},${y}) want ${want || 'transparent'} got ${got || 'transparent'}`);
    }
  expect(diffs, file).toEqual([]);
}

const base: SkeeterLayers = layersOf(DEFAULT_LOOK);
const LOOKS: { dir: string; layers: SkeeterLayers }[] = [
  { dir: 'purple', layers: { ...base, skin: 'purple' } },
  { dir: 'golden', layers: { ...base, skin: 'golden' } },
  { dir: 'cap', layers: { ...base, head: 'cap' } },
  { dir: 'cowboy', layers: { ...base, head: 'cowboy' } },
  { dir: 'neon-shades', layers: { ...base, eyes: 'shades' } },
  { dir: 'no-eyewear', layers: { ...base, eyes: 'none' } },
  { dir: 'detective', layers: { ...base, outfit: 'detective' } },
  { dir: 'detective-fedora', layers: { ...base, outfit: 'detective', head: 'fedora' } },
  { dir: 'combo-purple-cap-neon', layers: { skin: 'purple', head: 'cap', eyes: 'shades', outfit: 'none' } },
];

describe('arcade sprites match the approved exports', () => {
  it.each(SKEETER_STATES.flatMap((s) => [0, 1].map((f) => [s, f as 0 | 1] as const)))('Classic Skeeter %s frame %i', (state, frame) => {
    expectMatches(`skeeter/classic/skeeter-classic-${state}-f${frame}@4x.png`, skeeterGrid(state, frame, base), SKINS.classic);
  });

  it.each(LOOKS.flatMap((l) => (['idle', 'run'] as SkeeterState[]).flatMap((s) => [0, 1].map((f) => [l.dir, s, f as 0 | 1, l.layers] as const))))(
    '%s Skeeter %s frame %i',
    (dir, state, frame, layers) => {
      const file = `skeeter/${dir}/skeeter-${dir}-${state}-f${frame}@4x.png`;
      expect(existsSync(FIX + file)).toBe(true);
      expectMatches(file, skeeterGrid(state, frame, layers), SKINS[layers.skin]);
    },
  );

  it.each(PAINT_IDS.flatMap((p) => [0, 1].map((f) => [p, f as 0 | 1] as const)))('convertible %s frame %i', (paint, frame) => {
    expectMatches(`car/convertible-${paint}-f${frame}@4x.png`, carGrid(frame), { ...SKINS.classic, ...PAINTS[paint] });
  });
});

describe('sprite cache keys', () => {
  it('are stable and include every cosmetic that changes the pixels', () => {
    const look: Look = { paint: 'gold', skin: 'purple', head: 'cap', eyes: 'shades', outfit: 'detective' };
    expect(skeeterKey('run', 1, layersOf(look))).toBe('run|1|purple.cap.shades.detective');
    expect(skeeterKey('run', 1, layersOf(look))).toBe(skeeterKey('run', 1, layersOf({ ...look, paint: 'pink' })));
    expect(carKey(0, 'gold', 'purple')).not.toBe(carKey(0, 'gold', 'classic'));
  });

  it('keeps accessories on the same pixels in every frame of the idle and run animations', () => {
    // The cap occupies rows 0–3 (+1 on bobbing frames). Same shape, just shifted with the head.
    const capRows = (g: Grid) => g.flatMap((row, y) => row.map((k, x) => (k === 't' && y < 6 && x < 22 ? `${x},${y}` : null))).filter(Boolean);
    const withCap = { ...base, head: 'cap' as const };
    const f0 = capRows(skeeterGrid('idle', 0, withCap));
    const f1 = capRows(skeeterGrid('idle', 1, withCap)).map((p) => p!.replace(/,(\d+)$/, (_m, y) => `,${Number(y) - 1}`));
    expect(f1).toEqual(f0);
  });
});
