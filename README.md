# Wasted or Florida? 🐊

A fast, mobile-first daily trivia game: read an absurd headline and decide whether it is a **real, verified incident from Florida** or a **documented event inside a GTA game** (in-game newspapers, missions, random events). Five headlines, 60 seconds, spoiler-free sharing.

> Unofficial, fan-made trivia game. Grand Theft Auto and GTA are trademarks of Take-Two Interactive Software, Inc. and are used only descriptively. Not affiliated with, endorsed by or sponsored by Rockstar Games or Take-Two Interactive. No artwork, logos, fonts or other assets from the GTA games are used; the mascot (a gator in sunglasses) is original pixel art.
>
> **"GTA"** means an event documented in an actual GTA game (for example an article in GTA III's *Liberty Tree* newspaper), linked to its source after you answer. Never AI-generated or invented "GTA events". The prototype's old fictional scenarios are development fixtures only.

**Architecture (Cloudflare, no always-on server):**

```text
Players → Cloudflare Pages (React/Vite/TanStack, static)
            │ HTTPS → VITE_API_BASE_URL
            ▼
          Cloudflare Worker (apps/worker) ── D1 (the only production database)
            ▲  protected /api/v1/admin/* (bearer tokens)
Cloudflare Cron → Workflow (apps/ingest-worker): Florida RSS with owner-approved feedAccess (+ GDELT fallback with cooldown) + Grand Theft Wiki
  → dedupe → filters → SSRF-safe link check → Workers AI (Granite → Gemma, binding, budget)
  → authenticated, idempotent import → scheduling 30 days ahead
```

- **CI/CD:** [docs/cloudflare-ci-cd.md](docs/cloudflare-ci-cd.md). The owner's deployment runbook (accounts, secrets, costs) is kept privately and is not part of this repository.
- **What changed from the Node/SQLite backend:** [migration-notes.md](migration-notes.md).
- **Accounts (Google), Premium (Paddle), ads (AdSense) and SEO:** [docs/premium-accounts.md](docs/premium-accounts.md). All off by default.

---

## Quick start (local, no accounts)

Requires **Node.js ≥ 22.12** (see `.nvmrc`).

```bash
npm install
npm run dev             # apps/worker/.dev.vars (random local tokens) + D1 migrations + wrangler dev :8787 + Vite :5173
npm run dev:seed        # in a 2nd terminal: imports the 50 placeholder items (local only) and schedules 7 days
```

The local D1 lives in `apps/worker/.wrangler/` (git-ignored). Fixtures are served **only** with `APP_ENV=local`; in staging/production the Worker refuses to import or serve them.

Checks:

```bash
npm test             # Vitest: core, config, worker (real local D1 via workerd), ingest (mocked HTTP/AI), web, scripts
npm run typecheck    # tsc --noEmit in every workspace (including the Worker tests)
npm run validate     # fixtures + source policy registry + wrangler env isolation + workflow config + .env.example
npm run ci           # all of the above
npm run smoke -- http://127.0.0.1:8787     # synthetic check of a Worker (local or deployed)
```

Ingestion & review (local or against staging):

```bash
npm run ingest:batch -- --dry-run --source gta --ai mock     # discovery + filters + AI, no import
npm run ingest:batch -- --source all                         # import into INGESTION_API_URL (service token)
npm run ingest:url -- --env staging --dry-run "<https-article-url>"   # one Florida article by hand, no import
npm run ingest:url -- --env staging "<https-article-url>"             # import as a candidate for review (never auto-approved)
npm run admin -- candidates:list --kind GTA_CANON
npm run admin -- questions:approve --id <q> --play-title "…" --explanation "…" --game GTA_III
npm run admin -- withdraw --day 2026-11-22 --reason "…"
npm run admin -- schedule --days 30
npm run legacy:export && npm run legacy:import -- --to <worker-url>   # migrate the old SQLite database
```

Editorial review in the browser (local, no staging/production): `npm run review`, then open `http://127.0.0.1:4317/`.
The dashboard runs the same Worker in-process on a local D1, and every Approve goes through the existing `questions:approve`
(factual summary, attestations, `review_log`). Instructions: [`apps/review/README.md`](apps/review/README.md).

Only `VITE_*` variables reach the browser bundle — never put secrets there. All settings: `.env.example`.

---

## Structure (TypeScript monorepo, npm workspaces)

```text
packages/core/        Pure domain logic (no I/O): types, dedupe, game projections, round planner (3/2 ↔ 2/3),
                      editorial rules (giveaways), source policy + auto-publish gate, AI output schema/grounding,
                      admin/import contract, lean runtime validator
packages/config/      sources.policy.json (owner-reviewed rights per source) + constants (models, budgets, days)
apps/worker/          Cloudflare Worker (Wrangler) + D1
  migrations/           0001_init.sql
  src/routes/           public.ts (/api/health, /api/challenge/*, /api/archive), admin.ts (/api/v1/admin/*)
  src/services/         challenge, scheduling, importer (gate), review/withdraw/merge/stats, sources (registry → D1)
  src/security/         auth (constant-time bearer), CORS allowlist, idempotency, URL safety
  src/auth/             Better Auth (Google sign-in) on D1, no tokens/IPs stored
  src/premium/          entitlement (subscriptions table), Paddle webhook/checkout/portal
apps/ingest-worker/   Cloudflare ingestion Worker: Cron Trigger → Workflow (bounded steps) → API Worker (Service Binding)
apps/ingest/          Shared ingestion logic (runtime-neutral) + local CLIs: adapters (gdelt, grandtheftwiki, rss, http), filters, deduplicate,
                      verify (SSRF-safe link check), classify (Workers AI REST), import (Worker client), run, admin CLI, legacy
apps/review/          Local editorial review dashboard (127.0.0.1): Worker in-process + local D1, approve/investigate/reject
apps/web/             React 19 + Vite + TanStack Query + TanStack Router, "Daily Drive" UI (pixel art, own CSS) (Cloudflare Pages)
scripts/              static demo (validate/build-pages/schedule), check-config, seed-local, smoke
data/                 sources.json (discovery config), questions.approved.json (dev fixtures), daily-schedule.json (static demo)
```

---

## API (our own)

Public (CORS allowlist, no auth):

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/health` | status, version, runtime, `db`, `todayReady` — no secrets or internals. |
| `GET` | `/api/challenge/today` | 5 public questions (`h1`…`h5`, `headline` only) — **without** answer, kind, source, game or original title. `503 DAILY_NOT_READY` if there is no round, `410 ROUND_WITHDRAWN` if it was withdrawn. |
| `GET` | `/api/challenge/:date` | A past round (7-day archive). A future date → `404 FUTURE_CHALLENGE`. |
| `POST` | `/api/challenge/:date/answer` | `{ questionId, choice: "FLORIDA"\|"GTA" }` → right/wrong, explanation, source with a CTA (`Read full article` / `View GTA source`); the exact original title only if the source's policy allows it. |
| `POST` | `/api/challenge/:date/finish` | Server-side score + all reveals. |
| `GET` | `/api/archive` | Recent rounds up to today. Premium mode: the last 90 days, past rounds marked `locked` unless the viewer subscribes. |

Premium mode (`PREMIUM_MODE=on`): any **past** date on `/api/challenge/:date` (and its `answer`/`finish`) returns `402 PREMIUM_REQUIRED` unless the session cookie belongs to an active subscriber. Today's round is always free.

Accounts and billing (credentialed CORS, exact origins only):

| Method | Path | Description |
| --- | --- | --- |
| `*` | `/api/auth/*` | Better Auth: `sign-in/social` (Google), `callback/google`, `get-session`, `sign-out`, `delete-user`. |
| `GET` | `/api/me` | Signed-in user (name, email, picture) and premium status. Never tokens or payment details. |
| `GET` | `/api/billing/config` | Public Paddle.js settings (client token, price ids). |
| `POST` | `/api/billing/checkout` | `{ plan: "monthly"|"yearly" }` → a Paddle transaction bound to the signed-in user. |
| `POST` | `/api/billing/portal` | → Paddle customer-portal link (cancel, card, receipts). |
| `POST` | `/api/paddle/webhook` | Paddle notifications: signature-verified, idempotent, no CORS. |

Protected (`Authorization: Bearer …`, no CORS): `import`, `known`, `titles`, `checkpoints`, `schedule` (service or admin token); `review`, `withdraw`, `merge`, `stats`, `candidates`, `sources/sync`, `benchmark`, `ensure-schedule` (admin token only).

The game is **casual, not cheat-proof**: without accounts, anyone can call the answer endpoint directly. We do not promise a fair leaderboard.

---

## Gameplay & client

- 5 headlines per day, the same set and order for everyone, per **UTC date** (the order is drawn once, when the day is created in D1).
- 60-second clock (`TIME_LIMIT_SECONDS`, `0` = untimed) that **pauses while the reveal is shown**. When it runs out: "Time's up!", and unanswered headlines count as misses.
- Reveal: right/wrong with distinct icons (not colour alone), explanation, "Read full article" (Florida) / "View GTA source" (GTA, with the game's name), and the exact original title **only** if the rights review allows it. Before answering, only the neutral `play_title` is shown.
- Results: score card, spoiler-free emoji grid, **Share** (native share sheet → clipboard fallback → selectable-text fallback), **Copy**, stats (Played / Day streak / Best), countdown to the next round, review of every answer.
- Share format:

  ```text
  Wasted or Florida? 🐊 #2026-11-19
  🟩🟩🟥🟩🟩
  4/5 in 41s — Can you beat me?
  https://example.com
  ```

- **localStorage only** (`gof:v1:*`): completed results, the in-progress round (reload = resume, not restart), streak. It is a casual anti-repeat measure, **not tamper-proof** — the About page says so too and has a "Clear my local data" button.
- Archive: the last 7 days, with All/Played/Not played filters. Archive plays do not change the streak; replays are not saved.
- Fallbacks: loading skeletons, "No headlines today" (`DAILY_NOT_READY`, never a silent recycle or invented content), "Round withdrawn" (`ROUND_WITHDRAWN`, the same message for everyone), a "Stuck in traffic" error with an error code and retry, offline detection.
- Accessibility: real `<button>`/`<a>` elements, ≥ 44px targets, visible focus, focus management on every new headline/reveal, `aria-live` for timer thresholds and results, keyboard shortcuts (G / F / Enter), `prefers-reduced-motion`, AA contrast, skip link, max width ~760px during gameplay.
- Fonts (Press Start 2P, Silkscreen, Rubik) are self-hosted via `@fontsource` — no requests to Google.

---

## Content & rights

- **Rights per source, decided by the owner:** `packages/config/sources.policy.json`. Every source starts `unreviewed` → nothing is published under a licence until you have read that source's terms. No AI and no API "grants" rights. Grand Theft Wiki is evidence for in-game events, not a licence to republish Rockstar's text.
- **Every question** has a neutral `play_title` without giveaways (Florida, cities, GTA, game locations); the original title stays internal and is shown after answering only if the source's policy allows it.
- **Automatic publishing:** default `AUTO_PUBLISH_MODE=shadow` (the gate's decisions are logged; only what a human approves is published). `trusted_sources` requires an approved source with `autoPublishAllowed`, every deterministic gate, a benchmark for the current policy version and an error threshold set by the owner; a 10% random sample always goes to a human.
- **Scheduling:** 30 days ahead, only from approved stock; 3/2 ↔ 2/3 alternating; no question is ever reused (`UNIQUE(question_id)`); a shortage → `DAILY_NOT_READY`, never fake questions. About 75 approved Florida + 75 approved GTA questions are needed for 30 days.

## Legacy static demo

`npm run build:pages` (GitHub Pages / Netlify, pre-generated JSON from `data/*.json`) remains only to serve the current live demo until the cutover; after that `netlify.toml` is deleted (the GitHub Actions workflows have already been removed: CI/CD runs through Cloudflare Workers Builds + Pages, see `docs/cloudflare-ci-cd.md`). The demo's Florida items are placeholders and its GTA-style items are original fiction — never part of the production bank.

## Privacy

Playing needs no account and there is no analytics. Progress stays in the browser's localStorage. Optional accounts (Sign in with Google) keep only name, email, picture and Google ID, plus one strictly necessary session cookie; no Google tokens, IP addresses or user agents are stored. Payments go through Paddle (merchant of record); free players may see AdSense ads after Google's consent prompt, Premium players load no ad scripts. Details: the in-app Privacy page. The Worker grades answers but does not store them, and stores no IP addresses or user IDs (Cloudflare processes IP addresses to deliver the site, for rate limiting and in its logs). "One scored attempt per day" is enforced only locally (localStorage) — there is no server-side anti-cheat without accounts.
