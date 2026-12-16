import { Link } from '@tanstack/react-router';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { prefersReducedMotion, useReducedMotion } from '../../daily-drive/lib/motion.ts';
import { Coin } from '../components/Coin.tsx';
import { flyCoins } from '../components/coinFx.ts';
import { finishTeethMatch, finishTeethRun } from '../progression/actions.ts';
import type { RunOutcome } from '../progression/ledger.ts';
import { announce } from '../progression/presentation.ts';
import { TEETH_CPU_WIN_W, TEETH_MAX_W, TEETH_SAFE_W } from '../progression/rewards.ts';
import { newRunId } from '../progression/runId.ts';
import { useProfile } from '../progression/store.ts';
import type { Grid } from '../sprites/grid.ts';
import { drawGrid } from '../sprites/render.ts';
import { ART_H, ART_W, bittenHandGrid, burstGrid, sceneGrid, TEETH_PAL, TOOTH_COUNT, toothBox, type HandKind, type Scene, type ToothState } from './art.ts';
import { cpuPick, newGame, nextRound, press, ROUNDS_TO_WIN, teethLeft, type Mode, type Side, type TeethGame } from './logic.ts';
import './teeth.css';

export const MODES: readonly { id: Mode; name: string; short: string; reward: string }[] = [
  { id: 'solo', name: 'AVOID THE BITE', short: 'Solo. Press as many safe teeth as you can.', reward: `${TEETH_SAFE_W} W per safe tooth, up to ${TEETH_MAX_W} W a run` },
  { id: 'cpu', name: 'PLAYER VS CPU', short: 'Take turns with the robot. Best of 3.', reward: `${TEETH_CPU_WIN_W} W for winning the match` },
  { id: 'pvp', name: 'PLAYER V PLAYER', short: 'Two players, one device. Best of 3.', reward: 'No W Credits, just bragging rights' },
];
const modeOf = (m: Mode) => MODES.find((x) => x.id === m)!;

/** Short name of a side, as the scoreboard shows it. */
function sideName(mode: Mode, s: Side): string {
  if (mode === 'pvp') return s === 0 ? 'P1' : 'P2';
  return s === 0 ? 'YOU' : 'CPU';
}
function handOf(mode: Mode, s: Side): Exclude<HandKind, 'bitten'> {
  if (mode === 'pvp') return s === 0 ? 'p1' : 'p2';
  return s === 0 ? 'p1' : 'cpu';
}
/** Colour class of a side: pink for Player 1 / you, teal for Player 2, gold for the CPU. */
function sideTone(mode: Mode, s: Side): 's0' | 's1' | 'cpu' {
  if (s === 0) return 's0';
  return mode === 'cpu' ? 'cpu' : 's1';
}
const humanTurn = (g: TeethGame) => g.mode !== 'cpu' || g.turn === 0;

type Phase = 'lobby' | 'play' | 'chomp' | 'reveal' | 'card';

/** Paints a pixel grid into a canvas at 1×; CSS scales it up with crisp pixels. */
function PixelCanvas({ grid, className, style }: { grid: Grid; className?: string; style?: CSSProperties }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext?.('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, grid[0]!.length, grid.length);
    drawGrid(ctx, grid, TEETH_PAL);
  }, [grid]);
  return <canvas ref={ref} className={className} style={style} width={grid[0]!.length} height={grid.length} aria-hidden="true" />;
}

function useScene(scene: Scene): Grid {
  const key = JSON.stringify(scene);
  // The key captures the whole scene, so an equal scene reuses the grid.
  return useMemo(() => sceneGrid(scene), [key]);
}

/**
 * The biggest whole-number scale (2×–4×) that fits the board's container, so pixels stay crisp.
 * Takes the element itself (from a callback ref): the board only mounts after the lobby.
 */
function useBoardScale(el: HTMLElement | null): number {
  const [scale, setScale] = useState(3);
  useLayoutEffect(() => {
    if (!el || typeof ResizeObserver !== 'function') return;
    const fit = () => setScale(Math.max(2, Math.min(4, Math.floor(el.clientWidth / ART_W))));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [el]);
  return scale;
}

const BURST = burstGrid();
const OPEN_SCENE: Scene = { kind: 'open', teeth: [] };

/** Croc Teeth: press Skeeter's teeth until one of them bites. Three modes, each opening on the lobby. */
export function CrocTeeth() {
  const profile = useProfile();
  const rm = useReducedMotion();
  const [mode, setMode] = useState<Mode>('solo');
  const [phase, setPhase] = useState<Phase>('lobby');
  // The live game lives in a ref (the source of truth for presses); `view` mirrors it for rendering.
  const live = useRef<TeethGame | null>(null);
  const [view, setView] = useState<TeethGame | null>(null);
  const [aim, setAim] = useState<number | null>(null);
  const [cpuAim, setCpuAim] = useState<number | null>(null);
  const [drop, setDrop] = useState<number | null>(null);
  const [flash, setFlash] = useState(false);
  const [outcome, setOutcome] = useState<RunOutcome | null>(null);
  const timers = useRef(new Set<number>());
  const [wrap, setWrap] = useState<HTMLDivElement | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const cardBtn = useRef<HTMLButtonElement>(null);
  const rewardRef = useRef<HTMLDivElement>(null);
  const scale = useBoardScale(wrap);

  const later = useCallback((id: string, ms: number, fn: () => void) => {
    const t = window.setTimeout(() => {
      timers.current.delete(t);
      if (live.current?.id === id) fn(); // a newer game (or leaving) makes it a no-op
    }, ms);
    timers.current.add(t);
  }, []);
  const clearTimers = useCallback(() => {
    for (const t of timers.current) window.clearTimeout(t);
    timers.current.clear();
  }, []);

  // Leaving the screen drops an unfinished game and every pending step.
  useEffect(
    () => () => {
      clearTimers();
      live.current = null;
    },
    [clearTimers],
  );

  const show = (g: TeethGame) => {
    live.current = g;
    setView(g);
  };

  const start = (m: Mode = mode) => {
    clearTimers();
    setMode(m);
    show(newGame(m, newRunId(m === 'cpu' ? 'cpu' : 'teeth')));
    setAim(null);
    setCpuAim(null);
    setDrop(null);
    setFlash(false);
    setOutcome(null);
    setPhase('play');
    requestAnimationFrame(() => stage.current?.focus({ preventScroll: true }));
  };

  const toLobby = () => {
    clearTimers();
    live.current = null;
    setView(null);
    setPhase('lobby');
  };

  /** The bite: shut the mouth on the finger, reopen to show the sore tooth, then the card. */
  const chomp = (g: TeethGame) => {
    const rmNow = prefersReducedMotion();
    setPhase('chomp');
    if (rmNow) setDrop(26);
    else {
      setDrop(9);
      later(g.id, 70, () => setDrop(18));
      later(g.id, 140, () => setDrop(26));
    }
    later(g.id, rmNow ? 700 : 1240, () => {
      setDrop(null);
      setPhase('reveal');
    });
    later(g.id, rmNow ? 1000 : 1900, () => setPhase('card'));
  };

  const pressTooth = useCallback(
    (i: number) => {
      const cur = live.current;
      if (!cur || cur.status !== 'play') return;
      const who = sideName(cur.mode, cur.turn);
      const { state, result } = press(cur, i);
      if (result === 'ignored') return;
      show(state);
      if (result === 'safe') {
        const next = state.mode === 'solo' ? '' : state.mode === 'cpu' ? (state.turn === 0 ? ' Your turn.' : ' CPU’s turn.') : ` ${sideName('pvp', state.turn)}’s turn.`;
        announce(`${state.mode === 'cpu' && who === 'CPU' ? 'CPU pressed' : 'Pressed'} tooth ${i + 1}. Safe. ${teethLeft(state)} teeth left.${next}`);
        return;
      }
      if (result === 'fresh-mouth') {
        announce(`All safe teeth pressed! Skeeter opens a fresh mouth with a new sore tooth. Streak ${state.streak}.`);
        setFlash(true);
        later(state.id, prefersReducedMotion() ? 700 : 1100, () => setFlash(false));
        return;
      }
      // A bite. The reward is committed right now, before (and independently of) the animation.
      setAim(null);
      setCpuAim(null);
      if (state.status === 'over' && state.mode === 'solo') setOutcome(finishTeethRun(state.id, state.streak));
      else if (state.status === 'over' && state.mode === 'cpu') setOutcome(finishTeethMatch(state.id, state.winner === 0));
      const bitten = sideName(state.mode, state.bitten!.side);
      announce(`Chomp! Tooth ${i + 1} was the sore one. ${bitten === 'YOU' ? 'You got' : `${bitten} got`} bitten.`);
      chomp(state);
    },
    [later],
  );

  // The CPU's turn: it hovers over a tooth for a moment, then presses it.
  useEffect(() => {
    if (phase !== 'play' || !view || view.mode !== 'cpu' || view.turn !== 1 || view.status !== 'play') return;
    const pick = cpuPick(view);
    const rmNow = prefersReducedMotion();
    const t1 = window.setTimeout(() => setCpuAim(pick), rmNow ? 150 : 550);
    const t2 = window.setTimeout(
      () => {
        setCpuAim(null);
        pressTooth(pick);
      },
      rmNow ? 450 : 1300,
    );
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [phase, view, pressTooth]);

  // Focus and coins follow the card.
  useEffect(() => {
    if (phase !== 'card') return;
    cardBtn.current?.focus({ preventScroll: true });
    cardBtn.current?.closest('.tcard')?.scrollIntoView?.({ block: 'nearest', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    if (outcome?.status === 'granted' && outcome.amount > 0) flyCoins(rewardRef.current, outcome.amount);
  }, [phase, outcome]);

  const nextRoundNow = () => {
    const cur = live.current;
    if (!cur) return;
    show(nextRound(cur));
    setPhase('play');
    requestAnimationFrame(() => stage.current?.focus({ preventScroll: true }));
  };

  // ---------------------------------------------------------------- the scene on the board
  const g = view;
  const revealing = phase === 'reveal' || phase === 'card';
  const states: ToothState[] = Array.from({ length: TOOTH_COUNT }, (_, i) => {
    if (!g) return 'idle';
    if (revealing && g.bitten?.tooth === i) return 'sore';
    if (g.pressed[i]) return 'pressed';
    if (phase === 'play' && humanTurn(g) && aim === i) return 'aim';
    return 'idle';
  });
  let scene: Scene = OPEN_SCENE;
  if (g && phase === 'chomp' && drop !== null) {
    scene = drop >= 26 ? { kind: 'chomp', caught: handOf(g.mode, g.bitten!.side) } : { kind: 'closing', teeth: states, drop };
  } else if (g) {
    const pointer =
      phase !== 'play'
        ? undefined
        : cpuAim !== null && g.mode === 'cpu' && g.turn === 1
          ? { hand: 'cpu' as const, tooth: cpuAim }
          : aim !== null && humanTurn(g)
            ? { hand: handOf(g.mode, g.turn), tooth: aim }
            : undefined;
    scene = { kind: 'open', teeth: states, pointer };
  }
  const board = useScene(scene);
  const lobbyArt = useScene(OPEN_SCENE);

  const best = profile.teeth.best;
  const m = modeOf(g?.mode ?? mode);
  const locked = !g || phase !== 'play' || !humanTurn(g);

  return (
    <div className="wrap wide">
      <div className="game-head">
        <h1 className="gname lime">{phase === 'lobby' ? 'CROC TEETH' : m.name}</h1>
        {phase !== 'lobby' && g?.mode === 'solo' && (
          <>
            <span className="pill" aria-live="off">
              SAFE {g.streak}
            </span>
            <span className="pill dim">BEST {best}</span>
          </>
        )}
        {phase !== 'lobby' && g && g.mode !== 'solo' && (
          <>
            <span className={`pill ${sideTone(g.mode, 0)}`}>
              {sideName(g.mode, 0)} {g.score[0]}
            </span>
            <span className="pill dim">{g.score[0] === ROUNDS_TO_WIN - 1 && g.score[1] === ROUNDS_TO_WIN - 1 ? 'DECIDER' : `ROUND ${g.round}/3`}</span>
            <span className={`pill ${sideTone(g.mode, 1)}`}>
              {g.score[1]} {sideName(g.mode, 1)}
            </span>
          </>
        )}
      </div>

      {phase === 'lobby' && (
        <div className="tlobby">
          <div className="tl-art">
            <PixelCanvas grid={lobbyArt} />
          </div>
          <div className="tl-body">
            <h2>ONE OF THESE TEETH IS SORE</h2>
            <p>Press Skeeter’s teeth one at a time. Hit the sore one and he bites.</p>
            <fieldset className="tmodes">
              <legend>PICK A MODE</legend>
              {MODES.map((x) => (
                <label key={x.id} className={`tmode${mode === x.id ? ' on' : ''}`}>
                  <input type="radio" name="teeth-mode" value={x.id} checked={mode === x.id} onChange={() => setMode(x.id)} />
                  <b>{x.name}</b>
                  <span>{x.short}</span>
                </label>
              ))}
            </fieldset>
            <p className="tl-reward">
              <Coin /> {modeOf(mode).reward}
            </p>
            <p className="tl-best">
              Best streak: <b>{best || 'none yet'}</b> · CPU matches won: <b>{profile.teeth.cpuWins}</b>
            </p>
            <button type="button" className="arcade small limeb" onClick={() => start()}>
              <span className="big">START ▶</span>
            </button>
          </div>
        </div>
      )}

      {phase !== 'lobby' && g && (
        <div className="tplay">
          <TurnBanner g={g} phase={phase} flash={flash} />
          <div className="tboardwrap" ref={setWrap}>
            <div
              ref={stage}
              className={`tstage${phase === 'chomp' && drop !== null && drop >= 26 && !rm ? ' shake' : ''}`}
              style={{ width: ART_W * scale, height: ART_H * scale }}
              tabIndex={-1}
              role="group"
              aria-label="Skeeter’s teeth. One of them is sore."
            >
              <PixelCanvas grid={board} className="tart" />
              {(phase === 'play' || revealing) &&
                Array.from({ length: TOOTH_COUNT }, (_, i) => {
                  const b = toothBox(i);
                  const pressed = g.pressed[i]!;
                  const sore = revealing && g.bitten?.tooth === i;
                  return (
                    <button
                      key={i}
                      type="button"
                      className="ttooth"
                      style={{ left: `${(b.x / ART_W) * 100}%`, top: `${(b.y / ART_H) * 100}%`, width: `${(b.w / ART_W) * 100}%`, height: `${(b.h / ART_H) * 100}%` }}
                      aria-label={`Tooth ${i + 1}${sore ? ', the sore one' : pressed ? ', pressed' : ''}`}
                      aria-disabled={locked || pressed}
                      onPointerEnter={() => setAim(i)}
                      onPointerLeave={() => setAim((a) => (a === i ? null : a))}
                      onFocus={() => setAim(i)}
                      onBlur={() => setAim((a) => (a === i ? null : a))}
                      onClick={() => {
                        if (!locked && !pressed) pressTooth(i);
                      }}
                    />
                  );
                })}
              {phase === 'chomp' && drop !== null && drop >= 26 && (
                <div className="tburst" aria-hidden="true">
                  <PixelCanvas grid={BURST} style={{ width: BURST[0]!.length * scale, height: BURST.length * scale }} />
                  <span>CHOMP!</span>
                </div>
              )}
              {flash && (
                <div className="tflash" aria-hidden="true">
                  FRESH MOUTH!
                </div>
              )}
            </div>
          </div>
          {phase === 'play' && (
            <p className="tleft lab">
              {teethLeft(g)} TEETH LEFT · 1 IS SORE{g.mode === 'solo' && g.mouth > 1 ? ` · MOUTH ${g.mouth}` : ''}
            </p>
          )}

          {phase === 'card' && (
            <ResultCard g={g} outcome={outcome} best={best} btnRef={cardBtn} rewardRef={rewardRef} onNext={nextRoundNow} onAgain={() => start(g.mode)} onLobby={toLobby} />
          )}

          {phase === 'play' && (
            <div className="gacts">
              <button type="button" className="btn2" onClick={toLobby}>
                Quit to lobby
              </button>
            </div>
          )}
          {phase === 'play' && <p className="help lab">{g.mode === 'pvp' ? 'Player v Player earns no W Credits.' : 'Quitting ends this game without a reward.'}</p>}
        </div>
      )}
    </div>
  );
}

function TurnBanner({ g, phase, flash }: { g: TeethGame; phase: Phase; flash: boolean }) {
  if (phase !== 'play') {
    const who = g.bitten ? sideName(g.mode, g.bitten.side) : '';
    return <p className="tturn bite">{who === 'YOU' ? 'YOU GOT BITTEN!' : `${who} GOT BITTEN!`}</p>;
  }
  if (g.mode === 'solo') return <p className="tturn solo">{flash ? 'ALL CLEAR! NEW SORE TOOTH' : 'PICK A TOOTH. ONE OF THEM HURTS.'}</p>;
  if (g.mode === 'cpu') return <p className={`tturn ${sideTone('cpu', g.turn)}`}>{g.turn === 0 ? 'YOUR TURN' : 'CPU IS PICKING…'}</p>;
  return (
    <p className={`tturn ${sideTone('pvp', g.turn)}`}>
      {sideName('pvp', g.turn)}’S TURN
      <small>PASS THE DEVICE</small>
    </p>
  );
}

function ResultCard({
  g,
  outcome,
  best,
  btnRef,
  rewardRef,
  onNext,
  onAgain,
  onLobby,
}: {
  g: TeethGame;
  outcome: RunOutcome | null;
  best: number;
  btnRef: RefObject<HTMLButtonElement | null>;
  rewardRef: RefObject<HTMLDivElement | null>;
  onNext: () => void;
  onAgain: () => void;
  onLobby: () => void;
}) {
  const bitten = g.bitten!.side;
  const hand = useMemo(() => bittenHandGrid(handOf(g.mode, bitten)), [g.mode, bitten]);
  const amount = outcome?.status === 'granted' ? outcome.amount : 0;
  const lead = `${Math.max(g.score[0], g.score[1])}–${Math.min(g.score[0], g.score[1])}`;

  if (g.status === 'round-over') {
    const tied = g.score[0] === g.score[1];
    const leader: Side = g.score[0] > g.score[1] ? 0 : 1;
    return (
      <div className="tcard">
        <PixelCanvas grid={hand} className="thand" />
        <p className="tbig">{tied ? `${lead} · DECIDER NEXT` : `${sideName(g.mode, leader)} ${sideName(g.mode, leader) === 'YOU' ? 'LEAD' : 'LEADS'} ${lead}`}</p>
        <p className="tnote">{bitten === 0 && g.mode === 'cpu' ? 'You go first next round.' : `${sideName(g.mode, bitten)} goes first next round.`}</p>
        <div className="gacts">
          <button ref={btnRef} type="button" className="arcade small limeb" onClick={onNext}>
            <span className="big">NEXT ROUND ▶</span>
          </button>
        </div>
      </div>
    );
  }

  const score = `${g.score[0]}–${g.score[1]}`;
  return (
    <div className="tcard">
      <PixelCanvas grid={hand} className="thand" />
      {g.mode === 'solo' && outcome?.status === 'granted' && outcome.personalBest && <p className="pbadge">★ NEW PERSONAL BEST ★</p>}
      {g.mode === 'solo' ? (
        <dl className="jstats">
          <div>
            <dt>SAFE TEETH</dt>
            <dd>{g.streak}</dd>
          </div>
          <div>
            <dt>BEST</dt>
            <dd>{Math.max(best, g.streak)}</dd>
          </div>
        </dl>
      ) : (
        <p className="tbig">{g.winner === 0 && g.mode === 'cpu' ? `YOU WIN ${score}` : `${sideName(g.mode, g.winner!)} WINS ${g.winner === 0 ? score : `${g.score[1]}–${g.score[0]}`}`}</p>
      )}
      {g.mode !== 'pvp' ? (
        <div className="jreward" ref={rewardRef}>
          <span>
            {g.mode === 'solo'
              ? amount >= TEETH_MAX_W
                ? `${TEETH_MAX_W} W · max reward for a run`
                : `${g.streak} safe ${g.streak === 1 ? 'tooth' : 'teeth'} → ${amount} W`
              : g.winner === 0
                ? 'Match won'
                : `Win the match to earn ${TEETH_CPU_WIN_W} W`}
          </span>
          <b>
            <Coin />+{amount} W
          </b>
        </div>
      ) : (
        <p className="tnote">Player v Player earns no W Credits.</p>
      )}
      <div className="gacts">
        <button ref={btnRef} type="button" className="arcade small limeb" onClick={onAgain}>
          <span className="big">{g.mode === 'solo' ? 'PLAY AGAIN' : 'REMATCH'}</span>
        </button>
        <button type="button" className="btn2" onClick={onLobby}>
          Lobby
        </button>
        <Link to="/" className="btn2">
          Back to arcade
        </Link>
      </div>
    </div>
  );
}
