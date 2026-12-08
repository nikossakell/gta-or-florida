/**
 * Accounts + premium: past rounds are served only to active Paddle subscribers when PREMIUM_MODE=on,
 * the session cookie is honoured only from allowlisted origins, Paddle webhooks are signature-verified,
 * idempotent and order-safe, and no OAuth tokens / IP addresses are stored.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { ArchiveResponse, MeResponse } from '@gof/core';
import type { Env } from '../src/env.ts';
import { getAuth } from '../src/auth/auth.ts';
import { verifyPaddleSignature } from '../src/premium/paddle.ts';
import { scheduleRounds } from '../src/services/scheduling.ts';
import { createHarness, postJson, seedMany, type Harness } from './harness.ts';

const TODAY = '2026-11-22';
const YESTERDAY = '2026-11-21';
const now = new Date(`${TODAY}T12:00:00Z`);
const FRONTEND = 'https://wasted-or-florida.pages.dev';
const WEBHOOK_SECRET = 'pdl_ntfset_test_secret_0123456789';

const ACCOUNT_VARS: Partial<Env> = {
  APP_ENV: 'production',
  FRONTEND_ORIGIN: FRONTEND,
  PREMIUM_MODE: 'on',
  BETTER_AUTH_URL: 'https://api.test.local',
  BETTER_AUTH_SECRET: 'test-better-auth-secret-0123456789abcdef',
  GOOGLE_CLIENT_ID: 'test-google-client-id.apps.googleusercontent.com',
  GOOGLE_CLIENT_SECRET: 'test-google-client-secret',
  PADDLE_WEBHOOK_SECRET: WEBHOOK_SECRET,
  PADDLE_PRICE_MONTHLY: 'pri_monthly_test',
  PADDLE_PRICE_YEARLY: 'pri_yearly_test',
};

let h: Harness;
beforeAll(async () => {
  h = await createHarness(ACCOUNT_VARS);
});
afterAll(() => h.dispose());
beforeEach(async () => {
  await h.reset();
  await seedMany(h.db, 6, 6);
  await scheduleRounds(h.db, { startDate: YESTERDAY, days: 2 });
});

async function hmac(secret: string, message: string, encoding: 'hex' | 'base64'): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message)));
  return encoding === 'hex' ? [...sig].map((b) => b.toString(16).padStart(2, '0')).join('') : btoa(String.fromCharCode(...sig));
}

/** A real Better Auth user + session, and the signed cookie the browser would send. */
async function signIn(email = 'player@example.org'): Promise<{ userId: string; cookie: string }> {
  const ctx = await getAuth(h.env)!.$context;
  // What Google sign-in creates: a user plus a linked Google account (the tokens must be dropped by our hooks).
  const { user } = await ctx.internalAdapter.createOAuthUser(
    { email, name: 'Test Player', emailVerified: true },
    { accountId: 'google-sub-123', providerId: 'google', accessToken: 'ya29.secret-access', refreshToken: '1//secret-refresh', idToken: 'eyJ.secret.id', scope: 'openid email profile' },
  );
  const session = await ctx.internalAdapter.createSession(user.id);
  const signed = encodeURIComponent(`${session.token}.${await hmac(ACCOUNT_VARS.BETTER_AUTH_SECRET!, session.token, 'base64')}`);
  return { userId: user.id, cookie: `__Secure-better-auth.session_token=${signed}` };
}

async function webhook(event: unknown, opts: { secret?: string; ts?: number } = {}) {
  const raw = JSON.stringify(event);
  const ts = opts.ts ?? Math.floor(now.getTime() / 1000);
  const sig = await hmac(opts.secret ?? WEBHOOK_SECRET, `${ts}:${raw}`, 'hex');
  return h.fetch('/api/paddle/webhook', { method: 'POST', body: raw, headers: { 'content-type': 'application/json', 'paddle-signature': `ts=${ts};h1=${sig}` }, now });
}

const subEvent = (o: { id?: string; userId?: string; status?: string; occurredAt?: string; eventId?: string; cancelAt?: string } = {}) => ({
  event_id: o.eventId ?? `evt_${Math.random().toString(36).slice(2)}`,
  event_type: 'subscription.updated',
  occurred_at: o.occurredAt ?? '2026-11-22T10:00:00.000Z',
  data: {
    id: o.id ?? 'sub_test_1',
    status: o.status ?? 'active',
    customer_id: 'ctm_test_1',
    custom_data: o.userId ? { userId: o.userId } : null,
    items: [{ price: { id: 'pri_monthly_test' } }],
    current_billing_period: { starts_at: '2026-11-22T00:00:00Z', ends_at: '2026-12-22T00:00:00Z' },
    scheduled_change: o.cancelAt ? { action: 'cancel', effective_at: o.cancelAt } : null,
  },
});

const get = (path: string, headers: Record<string, string> = {}) => h.fetch(path, { headers: { origin: FRONTEND, ...headers }, now });

describe('premium mode: past rounds', () => {
  it('keeps today free and publicly cacheable', async () => {
    const res = await get('/api/challenge/today');
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toMatch(/^public/);
    expect((await get(`/api/challenge/${TODAY}`)).status).toBe(200);
  });

  it('refuses a past round to anonymous and non-subscribed viewers without revealing content', async () => {
    const variants: Record<string, string>[] = [{}, { cookie: (await signIn()).cookie }];
    for (const headers of variants) {
      const res = await get(`/api/challenge/${YESTERDAY}`, headers);
      expect(res.status).toBe(402);
      const raw = await res.text();
      expect(JSON.parse(raw).error.code).toBe('PREMIUM_REQUIRED');
      expect(raw).not.toMatch(/headline|h1|SECRET/);
      const answer = await h.fetch(`/api/challenge/${YESTERDAY}/answer`, { ...postJson({ questionId: 'h1', choice: 'GTA' }), headers: { ...postJson({}).headers, origin: FRONTEND, ...headers }, now });
      expect(answer.status).toBe(402);
      const finish = await h.fetch(`/api/challenge/${YESTERDAY}/finish`, { ...postJson({ answers: [] }), now });
      expect(finish.status).toBe(402);
    }
  });

  it('serves past rounds (privately, beyond the free window) to an active subscriber', async () => {
    const { userId, cookie } = await signIn();
    expect((await webhook(subEvent({ userId }))).status).toBe(200);
    const res = await get(`/api/challenge/${YESTERDAY}`, { cookie });
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(res.headers.get('access-control-allow-credentials')).toBe('true');
    expect(res.headers.get('access-control-allow-origin')).toBe(FRONTEND);
    // Older than the free 7-day window: still allowed (404 only because nothing was scheduled then).
    expect((await get('/api/challenge/2026-10-01', { cookie })).status).toBe(404);
  });

  it('marks past rounds locked in the archive unless premium', async () => {
    const anon = (await (await get('/api/archive')).json()) as ArchiveResponse;
    expect(anon.premium).toBe(false);
    expect(anon.days.find((d) => d.date === YESTERDAY)?.locked).toBe(true);
    expect(anon.days.find((d) => d.date === TODAY)?.locked).toBe(false);
    const { userId, cookie } = await signIn();
    await webhook(subEvent({ userId }));
    const member = (await (await get('/api/archive', { cookie })).json()) as ArchiveResponse;
    expect(member.premium).toBe(true);
    expect(member.days.every((d) => !d.locked)).toBe(true);
  });

  it('PREMIUM_MODE off keeps the original free 7-day archive', async () => {
    const res = await h.fetch(`/api/challenge/${YESTERDAY}`, { now, env: { PREMIUM_MODE: 'off' } });
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toMatch(/^public/);
  });
});

describe('/api/me and data minimisation', () => {
  it('reports anonymous, then signed-in premium state, without tokens', async () => {
    const anon = (await (await get('/api/me')).json()) as MeResponse;
    expect(anon).toMatchObject({ accounts: true, premiumMode: true, user: null, premium: false });
    const { userId, cookie } = await signIn();
    await webhook(subEvent({ userId, cancelAt: '2026-12-22T00:00:00Z' }));
    const res = await get('/api/me', { cookie });
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    const me = (await res.json()) as MeResponse;
    expect(me.user?.email).toBe('player@example.org');
    expect(me.premium).toBe(true);
    expect(me.subscription).toEqual({ status: 'active', renewsAt: null, cancelsAt: '2026-12-22T00:00:00Z', plan: 'monthly' });
    expect(JSON.stringify(me)).not.toMatch(/token|ctm_|sub_/);
  });

  it('stores no IP address, user agent or Google tokens', async () => {
    await signIn();
    const row = await h.db.prepare('SELECT "ipAddress", "userAgent" FROM session').first();
    expect(row).toEqual({ ipAddress: null, userAgent: null });
    const account = await h.db.prepare('SELECT "providerId", "accessToken", "refreshToken", "idToken" FROM account').first();
    expect(account).toEqual({ providerId: 'google', accessToken: null, refreshToken: null, idToken: null });
  });

  it('ignores a forged session cookie', async () => {
    const { cookie } = await signIn();
    const forged = cookie.replace(/\.[^.]*$/, '.AAAA');
    const me = (await (await get('/api/me', { cookie: forged })).json()) as MeResponse;
    expect(me.user).toBeNull();
  });

  it('reports accounts disabled when not configured', async () => {
    const res = await h.fetch('/api/me', { now, env: { BETTER_AUTH_SECRET: undefined } });
    expect(((await res.json()) as MeResponse).accounts).toBe(false);
    expect((await h.fetch('/api/auth/get-session', { now, env: { BETTER_AUTH_SECRET: undefined } })).status).toBe(404);
  });
});

describe('Paddle webhook', () => {
  it('rejects bad, stale or missing signatures', async () => {
    expect((await webhook(subEvent(), { secret: 'wrong-secret' })).status).toBe(401);
    expect((await webhook(subEvent(), { ts: Math.floor(now.getTime() / 1000) - 3600 })).status).toBe(401);
    const res = await h.fetch('/api/paddle/webhook', { method: 'POST', body: '{}', headers: { 'content-type': 'application/json' }, now });
    expect(res.status).toBe(401);
    expect(res.headers.get('access-control-allow-origin')).toBeNull();
  });

  it('accepts any of several h1 signatures (secret rotation)', async () => {
    const ts = '1700000000';
    const good = await hmac('s', `${ts}:body`, 'hex');
    expect(await verifyPaddleSignature(`ts=${ts};h1=deadbeef;h1=${good}`, 'body', 's', new Date(1_700_000_000_000))).toBe(true);
  });

  it('is idempotent per event and ignores out-of-order older events', async () => {
    const { userId } = await signIn();
    const first = subEvent({ userId, status: 'active', occurredAt: '2026-11-22T10:00:00Z', eventId: 'evt_1' });
    expect((await (await webhook(first)).json()).outcome).toBe('applied');
    expect((await (await webhook(first)).json()).outcome).toBe('duplicate');
    const canceled = subEvent({ status: 'canceled', occurredAt: '2026-11-22T11:00:00Z', eventId: 'evt_2' });
    expect((await (await webhook(canceled)).json()).outcome).toBe('applied');
    const late = subEvent({ status: 'active', occurredAt: '2026-11-22T10:30:00Z', eventId: 'evt_3' });
    expect((await (await webhook(late)).json()).outcome).toBe('stale');
    const row = await h.db.prepare('SELECT status FROM subscriptions').first<{ status: string }>();
    expect(row?.status).toBe('canceled');
  });

  it('ignores subscriptions it cannot tie to a user', async () => {
    expect((await (await webhook(subEvent({ userId: 'nobody' }))).json()).outcome).toBe('ignored');
    expect(await h.db.prepare('SELECT COUNT(*) AS n FROM subscriptions').first()).toEqual({ n: 0 });
  });
});

describe('billing routes', () => {
  it('needs a session for checkout and the portal', async () => {
    const vars = { PADDLE_API_KEY: 'pdl_test_key', PADDLE_CLIENT_TOKEN: 'test_client_token' };
    const res = await h.fetch('/api/billing/checkout', { ...postJson({ plan: 'monthly' }), now, env: vars });
    expect(res.status).toBe(401);
    expect((await h.fetch('/api/billing/portal', { ...postJson({}), now, env: vars })).status).toBe(401);
  });

  it('publishes only public Paddle settings', async () => {
    const off = await (await h.fetch('/api/billing/config', { now })).json();
    expect(off).toEqual({ enabled: false, environment: 'sandbox', clientToken: null, plans: [] });
    const on = await (await h.fetch('/api/billing/config', { now, env: { PADDLE_API_KEY: 'pdl_secret_key', PADDLE_CLIENT_TOKEN: 'test_client_token' } })).text();
    expect(on).not.toMatch(/pdl_secret_key/);
    expect(JSON.parse(on).plans).toEqual([
      { id: 'monthly', priceId: 'pri_monthly_test' },
      { id: 'yearly', priceId: 'pri_yearly_test' },
    ]);
  });
});
