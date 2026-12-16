import { utcDate } from '@gof/core';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  devAdjustCredits,
  devClearDailyClaims,
  devLockPaid,
  devResetProfile,
  devSetCredits,
  devUnlockAll,
  DEV_MAX_CREDITS,
  lockedTotal,
  nextLockedItem,
} from '../src/arcade/dev/economy.ts';
import { CATALOG, DEFAULT_LOOK, FREE_ITEM_IDS, PAID_TOTAL_PRICE } from '../src/arcade/progression/catalog.ts';
import { purchase } from '../src/arcade/progression/ledger.ts';
import { defaultProfile, type PlayerProfile } from '../src/arcade/progression/profile.ts';
import { getProfile, PROFILE_KEY, resetProfileStoreForTests } from '../src/arcade/progression/store.ts';
import { resetPresentationForTests } from '../src/arcade/progression/presentation.ts';
import { ArcadeDevTools } from '../src/daily-drive/dev/ArcadeDevTools.tsx';

beforeEach(() => {
  resetProfileStoreForTests();
  resetPresentationForTests();
});

const p0 = (patch: Partial<PlayerProfile> = {}): PlayerProfile => ({ ...defaultProfile(), ...patch });

describe('dev economy transactions', () => {
  it('adds and takes credits without ever going negative or past the cap', () => {
    const a = devAdjustCredits(p0(), 500).profile;
    expect(a).toMatchObject({ credits: 500, earnedTotal: 500 });
    expect(devAdjustCredits(a, -800).profile).toMatchObject({ credits: 0, earnedTotal: 500 });
    expect(devAdjustCredits(a, Number.MAX_SAFE_INTEGER).profile.credits).toBe(DEV_MAX_CREDITS);
    const same = p0();
    expect(devAdjustCredits(same, -10).profile).toBe(same); // nothing to take: no write
  });

  it('sets an exact whole balance and leaves the totals alone', () => {
    const p = devSetCredits(p0({ earnedTotal: 40, spentTotal: 30 }), 1234.9).profile;
    expect(p).toMatchObject({ credits: 1234, earnedTotal: 40, spentTotal: 30 });
    expect(devSetCredits(p, -5).profile.credits).toBe(0);
    expect(devSetCredits(p, Number.NaN).profile.credits).toBe(0);
  });

  it('finds the next item to buy and the cost of everything still locked', () => {
    expect(nextLockedItem(p0())).toMatchObject({ id: 'swamp', price: 250 });
    expect(lockedTotal(p0())).toBe(PAID_TOTAL_PRICE);
    const bought = purchase(p0({ credits: 250 }), 'swamp').profile;
    expect(nextLockedItem(bought)?.price).toBeGreaterThanOrEqual(250);
    expect(lockedTotal(bought)).toBe(PAID_TOTAL_PRICE - 250);
  });

  it('unlocks everything, then locks paid items again and unequips what is no longer owned', () => {
    const all = devUnlockAll(p0()).profile;
    expect(all.owned).toEqual(CATALOG.map((i) => i.id));
    expect(nextLockedItem(all)).toBeUndefined();
    const dressed = { ...all, equipped: { model: 'stomper', paint: 'gold', skin: 'golden', head: 'cowboy', eyes: 'shades', outfit: 'detective' } } as PlayerProfile;
    const locked = devLockPaid(dressed).profile;
    expect(locked.owned).toEqual([...FREE_ITEM_IDS]);
    expect(locked.equipped).toEqual({ model: 'convertible', paint: 'pink', skin: 'classic', head: 'none', eyes: 'sig', outfit: 'none' });
  });

  it('clears Daily Drive claims and resets to a new player', () => {
    const p = p0({ credits: 90, daily: { '2026-12-14': {} as never } });
    expect(devClearDailyClaims(p)).toMatchObject({ profile: { daily: {} }, outcome: { cleared: 1 } });
    expect(devResetProfile(p).profile).toEqual(defaultProfile());
    expect(defaultProfile().equipped).toEqual(DEFAULT_LOOK);
  });
});

describe('dev panel: W Credits and garage section', () => {
  it('changes the real saved profile through the same commit as play', async () => {
    const user = userEvent.setup();
    render(<ArcadeDevTools />);
    const status = screen.getByRole('status');

    await user.click(screen.getByRole('button', { name: '+1,000' }));
    expect(getProfile().credits).toBe(1000);
    expect(JSON.parse(localStorage.getItem(PROFILE_KEY)!).credits).toBe(1000);
    expect(status).toHaveTextContent('Added 1,000 W. Balance 1,000 W.');

    const input = screen.getByLabelText('Set balance');
    await user.clear(input);
    await user.type(input, '2,500');
    await user.click(screen.getByRole('button', { name: 'Set' }));
    expect(getProfile().credits).toBe(2500);

    await user.click(screen.getByRole('button', { name: '1 W short of next item' }));
    expect(getProfile().credits).toBe(249);
    await user.click(screen.getByRole('button', { name: 'Buy next item (real purchase)' }));
    expect(status).toHaveTextContent('Can’t afford Swamp Green: 1 W missing.');
    expect(getProfile().owned).not.toContain('swamp');

    await user.click(screen.getByRole('button', { name: 'Exactly next item' }));
    await user.click(screen.getByRole('button', { name: 'Buy next item (real purchase)' }));
    expect(getProfile()).toMatchObject({ credits: 0, spentTotal: 250 });
    expect(getProfile().owned).toContain('swamp');
  });

  it('pays the Daily Drive once per day until the claims are cleared, and pays mini-game runs', async () => {
    const user = userEvent.setup();
    render(<ArcadeDevTools />);
    await user.click(screen.getByRole('button', { name: 'Drive 5/5' }));
    expect(getProfile().credits).toBe(90);
    expect(getProfile().daily[utcDate()]).toMatchObject({ amount: 90 });
    await user.click(screen.getByRole('button', { name: 'Drive 3/5' }));
    expect(screen.getByRole('status')).toHaveTextContent('Already paid today (90 W)');
    expect(getProfile().credits).toBe(90);
    await user.click(screen.getByRole('button', { name: 'Clear Daily Drive claims' }));
    await user.click(screen.getByRole('button', { name: 'Drive 3/5' }));
    expect(getProfile().credits).toBe(90 + 50);

    await user.click(screen.getByRole('button', { name: 'Croc Hop 1,000 m' }));
    await user.click(screen.getByRole('button', { name: 'Files in 6 moves' }));
    expect(getProfile()).toMatchObject({ credits: 140 + 10 + 10, jump: { best: 1000, runs: 1 }, memory: { best: 6, cases: 1 } });
  });

  it('asks before resetting the profile', async () => {
    const user = userEvent.setup();
    render(<ArcadeDevTools />);
    await user.click(screen.getByRole('button', { name: 'Unlock all' }));
    await user.click(screen.getByRole('button', { name: '+10,000' }));
    await user.click(screen.getByRole('button', { name: 'Reset arcade profile…' }));
    expect(getProfile().credits).toBe(10_000);
    const row = screen.getByRole('button', { name: 'Confirm reset' }).parentElement!;
    await user.click(within(row).getByRole('button', { name: 'Confirm reset' }));
    expect(getProfile()).toMatchObject({ credits: 0, owned: [...FREE_ITEM_IDS] });
    expect(screen.getByRole('button', { name: 'Reset arcade profile…' })).toBeInTheDocument();
  });
});
