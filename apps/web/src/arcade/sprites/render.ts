/**
 * Sprite rendering + caching. Each (state, frame, cosmetics) combination is drawn once into a small
 * canvas and its data URL is cached under a stable key, so animation frames only swap cached URLs
 * and no sprite is ever generated per frame.
 *
 * Like the Daily Drive pixel engine, the renderer needs a real <canvas>; boot.ts provides it in the
 * browser and tests provide a fake (or nothing: components then fall back to a still placeholder).
 */
import { useSyncExternalStore } from 'react';
import type { Look, PaintId, SkinId } from '../progression/catalog.ts';
import type { Grid } from './grid.ts';
import { carGrid, gusGrid, type GusLayers, type GusState } from './gus.ts';
import { colorOf, PAINTS, SKINS } from './palette.ts';

export type Frame = 0 | 1;

export interface SpriteRenderer {
  gusCanvas(state: GusState, frame: Frame, layers: GusLayers): CanvasImageSource | null;
  gusUrl(state: GusState, frame: Frame, layers: GusLayers): string | null;
  carCanvas(frame: Frame, paint: PaintId, skin: SkinId): CanvasImageSource | null;
  carUrl(frame: Frame, paint: PaintId, skin: SkinId): string | null;
}

export const gusKey = (state: GusState, frame: Frame, l: GusLayers) => `${state}|${frame}|${l.skin}.${l.head}.${l.eyes}.${l.outfit}`;
export const carKey = (frame: Frame, paint: PaintId, skin: SkinId) => `${frame}|${paint}.${skin}`;

/** Gus layers from a full look (the car paint doesn't affect Gus). */
export const layersOf = (look: Look): GusLayers => ({ skin: look.skin, head: look.head, eyes: look.eyes, outfit: look.outfit });

export function drawGrid(ctx: CanvasRenderingContext2D, g: Grid, over?: Readonly<Record<string, string>>, scale = 1, ox = 0, oy = 0): void {
  for (let j = 0; j < g.length; j++) {
    const row = g[j]!;
    for (let i = 0; i < row.length; i++) {
      const k = row[i];
      if (!k) continue;
      ctx.fillStyle = colorOf(k, over);
      ctx.fillRect(ox + i * scale, oy + j * scale, scale, scale);
    }
  }
}

/** Canvas-backed renderer (browser only). Returns null everywhere if 2D canvas isn't available. */
export function createCanvasRenderer(doc: Document = document): SpriteRenderer {
  const gusC = new Map<string, HTMLCanvasElement | null>();
  const gusU = new Map<string, string | null>();
  const carC = new Map<string, HTMLCanvasElement | null>();
  const carU = new Map<string, string | null>();

  function toCanvas(g: Grid, over?: Readonly<Record<string, string>>): HTMLCanvasElement | null {
    const c = doc.createElement('canvas');
    c.width = g[0]!.length;
    c.height = g.length;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    drawGrid(ctx, g, over);
    return c;
  }
  const url = (c: HTMLCanvasElement | null) => {
    try {
      return c ? c.toDataURL() : null;
    } catch {
      return null;
    }
  };

  const renderer: SpriteRenderer = {
    gusCanvas(state, frame, layers) {
      const k = gusKey(state, frame, layers);
      if (!gusC.has(k)) gusC.set(k, toCanvas(gusGrid(state, frame, layers), SKINS[layers.skin]));
      return gusC.get(k)!;
    },
    gusUrl(state, frame, layers) {
      const k = gusKey(state, frame, layers);
      if (!gusU.has(k)) gusU.set(k, url(renderer.gusCanvas(state, frame, layers) as HTMLCanvasElement | null));
      return gusU.get(k)!;
    },
    carCanvas(frame, paint, skin) {
      const k = carKey(frame, paint, skin);
      if (!carC.has(k)) carC.set(k, toCanvas(carGrid(frame), { ...SKINS[skin], ...PAINTS[paint] }));
      return carC.get(k)!;
    },
    carUrl(frame, paint, skin) {
      const k = carKey(frame, paint, skin);
      if (!carU.has(k)) carU.set(k, url(renderer.carCanvas(frame, paint, skin) as HTMLCanvasElement | null));
      return carU.get(k)!;
    },
  };
  return renderer;
}

// ---------------------------------------------------------------- provider (same pattern as daily-drive/engine.ts)

let current: SpriteRenderer | null = null;
const listeners = new Set<() => void>();

export function provideSprites(r: SpriteRenderer | null): void {
  current = r;
  listeners.forEach((l) => l());
}

export function getSprites(): SpriteRenderer | null {
  return current;
}

export function useSprites(): SpriteRenderer | null {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => current,
    () => null,
  );
}
