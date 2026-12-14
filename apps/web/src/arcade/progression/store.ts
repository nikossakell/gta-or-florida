/**
 * Local persistence for the player profile.
 *
 * - One localStorage key holds the whole profile, so a reward claim and its credits (or a purchase and
 *   its debit) are always written together in a single setItem: there is no state where one is saved
 *   without the other.
 * - commit() re-reads the stored profile immediately before applying a transaction, so a stale tab
 *   never overwrites newer wallet or inventory changes made in another tab; `rev` counts writes.
 * - The `storage` event keeps other open tabs in sync.
 * - When storage is unavailable (private mode, blocked, SSR) the profile lives in memory for this page only.
 *
 * This is a casual local economy, not a secure one: anyone can edit localStorage. That's acceptable
 * because W Credits have no monetary value and there are no leaderboards. Browsers don't lock
 * localStorage across tabs, so two tabs committing in the very same instant could still race;
 * the read-before-write keeps that window tiny.
 */
import { useSyncExternalStore } from 'react';
import { defaultProfile, parseProfile, type PlayerProfile } from './profile.ts';
import type { Tx } from './ledger.ts';

export const PROFILE_KEY = 'gof:v1:arcade';
const CORRUPT_KEY = `${PROFILE_KEY}:corrupt`;

let memory: PlayerProfile | null = null;
let cached: { raw: string | null; profile: PlayerProfile } | null = null;
let persistent = true;
const listeners = new Set<() => void>();

/** Probed once (a write probe on every read would spam other tabs with storage events). */
let available: Storage | null | undefined;
function storage(): Storage | null {
  if (available !== undefined) return available;
  try {
    const s = globalThis.localStorage;
    if (!s) return (available = null);
    const probe = `${PROFILE_KEY}:probe`;
    s.setItem(probe, '1');
    s.removeItem(probe);
    return (available = s);
  } catch {
    return (available = null);
  }
}

function parseRaw(raw: string | null, s: Storage | null): PlayerProfile {
  if (raw === null) return defaultProfile();
  try {
    return parseProfile(JSON.parse(raw));
  } catch {
    // Keep one copy of unreadable data for debugging, then start fresh.
    try {
      s?.setItem(CORRUPT_KEY, raw.slice(0, 50_000));
    } catch {
      /* ignore */
    }
    return defaultProfile();
  }
}

/** The latest stored profile (memoised on the raw string, so React sees a stable snapshot). */
export function getProfile(): PlayerProfile {
  // An in-memory profile exists only once storage failed: from then on it is the source of truth.
  if (memory) return memory;
  const s = storage();
  persistent = s !== null;
  if (!s) return (memory = defaultProfile());
  let raw: string | null = null;
  try {
    raw = s.getItem(PROFILE_KEY);
  } catch {
    raw = null;
  }
  if (cached && cached.raw === raw) return cached.profile;
  const profile = parseRaw(raw, s);
  cached = { raw, profile };
  return profile;
}

export function isProfilePersistent(): boolean {
  getProfile();
  return persistent && memory === null;
}

function emit() {
  for (const l of listeners) l();
}

/**
 * Apply a transaction to the freshest stored profile and persist the result in one write.
 * Returns the transaction's outcome. A transaction that returns the same profile writes nothing.
 */
export function commit<T>(tx: (p: PlayerProfile) => Tx<T>): T {
  const current = getProfile();
  const { profile, outcome } = tx(current);
  if (profile === current) return outcome;
  if (profile.credits < 0 || !Number.isSafeInteger(profile.credits)) throw new Error('Invalid wallet balance');
  const next: PlayerProfile = { ...profile, rev: current.rev + 1 };
  const s = storage();
  if (s) {
    const raw = JSON.stringify(next);
    try {
      s.setItem(PROFILE_KEY, raw);
      cached = { raw, profile: next };
    } catch {
      // Quota or blocked mid-session: keep playing with an in-memory profile.
      persistent = false;
      memory = next;
      cached = null;
    }
  } else {
    memory = next;
  }
  emit();
  return outcome;
}

function onStorage(e: StorageEvent) {
  if (e.key === null || e.key === PROFILE_KEY) {
    cached = null;
    emit();
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1 && typeof window !== 'undefined') window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && typeof window !== 'undefined') window.removeEventListener('storage', onStorage);
  };
}

const serverSnapshot = defaultProfile();

/** The current profile; re-renders on every committed change, in this tab or another. */
export function useProfile(): PlayerProfile {
  return useSyncExternalStore(subscribe, getProfile, () => serverSnapshot);
}

/** Notify subscribers after storage was cleared elsewhere in the app (About → clear my data). */
export function refreshProfile(): void {
  cached = null;
  memory = null;
  emit();
}

/** Test helper: forget in-memory state. */
export function resetProfileStoreForTests(): void {
  memory = null;
  cached = null;
  persistent = true;
  available = undefined;
}
