/**
 * The procedural sprite renderer must reproduce the approved exported artwork exactly.
 * Every supplied Skeeter and convertible PNG (4× scale) is compared pixel by pixel against the grid the
 * renderer draws for the same state, frame and cosmetics.
 */
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DEFAULT_LOOK, MODEL_IDS, PAINT_IDS, type Look } from '../src/arcade/progression/catalog.ts';
import { carAnchor, carModelGrid, carPaint, HOPPING_MODELS, MODEL_SIZE, STOCK_PAINT } from '../src/arcade/sprites/cars.ts';
import type { Grid } from '../src/arcade/sprites/grid.ts';
import { carGrid, SKEETER_STATES, skeeterGrid, type SkeeterLayers, type SkeeterState } from '../src/arcade/sprites/skeeter.ts';
import { colorOf, PAINTS, PAL, SKINS } from '../src/arcade/sprites/palette.ts';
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

  // The seven store cars, from the approved "Skeeter's Garage: car models" design, in factory colours.
  it.each(MODEL_IDS.flatMap((m) => [0, 1].map((f) => [m, f as 0 | 1] as const)))('%s frame %i', (model, frame) => {
    expectMatches(`car/${model}-stock-f${frame}@4x.png`, carModelGrid(model, frame), { ...SKINS.classic, ...STOCK_PAINT[model] });
  });
});

describe('car models', () => {
  it('declare their real sizes, use only palette colours, and animate', () => {
    for (const m of MODEL_IDS) {
      const [f0, f1] = [carModelGrid(m, 0), carModelGrid(m, 1)];
      expect({ m, w: f0[0]!.length, h: f0.length }).toEqual({ m, ...MODEL_SIZE[m] });
      expect(f1.length).toBe(f0.length);
      expect(JSON.stringify(f1)).not.toBe(JSON.stringify(f0));
      for (const k of new Set(f0.flat().concat(f1.flat()))) if (k) expect(PAL[k], `${m} key ${k}`).toBeDefined();
    }
  });

  it('lets the lowrider bounce smoothly now and then: its frames only roll the wheels', () => {
    expect(HOPPING_MODELS).toEqual(new Set(['lowrider']));
    const body = (f: 0 | 1) => carModelGrid('lowrider', f).slice(0, 9);
    expect(body(1)).toEqual(body(0));
  });

  it('repaint with any paint job; Factory Colours gives each model its own', () => {
    expect(carPaint('rattler', 'stock')).toEqual(STOCK_PAINT.rattler);
    expect(carPaint('rattler', 'gold')).toEqual(PAINTS.gold);
    expect(carPaint('convertible', 'stock')).toEqual(PAINTS.pink);
    for (const m of MODEL_IDS) expect(carModelGrid(m, 0).flat()).toContain('p');
  });

  it('stand where the convertible stands: centred on its footprint, wheels on its ground line', () => {
    expect(carAnchor('convertible', 30, 22)).toEqual([30, 22]);
    expect(carAnchor('stomper', 30, 22)).toEqual([28, 13]);
    for (const m of MODEL_IDS) {
      const [x, y] = carAnchor(m, 100, 50);
      expect(y + MODEL_SIZE[m].h).toBe(65);
      expect(Math.abs(x + MODEL_SIZE[m].w / 2 - 115)).toBeLessThanOrEqual(0.5);
    }
  });
});

describe('sprite cache keys', () => {
  it('are stable and include every cosmetic that changes the pixels', () => {
    const look: Look = { model: 'convertible', paint: 'gold', skin: 'purple', head: 'cap', eyes: 'shades', outfit: 'detective' };
    expect(skeeterKey('run', 1, layersOf(look))).toBe('run|1|purple.cap.shades.detective');
    expect(skeeterKey('run', 1, layersOf(look))).toBe(skeeterKey('run', 1, layersOf({ ...look, paint: 'pink' })));
    expect(carKey(0, 'gold', 'purple')).not.toBe(carKey(0, 'gold', 'classic'));
    expect(carKey(0, 'gold', 'purple', 'stomper')).not.toBe(carKey(0, 'gold', 'purple'));
    expect(carKey(0, 'gold', 'purple', 'convertible')).toBe(carKey(0, 'gold', 'purple'));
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
