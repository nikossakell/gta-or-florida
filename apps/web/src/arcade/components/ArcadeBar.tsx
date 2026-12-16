import { Link } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from '../../daily-drive/lib/motion.ts';
import { fmtW } from '../progression/actions.ts';
import { useAnnouncement, useHeldCredits, useNotes } from '../progression/presentation.ts';
import { useProfile } from '../progression/store.ts';
import { Skeeter } from '../../daily-drive/components/Skeeter.tsx';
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

/** A pixel shopfront: striped awning, window and door. */
function StoreIcon() {
  return (
    <svg viewBox="0 0 10 10" aria-hidden="true">
      <path d="M1 1.5h8l.8 2.2H.2z" fill="currentColor" />
      <path d="M1.6 4.4v4.4h6.8V4.4M4.3 8.8V6.4h1.4v2.4" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="square" />
      <path d="M3.5 1.5L3 3.7M6.5 1.5L7 3.7" stroke="#140f2b" strokeWidth=".6" />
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
    <div id={WALLET_ID} className={`wallet${bump ? ' bump' : ''}`}>
      <span className="sr">{`W Credits: ${fmtW(credits)}`}</span>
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
    </div>
  );
}

/** Sticky top bar on every screen: the sidebar menu, a home link and the store (Skeeter’s Garage) on the left; the W Credits balance (display only) on the right. No logo. */
export function ArcadeBar() {
  const message = useAnnouncement();
  return (
    <header className="gbar">
      <SidebarMenu />
      <Link to="/" className="iconbtn" aria-label="Home" title="Home">
        <HomeIcon />
      </Link>
      <Link to="/garage" className="iconbtn store-btn" aria-label="Store: Skeeter’s Garage" title="Store: Skeeter’s Garage">
        <StoreIcon />
        <span className="store-peek" aria-hidden="true">
          <Skeeter state="idle" size="none" decorative className="store-peek-sk" />
          <span>SKEETER’S GARAGE</span>
        </span>
      </Link>
      <Wallet />
      <p className="sr" aria-live="polite">
        {message}
      </p>
    </header>
  );
}
