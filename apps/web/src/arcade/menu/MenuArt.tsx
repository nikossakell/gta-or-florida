import { useEffect, useRef } from 'react';
import { useReducedMotion } from '../../daily-drive/lib/motion.ts';
import coneUrl from '../assets/jump/cone@4x.png';
import donutUrl from '../assets/memory/donut@4x.png';
import type { Look } from '../progression/catalog.ts';
import { useProfile } from '../progression/store.ts';
import { carAnchor } from '../sprites/cars.ts';
import { CROC_FACE_PAL, crocFaceGrid } from '../sprites/crocFace.ts';
import type { Grid } from '../sprites/grid.ts';
import { drawGrid, layersOf, useSprites, type Frame, type SpriteRenderer } from '../sprites/render.ts';
import { drawAt1x, F, loadImage, palm, seeded, skyBands, sun, type Ctx } from '../sprites/scenery.ts';

export type ArtKind = 'dd' | 'jump' | 'mem' | 'teeth';

const SIZE: Record<ArtKind, [number, number]> = { dd: [96, 48], jump: [72, 48], mem: [72, 48], teeth: [72, 48] };

let crocFace: Grid | null = null;

function paint(kind: ArtKind, c: Ctx, f: Frame, s: SpriteRenderer | null, look: Look): void {
  c.imageSmoothingEnabled = false;
  const car = s?.carCanvas(f, look.paint, look.skin, look.model);
  if (kind === 'dd') {
    const rnd = seeded(4);
    skyBands(c, 96, 30, rnd);
    sun(c, 64, 30, 13);
    F(c, '#24163F', 0, 26, 96, 4);
    palm(c, 8, 32, 12, '#1A0F33', '#1A0F33');
    palm(c, 86, 32, 10, '#1A0F33', '#1A0F33');
    F(c, '#2B2240', 0, 32, 96, 10);
    F(c, '#3D3160', 0, 32, 96, 1);
    for (let x = f ? 4 : 0; x < 96; x += 10) F(c, '#FFF1D6', x, 36, 5, 1);
    F(c, '#2F7A44', 0, 42, 96, 6);
    if (car) c.drawImage(car, ...carAnchor(look.model, 30, 22));
  } else if (kind === 'jump') {
    const rnd = seeded(8);
    skyBands(c, 72, 34, rnd);
    for (let x = 0; x < 72; ) {
      const w = 6 + Math.floor(rnd() * 8);
      const h = 8 + Math.floor(rnd() * 14);
      F(c, '#2A1650', x, 34 - h, w, h);
      x += w + 1;
    }
    F(c, '#E9C9A6', 0, 36, 72, 3);
    F(c, '#9A8FB5', 0, 39, 72, 1);
    F(c, '#2B2240', 0, 40, 72, 8);
    const skeeter = s?.skeeterCanvas('run', f, layersOf(look));
    if (skeeter) c.drawImage(skeeter, 2, 8);
    drawAt1x(c, loadImage(coneUrl), 52, 24);
  } else if (kind === 'mem') {
    F(c, '#5A3E2A', 0, 0, 72, 48);
    const rnd = seeded(9);
    for (let i = 0; i < 40; i++) F(c, '#6B4A2A', Math.floor(rnd() * 72), Math.floor(rnd() * 48), 2, 1);
    F(c, '#A8743F', 8, 12, 30, 4);
    F(c, '#C9A46A', 8, 15, 46, 28);
    F(c, '#7A4A2A', 8, 15, 46, 1);
    F(c, '#D93A55', 14, 26, 34, 8);
    F(c, '#C9A46A', 16, 28, 30, 4);
    for (const x of [18, 24, 30]) F(c, '#D93A55', x, 29, 4, 2);
    F(c, '#D93A55', 36, 29, 6, 2);
    F(c, '#FFF1D6', 48, 3, 20, 20);
    drawAt1x(c, loadImage(donutUrl), 50, 5);
    F(c, '#D93A55', 57, 2, 2, 2);
    for (let i = 0; i < 14; i++) F(c, '#D93A55', (57 - i * 1.6) | 0, 4 + i, 1, 1);
  } else {
    F(c, '#2A1650', 0, 0, 72, 14);
    F(c, '#3A1C63', 0, 14, 72, 12);
    F(c, '#4B2471', 0, 26, 72, 14);
    F(c, '#3E8F8A', 0, 40, 72, 1);
    F(c, '#1F4E5A', 0, 41, 72, 7);
    for (let x = f ? 3 : 0; x < 72; x += 9) F(c, '#3E8F8A', x, 44, 4, 1);
    crocFace ??= crocFaceGrid();
    drawGrid(c, crocFace, CROC_FACE_PAL, 1, 14, f ? 11 : 12);
  }
}

/** A menu entry's pixel thumbnail: two frames (wheels / Skeeter running), still under reduced motion. */
export function MenuArt({ kind }: { kind: ArtKind }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const sprites = useSprites();
  const look = useProfile().equipped;
  const rm = useReducedMotion();
  const [w, h] = SIZE[kind];

  useEffect(() => {
    const ctx = ref.current?.getContext?.('2d');
    if (!ctx) return;
    let f: Frame = 0;
    const draw = () => paint(kind, ctx, f, sprites, look);
    draw();
    // The PNG sprites (cone, donut) may still be decoding on first paint.
    const late = window.setTimeout(draw, 250);
    if (rm) return () => window.clearTimeout(late);
    const id = window.setInterval(() => {
      f = (f ^ 1) as Frame;
      draw();
    }, 380);
    return () => {
      window.clearInterval(id);
      window.clearTimeout(late);
    };
  }, [kind, sprites, look, rm]);

  return <canvas ref={ref} width={w} height={h} aria-hidden="true" />;
}
