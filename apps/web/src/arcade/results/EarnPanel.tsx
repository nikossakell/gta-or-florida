import { Link } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import type { StoredResult } from '../../lib/storage.ts';
import { useReducedMotion } from '../../daily-drive/lib/motion.ts';
import { Coin } from '../components/Coin.tsx';
import { flyCoins } from '../components/coinFx.ts';
import { fmtW } from '../progression/actions.ts';
import { announce, isDailyFresh, markDailyPresented, releaseWallet } from '../progression/presentation.ts';
import { DAILY_MAX_W } from '../progression/rewards.ts';
import { useProfile } from '../progression/store.ts';

const STEP_MS = 380;

/**
 * W Credits for a Daily Drive result. The claim was committed (and saved) when the round finished;
 * this only presents it. A claim granted in this page session counts up once, after the score reveal;
 * any later visit shows it as already collected. Archive rounds and replays pay nothing.
 */
export function EarnPanel({ result, practice, revealDone }: { result: StoredResult; practice: boolean; revealDone: boolean }) {
  const claim = useProfile().daily[result.date];
  const rm = useReducedMotion();
  const [fresh] = useState(() => !practice && Boolean(claim) && isDailyFresh(result.date));
  const [shown, setShown] = useState(fresh ? 0 : 4);
  const [flash, setFlash] = useState(false);
  const totalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!fresh || !claim || !revealDone) return;
    const key = `daily:${result.date}`;
    const finish = () => {
      setShown(4);
      releaseWallet(key);
      markDailyPresented(result.date);
      announce(`Daily Drive reward: ${claim.amount} W Credits added.`);
    };
    if (rm) {
      finish();
      return;
    }
    const timers: number[] = [];
    for (let i = 1; i <= 3; i++) timers.push(window.setTimeout(() => setShown(i), i * STEP_MS));
    timers.push(
      window.setTimeout(() => {
        setFlash(true);
        flyCoins(totalRef.current, Math.ceil(claim.amount / 8));
        finish();
      }, 4 * STEP_MS),
    );
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [fresh, claim, revealDone, rm, result.date]);

  if (practice || result.mode === 'archive') {
    return (
      <section className="earn panel replay" aria-labelledby="earn-title">
        <h2 id="earn-title">{practice ? 'REPLAY' : 'PAST ROUND'} · +0 W</h2>
        <p className="enote">
          {practice ? 'Replays are just for fun.' : 'Past rounds are just for fun.'} W Credits only come from the first finish of today’s drive.
        </p>
        <GoLinks />
      </section>
    );
  }

  if (!claim) {
    return (
      <section className="earn panel none" aria-labelledby="earn-title">
        <h2 id="earn-title">NO W CREDITS FOR THIS DRIVE</h2>
        <p className="enote">This drive was finished before W Credits arrived. Today’s next drive pays up to {DAILY_MAX_W} W.</p>
        <GoLinks />
      </section>
    );
  }

  const rows: [string, number][] = [
    ['Drive completed', claim.completion],
    [`Correct answers ${claim.score}/${claim.total}`, claim.correct],
    ['Perfect score bonus', claim.perfect],
  ];
  return (
    <section className="earn panel" aria-labelledby="earn-title">
      <h2 id="earn-title">W CREDITS EARNED</h2>
      <div className="ledger-rows">
        {rows.map(([label, amount], i) => (
          <div key={label} className={`erow${shown > i ? (fresh ? ' in' : '') : ' pend'}`}>
            <span>{label}</span>
            <b>+{fmtW(amount)} W</b>
          </div>
        ))}
      </div>
      <div ref={totalRef} className={`etotal${flash ? ' flashgold' : ''}${shown >= 4 ? '' : ' pend-total'}`}>
        <span>TOTAL</span>
        <b>
          <Coin />+{shown >= 4 ? fmtW(claim.amount) : '…'} W
        </b>
      </div>
      <p className="enote">{fresh && shown < 4 ? 'Adding to your wallet…' : '✓ Collected. Saved in this browser.'}</p>
      <GoLinks />
    </section>
  );
}

function GoLinks() {
  return (
    <div className="row2 earn-go">
      <Link to="/" className="btn2">
        Back to arcade
      </Link>
      <Link to="/garage" className="btn2 goldb">
        Spend in Skeeter’s Garage
      </Link>
    </div>
  );
}
