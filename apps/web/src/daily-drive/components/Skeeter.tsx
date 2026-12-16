import { useEffect, useRef, useState } from 'react';
import type { Look } from '../../arcade/progression/catalog.ts';
import { useProfile } from '../../arcade/progression/store.ts';
import type { SkeeterState } from '../../arcade/sprites/skeeter.ts';
import { layersOf, useSprites } from '../../arcade/sprites/render.ts';
import type { MascotState } from '../engine/pixel-engine.js';
import { useEngine } from '../engine.ts';
import { COPY } from '../lib/copy.ts';
import { useReducedMotion } from '../lib/motion.ts';

const FRAME_MS = 380;

const ALT_EXTRA: Record<Exclude<SkeeterState, MascotState>, string> = {
  run: 'Skeeter running',
  jump: 'Skeeter jumping',
  fall: 'Skeeter falling',
  dead: 'Skeeter knocked out',
  duck: 'Skeeter ducking',
};

export function skeeterAlt(state: SkeeterState): string {
  return (COPY.mascotAlt as Record<string, string>)[state] ?? ALT_EXTRA[state as keyof typeof ALT_EXTRA] ?? 'Skeeter the croc';
}

/**
 * Skeeter the croc, wearing the player's equipped cosmetics (or `look`, for garage previews).
 * Two frames swapped every 380 ms (frame 0 only under reduced motion), and a small hop whenever the
 * state changes. Sprites come from the shared, cached sprite renderer (data URLs, no image requests);
 * without it (tests), the Daily Drive engine's classic sprites are used.
 */
export function Skeeter({
  state,
  size = 'sm',
  decorative = false,
  look,
  className = '',
}: {
  state: SkeeterState;
  size?: 'sm' | 'lg' | 'stamp' | 'none';
  decorative?: boolean;
  /** Override the equipped look (garage preview). */
  look?: Look;
  className?: string;
}) {
  const engine = useEngine();
  const sprites = useSprites();
  const equipped = useProfile().equipped;
  const wear = look ?? equipped;
  const rm = useReducedMotion();
  const [frame, setFrame] = useState<0 | 1>(0);
  const [hop, setHop] = useState(false);
  const first = useRef(true);

  useEffect(() => {
    if (rm) {
      setFrame(0);
      return;
    }
    const id = window.setInterval(() => setFrame((f) => (f ^ 1) as 0 | 1), FRAME_MS);
    return () => window.clearInterval(id);
  }, [rm]);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (rm) return;
    setHop(true);
    const id = window.setTimeout(() => setHop(false), 320);
    return () => window.clearTimeout(id);
  }, [state, rm]);

  const f = rm ? 0 : frame;
  const cls = `sprite ${size === 'lg' ? 'mascot-lg' : size === 'sm' ? 'mascot-sm' : ''}${hop ? ' hop' : ''} ${className}`.trim();
  const alt = decorative ? '' : skeeterAlt(state);
  const src = sprites?.skeeterUrl(state, f, layersOf(wear)) ?? (engine?.SPR as Record<string, [string, string]> | undefined)?.[state]?.[f];
  if (!src) return <span className={`skeeter-slot ${cls}`} role={decorative ? undefined : 'img'} aria-label={alt || undefined} data-state={state} />;
  return <img className={cls} src={src} alt={alt} data-state={state} width={32} height={32} />;
}

/** A line for the speech bubble, picked when the state changes. */
export function useMascotLine(state: MascotState): string {
  const [line, setLine] = useState(() => pickLine(state));
  const last = useRef(state);
  useEffect(() => {
    if (last.current === state) return;
    last.current = state;
    setLine(pickLine(state));
  }, [state]);
  return line;
}

function pickLine(state: MascotState): string {
  const lines = COPY.mascotLines[state] ?? COPY.mascotLines.idle;
  return lines[Math.floor(Math.random() * lines.length)] ?? '';
}
