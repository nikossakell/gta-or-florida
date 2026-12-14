/**
 * Presentation-only state for reward animations. Nothing here decides whether credits are granted:
 * transactions are committed (and saved) first, then these hints let the UI animate them.
 * All of it lives in memory, so a refresh simply shows the final balance with no animation.
 */
import { useSyncExternalStore } from 'react';

// ---------------------------------------------------------------- wallet display hold

/**
 * Credits already in the wallet that the wallet counter shouldn't show yet, because a reward
 * reveal is still counting up (e.g. the Daily Drive breakdown). Released when the reveal ends,
 * when the screen unmounts, or after a safety timeout.
 */
const holds = new Map<string, { amount: number; timer: ReturnType<typeof setTimeout> | null }>();
const holdListeners = new Set<() => void>();
let heldTotal = 0;
const MAX_HOLD_MS = 12_000;

function emitHold() {
  heldTotal = [...holds.values()].reduce((s, h) => s + h.amount, 0);
  for (const l of holdListeners) l();
}

export function holdWallet(key: string, amount: number): void {
  if (amount <= 0 || holds.has(key)) return;
  const timer = typeof setTimeout === 'function' ? setTimeout(() => releaseWallet(key), MAX_HOLD_MS) : null;
  holds.set(key, { amount, timer });
  emitHold();
}

export function releaseWallet(key: string): void {
  const h = holds.get(key);
  if (!h) return;
  if (h.timer) clearTimeout(h.timer);
  holds.delete(key);
  emitHold();
}

export function useHeldCredits(): number {
  return useSyncExternalStore(
    (l) => {
      holdListeners.add(l);
      return () => holdListeners.delete(l);
    },
    () => heldTotal,
    () => 0,
  );
}

// ---------------------------------------------------------------- fresh Daily Drive claims

/** Daily claims granted during this page session whose reveal hasn't been shown yet. */
const freshDaily = new Set<string>();

export function markDailyFresh(date: string): void {
  freshDaily.add(date);
}

/** Pure read (safe in render and in Strict Mode double renders). */
export function isDailyFresh(date: string): boolean {
  return freshDaily.has(date);
}

/** Called once the reveal has been shown: later visits show "already collected". */
export function markDailyPresented(date: string): void {
  freshDaily.delete(date);
}

// ---------------------------------------------------------------- toasts & announcements

type Note = { id: number; text: string; tone: 'earn' | 'spend' | 'info' };
let notes: Note[] = [];
let nextId = 1;
const noteListeners = new Set<() => void>();
function emitNotes() {
  for (const l of noteListeners) l();
}

/** Floating "+12 W" under the wallet, and a polite screen-reader announcement. */
export function notify(text: string, tone: Note['tone'] = 'info', ms = 1300): void {
  const id = nextId++;
  notes = [...notes, { id, text, tone }];
  emitNotes();
  setTimeout(() => {
    notes = notes.filter((n) => n.id !== id);
    emitNotes();
  }, ms);
}

export function useNotes(): Note[] {
  return useSyncExternalStore(
    (l) => {
      noteListeners.add(l);
      return () => noteListeners.delete(l);
    },
    () => notes,
    () => notes,
  );
}

let announcement = '';
const announceListeners = new Set<() => void>();
/** Polite live-region text (rendered once by the arcade bar). */
export function announce(text: string): void {
  announcement = '';
  for (const l of announceListeners) l();
  setTimeout(() => {
    announcement = text;
    for (const l of announceListeners) l();
  }, 30);
}
export function useAnnouncement(): string {
  return useSyncExternalStore(
    (l) => {
      announceListeners.add(l);
      return () => announceListeners.delete(l);
    },
    () => announcement,
    () => '',
  );
}

export function resetPresentationForTests(): void {
  for (const h of holds.values()) if (h.timer) clearTimeout(h.timer);
  holds.clear();
  heldTotal = 0;
  freshDaily.clear();
  notes = [];
  announcement = '';
}
