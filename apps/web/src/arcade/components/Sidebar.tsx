import { Link, useRouterState } from '@tanstack/react-router';
import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { COPY } from '../../daily-drive/lib/copy.ts';
import { StatsDialog } from './StatsDialog.tsx';
import { useFocusTrap } from './useFocusTrap.ts';

function MenuIcon() {
  return (
    <svg viewBox="0 0 10 10" aria-hidden="true">
      <path d="M1 2h8M1 5h8M1 8h8" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
    </svg>
  );
}

function Drawer({ id, onClose, onStats }: { id: string; onClose: () => void; onStats: () => void }) {
  const box = useRef<HTMLElement>(null);
  const titleId = useId();
  useFocusTrap(box, onClose);
  return createPortal(
    <div
      className="side-bg"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <nav ref={box} id={id} className="side" role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
        <div className="side-head">
          <h2 id={titleId}>MENU</h2>
          <button type="button" className="iconbtn" onClick={onClose} aria-label="Close menu" title="Close menu">
            <svg viewBox="0 0 10 10" aria-hidden="true">
              <path d="M2 2l6 6M8 2L2 8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="square" />
            </svg>
          </button>
        </div>
        <p className="side-label">PLAY</p>
        <ul className="side-games">
          <li>
            <Link to="/" className="side-link dd" onClick={onClose} activeOptions={{ exact: true }}>
              Daily Drive
            </Link>
          </li>
          <li>
            <Link to="/croc-hop" className="side-link jump" onClick={onClose}>
              Croc Hop
            </Link>
          </li>
          <li>
            <Link to="/memory-files" className="side-link mem" onClick={onClose}>
              Wasted Memory Files
            </Link>
          </li>
          <li>
            <Link to="/croc-teeth" className="side-link teeth" onClick={onClose}>
              Croc Teeth
            </Link>
          </li>
        </ul>
        <p className="side-label">STORE</p>
        <ul className="side-store">
          <li>
            <Link to="/garage" className="side-link store" onClick={onClose}>
              Skeeter’s Garage
            </Link>
          </li>
        </ul>
        <p className="side-label">MORE</p>
        <ul className="side-more">
          <li>
            <Link to="/archive" className="side-link" onClick={onClose}>
              Past rounds
            </Link>
          </li>
          <li>
            <button type="button" className="side-link" onClick={onStats}>
              Player stats
            </button>
          </li>
          <li>
            <Link to="/about" className="side-link" onClick={onClose} activeOptions={{ includeHash: true }}>
              About
            </Link>
          </li>
          <li>
            <Link to="/about" hash="privacy" className="side-link" onClick={onClose} activeOptions={{ includeHash: true }}>
              Privacy policy
            </Link>
          </li>
        </ul>
        <p className="side-foot">{COPY.disclaimer}</p>
      </nav>
    </div>,
    document.body,
  );
}

/** The navigation bar's menu button and its slide-out sidebar: the games, the store, then past rounds, stats, about and privacy. */
export function SidebarMenu() {
  const [open, setOpen] = useState(false);
  const [stats, setStats] = useState(false);
  const id = useId();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  // Any navigation (including the browser's back button) closes the drawer.
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  return (
    <>
      <button
        type="button"
        className="iconbtn menu-btn"
        aria-label="Open menu"
        title="Menu"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen(true)}
      >
        <MenuIcon />
      </button>
      {open && (
        <Drawer
          id={id}
          onClose={() => setOpen(false)}
          onStats={() => {
            setOpen(false);
            setStats(true);
          }}
        />
      )}
      {stats && <StatsDialog onClose={() => setStats(false)} />}
    </>
  );
}
