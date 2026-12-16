import { utcDate } from '@gof/core';
import { computeStats, getResult, getResults } from '../../lib/storage.ts';
import { PAID_ITEMS } from '../progression/catalog.ts';
import { fmtW } from '../progression/actions.ts';
import { paidOwnedCount } from '../progression/profile.ts';
import { useProfile } from '../progression/store.ts';
import { Dialog } from './Dialog.tsx';

/** Player stats across the Daily Drive and the arcade extras (all from this browser). */
export function StatsDialog({ onClose }: { onClose: () => void }) {
  const profile = useProfile();
  const todayDate = utcDate();
  const stats = computeStats(getResults(), todayDate);
  const todayResult = getResult(todayDate);
  const rows: [string, string][] = [
    ['DRIVES PLAYED', String(stats.played)],
    ['DRIVE STREAK', `${stats.streak} DAY${stats.streak === 1 ? '' : 'S'}`],
    ['BEST DRIVE', stats.best ? `${stats.best.score}/${stats.best.total}` : '—'],
    ['TODAY', todayResult ? `${todayResult.score}/${todayResult.total}` : '—'],
    ['JUMP BEST', profile.jump.best ? `${fmtW(profile.jump.best)} M` : '—'],
    ['FILES BEST', profile.memory.best ? `${profile.memory.best} MOVES` : '—'],
    ['FILES MEDIUM', profile.memory.bestMedium ? `${profile.memory.bestMedium} MOVES` : '—'],
    ['FILES HARD', profile.memory.bestHard ? `${profile.memory.bestHard} MOVES` : '—'],
    ['TEETH BEST', profile.teeth.best ? `${profile.teeth.best} SAFE` : '—'],
    ['CPU MATCHES WON', `${profile.teeth.cpuWins}/${profile.teeth.cpuMatches}`],
    ['W CREDITS', fmtW(profile.credits)],
    ['COSMETICS', `${paidOwnedCount(profile)}/${PAID_ITEMS.length}`],
  ];
  return (
    <Dialog title="PLAYER STATS" onClose={onClose}>
      <dl className="mstats">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mnote">Stats and W Credits live only in this browser.</p>
      <button type="button" className="btn2" onClick={onClose}>
        Close
      </button>
    </Dialog>
  );
}
