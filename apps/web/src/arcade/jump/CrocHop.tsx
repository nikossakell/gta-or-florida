import { Link } from '@tanstack/react-router';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { Skeeter } from '../../daily-drive/components/Skeeter.tsx';
import { prefersReducedMotion, useReducedMotion } from '../../daily-drive/lib/motion.ts';
import { Coin } from '../components/Coin.tsx';
import { flyCoins } from '../components/coinFx.ts';
import { finishJumpRun, fmtW } from '../progression/actions.ts';
import type { RunOutcome } from '../progression/ledger.ts';
import { JUMP_MAX_W, JUMP_METERS_PER_W } from '../progression/rewards.ts';
import { newRunId } from '../progression/runId.ts';
import { getProfile, useProfile } from '../progression/store.ts';
import { getSprites, layersOf } from '../sprites/render.ts';
import { JumpController } from './controller.ts';
import { PX_PER_M, stageAt } from './sim.ts';
import './jump.css';

export type JumpPhase = 'ready' | 'running' | 'paused' | 'crash' | 'results';
type Result = { meters: number; outcome: RunOutcome };

const pad4 = (m: number) => String(m).padStart(4, '0');

/** Croc Hop: an endless runner on a canvas. One reward per finished run; quitting mid-run pays nothing. */
export function CrocHop() {
  const profile = useProfile();
  const rm = useReducedMotion();
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const distRef = useRef<HTMLSpanElement>(null);
  const ctl = useRef<JumpController | null>(null);
  const runId = useRef<string | null>(null);
  const [phase, setPhase] = useState<JumpPhase>('ready');
  const phaseRef = useRef<JumpPhase>('ready');
  const [result, setResult] = useState<Result | null>(null);
  /** The difficulty stage reached this run; a change flashes FASTER! */
  const [runStage, setRunStage] = useState(0);
  const goBtn = useRef<HTMLButtonElement>(null);
  const resumeBtn = useRef<HTMLButtonElement>(null);
  const againBtn = useRef<HTMLButtonElement>(null);
  const rewardRef = useRef<HTMLDivElement>(null);
  const crashTimer = useRef(0);

  const go = (p: JumpPhase) => {
    phaseRef.current = p;
    setPhase(p);
  };

  // The controller lives for as long as the screen; leaving destroys it (and any unfinished run).
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const c = new JumpController(el, {
      sprites: getSprites,
      layers: () => layersOf(getProfile().equipped),
      reducedMotion: prefersReducedMotion,
      onMeters: (m) => {
        if (distRef.current) distRef.current.textContent = `${pad4(m)} M`;
        setRunStage(stageAt(m * PX_PER_M));
      },
      onAutoPause: () => go('paused'),
      onCrash: (meters) => {
        const id = runId.current;
        runId.current = null;
        // Commit first: the reward never depends on the WASTED animation or the results overlay.
        const outcome: RunOutcome = id ? finishJumpRun(id, meters) : { status: 'duplicate' };
        setResult({ meters, outcome });
        go('crash');
        crashTimer.current = window.setTimeout(() => go('results'), prefersReducedMotion() ? 400 : 1500);
      },
    });
    ctl.current = c;
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => c.resize()) : null;
    if (ro && el.parentElement) ro.observe(el.parentElement);
    return () => {
      ro?.disconnect();
      window.clearTimeout(crashTimer.current);
      c.destroy();
      ctl.current = null;
      runId.current = null; // an unfinished run is simply dropped
    };
  }, []);

  // Keep the still scene in step with the equipped look and the results mood.
  useEffect(() => {
    const c = ctl.current;
    if (!c || phase === 'running' || phase === 'paused') return;
    if (phase === 'results') c.show(result?.outcome.status === 'granted' && result.outcome.personalBest && result.meters > 0 ? 'perfect' : 'dead');
    else if (phase === 'ready') c.show('idle');
  }, [phase, result, profile.equipped]);

  // Focus follows the overlays.
  useEffect(() => {
    const target = phase === 'ready' ? goBtn : phase === 'paused' ? resumeBtn : phase === 'results' ? againBtn : null;
    if (target) target.current?.focus({ preventScroll: true });
    else if (phase === 'running') stage.current?.focus({ preventScroll: true });
    if (phase === 'results' && result?.outcome.status === 'granted' && result.outcome.amount > 0) flyCoins(rewardRef.current, result.outcome.amount);
  }, [phase, result]);

  const start = () => {
    window.clearTimeout(crashTimer.current);
    runId.current = newRunId('jump');
    setResult(null);
    go('running');
    ctl.current?.start((Math.random() * 2 ** 31) | 0);
  };
  const pause = () => {
    if (phaseRef.current !== 'running') return;
    ctl.current?.pause();
    go('paused');
  };
  const resume = () => {
    if (phaseRef.current !== 'paused') return;
    go('running');
    ctl.current?.resume();
  };

  // Keyboard: Space / ↑ / W jump, hold ↓ / S to duck, P (or Escape) pauses and resumes.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target instanceof Element ? e.target : null;
      if (t?.closest('input, textarea, select, [contenteditable]')) return;
      const k = e.key.toLowerCase();
      const p = phaseRef.current;
      if (k === 'p' || (k === 'escape' && p === 'running')) {
        e.preventDefault();
        if (p === 'running') pause();
        else if (p === 'paused') resume();
        return;
      }
      if ((k === ' ' || k === 'arrowup' || k === 'w') && p === 'running') {
        e.preventDefault();
        if (!e.repeat) ctl.current?.jump();
      }
      if ((k === 'arrowdown' || k === 's') && p === 'running') {
        e.preventDefault();
        ctl.current?.duck(true);
      }
    }
    function onKeyUp(e: KeyboardEvent) {
      const k = e.key.toLowerCase();
      if (k === 'arrowdown' || k === 's') ctl.current?.duck(false);
    }
    const release = () => ctl.current?.duck(false);
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', release);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', release);
    };
  }, []);

  // Touch: hold the DUCK button (the rest of the stage still jumps on tap).
  const duckDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (phaseRef.current !== 'running') return;
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    ctl.current?.duck(true);
  };
  const duckUp = () => ctl.current?.duck(false);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (phaseRef.current !== 'running' || (e.target instanceof Element && e.target.closest('button, a'))) return;
    e.preventDefault();
    ctl.current?.jump();
  };

  const best = profile.jump.best;
  const granted = result?.outcome.status === 'granted' ? result.outcome : null;
  const reward = granted?.amount ?? 0;
  const pb = Boolean(granted?.personalBest && result && result.meters > 0);

  return (
    <div className="wrap wide">
      <div className="game-head">
        <h1 className="gname teal">CROC HOP</h1>
        <span className="pill" aria-live="off" ref={distRef}>
          0000 M
        </span>
        <span className="pill dim">BEST {fmtW(best)} M</span>
        <button
          type="button"
          className="iconbtn"
          aria-label={phase === 'paused' ? 'Resume' : 'Pause'}
          title="Pause (P)"
          disabled={phase !== 'running' && phase !== 'paused'}
          onClick={() => (phase === 'paused' ? resume() : pause())}
        >
          <svg viewBox="0 0 10 10" aria-hidden="true">
            <rect x="2" y="2" width="2" height="6" fill="currentColor" />
            <rect x="6" y="2" width="2" height="6" fill="currentColor" />
          </svg>
        </button>
      </div>

      <div
        ref={stage}
        className={`jstage${phase === 'crash' || phase === 'results' ? ' dead' : ''}${phase === 'crash' && !rm ? ' hit' : ''}`}
        tabIndex={-1}
        aria-label="Croc Hop play area. Press Space or tap to jump, hold the down arrow to duck."
        onPointerDown={onPointerDown}
      >
        <canvas ref={canvas} className="jcan" width={320} height={160} aria-hidden="true" />

        {phase === 'running' && (
          <button
            type="button"
            className="jduck"
            aria-label="Duck (hold)"
            tabIndex={-1}
            onPointerDown={duckDown}
            onPointerUp={duckUp}
            onPointerCancel={duckUp}
            onLostPointerCapture={duckUp}
            onContextMenu={(e) => e.preventDefault()}
          >
            ▼ DUCK
          </button>
        )}

        {phase === 'ready' && (
          <div className="jover">
            <div className="jcard">
              <Skeeter state="idle" size="none" className="jskeeter" decorative />
              <p className="jt">READY TO RUN?</p>
              <p className="jp">Skeeter runs on his own. Jump the junk, duck the seagulls. The longer you last, the faster it gets.</p>
              <p className="jkeys">
                <kbd>Space</kbd> <kbd>↑</kbd> or tap to jump · hold <kbd>↓</kbd> or DUCK to duck · <kbd>P</kbd> pause
              </p>
              <p className="jp small">
                Best: <b>{best ? `${fmtW(best)} m` : 'none yet'}</b> · 1 W per {JUMP_METERS_PER_W} m, up to {JUMP_MAX_W} W a run
              </p>
              <button ref={goBtn} type="button" className="arcade fl small" onClick={start}>
                <span className="big">START RUN ▶</span>
              </button>
            </div>
          </div>
        )}

        {phase === 'paused' && (
          <div className="jover">
            <div className="jcard">
              <p className="jt">PAUSED</p>
              <p className="jp small">Leaving now ends this run without a reward.</p>
              <button ref={resumeBtn} type="button" className="arcade fl small" onClick={resume}>
                <span className="big">RESUME</span>
                <span className="key">
                  <kbd>P</kbd>
                </span>
              </button>
              <Link to="/" className="btn2">
                Back to arcade
              </Link>
            </div>
          </div>
        )}

        {phase === 'running' && runStage > 0 && (
          <div key={runStage} className="jstage-up" aria-hidden="true">
            <span>FASTER!</span>
            <small>{runStage === 1 ? '5,000 M' : '10,000 M · TOP SPEED'}</small>
          </div>
        )}

        {phase === 'crash' && (
          <div className="wasted" aria-hidden="true">
            <span>WASTED</span>
          </div>
        )}

        {phase === 'results' && result && (
          <div className="jover">
            <div className="jcard over">
              <Skeeter state={pb ? 'perfect' : 'dead'} size="none" className="jskeeter" decorative />
              {pb && <p className="pbadge">★ NEW PERSONAL BEST ★</p>}
              <dl className="jstats">
                <div>
                  <dt>DISTANCE</dt>
                  <dd>{fmtW(result.meters)} m</dd>
                </div>
                <div>
                  <dt>BEST</dt>
                  <dd>{fmtW(Math.max(best, result.meters))} m</dd>
                </div>
              </dl>
              <div className="jreward" ref={rewardRef}>
                <span>
                  {reward >= JUMP_MAX_W ? `${JUMP_MAX_W} W · max reward for a run` : `${fmtW(result.meters)} m → ${reward} W (1 W per ${JUMP_METERS_PER_W} m)`}
                </span>
                <b>
                  <Coin />+{reward} W
                </b>
              </div>
              <div className="gacts">
                <button ref={againBtn} type="button" className="arcade fl small" onClick={start}>
                  <span className="big">PLAY AGAIN</span>
                </button>
                <Link to="/" className="btn2">
                  Back to arcade
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
      <p className="sr" aria-live="polite">
        {phase === 'running' && runStage > 0 ? `Faster: ${runStage === 1 ? '5,000' : '10,000'} metres.` : phase === 'paused' ? 'Paused.' : phase === 'crash' && result ? `Wasted. ${result.meters} metres.` : ''}
      </p>
      <p className="help lab">Space · ↑ · click or tap to jump. Hold ↓ (or the DUCK button) to duck under seagulls. P to pause. Cosmetics are visual only.</p>
    </div>
  );
}
