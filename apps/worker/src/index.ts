/**
 * Cloudflare Worker entrypoint: routing only.
 *   /api/health, /api/challenge/*, /api/archive  → public game (CORS allowlist)
 *   /api/auth/*                                   → Better Auth (Google sign-in), credentialed CORS
 *   /api/me, /api/billing/*                       → account + Paddle billing, credentialed CORS
 *   /api/paddle/webhook                           → Paddle notifications (signature-verified, no CORS)
 *   /api/v1/admin/*                               → bearer-token protected, no CORS
 *   scheduled()                                   → keep the schedule topped up (SCHEDULE_AHEAD_DAYS, default 30)
 * No AI inference and no outbound source fetching happens here.
 */
import { isLocal, type Env } from './env.ts';
import { errorResponse, HttpError, json, SECURITY_HEADERS } from './http.ts';
import { handleAdmin } from './routes/admin.ts';
import { handlePublic } from './routes/public.ts';
import { allowedOrigin, corsHeaders, isCredentialedPath } from './security/cors.ts';
import { handleAccount } from './routes/account.ts';
import { getAuth } from './auth/auth.ts';
import { ensureSchedule, scheduleVars } from './services/scheduling.ts';

export type Clock = () => Date;

function withHeaders(res: Response, extra: Record<string, string>): Response {
  const out = new Response(res.body, res);
  for (const [k, v] of Object.entries(extra)) out.headers.set(k, v);
  return out;
}

export async function handleRequest(request: Request, env: Env, now: Clock = () => new Date()): Promise<Response> {
  let url: URL;
  try {
    url = new URL(request.url);
  } catch {
    return errorResponse(new HttpError(400, 'BAD_REQUEST', 'Malformed URL.'));
  }
  const pathname = url.pathname;
  const isAdmin = pathname.startsWith('/api/v1/admin/');
  const origin = isAdmin ? null : allowedOrigin(request.headers.get('origin'), env);
  // Public responses are cacheable, so they always vary on Origin — otherwise a cached copy without
  // Access-Control-Allow-Origin could be reused for an allowed cross-origin fetch.
  // The Paddle webhook is server-to-server: never CORS.
  const isWebhook = pathname === '/api/paddle/webhook';
  const cors: Record<string, string> = origin && !isWebhook ? corsHeaders(origin, isCredentialedPath(pathname)) : isAdmin ? {} : { Vary: 'Origin' };

  try {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: origin ? 204 : 403, headers: { ...SECURITY_HEADERS, ...cors } });
    }
    if (isAdmin) return await handleAdmin(request, env, url, now);

    // Best-effort public rate limit keyed by the client IP Cloudflare sets (CF-Connecting-IP);
    // X-Forwarded-For is client-controlled and ignored.
    if (env.RATE_LIMITER && pathname.startsWith('/api/')) {
      const ip = request.headers.get('cf-connecting-ip') ?? 'unknown';
      const { success } = await env.RATE_LIMITER.limit({ key: ip });
      if (!success) throw new HttpError(429, 'RATE_LIMITED', 'Too many requests, slow down.', { 'Retry-After': '60' });
    }
    if (pathname.startsWith('/api/auth/')) {
      const auth = getAuth(env);
      if (!auth) throw new HttpError(404, 'NOT_FOUND', 'Accounts are not enabled.');
      return withHeaders(await auth.handler(request), { ...SECURITY_HEADERS, 'Cache-Control': 'no-store', ...cors });
    }
    const res = (await handleAccount(request, env, pathname, now)) ?? (await handlePublic(request, env, pathname, now));
    if (res) return withHeaders(res, cors);
    throw new HttpError(404, 'NOT_FOUND', 'Unknown API route.');
  } catch (error) {
    if (error instanceof HttpError) return withHeaders(errorResponse(error), cors);
    console.error('[worker] unhandled error', (error as Error)?.message ?? error);
    return withHeaders(json(500, { error: { code: 'INTERNAL', message: 'Something went wrong.' } }), cors);
  }
}

export default {
  fetch(request: Request, env: Env): Promise<Response> {
    return handleRequest(request, env);
  },
  async scheduled(_controller: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(
      ensureSchedule(env.DB, { now: new Date(), ...scheduleVars(env), allowFixtures: isLocal(env), actorId: 'cron', actorType: 'system', appEnv: env.APP_ENV }).then(
        (r) => {
          const line = `[cron] published ${r.published}, added ${r.added.length}, runway ${r.inventory.runwayDays}d, shortage ${r.shortageDate ?? 'none'}, gaps ${r.gaps.join(',') || 'none'}, today ${r.todayPlayable ? 'ok' : 'MISSING'}`;
          // Incomplete schedules are errors in the Workers logs, not just info lines.
          if (!r.todayPlayable || r.gaps.length || !r.ok) console.error(line, r.warnings.map((w) => w.code).join(','));
          else console.log(line);
        },
        (e) => console.error('[cron] schedule failed', (e as Error)?.message ?? e),
      ),
    );
  },
} satisfies ExportedHandler<Env>;
