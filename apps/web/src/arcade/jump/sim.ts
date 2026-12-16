/**
 * Croc Hop simulation: pure data and a fixed-timestep update. No DOM, no React, no clock:
 * the controller feeds it real elapsed time and draws the result.
 *
 * World units are logical pixels of a 160 px tall scene (10 px = 1 m). Obstacles always spawn at the
 * same logical x, so every viewport plays the same course at the same speed; a narrower screen just
 * shows less of the road ahead.
 */
import { seeded } from '../sprites/scenery.ts';

export const H = 160;
export const GROUND = 134;
export const GX = 28;
export const GRAVITY = 1500;
export const JUMP_V = -470;
export const START_SPEED = 150;
export const MAX_SPEED = 390;
export const ACCEL = 3.4;
export const PX_PER_M = 10;
export const STEP = 1 / 120;
/** Longest real frame we simulate; anything longer (a stall, a background tab) is dropped. */
export const MAX_FRAME = 0.1;
export const SPAWN_X = 500;
export const FIRST_SPAWN = 240;
/** Skeeter's hitbox, relative to GX. */
export const SKEETER_HIT = { x0: GX + 10, x1: GX + 25 } as const;
/** Skeeter's sprite is 32×32; his feet sit 29 px below its top. */
export const SKEETER_FEET = 29;

export type ObType = 'cone' | 'trash' | 'sign' | 'branch' | 'flamingo';
/** Sizes match the supplied obstacle PNGs at 1× (they ship at 4×). */
export const OB_SIZE: Record<ObType, { w: number; h: number }> = {
  cone: { w: 12, h: 14 },
  trash: { w: 14, h: 17 },
  sign: { w: 14, h: 27 },
  branch: { w: 26, h: 9 },
  flamingo: { w: 18, h: 19 },
};
/** Spawn weights, as in the prototype: cones and cans are the common ones. */
export const OB_TABLE: readonly ObType[] = ['cone', 'cone', 'trash', 'trash', 'sign', 'branch', 'flamingo'];
const INSET_X = 3;
const INSET_TOP = 4;

export type Obstacle = { x: number; type: ObType };

export type Sim = {
  t: number;
  /** Scroll position (for parallax) and distance run, in px. */
  x: number;
  dist: number;
  /** Height above the ground (≤ 0 is up) and vertical speed. */
  gy: number;
  vy: number;
  obs: Obstacle[];
  /** Distance left until the next obstacle spawns. */
  next: number;
  frame: 0 | 1;
  ft: number;
  crashed: boolean;
  acc: number;
  rnd: () => number;
};

export const speedAt = (t: number) => Math.min(MAX_SPEED, START_SPEED + t * ACCEL);
export const metersOf = (dist: number) => Math.floor(dist / PX_PER_M);

export function obstacleBox(o: Obstacle): { x0: number; x1: number; top: number } {
  const s = OB_SIZE[o.type];
  return { x0: o.x + INSET_X, x1: o.x + s.w - INSET_X, top: GROUND - s.h + INSET_TOP };
}

/** Time in the air for a full jump. */
export const AIR_TIME = (2 * -JUMP_V) / GRAVITY;
/** Reaction allowance after landing before the next jump can reasonably start. */
export const REACTION = 0.14;
const MAX_OB_W = Math.max(...Object.values(OB_SIZE).map((s) => s.w));

/**
 * Smallest spacing (left edge to left edge) at which two obstacles can always both be cleared:
 * a full jump, a reaction window after landing, plus the widest obstacle and Skeeter's own hitbox.
 * Computed with a little extra speed because the run keeps accelerating between spawns.
 */
export function minGap(speed: number): number {
  const v = Math.min(MAX_SPEED, speed + 20);
  return Math.ceil(v * (AIR_TIME + REACTION) + MAX_OB_W + (SKEETER_HIT.x1 - SKEETER_HIT.x0));
}

export function nextGap(speed: number, rnd: () => number): number {
  return Math.max(minGap(speed), speed * 0.85 + 60 + rnd() * speed);
}

export function createSim(seed: number): Sim {
  return { t: 0, x: 0, dist: 0, gy: 0, vy: 0, obs: [], next: FIRST_SPAWN, frame: 0, ft: 0, crashed: false, acc: 0, rnd: seeded(seed) };
}

export const onGround = (s: Sim) => s.gy === 0 && s.vy === 0;

/** Jump if Skeeter is on the ground. Returns whether he jumped. */
export function jump(s: Sim): boolean {
  if (s.crashed || !onGround(s)) return false;
  s.vy = JUMP_V;
  s.gy = -0.01;
  return true;
}

/** One fixed step. Mutates `s` (the simulation is owned by a single controller). */
export function step(s: Sim, dt: number = STEP): void {
  if (s.crashed) return;
  s.t += dt;
  const speed = speedAt(s.t);
  const dx = speed * dt;
  s.x += dx;
  s.dist += dx;
  if (s.gy < 0 || s.vy < 0) {
    s.vy += GRAVITY * dt;
    s.gy += s.vy * dt;
    if (s.gy >= 0) {
      s.gy = 0;
      s.vy = 0;
    }
  }
  s.ft += dt;
  if (s.ft > 0.09) {
    s.ft = 0;
    s.frame = s.frame ? 0 : 1;
  }
  for (const o of s.obs) o.x -= dx;
  if (s.obs.length && s.obs[0]!.x < -40) s.obs = s.obs.filter((o) => o.x > -40);
  s.next -= dx;
  if (s.next <= 0) {
    const type = OB_TABLE[Math.floor(s.rnd() * OB_TABLE.length)]!;
    s.obs.push({ x: SPAWN_X, type });
    s.next = nextGap(speed, s.rnd);
  }
  if (collides(s)) s.crashed = true;
}

export function collides(s: Sim): boolean {
  const feet = GROUND - 1 + s.gy;
  for (const o of s.obs) {
    const b = obstacleBox(o);
    if (SKEETER_HIT.x1 > b.x0 && SKEETER_HIT.x0 < b.x1 && feet > b.top) return true;
  }
  return false;
}

/**
 * Advance by real elapsed seconds using a fixed-step accumulator. Long frames are clamped so a
 * stall or a return from a background tab never produces a big jump forward.
 */
export function advance(s: Sim, elapsed: number): void {
  s.acc += Math.min(Math.max(elapsed, 0), MAX_FRAME);
  while (s.acc >= STEP && !s.crashed) {
    step(s, STEP);
    s.acc -= STEP;
  }
}
