/** Worker bindings and vars (wrangler.jsonc). Secrets are set with `wrangler secret put`. */
export interface Env {
  DB: D1Database;
  /** local | staging | production */
  APP_ENV: string;
  APP_VERSION?: string;
  /** off | shadow | trusted_sources. Unknown values fail closed to "off". */
  AUTO_PUBLISH_MODE?: string;
  /** Owner-set from a benchmark (e.g. "0.01"). Unset → trusted_sources approves nothing. */
  AUTO_PUBLISH_MAX_FALSE_APPROVAL_RATE?: string;
  HUMAN_SAMPLE_RATE?: string;
  /** Exact production Pages origin, e.g. https://wasted-or-florida.pages.dev */
  FRONTEND_ORIGIN?: string;
  /** Extra exact origins, comma-separated (e.g. http://localhost:5173). */
  EXTRA_ORIGINS?: string;
  /** Pages project name whose preview subdomains (<hash>.<project>.pages.dev) are allowed. */
  PAGES_PREVIEW_PROJECT?: string;
  /** Secret: service token for the ingestion job (import/known/checkpoints/schedule). */
  INGESTION_IMPORT_TOKEN?: string;
  /** Secret: owner token for review/withdraw/stats (and everything the service token can do). */
  ADMIN_TOKEN?: string;
  /** Days the cron keeps scheduled ahead (default 30, max 90). */
  SCHEDULE_AHEAD_DAYS?: string;
  /** Event cooldown in days for scheduling (default 30). */
  EVENT_COOLDOWN_DAYS?: string;
  /** Optional Workers Rate Limiting binding (best effort, per Cloudflare location). */
  RATE_LIMITER?: { limit(opts: { key: string }): Promise<{ success: boolean }> };

  // --- Accounts (Better Auth + Google) — disabled unless all four are set -----------------
  /** Public origin of this API, e.g. https://api.wastedorflorida.com (the OAuth callback lives here). */
  BETTER_AUTH_URL?: string;
  /** Secret: 32+ random bytes, signs session cookies. */
  BETTER_AUTH_SECRET?: string;
  /** Google OAuth client (Google Cloud console → Credentials). The id is public, the secret is a Worker secret. */
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  /** lax (default; frontend and API on the same site) | none (cross-site, e.g. pages.dev ↔ workers.dev staging). */
  AUTH_COOKIE_SAMESITE?: string;

  // --- Premium (Paddle, merchant of record) -------------------------------------------------
  /** off (default: past rounds stay free for ARCHIVE_DAYS) | on (past rounds need an active subscription). */
  PREMIUM_MODE?: string;
  /** sandbox (default) | production */
  PADDLE_ENV?: string;
  /** Public client-side token for Paddle.js. */
  PADDLE_CLIENT_TOKEN?: string;
  PADDLE_PRICE_MONTHLY?: string;
  PADDLE_PRICE_YEARLY?: string;
  /** Secret: Paddle API key (server-side transactions and customer-portal sessions). */
  PADDLE_API_KEY?: string;
  /** Secret: the notification destination's secret key (verifies Paddle-Signature). */
  PADDLE_WEBHOOK_SECRET?: string;
}

export function premiumModeOn(env: Env): boolean {
  return env.PREMIUM_MODE === 'on';
}

export function isLocal(env: Env): boolean {
  return env.APP_ENV === 'local';
}
