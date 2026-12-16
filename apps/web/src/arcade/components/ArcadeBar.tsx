import { Link } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from '../../daily-drive/lib/motion.ts';
import { fmtW } from '../progression/actions.ts';
import { useAnnouncement, useHeldCredits, useNotes } from '../progression/presentation.ts';
import { useProfile } from '../progression/store.ts';
import { Coin } from './Coin.tsx';
import { SidebarMenu } from './Sidebar.tsx';
import { WALLET_ID } from './coinFx.ts';

function HomeIcon() {
  return (
    <svg viewBox="0 0 10 10" aria-hidden="true">
      <path d="M1 5L5 1.5 9 5M2.5 4v4.5h2V6h1v2.5h2V4" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="square" />
    </svg>
  );
}

/**
 * The persistent W Credits balance. The number counts toward the committed balance (minus any credits
 * a reward reveal is still holding back); the balance itself is always already saved.
 */
export function Wallet() {
  const credits = useProfile().credits;
  const held = useHeldCredits();
  const target = Math.max(0, credits - Math.min(held, credits));
  const rm = useReducedMotion();
  const [shown, setShown] = useState(target);
  const shownRef = useRef(target);
  const [bump, setBump] = useState(false);
  const notes = useNotes();

  useEffect(() => {
    const from = shownRef.current;
    if (from === target) return;
    const set = (v: number) => {
      shownRef.current = v;
      setShown(v);
    };
    if (rm) {
      set(target);
      return;
    }
    setBump(true);
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / 700);
      set(Math.round(from + (target - from) * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    const off = window.setTimeout(() => setBump(false), 450);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(off);
      set(target);
    };
  }, [target, rm]);

  return (
    <Link to="/garage" id={WALLET_ID} className={`wallet${bump ? ' bump' : ''}`} aria-label={`W Credits: ${fmtW(credits)}. Open Skeeter’s Garage`}>
      <Coin spin />
      <span className="w-num" aria-hidden="true">
        {fmtW(shown)}
      </span>
      <span className="w-unit" aria-hidden="true">
        W
      </span>
      <span className="notes" aria-hidden="true">
        {notes.map((n) => (
          <span key={n.id} className={`floatnote${n.tone === 'spend' ? ' spend' : ''}`}>
            {n.text}
          </span>
        ))}
      </span>
    </Link>
  );
}

/** Sticky top bar on every screen: the sidebar menu, a home link and the wallet. No logo. */
export function ArcadeBar() {
  const message = useAnnouncement();
  return (
    <header className="gbar">
      <SidebarMenu />
      <Link to="/" className="iconbtn" aria-label="Home" title="Home">
        <HomeIcon />
      </Link>
      <Wallet />
      <p className="sr" aria-live="polite">
        {message}
      </p>
    </header>
  );
}
