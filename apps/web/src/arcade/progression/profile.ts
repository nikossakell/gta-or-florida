/**
 * The versioned local player profile: wallet, inventory, equipped look, reward claims and mini-game stats.
 * Daily Drive results, streaks and history stay in lib/storage.ts (their canonical home) and are never copied here.
 *
 * parseProfile() never throws: unknown or corrupted values fall back to safe defaults field by field,
 * so one bad field doesn't wipe the rest of a player's progress.
 */
import { DEFAULT_LOOK, EYES_IDS, FREE_ITEM_IDS, HEAD_IDS, isCosmeticId, itemOf, MODEL_IDS, OUTFIT_IDS, PAINT_IDS, SKIN_IDS, type CosmeticId, type Look } from './catalog.ts';
import { isIsoDate } from '@gof/core';

export const PROFILE_VERSION = 1;
/** Run ids kept for de-duplication. Runs are claimed within seconds of finishing, so a short window is plenty. */
export const RECENT_RUNS_LIMIT = 200;

export type DailyClaim = {
  /** Canonical daily challenge date (UTC, YYYY-MM-DD): the claim key. */
  date: string;
  challengeId: string;
  number: number;
  score: number;
  total: number;
  completion: number;
  correct: number;
  perfect: number;
  amount: number;
  claimedAt: string;
};

export type JumpStats = { best: number; runs: number };
/** Memory Files: fewest moves per level (`best` is Easy, kept under its original name) and cases closed. */
export type MemoryStats = { best: number | null; bestMedium: number | null; bestHard: number | null; cases: number };
/** Croc Teeth: best Avoid the Bite streak and runs; matches played and won against the CPU. */
export type TeethStats = { best: number; runs: number; cpuMatches: number; cpuWins: number };

export type PlayerProfile = {
  version: typeof PROFILE_VERSION;
  /** Incremented on every committed write; lets a tab notice that another tab wrote newer data. */
  rev: number;
  credits: number;
  earnedTotal: number;
  spentTotal: number;
  owned: CosmeticId[];
  equipped: Look;
  /** Daily Drive reward claims keyed by challenge date. */
  daily: Record<string, DailyClaim>;
  jump: JumpStats;
  memory: MemoryStats;
  teeth: TeethStats;
  /** Recently rewarded mini-game run ids (newest last). */
  recentRuns: string[];
};

export function defaultProfile(): PlayerProfile {
  return {
    version: PROFILE_VERSION,
    rev: 0,
    credits: 0,
    earnedTotal: 0,
    spentTotal: 0,
    owned: [...FREE_ITEM_IDS],
    equipped: { ...DEFAULT_LOOK },
    daily: {},
    jump: { best: 0, runs: 0 },
    memory: { best: null, bestMedium: null, bestHard: null, cases: 0 },
    teeth: { best: 0, runs: 0, cpuMatches: 0, cpuWins: 0 },
    recentRuns: [],
  };
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
/** A non-negative safe integer, or the fallback. */
function count(v: unknown, fallback = 0): number {
  return typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 ? v : fallback;
}
function oneOf<T extends string>(v: unknown, allowed: readonly T[], fallback: T): T {
  return typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as T) : fallback;
}

function parseClaim(date: string, v: unknown): DailyClaim | null {
  if (!isIsoDate(date) || !isObj(v)) return null;
  const score = count(v.score, -1);
  const total = count(v.total, -1);
  const amount = count(v.amount, -1);
  if (score < 0 || total <= 0 || score > total || amount < 0) return null;
  return {
    date,
    challengeId: typeof v.challengeId === 'string' ? v.challengeId : '',
    number: count(v.number),
    score,
    total,
    completion: count(v.completion),
    correct: count(v.correct),
    perfect: count(v.perfect),
    amount,
    claimedAt: typeof v.claimedAt === 'string' ? v.claimedAt : '',
  };
}

function parseLook(v: unknown, owned: ReadonlySet<string>): Look {
  const raw = isObj(v) ? v : {};
  const pick = <T extends string>(key: keyof Look, allowed: readonly T[], fallback: T | 'none', removable: boolean): T | 'none' => {
    const id = oneOf<T | 'none'>(raw[key], removable ? [...allowed, 'none'] : allowed, fallback);
    // Never wear something the profile doesn't own.
    return id === 'none' || owned.has(id) ? id : fallback;
  };
  return {
    // Profiles saved before car models existed have no model: they drive the convertible.
    model: pick('model', MODEL_IDS, DEFAULT_LOOK.model, false) as Look['model'],
    paint: pick('paint', PAINT_IDS, DEFAULT_LOOK.paint, false) as Look['paint'],
    skin: pick('skin', SKIN_IDS, DEFAULT_LOOK.skin, false) as Look['skin'],
    head: pick('head', HEAD_IDS, DEFAULT_LOOK.head, true) as Look['head'],
    eyes: pick('eyes', EYES_IDS, DEFAULT_LOOK.eyes, true) as Look['eyes'],
    outfit: pick('outfit', OUTFIT_IDS, DEFAULT_LOOK.outfit, true) as Look['outfit'],
  };
}

/**
 * Upgrade an older stored shape to the current one. Version 1 is the first release, so there is
 * nothing to transform yet; future versions add a step here (v1 → v2 …) and bump PROFILE_VERSION.
 */
export function migrate(raw: Record<string, unknown>): Record<string, unknown> {
  const version = typeof raw.version === 'number' ? raw.version : 1;
  if (version <= PROFILE_VERSION) return raw;
  // Written by a newer build: read what we understand; unknown fields are dropped on the next write.
  return raw;
}

/** Parse anything (including garbage) into a valid profile. */
export function parseProfile(input: unknown): PlayerProfile {
  if (!isObj(input)) return defaultProfile();
  const raw = migrate(input);
  const base = defaultProfile();

  const ownedSet = new Set<string>(FREE_ITEM_IDS);
  if (Array.isArray(raw.owned)) for (const id of raw.owned) if (isCosmeticId(id)) ownedSet.add(id);
  const owned = [...ownedSet].filter(isCosmeticId);

  const daily: Record<string, DailyClaim> = {};
  if (isObj(raw.daily)) {
    for (const [date, v] of Object.entries(raw.daily)) {
      const claim = parseClaim(date, v);
      if (claim) daily[date] = claim;
    }
  }

  const jump = isObj(raw.jump) ? raw.jump : {};
  const memory = isObj(raw.memory) ? raw.memory : {};
  const memBest = (v: unknown, min: number) => {
    const n = count(v, -1);
    return n >= min ? n : null;
  };
  const teeth = isObj(raw.teeth) ? raw.teeth : {};
  const cpuMatches = count(teeth.cpuMatches);

  return {
    version: PROFILE_VERSION,
    rev: count(raw.rev),
    credits: count(raw.credits, base.credits),
    earnedTotal: count(raw.earnedTotal),
    spentTotal: count(raw.spentTotal),
    owned,
    equipped: parseLook(raw.equipped, ownedSet),
    daily,
    jump: { best: count(jump.best), runs: count(jump.runs) },
    memory: { best: memBest(memory.best, 1), bestMedium: memBest(memory.bestMedium, 12), bestHard: memBest(memory.bestHard, 18), cases: count(memory.cases) },
    teeth: { best: count(teeth.best), runs: count(teeth.runs), cpuMatches, cpuWins: Math.min(cpuMatches, count(teeth.cpuWins)) },
    recentRuns: Array.isArray(raw.recentRuns) ? raw.recentRuns.filter((r): r is string => typeof r === 'string' && r.length > 0).slice(-RECENT_RUNS_LIMIT) : [],
  };
}

export function ownsItem(profile: PlayerProfile, id: CosmeticId): boolean {
  return profile.owned.includes(id);
}

/** Purchased (paid) cosmetics owned. */
export function paidOwnedCount(profile: PlayerProfile): number {
  return profile.owned.filter((id) => (itemOf(id)?.price ?? 0) > 0).length;
}
