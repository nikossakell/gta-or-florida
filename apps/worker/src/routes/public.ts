import { isIsoDate, msUntilNextUtcDay, utcDate, type HealthResponse } from '@gof/core';
import { ARCHIVE_DAYS, PREMIUM_ARCHIVE_LIST_DAYS } from '@gof/config';
import { premiumModeOn, type Env } from '../env.ts';
import { HttpError, json, only, readJson } from '../http.ts';
import { getViewer } from '../auth/auth.ts';
import { isPremium } from '../premium/entitlement.ts';
import { createChallengeService, type RoundAccess } from '../services/challenge.ts';

const PRIVATE = 'private, no-store';

async function viewerIsPremium(request: Request, env: Env, now: () => Date): Promise<boolean> {
  const viewer = await getViewer(request, env);
  return viewer ? isPremium(env.DB, viewer.id, now()) : false;
}

/**
 * Premium mode: a past round (any date before today, UTC) is served only to an active subscriber —
 * the headlines, answers and sources never leave the Worker otherwise. Today's round stays free and
 * publicly cacheable. Off: the original free ARCHIVE_DAYS window.
 */
async function roundAccess(request: Request, env: Env, day: string, now: () => Date): Promise<{ access: RoundAccess; gated: boolean }> {
  const free = { access: { archiveDays: ARCHIVE_DAYS }, gated: false };
  if (!premiumModeOn(env) || !isIsoDate(day) || day >= utcDate(now())) return free;
  if (!(await viewerIsPremium(request, env, now))) {
    throw new HttpError(402, 'PREMIUM_REQUIRED', 'Past rounds are part of Premium. Sign in and subscribe to play them.');
  }
  return { access: { archiveDays: Number.POSITIVE_INFINITY }, gated: true };
}

const DATE = '([0-9]{4}-[0-9]{2}-[0-9]{2})';
const ROUTES = {
  health: /^\/api\/(v1\/)?health$/,
  today: /^\/api\/challenge\/today$/,
  byDate: new RegExp(`^/api/challenge/${DATE}$`),
  answer: new RegExp(`^/api/challenge/${DATE}/answer$`),
  finish: new RegExp(`^/api/challenge/${DATE}/finish$`),
  archive: /^\/api\/archive$/,
};

const PUBLIC_BODY_LIMIT = 8 * 1024;

/** Browser cache for round data: short, and never past the next UTC midnight. */
function roundCache(isToday: boolean): string {
  const untilMidnight = Math.floor(msUntilNextUtcDay() / 1000) - 1;
  const maxAge = Math.max(0, Math.min(isToday ? 30 : 60, untilMidnight));
  return maxAge > 0 ? `public, max-age=${maxAge}` : 'no-store';
}

export async function handlePublic(request: Request, env: Env, pathname: string, now: () => Date): Promise<Response | null> {
  const service = createChallengeService(env, now);
  let m: RegExpExecArray | null;

  if (ROUTES.health.test(pathname)) {
    only(request, 'GET');
    let db: 'ok' | 'error' = 'ok';
    try {
      await env.DB.prepare('SELECT 1').first();
    } catch {
      db = 'error';
    }
    const body: HealthResponse = {
      status: db === 'ok' ? 'ok' : 'degraded',
      time: now().toISOString(),
      version: env.APP_VERSION ?? 'dev',
      runtime: 'cloudflare-workers',
      db,
      todayReady: db === 'ok' ? await service.todayReady() : false,
    };
    return json(db === 'ok' ? 200 : 503, body);
  }
  const isToday = ROUTES.today.test(pathname);
  if (isToday || (m = ROUTES.byDate.exec(pathname))) {
    only(request, 'GET');
    const { access, gated } = isToday ? { access: undefined, gated: false } : await roundAccess(request, env, m![1]!, now);
    const { body, etag } = await service.getChallenge(isToday ? 'today' : m![1]!, access);
    const headers = { 'Cache-Control': gated ? PRIVATE : roundCache(isToday), ETag: etag };
    if (request.headers.get('if-none-match') === etag) return new Response(null, { status: 304, headers });
    return json(200, body, headers);
  }
  if ((m = ROUTES.answer.exec(pathname))) {
    only(request, 'POST');
    const { access } = await roundAccess(request, env, m[1]!, now);
    return json(200, await service.answer(m[1]!, await readJson(request, PUBLIC_BODY_LIMIT), access));
  }
  if ((m = ROUTES.finish.exec(pathname))) {
    only(request, 'POST');
    const { access } = await roundAccess(request, env, m[1]!, now);
    return json(200, await service.finish(m[1]!, await readJson(request, PUBLIC_BODY_LIMIT), access));
  }
  if (ROUTES.archive.test(pathname)) {
    only(request, 'GET');
    if (premiumModeOn(env)) {
      const premium = await viewerIsPremium(request, env, now);
      return json(200, await service.archive({ listDays: PREMIUM_ARCHIVE_LIST_DAYS, premium }), { 'Cache-Control': PRIVATE });
    }
    return json(200, await service.archive(), { 'Cache-Control': 'public, max-age=60' });
  }
  if (pathname.startsWith('/api/challenge/')) throw new HttpError(400, 'BAD_REQUEST', 'Challenge id must be "today" or a date (YYYY-MM-DD).');
  return null;
}
