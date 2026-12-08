/**
 * CORS regression tests driven by the real wrangler.jsonc vars of each environment.
 * Covers: exact allowlisting, rejection of look-alike origins, CORS on error responses
 * (503 DAILY_NOT_READY, 404, 429), preflight, admin isolation, and staging/production separation.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Env } from '../src/env.ts';
import { ADMIN_TOKEN, createHarness, wranglerVars, type Harness, type TestResponse } from './harness.ts';

const STAGING_PAGES = 'https://wasted-or-florida-staging.pages.dev';
/** Pre-rebrand staging frontend: allowed only until it redirects to STAGING_PAGES. */
const OLD_STAGING_PAGES = 'https://gta-or-florida-staging.pages.dev';
const now = new Date('2026-11-22T12:00:00Z');

const BLOCKED = [
  'https://evil.com',
  'null',
  'http://wasted-or-florida-staging.pages.dev', // wrong scheme
  'https://wasted-or-florida-staging.pages.dev:8443', // wrong port
  'https://wasted-or-florida-staging.pages.dev/', // not a serialized origin
  'https://wasted-or-florida-staging.pages.dev.evil.com', // suffix attack
  'https://a.b.wasted-or-florida-staging.pages.dev', // a preview is exactly one label
  'https://abc123.wasted-or-florida.pages.dev', // previews of the production Pages project
  'https://staging.wasted-or-florida.pages.dev', // branch alias of the production Pages project
  'https://evilwasted-or-florida-staging.pages.dev',
  'https://WASTED-OR-FLORIDA-STAGING.pages.dev', // non-canonical form of the allowed origin
];

function expectCors(res: TestResponse, origin: string, credentials = false): void {
  expect(res.headers.get('access-control-allow-origin')).toBe(origin);
  expect(res.headers.get('vary')).toMatch(/Origin/);
  // Only account/billing/dated-round routes carry the session cookie (premium); never "today" or health.
  expect(res.headers.get('access-control-allow-credentials')).toBe(credentials ? 'true' : null);
}

function expectNoCors(res: TestResponse): void {
  expect(res.headers.get('access-control-allow-origin')).toBeNull();
  expect(res.headers.get('access-control-allow-methods')).toBeNull();
}

describe('CORS — staging environment', () => {
  let h: Harness;
  const fetchAs = (path: string, origin: string | null, init: RequestInit & { env?: Partial<Env> } = {}) =>
    h.fetch(path, { ...init, headers: { ...(origin ? { origin } : {}), ...(init.headers as Record<string, string>) }, now });
  const preflight = (origin: string, path = '/api/challenge/today', method = 'GET') =>
    fetchAs(path, origin, { method: 'OPTIONS', headers: { 'access-control-request-method': method, 'access-control-request-headers': 'content-type' } });

  beforeAll(async () => {
    h = await createHarness(wranglerVars('staging'));
  });
  afterAll(() => h.dispose());

  it('declares the staging Pages project as the exact frontend origin', () => {
    expect(wranglerVars('staging').FRONTEND_ORIGIN).toBe(STAGING_PAGES);
  });

  it('keeps the pre-rebrand staging Pages origin only as a transitional exact extra origin', async () => {
    expect(wranglerVars('staging').EXTRA_ORIGINS?.split(',').map((o) => o.trim())).toEqual([OLD_STAGING_PAGES]);
    const res = await fetchAs('/api/challenge/today', OLD_STAGING_PAGES);
    expect(res.status).toBe(503);
    expectCors(res, OLD_STAGING_PAGES);
    // …but not its preview deployments.
    expect((await preflight('https://abc123.gta-or-florida-staging.pages.dev')).status).toBe(403);
  });

  it('answers preflight from the staging Pages origin', async () => {
    const res = await preflight(STAGING_PAGES);
    expect(res.status).toBe(204);
    expectCors(res, STAGING_PAGES);
    expect(res.headers.get('access-control-allow-methods')).toContain('GET');
    expect(res.headers.get('access-control-allow-headers')?.toLowerCase()).toContain('content-type');
    const post = await preflight(STAGING_PAGES, '/api/challenge/2026-11-22/answer', 'POST');
    expect(post.status).toBe(204);
    expectCors(post, STAGING_PAGES, true);
  });

  it('allows credentials only on account, billing and dated-round routes', async () => {
    for (const path of ['/api/me', '/api/billing/config', '/api/archive', '/api/auth/get-session', '/api/challenge/2026-11-21']) {
      expectCors(await preflight(STAGING_PAGES, path), STAGING_PAGES, true);
    }
    for (const path of ['/api/challenge/today', '/api/health', '/api/challenge/today/answer']) {
      expectCors(await preflight(STAGING_PAGES, path), STAGING_PAGES, false);
    }
    // Never for a rejected origin, and never on the server-to-server Paddle webhook.
    const evil = await preflight('https://evil.com', '/api/me');
    expect(evil.headers.get('access-control-allow-credentials')).toBeNull();
    const hook = await preflight(STAGING_PAGES, '/api/paddle/webhook', 'POST');
    expect(hook.headers.get('access-control-allow-origin')).toBeNull();
  });

  it('adds CORS headers to 503 DAILY_NOT_READY for the staging Pages origin', async () => {
    const res = await fetchAs('/api/challenge/today', STAGING_PAGES);
    expect(res.status).toBe(503);
    expect((await res.json()).error.code).toBe('DAILY_NOT_READY');
    expect(res.headers.get('retry-after')).toBe('300');
    expectCors(res, STAGING_PAGES);
  });

  it('adds CORS headers to successful responses', async () => {
    const res = await fetchAs('/api/health', STAGING_PAGES);
    expect(res.status).toBe(200);
    expectCors(res, STAGING_PAGES);
  });

  it('adds CORS headers to 404 and 429 errors', async () => {
    const missing = await fetchAs('/api/nope', STAGING_PAGES);
    expect(missing.status).toBe(404);
    expectCors(missing, STAGING_PAGES);
    const limited = await fetchAs('/api/challenge/today', STAGING_PAGES, { env: { RATE_LIMITER: { limit: async () => ({ success: false }) } } });
    expect(limited.status).toBe(429);
    expectCors(limited, STAGING_PAGES);
  });

  it('allows the staging Pages project\'s preview deployments (hash and branch alias)', async () => {
    expect(wranglerVars('staging').PAGES_PREVIEW_PROJECT).toBe('wasted-or-florida-staging');
    for (const origin of ['https://28e5941b.wasted-or-florida-staging.pages.dev', 'https://integration-redesign-question-bank.wasted-or-florida-staging.pages.dev']) {
      const res = await fetchAs('/api/challenge/today', origin);
      expect(res.status).toBe(503);
      expectCors(res, origin);
      expect((await preflight(origin)).status).toBe(204);
    }
  });

  it.each(BLOCKED)('rejects %s on preflight and omits CORS on the 503', async (origin) => {
    const pre = await preflight(origin);
    expect(pre.status).toBe(403);
    expectNoCors(pre);
    const res = await fetchAs('/api/challenge/today', origin);
    expect(res.status).toBe(503);
    expectNoCors(res);
    expect(res.headers.get('vary')).toMatch(/Origin/);
  });

  it('never answers with a wildcard origin', async () => {
    for (const origin of [STAGING_PAGES, 'https://evil.com', null]) {
      const res = await fetchAs('/api/challenge/today', origin);
      expect(res.headers.get('access-control-allow-origin')).not.toBe('*');
    }
  });

  it('keeps admin routes CORS-free and token-protected for the staging origin', async () => {
    const anon = await fetchAs('/api/v1/admin/stats', STAGING_PAGES);
    expect(anon.status).toBe(401);
    expectNoCors(anon);
    const authed = await fetchAs('/api/v1/admin/stats', STAGING_PAGES, { headers: { authorization: `Bearer ${ADMIN_TOKEN}` } });
    expect(authed.status).toBe(200);
    expectNoCors(authed);
    const pre = await preflight(STAGING_PAGES, '/api/v1/admin/stats');
    expect(pre.status).toBe(403);
    expectNoCors(pre);
  });
});

describe('CORS — production environment is unchanged', () => {
  let h: Harness;
  beforeAll(async () => {
    h = await createHarness(wranglerVars('production'));
  });
  afterAll(() => h.dispose());

  it('does not allow the staging Pages origin', async () => {
    expect(wranglerVars('production').EXTRA_ORIGINS).toBeUndefined();
    const res = await h.fetch('/api/challenge/today', { headers: { origin: STAGING_PAGES }, now });
    expect(res.status).toBe(503);
    expectNoCors(res);
    expect((await h.fetch('/api/challenge/today', { method: 'OPTIONS', headers: { origin: STAGING_PAGES }, now })).status).toBe(403);
  });

  it('still allows the production Pages origin, including on 503', async () => {
    const origin = 'https://wasted-or-florida.pages.dev';
    expect(wranglerVars('production').FRONTEND_ORIGIN).toBe(origin);
    const res = await h.fetch('/api/challenge/today', { headers: { origin }, now });
    expect(res.status).toBe(503);
    expectCors(res, origin);
  });
});
