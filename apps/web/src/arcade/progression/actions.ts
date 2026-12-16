/**
 * App-level actions: commit a transaction (saved immediately), then queue presentation hints.
 * Components call these; they never touch the wallet directly.
 */
import type { StoredResult } from '../../lib/storage.ts';
import type { CosmeticId, RemovableSlot } from './catalog.ts';
import { claimDailyDrive, claimJumpRun, claimMemoryCase, claimTeethMatch, claimTeethRun, equip, purchase, unequip, type DailyOutcome, type EquipOutcome, type PurchaseOutcome, type RunOutcome } from './ledger.ts';
import { announce, holdWallet, markDailyFresh, notify } from './presentation.ts';
import type { MemoryLevel } from './rewards.ts';
import { commit } from './store.ts';

export const fmtW = (n: number) => n.toLocaleString('en-US');

/**
 * First scored completion of a daily challenge. Called by the Daily Drive session right after the
 * result is saved for the first time; archive rounds and replays are ineligible by mode.
 */
export function grantDailyDriveReward(result: StoredResult, challengeId: string): DailyOutcome {
  const outcome = commit((p) =>
    claimDailyDrive(p, { date: result.date, challengeId, number: result.number, score: result.score, total: result.total, mode: result.mode }, new Date()),
  );
  if (outcome.status === 'granted') {
    // The results screen counts the breakdown up, then releases this hold so the wallet catches up.
    holdWallet(`daily:${result.date}`, outcome.claim.amount);
    markDailyFresh(result.date);
  }
  return outcome;
}

export function finishJumpRun(runId: string, meters: number): RunOutcome {
  const outcome = commit((p) => claimJumpRun(p, { runId, meters }));
  if (outcome.status === 'granted' && outcome.amount > 0) {
    notify(`+${fmtW(outcome.amount)} W`, 'earn');
    announce(`You earned ${outcome.amount} W Credits.`);
  }
  return outcome;
}

export function finishMemoryCase(runId: string, moves: number, level: MemoryLevel = 'easy'): RunOutcome {
  const outcome = commit((p) => claimMemoryCase(p, { runId, moves, level }));
  if (outcome.status === 'granted' && outcome.amount > 0) {
    notify(`+${fmtW(outcome.amount)} W`, 'earn');
    announce(`Case closed in ${moves} moves. You earned ${outcome.amount} W Credits.`);
  }
  return outcome;
}

export function finishTeethRun(runId: string, safeTeeth: number): RunOutcome {
  const outcome = commit((p) => claimTeethRun(p, { runId, safeTeeth }));
  if (outcome.status === 'granted' && outcome.amount > 0) {
    notify(`+${fmtW(outcome.amount)} W`, 'earn');
    announce(`You earned ${outcome.amount} W Credits.`);
  }
  return outcome;
}

export function finishTeethMatch(runId: string, won: boolean): RunOutcome {
  const outcome = commit((p) => claimTeethMatch(p, { runId, won }));
  if (outcome.status === 'granted' && outcome.amount > 0) {
    notify(`+${fmtW(outcome.amount)} W`, 'earn');
    announce(`You beat the CPU. You earned ${outcome.amount} W Credits.`);
  }
  return outcome;
}

export function buyCosmetic(id: CosmeticId | string): PurchaseOutcome {
  const outcome = commit((p) => purchase(p, id));
  if (outcome.status === 'purchased') {
    notify(`−${fmtW(outcome.item.price)} W`, 'spend');
    announce(`Purchased ${outcome.item.name}. Balance ${fmtW(outcome.balance)} W Credits.`);
  }
  return outcome;
}

export function equipCosmetic(id: CosmeticId | string): EquipOutcome {
  return commit((p) => equip(p, id));
}

export function removeCosmetic(slot: RemovableSlot): EquipOutcome {
  return commit((p) => unequip(p, slot));
}
