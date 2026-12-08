# Accounts, Premium, ads and SEO

Branch `premium-accounts`. Everything is **off by default**, and the live game behaves exactly as before until you switch each part on.

| Part | What it does | How it's switched on |
| --- | --- | --- |
| **Accounts** | "Continue with Google" via [Better Auth](https://better-auth.com) inside the API Worker; users and sessions are stored in D1 | `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` |
| **Premium** | Past rounds are served only to active subscribers; Paddle is the merchant of record | `PREMIUM_MODE=on`, plus the `PADDLE_*` settings |
| **Ads** | Google AdSense for free players, around results and the archive (never during a round) | `VITE_ADSENSE_CLIENT` and the slot ids (Pages build) |
| **SEO** | Canonical URL, Open Graph tags, JSON-LD, `robots.txt`, `sitemap.xml`, per-page titles | `VITE_PUBLIC_URL` (Pages build) |

## How it fits together

```text
Browser (wastedorflorida.com) ──credentials: include──▶ API Worker (api.wastedorflorida.com)
   /account  ── POST /api/auth/sign-in/social ─▶ Better Auth ─▶ Google ─▶ /api/auth/callback/google
             ◀────────── session cookie (HttpOnly, Secure, SameSite=Lax) ──────────┘
   GET /api/me                     → user + premium (from the subscriptions table)
   POST /api/billing/checkout      → Paddle transaction with custom_data.userId (server-side)
   Paddle.js overlay (cdn.paddle.com) ── pays ─▶ Paddle ── webhook ─▶ POST /api/paddle/webhook
                                                   (HMAC-verified, idempotent, out-of-order safe)
   GET /api/challenge/<past date>  → 402 PREMIUM_REQUIRED unless an active subscription exists
```

- **What is locked:** the Worker locks past rounds. A free player's browser never receives a past round's headlines, answers or sources. Today's round stays free, needs no account and is publicly cached.
- **Archive:** in premium mode `/api/archive` lists the last 90 days and marks past rounds as `locked` for non-subscribers. Subscribers can open any past round, without the old 7-day limit.
- **Entitlement:** `active` and `trialing` subscriptions count as premium. A `past_due` subscription counts until the end of its paid period while Paddle retries the card. `paused` and `canceled` don't count.
- **Data minimisation:** Google access, refresh and id tokens are dropped before they are stored, and sessions keep no IP address or user agent. Tests check both (`apps/worker/test/premium.test.ts`).
- **CORS:** only `/api/auth/*`, `/api/me`, `/api/billing/*`, `/api/archive` and dated round routes answer with `Access-Control-Allow-Credentials`, and only for the exact allowlisted origin. `/api/challenge/today` and `/api/health` stay credential-free.

## 1. Custom domain first (production)

The session cookie must be **first-party**. That means the site and the API on one registrable domain:

1. Buy the domain on Cloudflare (Registrar) and add it to the Pages project `wasted-or-florida` as a custom domain: `wastedorflorida.com`. Add `www` and redirect it.
2. API Worker → Settings → Domains & Routes → **Custom domain** `api.wastedorflorida.com` (production env).
3. In `apps/worker/wrangler.jsonc` (production env):
   - set `FRONTEND_ORIGIN` to `https://wastedorflorida.com`;
   - set `BETTER_AUTH_URL` to `https://api.wastedorflorida.com`;
   - keep `AUTH_COOKIE_SAMESITE` unset (`lax`).
4. In the Pages production env vars:
   - set `VITE_API_BASE_URL` to `https://api.wastedorflorida.com`;
   - set `VITE_PUBLIC_URL` to `https://wastedorflorida.com`.
5. Turn on HSTS: SSL/TLS → Edge Certificates.

**Staging** (`*.pages.dev` ↔ `*.workers.dev`) is cross-site, so it uses `AUTH_COOKIE_SAMESITE=none`. Browsers that block third-party cookies (Safari, and Chrome with the setting on) won't keep staging sessions. Test there with Chrome, or give staging its own custom domains (`staging.` and `api-staging.`).

## 2. Database

Migration `apps/worker/migrations/0005_accounts_premium.sql` adds:
- `user`, `session`, `account` and `verification`: exactly the SQLite schema that better-auth 1.7 generates. Regenerate and compare when you upgrade better-auth.
- `subscriptions` and `paddle_events`.

```bash
npm run db:migrate:staging -w @gof/worker
npm run db:migrate:production -w @gof/worker   # after a backup: npm run db:backup:production -w @gof/worker
```

## 3. Google sign-in

1. Google Cloud console → create a project → **Google Auth Platform**:
   - **Branding:** app name "Wasted or Florida?", support email, logo (optional), home page `https://wastedorflorida.com`, privacy policy `https://wastedorflorida.com/privacy`, terms `https://wastedorflorida.com/terms`. Add the authorised domain `wastedorflorida.com`.
   - **Audience:** External, then **Publish app** (in "Testing" mode only listed test users can sign in).
   - **Data access:** only `openid`, `email` and `profile`. These are non-sensitive scopes, so you don't need Google's security assessment.
2. **Clients → Create client → Web application:**
   - Authorised redirect URIs:
     - `https://api.wastedorflorida.com/api/auth/callback/google`
     - the staging API URL + `/api/auth/callback/google`
     - `http://localhost:5173/api/auth/callback/google` (local)
   - No JavaScript origins are needed. The browser never talks to Google directly; the Worker does the code exchange.
3. Put `GOOGLE_CLIENT_ID` in the env's `vars`, then store the secrets:

   ```bash
   cd apps/worker
   openssl rand -hex 32 | npx wrangler secret put BETTER_AUTH_SECRET --env staging
   npx wrangler secret put GOOGLE_CLIENT_SECRET --env staging
   ```

Locally, `npm run dev:seed` adds a `BETTER_AUTH_SECRET` to `apps/worker/.dev.vars`. Add `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` there to test sign-in on `http://localhost:5173`.

## 4. Paddle (payments)

Use the **sandbox** first (`PADDLE_ENV=sandbox`, sandbox-vendors.paddle.com).

1. **Catalog → Products:** create "Wasted or Florida? Premium" with two prices, monthly and yearly, both recurring. Copy the `pri_…` ids into `PADDLE_PRICE_MONTHLY` and `PADDLE_PRICE_YEARLY` (vars).
2. **Developer tools → Authentication:**
   - a **client-side token** → `PADDLE_CLIENT_TOKEN` (a var; it's public by design);
   - an **API key** with permission to write transactions and customer portal sessions → `wrangler secret put PADDLE_API_KEY`.
3. **Developer tools → Notifications → New destination:**
   - URL `https://<api>/api/paddle/webhook`;
   - events: `subscription.created`, `.updated`, `.activated`, `.canceled`, `.past_due`, `.paused`, `.resumed`, `.trialing`.
   - Copy the destination's **secret key** → `wrangler secret put PADDLE_WEBHOOK_SECRET`.
4. **Checkout → Checkout settings:**
   - set the default payment link to `https://wastedorflorida.com/account`;
   - approve the website domain (Paddle checks it before live checkout);
   - make sure the checkout collects the EU digital-content withdrawal consent.
5. **Test in the sandbox:**
   - Use Paddle's test card. The account page should switch to "Premium is active" within seconds, which is the webhook arriving.
   - Check that the archive unlocks.
   - Open "Manage billing", cancel, and check that `cancelsAt` appears.
6. **Go live:**
   - Paddle reviews your account and website before live payments. They need the live site with Terms, Privacy and pricing visible.
   - Repeat steps 1–4 in the live dashboard and set `PADDLE_ENV=production`.

**Check in the sandbox:** the subscription event's `custom_data.userId` must be copied over from the checkout transaction. That is the documented Paddle behaviour this relies on. If an event arrives without it, the webhook logs `[paddle] subscription event for an unknown user` and ignores it.

## 5. Switching premium on

1. Before launch, replace the `OPERATOR` placeholders in `apps/web/src/routes/Legal.tsx` (name, postal address, contact email) and have Terms and Privacy reviewed.
2. Set `PREMIUM_MODE` to `on` in the env's `vars` and deploy. `npm run validate` refuses:
   - `on` without `BETTER_AUTH_URL`;
   - `on` in production with the Paddle sandbox;
   - any secret stored as a plain var.
3. To roll back, set `PREMIUM_MODE` to `off`: past rounds go back to the free 7-day window. Accounts and subscriptions are kept.

**Known edge:** a non-subscriber who starts today's round just before 00:00 UTC and answers after midnight gets "A Premium round". The round has become a past round, and allowing it would leak yesterday's answers to everyone.

## 6. AdSense

1. Apply at adsense.google.com with `https://wastedorflorida.com`. The site needs real content, the Privacy page and an `ads.txt`.
2. Set the Pages env vars, then redeploy:
   - `VITE_ADSENSE_CLIENT=ca-pub-…`, which also makes the build emit `ads.txt` and widen the CSP for Google ads;
   - `VITE_ADSENSE_SLOT_RESULTS` and `VITE_ADSENSE_SLOT_ARCHIVE` from two display ad units.
3. **Privacy & messaging → European regulations:** create and publish the consent message. This is Google's own certified CMP (IAB TCF). AdSense shows it to EEA, UK and Swiss visitors before any personalised ad; there is no custom banner to build. Add the US state regulations message too.
4. **Premium players:** no ad script is loaded for them at all, so they never see the consent prompt.
5. **CSP:** static Pages can't use nonces, so the CSP lists Google's ad hosts. After the first deploy with ads, open the browser console on `/archive`. If you see CSP violations from Google domains, add those hosts to `ADSENSE` in `apps/web/vite.config.ts`.

## 7. SEO

- Set `VITE_PUBLIC_URL` (production Pages env). The build then adds `<link rel="canonical">`, `og:url`, `sitemap.xml` and the `Sitemap:` line in `robots.txt`.
- `robots.txt` disallows `/account`. The sitemap lists `/`, `/archive`, `/about`, `/privacy` and `/terms`, but no play, results or account pages.
- **Google Search Console:** add the domain property (a DNS TXT record on Cloudflare) and submit `https://wastedorflorida.com/sitemap.xml`.
- **Social preview image:** still to do. Add a 1200×630 `og-image.png` to `apps/web/public/` and an `og:image` tag in `index.html`.
- The SPA sets per-page titles, descriptions and `noindex` on `/account` (`usePageMeta`). Google renders JavaScript; for other crawlers the static tags in `index.html` apply.

## Settings reference

| Name | Where | Secret? |
| --- | --- | --- |
| `BETTER_AUTH_URL`, `GOOGLE_CLIENT_ID`, `AUTH_COOKIE_SAMESITE`, `PREMIUM_MODE`, `PADDLE_ENV`, `PADDLE_CLIENT_TOKEN`, `PADDLE_PRICE_MONTHLY`, `PADDLE_PRICE_YEARLY` | Worker `vars` | no |
| `BETTER_AUTH_SECRET`, `GOOGLE_CLIENT_SECRET`, `PADDLE_API_KEY`, `PADDLE_WEBHOOK_SECRET` | `wrangler secret put … --env <env>` | **yes** |
| `VITE_PUBLIC_URL`, `VITE_ADSENSE_CLIENT`, `VITE_ADSENSE_SLOT_RESULTS`, `VITE_ADSENSE_SLOT_ARCHIVE` | Pages env vars | no (public) |
