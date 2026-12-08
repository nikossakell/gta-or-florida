/** Accounts + Premium in the web app: sign-in, locked archive rows, Premium-only rounds, ads hidden for subscribers. */
import type { ArchiveResponse, BillingConfigResponse, MeResponse } from '@gof/core';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createQueryClient } from '../src/api/queries.ts';
import { createAppRouter } from '../src/router.tsx';
import { adsTxt, pagesHeaders, robotsTxt, sitemapXml } from '../vite.config.ts';

const ANON: MeResponse = { accounts: true, premiumMode: true, user: null, premium: false, subscription: null };
const USER = { id: 'u1', name: 'Test Player', email: 'player@example.org', image: null };
const MEMBER: MeResponse = {
  ...ANON,
  user: USER,
  premium: true,
  subscription: { status: 'active', renewsAt: '2026-12-22T00:00:00Z', cancelsAt: null, plan: 'yearly' },
};
const BILLING: BillingConfigResponse = { enabled: true, environment: 'sandbox', clientToken: 'test_token', plans: [{ id: 'monthly', priceId: 'pri_1' }, { id: 'yearly', priceId: 'pri_2' }] };

type Routes = Record<string, { status?: number; body: unknown }>;

function mockApi(routes: Routes) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const path = new URL(String(input), 'http://localhost').pathname;
    const hit = routes[`${init?.method ?? 'GET'} ${path}`] ?? routes[path];
    if (!hit) return new Response(JSON.stringify({ error: { code: 'NOT_FOUND', message: 'nope' } }), { status: 404 });
    return new Response(JSON.stringify(hit.body), { status: hit.status ?? 200, headers: { 'content-type': 'application/json' } });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function renderAt(path: string) {
  const router = createAppRouter(createMemoryHistory({ initialEntries: [path] }));
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

afterEach(() => vi.unstubAllGlobals());

describe('account page', () => {
  it('offers Google sign-in when signed out and starts the flow with credentials', async () => {
    const fetchMock = mockApi({ '/api/me': { body: ANON }, 'POST /api/auth/sign-in/social': { body: { url: 'https://accounts.google.com/o/oauth2/v2/auth?x=1', redirect: true } } });
    const assign = vi.fn();
    vi.stubGlobal('location', { ...window.location, origin: 'http://localhost', assign });
    renderAt('/account');
    await userEvent.click(await screen.findByRole('button', { name: /continue with google/i }));
    const call = fetchMock.mock.calls.find(([u]) => String(u).endsWith('/api/auth/sign-in/social'))!;
    expect(call[1]?.credentials).toBe('include');
    expect(JSON.parse(String(call[1]?.body))).toMatchObject({ provider: 'google', callbackURL: 'http://localhost/account' });
    expect(assign).toHaveBeenCalledWith('https://accounts.google.com/o/oauth2/v2/auth?x=1');
  });

  it('shows plans to a signed-in free user', async () => {
    mockApi({ '/api/me': { body: { ...ANON, user: USER } }, '/api/billing/config': { body: BILLING } });
    renderAt('/account');
    expect(await screen.findByText('Go Premium')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /subscribe/i })).toHaveLength(2);
    expect(screen.getByText(/player@example.org/)).toBeInTheDocument();
  });

  it('shows the membership and billing portal to a subscriber', async () => {
    mockApi({ '/api/me': { body: MEMBER } });
    renderAt('/account');
    expect(await screen.findByText('Premium is active')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /manage billing/i })).toBeInTheDocument();
    expect(screen.getByText(/Yearly plan/)).toBeInTheDocument();
  });

  it('says accounts are coming soon when the Worker has them disabled', async () => {
    mockApi({ '/api/me': { body: { ...ANON, accounts: false } } });
    renderAt('/account');
    expect(await screen.findByText('Accounts are coming soon')).toBeInTheDocument();
  });
});

describe('premium gating in the game', () => {
  it('locks past rounds in the archive for free players', async () => {
    const archive: ArchiveResponse = {
      today: '2026-11-22',
      premium: false,
      days: [
        { date: '2026-11-22', number: 2, challengeId: '2026-11-22', isToday: true, locked: false },
        { date: '2026-11-21', number: 1, challengeId: '2026-11-21', isToday: false, locked: true },
      ],
    };
    const fetchMock = mockApi({ '/api/archive': { body: archive }, '/api/me': { body: ANON } });
    renderAt('/archive');
    expect(await screen.findByRole('link', { name: /round 1 is a premium round/i })).toHaveAttribute('href', '/account');
    expect(screen.getByRole('link', { name: /play round 2/i })).toBeInTheDocument();
    expect(screen.getByText(/Past rounds are part of Premium/)).toBeInTheDocument();
    const call = fetchMock.mock.calls.find(([u]) => String(u).endsWith('/api/archive'))!;
    expect(call[1]?.credentials).toBe('include');
  });

  it('explains PREMIUM_REQUIRED instead of an error', async () => {
    mockApi({ '/api/challenge/2026-11-21': { status: 402, body: { error: { code: 'PREMIUM_REQUIRED', message: 'Premium' } } } });
    renderAt('/play/2026-11-21');
    expect(await screen.findByText('A Premium round')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /unlock past rounds/i })).toHaveAttribute('href', '/account');
  });

  it("fetches today's round without credentials", async () => {
    const fetchMock = mockApi({ '/api/challenge/today': { status: 503, body: { error: { code: 'DAILY_NOT_READY', message: 'x' } } } });
    renderAt('/play');
    expect(await screen.findByText('No headlines today')).toBeInTheDocument();
    expect(fetchMock.mock.calls[0]![1]?.credentials).toBe('omit');
  });
});

describe('site files and headers (build)', () => {
  it('robots, sitemap and ads.txt', () => {
    expect(robotsTxt('https://wastedorflorida.com')).toContain('Sitemap: https://wastedorflorida.com/sitemap.xml');
    expect(robotsTxt(null)).toContain('Disallow: /account');
    expect(sitemapXml('https://wastedorflorida.com')).toContain('<loc>https://wastedorflorida.com/privacy</loc>');
    expect(sitemapXml('https://wastedorflorida.com')).not.toMatch(/play|account|results/);
    expect(adsTxt('ca-pub-1234567890123456')).toBe('google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0\n');
  });

  it('allows Paddle always and AdSense only when ads are configured', () => {
    const noAds = pagesHeaders('https://api.example.com');
    expect(noAds).toContain('https://cdn.paddle.com');
    expect(noAds).not.toMatch(/googlesyndication|doubleclick/);
    expect(noAds).toMatch(/connect-src 'self' https:\/\/api\.example\.com/);
    expect(noAds).not.toMatch(/script-src[^;]*'unsafe-(inline|eval)'/);
    const ads = pagesHeaders('https://api.example.com', { ads: true });
    expect(ads).toContain('https://pagead2.googlesyndication.com');
    expect(ads).toContain("frame-ancestors 'none'");
  });
});

describe('ad slot', () => {
  async function renderSlot(me: MeResponse) {
    vi.stubEnv('VITE_ADSENSE_CLIENT', 'ca-pub-1234567890123456');
    vi.resetModules();
    const { AdSlot } = await import('../src/daily-drive/components/AdSlot.tsx');
    const { createQueryClient: freshClient } = await import('../src/api/queries.ts');
    mockApi({ '/api/me': { body: me } });
    const { QueryClientProvider: Provider } = await import('@tanstack/react-query');
    const view = render(
      <Provider client={freshClient()}>
        <AdSlot slot="1234567890" />
      </Provider>,
    );
    return view;
  }
  afterEach(() => {
    vi.unstubAllEnvs();
    document.head.querySelectorAll('script[src*="googlesyndication"]').forEach((s) => s.remove());
  });

  it('renders for free players and loads AdSense once', async () => {
    const { container } = await renderSlot(ANON);
    await screen.findByText('Advertisement');
    expect(container.querySelector('ins.adsbygoogle')).toHaveAttribute('data-ad-client', 'ca-pub-1234567890123456');
    expect(document.head.querySelectorAll('script[src*="adsbygoogle.js"]')).toHaveLength(1);
  });

  it('renders nothing and loads no ad script for Premium players', async () => {
    const { container } = await renderSlot(MEMBER);
    await new Promise((r) => setTimeout(r, 50));
    expect(container.querySelector('ins')).toBeNull();
    expect(document.head.querySelector('script[src*="googlesyndication"]')).toBeNull();
  });
});
