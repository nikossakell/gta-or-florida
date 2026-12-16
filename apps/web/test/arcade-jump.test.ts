import { describe, expect, it } from 'vitest';
import {
  advance,
  AIR_TIME,
  collides,
  createSim,
  GRAVITY,
  GROUND,
  SKEETER_HIT,
  JUMP_V,
  jump,
  MAX_FRAME,
  MAX_SPEED,
  metersOf,
  minGap,
  nextGap,
  OB_SIZE,
  obstacleBox,
  onGround,
  SPAWN_X,
  speedAt,
  step,
  STEP,
  type Sim,
} from '../src/arcade/jump/sim.ts';
import { crocHopReward } from '../src/arcade/progression/rewards.ts';

/** Jumps at the latest moment that still clears the next obstacle: a strict test of fairness. */
function botWantsJump(s: Sim): boolean {
  if (!onGround(s)) return false;
  const speed = speedAt(s.t);
  const next = s.obs.map(obstacleBox).find((b) => b.x1 > SKEETER_HIT.x0);
  if (!next) return false;
  const need = GROUND - 1 - next.top; // feet must rise at least this high
  const disc = JUMP_V * JUMP_V - 2 * GRAVITY * need;
  const tUp = (-JUMP_V - Math.sqrt(disc)) / GRAVITY; // time to reach that height
  const distance = next.x0 - SKEETER_HIT.x1;
  return distance <= speed * (tUp + 2 * STEP);
}

function runBot(seed: number, meters: number): Sim {
  const s = createSim(seed);
  while (!s.crashed && metersOf(s.dist) < meters) {
    if (botWantsJump(s)) jump(s);
    step(s);
  }
  return s;
}

describe('Croc Hop simulation', () => {
  it('speeds up from 150 to a 390 px/s cap', () => {
    expect(speedAt(0)).toBe(150);
    expect(speedAt(10)).toBeCloseTo(184);
    expect(speedAt(1000)).toBe(MAX_SPEED);
  });

  it('uses the supplied obstacle sizes (PNG ÷ 4)', () => {
    expect(OB_SIZE).toEqual({
      cone: { w: 12, h: 14 },
      trash: { w: 14, h: 17 },
      sign: { w: 14, h: 27 },
      branch: { w: 26, h: 9 },
      flamingo: { w: 18, h: 19 },
    });
  });

  it('every obstacle is low enough to jump over', () => {
    const apex = (JUMP_V * JUMP_V) / (2 * GRAVITY);
    for (const type of Object.keys(OB_SIZE) as (keyof typeof OB_SIZE)[]) {
      const b = obstacleBox({ x: 0, type });
      expect(GROUND - 1 - b.top).toBeLessThan(apex - 20);
    }
  });

  it('never spawns obstacles closer than the analytic minimum gap', () => {
    let r = 0;
    const rnd = () => (r = (r + 0.37) % 1);
    for (let speed = 150; speed <= MAX_SPEED; speed += 5) {
      for (let i = 0; i < 20; i++) expect(nextGap(speed, rnd)).toBeGreaterThanOrEqual(minGap(speed));
    }
    // The minimum gap covers a full jump plus a reaction window at the fastest speed.
    expect(minGap(MAX_SPEED)).toBeGreaterThan(MAX_SPEED * AIR_TIME);
  });

  it('spawns at the same logical x whatever the viewport', () => {
    const s = createSim(1);
    while (s.obs.length === 0) step(s);
    expect(s.obs[0]!.x).toBeLessThanOrEqual(SPAWN_X);
    expect(s.obs[0]!.x).toBeGreaterThan(SPAWN_X - 5);
  });

  it('is deterministic for a seed', () => {
    const a = createSim(42);
    const b = createSim(42);
    for (let i = 0; i < 3000; i++) {
      step(a);
      step(b);
    }
    expect(a.obs).toEqual(b.obs);
    expect(a.dist).toBe(b.dist);
  });

  it('a well-timed player can always survive: a bot clears 5 km on many seeds', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const s = runBot(seed, 5000);
      expect({ seed, crashed: s.crashed, m: metersOf(s.dist) }).toEqual({ seed, crashed: false, m: 5000 });
    }
  });

  it('crashes into the first obstacle if Skeeter never jumps', () => {
    const s = createSim(7);
    while (!s.crashed && s.t < 30) step(s);
    expect(s.crashed).toBe(true);
    expect(collides(s)).toBe(true);
    // A crashed run stops advancing.
    const d = s.dist;
    advance(s, 1);
    expect(s.dist).toBe(d);
  });

  it('only jumps from the ground', () => {
    const s = createSim(3);
    expect(jump(s)).toBe(true);
    step(s);
    expect(jump(s)).toBe(false);
    for (let i = 0; i < 200; i++) step(s);
    expect(onGround(s)).toBe(true);
    expect(jump(s)).toBe(true);
  });

  it('clamps long frames: returning from a background tab never leaps ahead', () => {
    const s = createSim(5);
    advance(s, 30);
    expect(s.t).toBeLessThanOrEqual(MAX_FRAME + 1e-9);
    advance(s, -5);
    expect(s.t).toBeLessThanOrEqual(MAX_FRAME + 1e-9);
  });

  it('frame-rate independent: 30 fps and 144 fps cover the same distance', () => {
    const a = createSim(9);
    const b = createSim(9);
    for (let i = 0; i < 60; i++) advance(a, 1 / 30);
    for (let i = 0; i < 288; i++) advance(b, 1 / 144);
    expect(Math.abs(a.dist - b.dist)).toBeLessThan(5);
  });

  it('pays 1 W per 100 m from the whole metres run, capped at 25', () => {
    expect(metersOf(1999)).toBe(199);
    expect(crocHopReward(metersOf(1999))).toBe(1);
    expect(crocHopReward(metersOf(25_000))).toBe(25);
    expect(crocHopReward(metersOf(26_000_0))).toBe(25);
  });
});
