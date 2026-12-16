/**
 * Croc Hop simulation: pure data and a fixed-timestep update. No DOM, no React, no clock:
 * the controller feeds it real elapsed time and draws the result.
 *
 * World units are logical pixels of a 160 px tall scene (10 px = 1 m). Obstacles always spawn at the
 * same logical x, so every viewport plays the same course at the same speed; a narrower screen just
 * shows less of the road ahead.
 *
 * From 100 m on, flocks of seagulls swoop in at head height. They fly in a diagonal stack too tall to
 * jump over, so the only way past is to duck (hold ↓): Skeeter flattens onto the road and they pass
 * overhead. Holding ↓ in the air pulls him down faster.
 *
 * Difficulty comes in three stages by distance (`STAGES`): at 5,000 m and again at 10,000 m the top speed
 * rises, the spacing between obstacles tightens towards the fair minimum and flocks get more common.
 * After 10,000 m nothing changes any more.
 */
import { seeded } from '../sprites/scenery.ts';

export const H = 160;
export const GROUND = 134;
export const GX = 28;
export const GRAVITY = 1500;
export const JUMP_V = -470;
export const START_SPEED = 150;
/** Top speed of the first stage. */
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
/** How far Skeeter's hittable head reaches above his feet, standing and ducking (sprite top, less a 2 px inset). */
export const SKEETER_TALL = 24;
export const SKEETER_DUCK_TALL = 13;
/** Extra gravity while ↓ is held in the air. */
export const FAST_FALL = 2.5;

export type GroundType = 'cone' | 'trash' | 'sign' | 'barrier' | 'flamingo';
export type ObType = GroundType | 'gulls';
/** Sizes match the supplied obstacle PNGs at 1× (they ship at 4×). */
export const OB_SIZE: Record<GroundType, { w: number; h: number }> = {
  cone: { w: 12, h: 14 },
  trash: { w: 14, h: 17 },
  sign: { w: 14, h: 27 },
  /** A striped road barricade (drawn for the game; replaced the hard-to-see fallen branch). */
  barrier: { w: 24, h: 13 },
  flamingo: { w: 18, h: 19 },
};
/** Spawn weights, as in the prototype: cones and cans are the common ones. */
export const OB_TABLE: readonly ObType[] = ['cone', 'cone', 'trash', 'trash', 'sign', 'barrier', 'flamingo'];
const INSET_X = 3;
const INSET_TOP = 4;

/** One seagull sprite is 15×9; a flock is three, stacked up and back in a diagonal. */
export const GULL = { w: 15, h: 9 } as const;
/** Each gull's offset from the flock's x, and its sprite top. The lowest gull's belly is 21 px above the road. */
export const GULL_FLOCK: readonly { dx: number; y: number }[] = [
  { dx: 0, y: GROUND - 29 },
  { dx: 10, y: GROUND - 52 },
  // Above the top of a jump's arc, so no timing gets over the flock.
  { dx: 20, y: GROUND - 76 },
];
export const GULLS_W = 35;
/** Seagulls start showing up once the run passes this distance (px; 100 m). */
export const GULLS_FROM = 1000;

/**
 * Difficulty stages, by distance run (px; 10 px = 1 m). `top` caps the speed, which keeps ramping at ACCEL
 * until it reaches it. `slack` scales the random spacing above the fair minimum gap (1 = roomy, 0 = every
 * gap at the minimum). From `GULLS_FROM` on, one spawn in `gullOdds` is a flock. The last stage holds.
 */
export const STAGES = [
  { from: 0, top: MAX_SPEED, slack: 1, gullOdds: 5 },
  { from: 50_000, top: 440, slack: 0.6, gullOdds: 4 },
  { from: 100_000, top: 490, slack: 0.4, gullOdds: 3 },
] as const;
export const TOP_SPEED = STAGES[STAGES.length - 1]!.top;
export const stageAt = (dist: number): number => STAGES.reduce((k, st, i) => (dist >= st.from ? i : k), 0);

export type Obstacle = { x: number; type: ObType };
/** A hit box in world px: [x0, x1) across, (top, bottom) down. */
export type Box = { x0: number; x1: number; top: number; bottom: number };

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
  /** Current speed (px/s). */
  speed: number;
  frame: 0 | 1;
  ft: number;
  /** ↓ is held: Skeeter ducks on the ground and falls faster in the air. */
  duck: boolean;
  crashed: boolean;
  acc: number;
  rnd: () => number;
};

/** Speed after `t` seconds of the first stage. */
export const speedAt = (t: number) => Math.min(MAX_SPEED, START_SPEED + t * ACCEL);
export const metersOf = (dist: number) => Math.floor(dist / PX_PER_M);

/** The hit box of a ground obstacle (anything Skeeter's feet must clear). */
export function obstacleBox(o: Obstacle & { type: GroundType }): { x0: number; x1: number; top: number } {
  const s = OB_SIZE[o.type];
  return { x0: o.x + INSET_X, x1: o.x + s.w - INSET_X, top: GROUND - s.h + INSET_TOP };
}

/** One box per gull in a flock, 1 px inside each sprite. */
export function gullBoxes(o: Obstacle): Box[] {
  return GULL_FLOCK.map((g) => ({ x0: o.x + g.dx + 2, x1: o.x + g.dx + GULL.w - 2, top: g.y + 1, bottom: g.y + GULL.h - 1 }));
}

/** Time in the air for a full jump. */
export const AIR_TIME = (2 * -JUMP_V) / GRAVITY;
/** Reaction allowance after landing before the next jump can reasonably start. */
export const REACTION = 0.14;
const MAX_OB_W = Math.max(...Object.values(OB_SIZE).map((s) => s.w));
/** A flock is wider than any ground obstacle, so the gap after one grows by the difference. */
const GULLS_EXTRA = GULLS_W - MAX_OB_W;

/**
 * Smallest spacing (left edge to left edge) at which two obstacles can always both be cleared:
 * a full jump, a reaction window after landing, plus the widest obstacle and Skeeter's own hitbox.
 * Computed with a little extra speed because the run keeps accelerating between spawns.
 */
export function minGap(speed: number): number {
  const v = Math.min(TOP_SPEED, speed + 20);
  return Math.ceil(v * (AIR_TIME + REACTION) + MAX_OB_W + (SKEETER_HIT.x1 - SKEETER_HIT.x0));
}

/** Spacing to the next spawn: the fair minimum plus a random extra, scaled down by the stage's `slack`. */
export function nextGap(speed: number, rnd: () => number, slack = 1): number {
  const min = minGap(speed);
  return min + slack * Math.max(0, speed * 0.85 + 60 + rnd() * speed - min);
}

export function createSim(seed: number): Sim {
  return { t: 0, x: 0, dist: 0, gy: 0, vy: 0, obs: [], next: FIRST_SPAWN, speed: START_SPEED, frame: 0, ft: 0, duck: false, crashed: false, acc: 0, rnd: seeded(seed) };
}

export const onGround = (s: Sim) => s.gy === 0 && s.vy === 0;
/** Flat on the road: ↓ held while on the ground. */
export const ducking = (s: Sim) => s.duck && onGround(s);

/** Hold or release ↓. */
export function setDuck(s: Sim, on: boolean): void {
  s.duck = on && !s.crashed;
}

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
  const stage = STAGES[stageAt(s.dist)]!;
  s.speed = Math.min(stage.top, s.speed + ACCEL * dt);
  const speed = s.speed;
  const dx = speed * dt;
  s.x += dx;
  s.dist += dx;
  if (s.gy < 0 || s.vy < 0) {
    s.vy += GRAVITY * (s.duck ? FAST_FALL : 1) * dt;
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
    const gulls = s.dist >= GULLS_FROM && s.rnd() < 1 / stage.gullOdds;
    const type: ObType = gulls ? 'gulls' : OB_TABLE[Math.floor(s.rnd() * OB_TABLE.length)]!;
    s.obs.push({ x: SPAWN_X, type });
    s.next = nextGap(speed, s.rnd, stage.slack) + (gulls ? GULLS_EXTRA : 0);
  }
  if (collides(s)) s.crashed = true;
}

export function collides(s: Sim): boolean {
  const feet = GROUND - 1 + s.gy;
  const head = feet - (ducking(s) ? SKEETER_DUCK_TALL : SKEETER_TALL);
  for (const o of s.obs) {
    if (o.type === 'gulls') {
      for (const b of gullBoxes(o)) if (SKEETER_HIT.x1 > b.x0 && SKEETER_HIT.x0 < b.x1 && feet > b.top && head < b.bottom) return true;
      continue;
    }
    const b = obstacleBox(o as Obstacle & { type: GroundType });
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
