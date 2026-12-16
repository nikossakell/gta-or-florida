/**
 * Dev panel section for W Credits and Skeeter's Garage. Unlike the Daily Drive previews above it, these
 * controls change the REAL local profile (localStorage `gof:v1:arcade`), so the garage, the wallet and
 * the results screen can be tested by hand. Development builds only.
 */
import { utcDate } from '@gof/core';
import { useId, useState, type FormEvent } from 'react';
import { buyCosmetic, finishJumpRun, finishMemoryCase, finishTeethMatch, finishTeethRun, fmtW } from '../../arcade/progression/actions.ts';
import { PAID_ITEMS } from '../../arcade/progression/catalog.ts';
import { paidOwnedCount } from '../../arcade/progression/profile.ts';
import { newRunId } from '../../arcade/progression/runId.ts';
import { getProfile, useProfile } from '../../arcade/progression/store.ts';
import {
  addCredits,
  claimDailyForScore,
  clearDailyClaims,
  lockedTotal,
  lockPaid,
  nextLockedItem,
  resetLook,
  resetProfile,
  setCredits,
  unlockAll,
} from '../../arcade/dev/economy.ts';

export function ArcadeDevTools() {
  const profile = useProfile();
  const [status, setStatus] = useState('');
  const [amount, setAmount] = useState('500');
  const [confirmReset, setConfirmReset] = useState(false);
  const inputId = useId();
  const today = utcDate();
  const next = nextLockedItem(profile);
  const claim = profile.daily[today];

  const btn = (label: string, onClick: () => string) => (
    <button key={label} type="button" onClick={() => setStatus(onClick())}>
      {label}
    </button>
  );
  // Read the just-committed profile: the hook's value is from the last render.
  const balance = () => `Balance ${fmtW(getProfile().credits)} W.`;

  const onSet = (e: FormEvent) => {
    e.preventDefault();
    const n = Number(amount.replace(/[,\s]/g, ''));
    if (!Number.isFinite(n) || n < 0) {
      setStatus('Enter a whole number of W, 0 or more.');
      return;
    }
    setCredits(n);
    setStatus(`Set. ${balance()}`);
  };

  return (
    <section aria-labelledby={`${inputId}-h`}>
      <h3 id={`${inputId}-h`}>W CREDITS AND GARAGE (REAL PROFILE)</h3>
      <p>These change your saved arcade profile in this browser, unlike the previews above.</p>
      <dl className="dev-stats">
        <div>
          <dt>Balance</dt>
          <dd>{fmtW(profile.credits)} W</dd>
        </div>
        <div>
          <dt>Earned / spent</dt>
          <dd>
            {fmtW(profile.earnedTotal)} / {fmtW(profile.spentTotal)}
          </dd>
        </div>
        <div>
          <dt>Unlocked</dt>
          <dd>
            {paidOwnedCount(profile)}/{PAID_ITEMS.length}
          </dd>
        </div>
        <div>
          <dt>Next item</dt>
          <dd>{next ? `${next.name} · ${fmtW(next.price)} W` : 'all owned'}</dd>
        </div>
        <div>
          <dt>Today’s drive</dt>
          <dd>{claim ? `paid ${claim.amount} W (${claim.score}/${claim.total})` : 'not claimed'}</dd>
        </div>
      </dl>

      <h3>WALLET</h3>
      <div className="row">
        {[10, 100, 1_000, 10_000].map((n) => btn(`+${fmtW(n)}`, () => (addCredits(n), `Added ${fmtW(n)} W. ${balance()}`)))}
        {btn('−100', () => (addCredits(-100), `Took up to 100 W. ${balance()}`))}
        {btn('Zero', () => (setCredits(0), `Wallet emptied. ${balance()}`))}
      </div>
      <form className="dev-form" onSubmit={onSet}>
        <label htmlFor={inputId}>Set balance</label>
        <input id={inputId} inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <button type="submit">Set</button>
      </form>
      <div className="row">
        {btn('1 W short of next item', () => {
          if (!next) return 'Everything is owned already.';
          setCredits(next.price - 1);
          return `${balance()} ${next.name} costs ${fmtW(next.price)} W: the garage should say 1 W is missing.`;
        })}
        {btn('Exactly next item', () => {
          if (!next) return 'Everything is owned already.';
          setCredits(next.price);
          return `${balance()} Buying ${next.name} should leave 0 W.`;
        })}
        {btn('Enough for everything', () => {
          const total = lockedTotal(getProfile());
          setCredits(total);
          return `${balance()} That buys every locked item.`;
        })}
      </div>

      <h3>EARN THROUGH THE REAL REWARDS</h3>
      <p>Daily Drive pays once per UTC date; clear the claims to earn today’s again.</p>
      <div className="row">
        {[0, 1, 2, 3, 4, 5].map((s) =>
          btn(`Drive ${s}/5`, () => {
            const o = claimDailyForScore(today, s);
            if (o.status === 'granted') return `Daily Drive ${s}/5 paid ${o.claim.amount} W. ${balance()}`;
            if (o.status === 'already-claimed') return `Already paid today (${o.claim.amount} W). Clear the claims to try again.`;
            return 'Not eligible.';
          }),
        )}
        {btn('Clear Daily Drive claims', () => `Cleared ${clearDailyClaims().cleared} claim(s).`)}
      </div>
      <div className="row">
        {[250, 1_000, 2_500, 9_000].map((m) =>
          btn(`Croc Hop ${fmtW(m)} m`, () => {
            const o = finishJumpRun(newRunId('jump'), m);
            return o.status === 'granted' ? `Croc Hop run of ${fmtW(m)} m paid ${o.amount} W. ${balance()}` : `Run not paid (${o.status}).`;
          }),
        )}
      </div>
      <div className="row">
        {[6, 10, 14].map((moves) =>
          btn(`Files in ${moves} moves`, () => {
            const o = finishMemoryCase(newRunId('mem'), moves);
            return o.status === 'granted' ? `Case in ${moves} moves paid ${o.amount} W. ${balance()}` : `Case not paid (${o.status}).`;
          }),
        )}
      </div>
      <div className="row">
        {([['medium', 16], ['medium', 30], ['hard', 24], ['hard', 45]] as const).map(([level, moves]) =>
          btn(`Files ${level} in ${moves}`, () => {
            const o = finishMemoryCase(newRunId('mem'), moves, level);
            return o.status === 'granted' ? `${level} case in ${moves} moves paid ${o.amount} W. ${balance()}` : `Case not paid (${o.status}).`;
          }),
        )}
      </div>
      <div className="row">
        {[3, 9, 20].map((safe) =>
          btn(`Teeth: ${safe} safe`, () => {
            const o = finishTeethRun(newRunId('teeth'), safe);
            return o.status === 'granted' ? `Avoid the Bite run of ${safe} safe teeth paid ${o.amount} W. ${balance()}` : `Run not paid (${o.status}).`;
          }),
        )}
        {[true, false].map((won) =>
          btn(`Teeth: CPU match ${won ? 'won' : 'lost'}`, () => {
            const o = finishTeethMatch(newRunId('cpu'), won);
            return o.status === 'granted' ? `CPU match ${won ? 'won' : 'lost'}: paid ${o.amount} W. ${balance()}` : `Match not paid (${o.status}).`;
          }),
        )}
      </div>

      <h3>GARAGE</h3>
      <div className="row">
        {btn('Buy next item (real purchase)', () => {
          if (!next) return 'Everything is owned already.';
          const o = buyCosmetic(next.id);
          if (o.status === 'purchased') return `Bought ${o.item.name} for ${fmtW(o.item.price)} W. ${balance()}`;
          if (o.status === 'insufficient') return `Can’t afford ${o.item.name}: ${fmtW(o.missing)} W missing.`;
          return `Not bought (${o.status}).`;
        })}
        {btn('Unlock all', () => (unlockAll(), 'Every cosmetic unlocked, no W spent.'))}
        {btn('Lock paid items', () => (lockPaid(), 'Back to the free starter items; anything locked was unequipped.'))}
        {btn('Reset look', () => (resetLook(), 'Starter look equipped.'))}
        <a className="dev-link" href="/garage">
          Open Skeeter’s Garage
        </a>
      </div>

      <h3>RESET</h3>
      <div className="row">
        {confirmReset ? (
          <>
            <button
              type="button"
              onClick={() => {
                resetProfile();
                setConfirmReset(false);
                setStatus('Arcade profile reset: 0 W, starter items, no claims or bests.');
              }}
            >
              Confirm reset
            </button>
            <button type="button" onClick={() => setConfirmReset(false)}>
              Cancel
            </button>
          </>
        ) : (
          <button type="button" onClick={() => setConfirmReset(true)}>
            Reset arcade profile…
          </button>
        )}
      </div>
      <p className="dev-status" role="status">
        {status}
      </p>
    </section>
  );
}

