import { useSyncExternalStore } from 'react';

/**
 * Looping background music, shared by every screen (one audio element for the whole app, so it keeps
 * playing across route changes).
 *
 * - The on/off choice is remembered in this browser (default: on).
 * - Browsers block audio until the visitor interacts with the page, so playback starts on the first
 *   pointer / key / touch interaction. The file is only downloaded at that point.
 * - Paused while the tab is hidden, resumed when it comes back.
 * - The toggle reports "on" only while music is actually playing, so a silent page never claims music is on.
 */

const KEY = 'gof:v1:music';
const SRC = `${import.meta.env.BASE_URL}audio/miami_mice.webm`;
const VOLUME = 0.35;
/** The toggle itself must not trigger the "first interaction" start, or its own click would undo it. */
export const MUSIC_TOGGLE_ATTR = 'data-music-toggle';

let audio: HTMLAudioElement | null = null;
let enabled = readPref();
let playing = false;
let started = false;
const listeners = new Set<() => void>();

function readPref(): boolean {
  try {
    return globalThis.localStorage?.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
}

function writePref(on: boolean) {
  try {
    globalThis.localStorage?.setItem(KEY, on ? 'on' : 'off');
  } catch {
    // Storage blocked: the choice lasts for this page only.
  }
}

function emit() {
  for (const l of listeners) l();
}

function element(): HTMLAudioElement {
  if (!audio) {
    audio = new Audio(SRC);
    audio.loop = true;
    audio.volume = VOLUME;
    audio.addEventListener('playing', () => {
      playing = true;
      emit();
    });
    audio.addEventListener('pause', () => {
      playing = false;
      emit();
    });
  }
  return audio;
}

function tryPlay() {
  if (!enabled || document.hidden) return;
  try {
    // Rejected while the browser still blocks audio; the next interaction tries again.
    void element()
      .play()
      ?.catch(() => {});
  } catch {
    // Media playback unavailable.
  }
}

function onInteraction(e: Event) {
  if (playing || !enabled) return;
  const t = e.target instanceof Element ? e.target : null;
  if (t?.closest(`[${MUSIC_TOGGLE_ATTR}]`)) return;
  tryPlay();
}

function onVisibility() {
  if (document.hidden) audio?.pause();
  else if (audio) tryPlay();
}

/** Called once at boot: arms the first-interaction start and tab-visibility pause. */
export function startMusic() {
  if (started || typeof window === 'undefined') return;
  started = true;
  for (const type of ['pointerdown', 'keydown', 'touchend'] as const) window.addEventListener(type, onInteraction, { capture: true, passive: true });
  document.addEventListener('visibilitychange', onVisibility);
}

export function setMusic(on: boolean) {
  enabled = on;
  writePref(on);
  if (on) tryPlay();
  else audio?.pause();
  emit();
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** True while background music is audible. */
export function useMusic(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => enabled && playing,
    () => false,
  );
}
