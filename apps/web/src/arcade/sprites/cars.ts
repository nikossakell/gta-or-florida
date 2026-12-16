/**
 * Skeeter's Garage car models (approved in the "Skeeter's Garage: car models" design canvas).
 * Same grid language as the convertible in skeeter.ts: palette keys, a 1 px outline, two frames.
 * 'p'/'q' are the paint keys, so every paint job recolours every model; g/d/l is Skeeter at the wheel.
 * Each model is a generic nod to a kind of car, never a named or badged vehicle.
 */
import type { ModelId, PaintId } from '../progression/catalog.ts';
import { grid, outline, P, R, type Grid } from './grid.ts';
import { PAINTS } from './palette.ts';
import { carGrid } from './skeeter.ts';

type Paint = Readonly<Record<'p' | 'q', string>>;

/** Skeeter at the wheel, head top-left at (x, y): the same face as the convertible's driver. */
function driver(g: Grid, x: number, y: number): void {
  R(g, x, y, 4, 5, 'g');
  R(g, x + 4, y + 2, 4, 1, 'g');
  R(g, x + 4, y + 3, 3, 1, 'l');
  P(g, [[x + 7, y + 1]], 'g');
  P(g, [[x + 6, y + 3]], 'w');
  R(g, x + 1, y + 1, 3, 1, 'k');
  P(g, [[x + 3, y + 1]], 'p');
}

/** Skeeter seen through a window: the glass (x, y, w, h) shows his shades, snout and jaw. */
function windowDriver(g: Grid, x: number, y: number, w: number, h: number, hx: number): void {
  const t = grid(g[0]!.length, g.length);
  driver(t, hx, y - 1);
  for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) g[yy]![xx] = t[yy]![xx] || 'b';
}

/** A wheel `s` px square with its bottom row on `by`; frame 1 moves the hub glint (rolling). */
function wheel(g: Grid, x: number, by: number, s: number, f: boolean, hub = 'e'): void {
  const y = by - s + 1;
  R(g, x, y, s, s, 'k');
  P(g, [[x, y], [x + s - 1, y], [x, by], [x + s - 1, by]], '');
  R(g, x + 1, y + 1, s - 2, s - 2, hub);
  if (s >= 7) {
    R(g, x + 2, y + 2, s - 4, s - 4, 'k');
    R(g, x + 3, y + 3, s - 6, s - 6, hub);
  }
  const big = s >= 7 ? 1 : 0;
  const gx = f ? x + s - 3 : x + 1;
  const gy = f ? by - 2 : y + 1;
  P(g, [[gx + big, gy + (big ? (f ? -1 : 1) : 0)]], 'w');
}

/** A round tyre of radius r centred at (cx, cy), with tread notches that turn between frames. */
function bigWheel(g: Grid, cx: number, cy: number, r: number, f: boolean): void {
  for (let y = -r; y <= r; y++) {
    for (let x = -r; x <= r; x++) {
      const d = x * x + y * y;
      if (d <= r * r + r) g[cy + y]![cx + x] = 'k';
      if (d <= (r - 3) * (r - 3) + 1) g[cy + y]![cx + x] = 'e';
      if (d <= 1) g[cy + y]![cx + x] = 'k';
    }
  }
  const notch = f ? [[1, 1], [-1, -1]] : [[1, -1], [-1, 1]];
  for (const [dx, dy] of notch) g[cy + dy! * (r - 1)]![cx + dx! * (r - 1)] = 'o';
  P(g, [[cx + (f ? 1 : -1), cy - 2]], 'w');
}

type Model = { w: number; h: number; draw: (g: Grid, f: boolean) => void };

const MODELS: Record<Exclude<ModelId, 'convertible'>, Model> = {
  // Beat-up desert pickup: roll bar with spot lamps, primer patch, bull bar, dents.
  rattler: {
    w: 32,
    h: 17,
    draw: (g, f) => {
      R(g, 2, 9, 28, 4, 'p');
      R(g, 2, 13, 28, 1, 'q');
      R(g, 11, 4, 9, 5, 'p');
      windowDriver(g, 13, 5, 6, 3, 13);
      R(g, 20, 8, 10, 1, 'p');
      R(g, 2, 8, 9, 1, 'q');
      R(g, 4, 4, 1, 4, 'e');
      R(g, 9, 4, 1, 4, 'e');
      R(g, 4, 4, 6, 1, 'e');
      P(g, [[5, 3], [8, 3]], 'y');
      R(g, 22, 9, 4, 2, 'e');
      P(g, [[29, 10]], 'y');
      P(g, [[2, 10]], 'r');
      R(g, 28, 12, 3, 2, 'e');
      P(g, [[7, 11], [16, 12], [25, 12]], 'm');
      wheel(g, 4, 16, 7, f);
      wheel(g, 21, 16, 7, f);
    },
  },
  // Monster truck: a small body on a lift kit, flame stripe, huge round tyres.
  stomper: {
    w: 34,
    h: 24,
    draw: (g, f) => {
      R(g, 4, 6, 26, 4, 'p');
      R(g, 4, 10, 26, 1, 'q');
      R(g, 11, 2, 10, 4, 'p');
      windowDriver(g, 13, 3, 7, 3, 13);
      P(g, [[29, 7]], 'y');
      P(g, [[4, 7]], 'r');
      R(g, 6, 8, 18, 1, 'y');
      P(g, [[24, 7], [26, 8], [27, 7]], 'y');
      R(g, 9, 11, 2, 4, 'e');
      R(g, 23, 11, 2, 4, 'e');
      R(g, 9, 13, 16, 1, 'e');
      bigWheel(g, 8, 17, 6, f);
      bigWheel(g, 25, 17, 6, f);
    },
  },
  // 80s wedge supercar: long and flat, low canopy, rear wing, side intake, pop-up light.
  wedge: {
    w: 32,
    h: 13,
    draw: (g, f) => {
      R(g, 1, 7, 30, 3, 'p');
      R(g, 1, 10, 30, 1, 'q');
      R(g, 3, 6, 24, 1, 'p');
      R(g, 10, 3, 9, 3, 'k');
      windowDriver(g, 11, 4, 7, 2, 11);
      R(g, 1, 4, 4, 2, 'q');
      R(g, 3, 6, 1, 1, 'q');
      R(g, 7, 8, 6, 1, 'k');
      R(g, 27, 6, 2, 1, 'k');
      P(g, [[30, 8]], 'y');
      P(g, [[1, 8]], 'r');
      wheel(g, 4, 12, 5, f);
      wheel(g, 22, 12, 5, f);
    },
  },
  // Open-top lowrider with gold trim and wire wheels. Its two frames only roll the wheels: the hop on
  // its hydraulics is a slow, occasional CSS bounce wherever the car drives (HOPPING_MODELS).
  lowrider: {
    w: 34,
    h: 15,
    draw: (g, f) => {
      R(g, 1, 8, 32, 3, 'p');
      R(g, 1, 11, 32, 1, 'q');
      R(g, 18, 5, 1, 3, 'b');
      P(g, [[17, 4]], 'b');
      R(g, 2, 9, 30, 1, 'C');
      P(g, [[32, 9]], 'y');
      P(g, [[1, 9]], 'r');
      driver(g, 11, 3);
      wheel(g, 5, 14, 5, f, 'B');
      wheel(g, 24, 14, 5, f, 'B');
    },
  },
  // Muscle car: blower through the hood, twin racing stripes, ducktail, fat rear tyre.
  muscle: {
    w: 32,
    h: 15,
    draw: (g, f) => {
      R(g, 2, 7, 28, 4, 'p');
      R(g, 2, 11, 28, 1, 'q');
      R(g, 9, 3, 10, 4, 'p');
      windowDriver(g, 11, 4, 7, 2, 10);
      R(g, 2, 8, 28, 1, 'w');
      R(g, 2, 10, 28, 1, 'w');
      R(g, 22, 4, 4, 3, 'e');
      R(g, 22, 3, 4, 1, 'k');
      P(g, [[23, 5], [24, 5]], 'k');
      R(g, 1, 6, 3, 1, 'q');
      P(g, [[29, 9]], 'y');
      P(g, [[2, 9]], 'r');
      wheel(g, 3, 14, 6, f);
      wheel(g, 22, 14, 5, f);
    },
  },
  // Cab: roof sign and checker stripe.
  cab: {
    w: 30,
    h: 16,
    draw: (g, f) => {
      R(g, 2, 8, 26, 4, 'p');
      R(g, 2, 12, 26, 1, 'q');
      R(g, 7, 3, 13, 5, 'p');
      R(g, 8, 4, 4, 3, 'b');
      windowDriver(g, 13, 4, 6, 3, 12);
      R(g, 11, 1, 5, 2, 'w');
      R(g, 12, 2, 3, 1, 'r');
      for (let x = 3; x < 27; x += 2) {
        P(g, [[x, 10]], 'k');
        P(g, [[x + 1, 11]], 'k');
      }
      P(g, [[27, 9]], 'y');
      P(g, [[2, 9]], 'r');
      wheel(g, 4, 15, 5, f);
      wheel(g, 20, 15, 5, f);
    },
  },
  // Police-style cruiser, unbadged: black and white, a light bar that alternates red and blue.
  // Paint jobs recolour only the door stripe and sills.
  pursuit: {
    w: 30,
    h: 16,
    draw: (g, f) => {
      R(g, 2, 8, 26, 4, 'k');
      R(g, 9, 8, 10, 4, 'w');
      R(g, 2, 12, 26, 1, 'q');
      R(g, 7, 3, 13, 5, 'k');
      R(g, 8, 4, 4, 3, 'b');
      windowDriver(g, 13, 4, 6, 3, 12);
      R(g, 10, 1, 3, 2, f ? 'u' : 'r');
      R(g, 13, 1, 3, 2, f ? 'r' : 'u');
      R(g, 10, 9, 8, 1, 'p');
      P(g, [[27, 9]], 'y');
      P(g, [[2, 9]], 'r');
      wheel(g, 4, 15, 5, f);
      wheel(g, 20, 15, 5, f);
    },
  },
};

/**
 * Models that hop on hydraulics now and then: a smooth bounce every few seconds (CSS class
 * `car-hop`, arcade.css) rather than a jolt on every animation frame.
 */
export const HOPPING_MODELS: ReadonlySet<ModelId> = new Set<ModelId>(['lowrider']);

/** Sprite size of each model at 1×, in pixels. The convertible (30×15) is the reference footprint. */
export const MODEL_SIZE: Readonly<Record<ModelId, { w: number; h: number }>> = {
  convertible: { w: 30, h: 15 },
  ...Object.fromEntries(Object.entries(MODELS).map(([id, m]) => [id, { w: m.w, h: m.h }])),
} as Record<ModelId, { w: number; h: number }>;

/** Each model's factory colours, shown with the free "Factory Colours" paint. */
export const STOCK_PAINT: Readonly<Record<ModelId, Paint>> = {
  convertible: PAINTS.pink,
  rattler: { p: '#A6452E', q: '#5E2418' },
  stomper: { p: '#2F80ED', q: '#1B4C94' },
  wedge: { p: '#F4F1EA', q: '#A9A3B8' },
  lowrider: { p: '#2E9B5A', q: '#17583A' },
  muscle: { p: '#C2273B', q: '#6E1020' },
  cab: { p: '#FFC531', q: '#B9820E' },
  pursuit: { p: '#2F80ED', q: '#1B4C94' },
};

/** The p/q colours for a model in a paint job ('stock' = the model's factory colours). */
export function carPaint(model: ModelId, paint: PaintId): Paint {
  return paint === 'stock' ? STOCK_PAINT[model] : PAINTS[paint];
}

/** A model's grid for one of its two frames. */
export function carModelGrid(model: ModelId, frame: 0 | 1): Grid {
  if (model === 'convertible') return carGrid(frame);
  const m = MODELS[model];
  const g = grid(m.w, m.h);
  m.draw(g, frame === 1);
  return outline(g);
}

/**
 * Where to draw a model so it stands where the convertible would at (x, y): centred on the
 * convertible's 30 px footprint with its wheels on the same ground line.
 */
export function carAnchor(model: ModelId, x: number, y: number): [number, number] {
  const { w, h } = MODEL_SIZE[model];
  return [x - Math.round((w - 30) / 2), y + 15 - h];
}
