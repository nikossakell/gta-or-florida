/**
 * Owns the Croc Hop canvas and its requestAnimationFrame loop. React only tells it to start,
 * pause, resume, jump or duck and listens for metres and the crash; the simulation never lives in React state.
 */
import barrierUrl from '../assets/jump/barrier@4x.png';
import coneUrl from '../assets/jump/cone@4x.png';
import farUrl from '../assets/jump/far-skyline@1x.png';
import flamingoUrl from '../assets/jump/flamingo@4x.png';
import midUrl from '../assets/jump/mid-buildings-palms@1x.png';
import signUrl from '../assets/jump/sign@4x.png';
import trashUrl from '../assets/jump/trash@4x.png';
import { GULL_FRAMES, GULL_PAL } from '../sprites/gull.ts';
import type { SkeeterLayers, SkeeterState } from '../sprites/skeeter.ts';
import type { Frame, SpriteRenderer } from '../sprites/render.ts';
import { drawAt1x, F, loadImage, skyBands, sun, seeded, type Ctx } from '../sprites/scenery.ts';
import { advance, createSim, ducking, GROUND, GULL_FLOCK, SKEETER_FEET, GX, H, jump, metersOf, OB_SIZE, setDuck, type GroundType, type Sim } from './sim.ts';

const OB_URL: Record<GroundType, string> = { cone: coneUrl, trash: trashUrl, sign: signUrl, barrier: barrierUrl, flamingo: flamingoUrl };
export const JUMP_IMAGES = [farUrl, midUrl, ...Object.values(OB_URL)];

export type Mood = 'idle' | 'dead' | 'perfect';

export type ControllerOptions = {
  sprites: () => SpriteRenderer | null;
  layers: () => SkeeterLayers;
  reducedMotion: () => boolean;
  onMeters: (m: number) => void;
  onCrash: (m: number) => void;
  onAutoPause: () => void;
};

export class JumpController {
  private sim: Sim;
  private raf = 0;
  private last = 0;
  private running = false;
  private meters = -1;
  private width = 320;
  private mood: Mood = 'idle';
  private idleFrame: Frame = 0;
  private ctx: Ctx | null;
  private destroyed = false;

  constructor(
    private canvas: HTMLCanvasElement,
    private opts: ControllerOptions,
  ) {
    this.ctx = canvas.getContext?.('2d') ?? null;
    this.sim = createSim(1);
    for (const u of JUMP_IMAGES) {
      const img = loadImage(u);
      // Redraw the still scene once each layer has decoded (the loop redraws anyway while running).
      if (img && !img.complete) img.addEventListener('load', () => this.running || this.draw(), { once: true });
    }
    document.addEventListener('visibilitychange', this.onVisibility);
    this.resize();
  }

  /** Fit the logical width to the stage's aspect ratio; the height is always 160. */
  resize(): void {
    const el = this.canvas.parentElement;
    const w = el?.clientWidth ?? 0;
    const h = el?.clientHeight ?? 0;
    if (w && h) this.width = Math.max(240, Math.min(480, Math.round(w / (h / H))));
    this.canvas.width = this.width;
    this.canvas.height = H;
    this.draw();
  }

  start(seed: number): void {
    this.sim = createSim(seed);
    this.meters = -1;
    this.mood = 'idle';
    this.emitMeters();
    this.resume();
  }

  resume(): void {
    if (this.destroyed || this.sim.crashed || this.running) return;
    this.running = true;
    this.last = performance.now(); // no catch-up step for the time spent paused
    this.raf = requestAnimationFrame(this.loop);
  }

  pause(): void {
    this.running = false;
    setDuck(this.sim, false);
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.draw();
  }

  get isRunning(): boolean {
    return this.running;
  }

  jump(): void {
    if (this.running) jump(this.sim);
  }

  /** Hold (true) or release (false) ↓. */
  duck(on: boolean): void {
    setDuck(this.sim, on && this.running);
  }

  /** Static frames between runs (ready screen, results), with Skeeter in the given mood. */
  show(mood: Mood, frame: Frame = 0): void {
    this.mood = mood;
    this.idleFrame = frame;
    this.draw();
  }

  /** Reset to an empty road for the ready screen. */
  reset(): void {
    this.pause();
    this.sim = createSim(1);
    this.mood = 'idle';
    this.draw();
  }

  destroy(): void {
    this.destroyed = true;
    this.pause();
    document.removeEventListener('visibilitychange', this.onVisibility);
  }

  private onVisibility = () => {
    if (document.hidden && this.running) {
      this.pause();
      this.opts.onAutoPause();
    }
  };

  private loop = (now: number) => {
    if (!this.running) return;
    const dt = (now - this.last) / 1000;
    this.last = now;
    advance(this.sim, dt);
    this.emitMeters();
    this.draw();
    if (this.sim.crashed) {
      this.running = false;
      this.raf = 0;
      this.mood = 'dead';
      this.draw();
      this.opts.onCrash(metersOf(this.sim.dist));
      return;
    }
    this.raf = requestAnimationFrame(this.loop);
  };

  private emitMeters() {
    const m = metersOf(this.sim.dist);
    if (m !== this.meters) {
      this.meters = m;
      this.opts.onMeters(m);
    }
  }

  private draw(): void {
    const c = this.ctx;
    if (!c) return;
    const W = this.width;
    const s = this.sim;
    c.imageSmoothingEnabled = false;
    // Start every frame from a clean canvas. The layers below don't cover every pixel (the mid layer
    // has see-through gaps just above the road), and anything left over from the previous frame
    // showed through there as trails behind moving obstacles.
    c.clearRect(0, 0, W, H);
    skyBands(c, W, GROUND - 12, seeded(5));
    sun(c, Math.round(W * 0.72), GROUND - 12, 28);
    const par = this.opts.reducedMotion() ? 0 : 1;
    tile(c, loadImage(farUrl), s.x * 0.15 * par, W);
    tile(c, loadImage(midUrl), s.x * 0.45 * par, W);
    F(c, '#E9C9A6', 0, GROUND, W, 4);
    for (let x = -Math.floor(s.x % 16); x < W; x += 16) F(c, '#C9A886', x, GROUND, 1, 4);
    F(c, '#9A8FB5', 0, GROUND + 4, W, 2);
    F(c, '#2B2240', 0, GROUND + 6, W, 20);
    for (let x = -Math.floor(s.x % 24); x < W; x += 24) F(c, '#FFF1D6', x, GROUND + 14, 10, 1);
    F(c, '#1B1430', 0, GROUND + 25, W, 1);
    const flap = this.opts.reducedMotion() ? 0 : Math.floor(s.t * 6) % 2;
    for (const o of s.obs) {
      if (o.x >= W + 4) continue;
      if (o.type === 'gulls') {
        for (const [i, g] of GULL_FLOCK.entries()) drawGull(c, Math.round(o.x + g.dx), g.y, (flap + i) % 2);
        continue;
      }
      const size = OB_SIZE[o.type];
      drawAt1x(c, loadImage(OB_URL[o.type]), Math.round(o.x), GROUND - size.h + 1);
    }
    let state: SkeeterState = 'idle';
    let frame: Frame = this.idleFrame;
    if (this.running || (!s.crashed && s.t > 0)) {
      if (s.gy < -0.5) {
        state = s.vy < 0 ? 'jump' : 'fall';
        frame = 0;
      } else if (ducking(s)) {
        state = 'duck';
        frame = s.frame;
      } else {
        state = 'run';
        frame = s.frame;
      }
    }
    if (s.crashed || this.mood !== 'idle') state = this.mood === 'idle' ? 'dead' : this.mood;
    const skeeter = this.opts.sprites()?.skeeterCanvas(state, frame, this.opts.layers());
    if (skeeter) c.drawImage(skeeter, GX, GROUND - SKEETER_FEET + Math.round(s.gy));
  }
}

function drawGull(c: Ctx, x: number, y: number, frame: number) {
  const rows = GULL_FRAMES[frame]!;
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r]!;
    for (let k = 0; k < row.length; k++) {
      const col = GULL_PAL[row[k]!];
      if (col) F(c, col, x + k, y + r, 1, 1);
    }
  }
}

function tile(c: Ctx, img: HTMLImageElement | null, off: number, W: number) {
  if (!img || !img.complete || !img.naturalWidth) return;
  const w = img.naturalWidth;
  for (let x = -Math.floor(((off % w) + w) % w); x < W; x += w) c.drawImage(img, x, 0);
}
