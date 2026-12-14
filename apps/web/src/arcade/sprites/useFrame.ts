import { useEffect, useState } from 'react';
import { useReducedMotion } from '../../daily-drive/lib/motion.ts';
import type { Frame } from './render.ts';

export const FRAME_MS = 380;

/** The shared two-frame sprite clock (wheels, idle bob). Frame 0 only under reduced motion. */
export function useSpriteFrame(): Frame {
  const rm = useReducedMotion();
  const [f, setF] = useState<Frame>(0);
  useEffect(() => {
    if (rm) return;
    const id = window.setInterval(() => setF((x) => (x ^ 1) as Frame), FRAME_MS);
    return () => window.clearInterval(id);
  }, [rm]);
  return rm ? 0 : f;
}
