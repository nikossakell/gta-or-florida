import { describe, expect, it } from 'vitest';
import { JumpController } from '../src/arcade/jump/controller.ts';
import {
  advance,
  AIR_TIME,
  collides,
  createSim,
  ducking,
  GRAVITY,
  gullBoxes,
  GULLS_FROM,
  GULLS_W,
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
  setDuck,
  SPAWN_X,
  speedAt,
  STAGES,
  stageAt,
  TOP_SPEED,
  step,
  STEP,
  type GroundType,
  type Obstacle,
  type Sim,
} from '../src/arcade/jump/sim.ts';
import { crocHopReward } from '../src/arcade/progression/rewards.ts';

const isGround = (o: Obstacle): o is Obstacle & { type: GroundType } => o.type !== 'gulls';

/** Ducks only while a flock is actually overhead (a strict test that ducking alone is enough). */
function botWantsDuck(s: Sim): boolean {
  return s.obs.some((o) => o.type === 'gulls' && o.x + 2 < SKEETER_HIT.x1 + 4 && o.x + GULLS_W - 2 > SKEETER_HIT.x0);
}

/** Jumps at the latest moment that still clears the next obstacle: a strict test of fairness. */
function botWantsJump(s: Sim): boolean {
  if (!onGround(s)) return false;
  const speed = s.speed;
  const next = s.obs.filter(isGround).map(obstacleBox).find((b) => b.x1 > SKEETER_HIT.x0);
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
    const duck = botWantsDuck(s);
    setDuck(s, duck);
    if (!duck && botWantsJump(s)) jump(s);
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

  it('uses the obstacle PNG sizes (PNG ÷ 4)', () => {
    expect(OB_SIZE).toEqual({
      cone: { w: 12, h: 14 },
      trash: { w: 14, h: 17 },
      sign: { w: 14, h: 27 },
      barrier: { w: 24, h: 13 },
      flamingo: { w: 18, h: 19 },
    });
  });

  it('every obstacle is low enough to jump over', () => {
    const apex = (JUMP_V * JUMP_V) / (2 * GRAVITY);
    for (const type of Object.keys(OB_SIZE) as GroundType[]) {
      const b = obstacleBox({ x: 0, type });
      expect(GROUND - 1 - b.top).toBeLessThan(apex - 20);
    }
  });

  it('never spawns obstacles closer than the analytic minimum gap', () => {
    let r = 0;
    const rnd = () => (r = (r + 0.37) % 1);
    for (let speed = 150; speed <= TOP_SPEED; speed += 5) {
      for (const { slack } of STAGES) for (let i = 0; i < 20; i++) expect(nextGap(speed, rnd, slack)).toBeGreaterThanOrEqual(minGap(speed));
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

  it('sends no seagulls before 100 m, then mixes flocks in with the junk', () => {
    let early = 0;
    let late = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const s = createSim(seed);
      const seen = new Set<Obstacle>();
      while (s.dist < 8000) {
        setDuck(s, botWantsDuck(s));
        if (!botWantsDuck(s) && botWantsJump(s)) jump(s);
        step(s);
        if (s.crashed) break;
        for (const o of s.obs) {
          if (seen.has(o) || o.type !== 'gulls') continue;
          seen.add(o);
          if (s.dist < GULLS_FROM) early++;
          else late++;
        }
      }
      expect(s.crashed).toBe(false);
    }
    expect(early).toBe(0);
    expect(late).toBeGreaterThan(20);
  });

  function underFlock(act: (s: Sim, i: number) => void, t = 0): Sim {
    const s = createSim(1);
    s.t = t;
    s.next = Infinity;
    s.obs = [{ x: SKEETER_HIT.x1 + 60, type: 'gulls' }];
    for (let i = 0; i < 400 && !s.crashed && s.obs.length; i++) {
      act(s, i);
      step(s);
    }
    return s;
  }

  it('seagulls hit a standing Skeeter, and ducking is the way under them', () => {
    expect(underFlock(() => {}).crashed).toBe(true);
    const ducked = underFlock((s) => setDuck(s, true));
    expect(ducked.crashed).toBe(false);
    expect(ducked.obs).toHaveLength(0);
    // The lowest gull flies above a ducking Skeeter's head and below a standing one's.
    const low = gullBoxes({ x: 0, type: 'gulls' })[0]!;
    expect(GROUND - 1 - 24).toBeLessThan(low.bottom);
    expect(GROUND - 1 - 13).toBeGreaterThan(low.bottom);
  });

  it('a flock is too tall to jump over, whenever the jump starts', () => {
    for (const t of [0, 30, 80]) {
      for (let at = 0; at < 160; at++) {
        const s = underFlock((sim, i) => {
          if (i === at) jump(sim);
        }, t);
        expect({ t, at, crashed: s.crashed }).toEqual({ t, at, crashed: true });
      }
    }
  });

  it('ducks only on the ground; holding ↓ in the air pulls Skeeter down faster', () => {
    const a = createSim(2);
    const b = createSim(2);
    jump(a);
    jump(b);
    setDuck(b, true);
    expect(ducking(b)).toBe(false); // in the air
    let ta = 0;
    let tb = 0;
    for (let i = 0; i < 200; i++) {
      step(a);
      step(b);
      if (!ta && onGround(a)) ta = i;
      if (!tb && onGround(b)) tb = i;
    }
    expect(tb).toBeLessThan(ta * 0.8);
    expect(ducking(b)).toBe(true);
    setDuck(b, false);
    expect(ducking(b)).toBe(false);
  });

  it('repaints the whole canvas every frame, so moving obstacles leave no trails', () => {
    const calls: string[] = [];
    const ctx = new Proxy({} as Record<string, unknown>, {
      get: (t, k) => (k in t ? t[k as string] : (...args: unknown[]) => calls.push(`${String(k)}(${args.join(',')})`)),
      set: (t, k, v) => ((t[k as string] = v), true),
    });
    const parent = document.createElement('div');
    const canvas = document.createElement('canvas');
    parent.append(canvas);
    canvas.getContext = (() => ctx) as never;
    const c = new JumpController(canvas, { sprites: () => null, layers: () => ({ skin: 'classic', eyes: 'sig', outfit: 'none', head: 'none' }), reducedMotion: () => false, onMeters: () => {}, onCrash: () => {}, onAutoPause: () => {} });
    calls.length = 0;
    c.show('idle');
    expect(calls[0]).toBe(`clearRect(0,0,${canvas.width},${canvas.height})`);
    c.destroy();
  });

  it('gets harder at 5,000 m and 10,000 m, then stays the same', () => {
    expect([stageAt(0), stageAt(49_999), stageAt(50_000), stageAt(99_999), stageAt(100_000), stageAt(10_000_000)]).toEqual([0, 0, 1, 1, 2, 2]);
    for (let i = 1; i < STAGES.length; i++) {
      expect(STAGES[i]!.top).toBeGreaterThan(STAGES[i - 1]!.top);
      expect(STAGES[i]!.slack).toBeLessThan(STAGES[i - 1]!.slack);
      expect(STAGES[i]!.gullOdds).toBeLessThan(STAGES[i - 1]!.gullOdds);
    }
    // Speed ramps up to each stage's cap and never goes past the last one.
    const s = createSim(4);
    let peak = 0;
    const at: Record<number, number> = {};
    while (metersOf(s.dist) < 14_000 && !s.crashed) {
      setDuck(s, botWantsDuck(s));
      if (!botWantsDuck(s) && botWantsJump(s)) jump(s);
      step(s);
      peak = Math.max(peak, s.speed);
      at[stageAt(s.dist)] = s.speed;
    }
    expect(s.crashed).toBe(false);
    expect(at).toEqual({ 0: MAX_SPEED, 1: STAGES[1].top, 2: TOP_SPEED });
    expect(peak).toBe(TOP_SPEED);
  });

  it('stays fair in the hardest stage: the bot clears 12 km on many seeds', () => {
    for (let seed = 41; seed <= 52; seed++) {
      const s = runBot(seed, 12_000);
      expect({ seed, crashed: s.crashed }).toEqual({ seed, crashed: false });
    }
  });

  it('pays 1 W per 100 m from the whole metres run, capped at 25', () => {
    expect(metersOf(1999)).toBe(199);
    expect(crocHopReward(metersOf(1999))).toBe(1);
    expect(crocHopReward(metersOf(25_000))).toBe(25);
    expect(crocHopReward(metersOf(26_000_0))).toBe(25);
  });
});
