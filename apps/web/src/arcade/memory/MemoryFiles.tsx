import { Link } from '@tanstack/react-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { prefersReducedMotion, useReducedMotion } from '../../daily-drive/lib/motion.ts';
import coneUrl from '../assets/memory/cone@4x.png';
import cowboyUrl from '../assets/memory/cowboy@4x.png';
import donutUrl from '../assets/memory/donut@4x.png';
import duckUrl from '../assets/memory/duck@4x.png';
import flamingoUrl from '../assets/memory/flamingo@4x.png';
import orangeUrl from '../assets/memory/orange@4x.png';
import palmUrl from '../assets/memory/palm@4x.png';
import shadesUrl from '../assets/memory/shades@4x.png';
import sirenUrl from '../assets/memory/siren@4x.png';
import umbrellaUrl from '../assets/memory/umbrella@4x.png';
import shellUrl from '../assets/memory/shell@4x.png';
import surfboardUrl from '../assets/memory/surfboard@4x.png';
import sunscreenUrl from '../assets/memory/sunscreen@4x.png';
import cashUrl from '../assets/memory/cash@4x.png';
import icecreamUrl from '../assets/memory/icecream@4x.png';
import crabUrl from '../assets/memory/crab@4x.png';
import { Coin } from '../components/Coin.tsx';
import { flyCoins } from '../components/coinFx.ts';
import { finishMemoryCase } from '../progression/actions.ts';
import { announce } from '../progression/presentation.ts';
import { MEMORY_LEVEL_TIERS, MEMORY_LEVELS, MEMORY_PAIRS, type MemoryLevel } from '../progression/rewards.ts';
import { newRunId } from '../progression/runId.ts';
import { useProfile } from '../progression/store.ts';
import type { RunOutcome } from '../progression/ledger.ts';
import { layersOf, useSprites } from '../sprites/render.ts';
import { useSpriteFrame } from '../sprites/useFrame.ts';
import { CENTER_TILE, EVIDENCE_NAME, flip, LEVEL_COLS, newCase, resolveMismatch, type EvidenceId, type MemoryCase } from './logic.ts';
import './memory.css';

const ICON: Partial<Record<EvidenceId, string>> = {
  cone: coneUrl,
  cowboy: cowboyUrl,
  donut: donutUrl,
  duck: duckUrl,
  flamingo: flamingoUrl,
  orange: orangeUrl,
  palm: palmUrl,
  shades: shadesUrl,
  siren: sirenUrl,
  umbrella: umbrellaUrl,
  shell: shellUrl,
  surfboard: surfboardUrl,
  sunscreen: sunscreenUrl,
  cash: cashUrl,
  icecream: icecreamUrl,
  crab: crabUrl,
};

const LEVEL_NAME: Record<MemoryLevel, string> = { easy: 'EASY', medium: 'MEDIUM', hard: 'HARD' };
const LEVEL_BEST_KEY = { easy: 'best', medium: 'bestMedium', hard: 'bestHard' } as const;
const gridOf = (l: MemoryLevel) => `${LEVEL_COLS[l]}×${(MEMORY_PAIRS[l] * 2 + (CENTER_TILE[l] === null ? 0 : 1)) / LEVEL_COLS[l]}`;

const pad2 = (n: number) => String(n).padStart(2, '0');

type Phase = 'start' | 'play' | 'done';
type Done = { moves: number; outcome: RunOutcome };

/** Wasted Memory Files: pair the exhibits in as few moves as possible, on an Easy, Medium or Hard board. */
export function MemoryFiles() {
  const profile = useProfile();
  const rm = useReducedMotion();
  const [phase, setPhase] = useState<Phase>('start');
  const [level, setLevel] = useState<MemoryLevel>('easy');
  // The live case lives in a ref (the source of truth for clicks); `view` mirrors it for rendering.
  const live = useRef<MemoryCase | null>(null);
  const [view, setView] = useState<MemoryCase | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const [showStamp, setShowStamp] = useState(false);
  const timers = useRef(new Set<number>());
  const firstCard = useRef<HTMLButtonElement>(null);
  const againBtn = useRef<HTMLButtonElement>(null);
  const rewardRef = useRef<HTMLDivElement>(null);

  const later = useCallback((caseId: string, ms: number, fn: () => void) => {
    const id = window.setTimeout(() => {
      timers.current.delete(id);
      if (live.current?.caseId === caseId) fn(); // a newer case (or leaving) makes it a no-op
    }, ms);
    timers.current.add(id);
  }, []);
  const clearTimers = useCallback(() => {
    for (const id of timers.current) window.clearTimeout(id);
    timers.current.clear();
  }, []);

  // Leaving the screen cancels every pending flip-back and reveal.
  useEffect(
    () => () => {
      clearTimers();
      live.current = null;
    },
    [clearTimers],
  );

  const start = () => {
    clearTimers();
    const c = newCase(newRunId('mem'), Math.random, level);
    live.current = c;
    setView(c);
    setDone(null);
    setShowStamp(false);
    setPhase('play');
    requestAnimationFrame(() => firstCard.current?.focus({ preventScroll: true }));
  };

  const onFlip = (i: number) => {
    const cur = live.current;
    if (!cur) return;
    const { state, result } = flip(cur, i);
    if (result === 'ignored') return;
    live.current = state;
    setView(state);
    const rmNow = prefersReducedMotion();
    if (result === 'match' || result === 'complete') announce(`Match: ${EVIDENCE_NAME[state.deck[i]!]}.`);
    if (result === 'mismatch') {
      announce('No match.');
      later(state.caseId, rmNow ? 700 : 1100, () => {
        const next = resolveMismatch(live.current!);
        live.current = next;
        setView(next);
      });
    }
    if (result === 'complete') {
      // The reward is committed right now, before (and independently of) the CASE CLOSED reveal.
      const outcome = finishMemoryCase(state.caseId, state.moves, state.level);
      setDone({ moves: state.moves, outcome });
      later(state.caseId, rmNow ? 200 : 700, () => {
        setPhase('done');
        setShowStamp(true);
        requestAnimationFrame(() => {
          againBtn.current?.focus({ preventScroll: true });
          againBtn.current?.closest('.memdone')?.scrollIntoView?.({ block: 'nearest', behavior: rmNow ? 'auto' : 'smooth' });
          if (outcome.status === 'granted') flyCoins(rewardRef.current, outcome.amount);
        });
      });
    }
  };

  const best = profile.memory[LEVEL_BEST_KEY[level]];
  const amount = done?.outcome.status === 'granted' ? done.outcome.amount : 0;
  const pb = done?.outcome.status === 'granted' && done.outcome.personalBest;

  return (
    <div className="wrap wide">
      <div className="game-head">
        <h1 className="gname yel">WASTED MEMORY FILES</h1>
        <span className="pill" aria-live="off">
          MOVES {view && phase !== 'start' ? view.moves : 0}
        </span>
        {phase !== 'start' && <span className="pill dim">{LEVEL_NAME[level]}</span>}
        <span className="pill dim">BEST {best ?? '—'}</span>
      </div>

      {phase === 'start' && (
        <div className="casefile">
          <div className="cf-art">
            <DetectiveSkeeter />
          </div>
          <div className="cf-body">
            <p className="cf-no">CASE #WF-1214 · EVIDENCE ROOM B</p>
            <h2>THE CASE OF THE SCRAMBLED FILES</h2>
            <p>Someone shuffled the evidence. Flip two files at a time and pair up every exhibit. No clock, no pressure. Just fewer moves for a bigger reward.</p>
            <div className="mlevels" role="group" aria-label="Level">
              {MEMORY_LEVELS.map((l) => (
                <button key={l} type="button" className={`mlevel${l === level ? ' on' : ''}`} aria-pressed={l === level} onClick={() => setLevel(l)}>
                  <b>{LEVEL_NAME[l]}</b>
                  <span>
                    {gridOf(l)} · {MEMORY_PAIRS[l]} pairs
                  </span>
                </button>
              ))}
            </div>
            <Tiers level={level} />
            <p className="cf-best">
              {LEVEL_NAME[level]} best: <b>{best ? `${best} moves` : 'none yet'}</b> · unlimited cases
            </p>
            <button type="button" className="arcade small yelb" onClick={start}>
              <span className="big">OPEN THE FILES ▶</span>
            </button>
          </div>
        </div>
      )}

      {phase !== 'start' && view && (
        <div>
          <p className="case-line lab">
            CASE #WF-{view.caseNo} · {LEVEL_NAME[view.level]} · {gridOf(view.level)}
          </p>
          <div className={`board lv-${view.level}${rm ? ' still' : ''}`} role="group" aria-label="Evidence files">
            {view.deck.flatMap((id, i) => {
              const centre =
                i === CENTER_TILE[view.level] ? [
                  <span key="centre" className="mcentre" aria-hidden="true">
                    <span className="mc-stamp">WF</span>
                    <span className="mc-no">#{view.caseNo}</span>
                  </span>,
                ] : [];
              const up = view.up[i]!;
              const matched = view.matched[i]!;
              const miss = view.pending?.includes(i) ?? false;
              const name = EVIDENCE_NAME[id];
              const label = !up ? `Evidence file ${i + 1}, face down` : `Evidence file ${i + 1}: ${name}${matched ? ', matched' : ''}`;
              return [
                ...centre,
                <button
                  key={`${view.caseId}:${i}`}
                  ref={i === 0 ? firstCard : undefined}
                  type="button"
                  className={`mcard${up ? ' up' : ''}${matched ? ' matched' : ''}${miss ? ' nomatch' : ''}`}
                  aria-label={label}
                  aria-disabled={up || matched || view.completed || view.pending !== null}
                  onClick={() => onFlip(i)}
                >
                  <span className="inner">
                    <span className="face back" aria-hidden="true">
                      <span className="tabf" />
                      <span className="cls">CLASSIFIED</span>
                      <span className="cno">
                        WF-{view.caseNo}-{pad2(i + 1)}
                      </span>
                    </span>
                    <span className="face front" aria-hidden="true">
                      <small>EXHIBIT {pad2(i + 1)}</small>
                      <EvidenceIcon id={id} />
                      <b>{name.toUpperCase()}</b>
                      <i className="mstamp">MATCH</i>
                    </span>
                  </span>
                </button>,
              ];
            })}
          </div>
        </div>
      )}

      {phase === 'done' && done && (
        <div className="memdone">
          <div className="stampwrap">
            <span className={`case-stamp${showStamp && !rm ? ' go' : ''}`}>CASE CLOSED</span>
          </div>
          {pb && <p className="pbadge">★ NEW PERSONAL BEST ★</p>}
          <dl className="jstats">
            <div>
              <dt>MOVES</dt>
              <dd>{done.moves}</dd>
            </div>
            <div>
              <dt>BEST</dt>
              <dd>{best ?? done.moves}</dd>
            </div>
          </dl>
          <Tiers level={view?.level ?? level} hit={amount} />
          <div className="jreward" ref={rewardRef}>
            <span>ALL FILES RECOVERED</span>
            <b>
              <Coin />+{amount} W
            </b>
          </div>
          <div className="gacts">
            <button ref={againBtn} type="button" className="arcade small yelb" onClick={start}>
              <span className="big">NEW CASE</span>
            </button>
            <button type="button" className="btn2" onClick={() => setPhase('start')}>
              Change level
            </button>
            <Link to="/" className="btn2">
              Back to arcade
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

function Tiers({ level, hit = 0 }: { level: MemoryLevel; hit?: number }) {
  return (
    <ul className="tiers">
      {MEMORY_LEVEL_TIERS[level].map((t) => (
        <li key={t.reward} className={hit === t.reward ? 'hit' : undefined}>
          <b>{t.label}</b>
          <span>+{t.reward} W</span>
        </li>
      ))}
    </ul>
  );
}

/** Skeeter and the convertible are drawn by the sprite renderer in the player's equipped cosmetics. */
function EvidenceIcon({ id }: { id: EvidenceId }) {
  const sprites = useSprites();
  const look = useProfile().equipped;
  const src = id === 'skeeter' ? sprites?.skeeterUrl('idle', 0, layersOf(look)) : id === 'car' ? sprites?.carUrl(0, look.paint, look.skin, look.model) : ICON[id];
  return src ? <img className={`sprite ev-${id}`} src={src} alt="" /> : <span className={`ev-${id}`} />;
}

function DetectiveSkeeter() {
  const sprites = useSprites();
  const look = useProfile().equipped;
  const f = useSpriteFrame();
  const src = sprites?.skeeterUrl('idle', f, { ...layersOf(look), head: 'fedora', outfit: 'detective' });
  return src ? (
    <img className="sprite detskeeter" src={src} alt="Detective Skeeter in a fedora and trench coat" />
  ) : (
    <span className="detskeeter" role="img" aria-label="Detective Skeeter in a fedora and trench coat" />
  );
}
