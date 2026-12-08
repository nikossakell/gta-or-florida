/**
 * CORS allowlist for the *public* routes only (admin routes never send CORS
 * headers, so browsers can't call them cross-origin). CORS is not authentication.
 */
import type { Env } from '../env.ts';

const PREVIEW_LABEL = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/;

export function allowedOrigin(origin: string | null, env: Env): string | null {
  if (!origin) return null;
  let url: URL;
  try {
    url = new URL(origin);
  } catch {
    return null;
  }
  if (url.origin !== origin) return null; // no paths, credentials or odd forms
  const exact = [env.FRONTEND_ORIGIN, ...(env.EXTRA_ORIGINS ?? '').split(',')].map((o) => o?.trim()).filter(Boolean);
  if (exact.includes(origin)) return origin;
  // Pages previews: https://<one label>.<project>.pages.dev — parsed, never substring-matched.
  const project = env.PAGES_PREVIEW_PROJECT?.trim();
  if (project && url.protocol === 'https:' && !url.port) {
    const suffix = `.${project}.pages.dev`;
    if (url.hostname.endsWith(suffix)) {
      const label = url.hostname.slice(0, -suffix.length);
      if (PREVIEW_LABEL.test(label)) return origin;
    }
  }
  return null;
}

const CREDENTIALED_ROUND = /^\/api\/challenge\/[0-9]{4}-[0-9]{2}-[0-9]{2}(\/(answer|finish))?$/;

/**
 * Routes that carry the session cookie (accounts, billing, premium-gated rounds). Only these get
 * Access-Control-Allow-Credentials, and only ever for an exact allowlisted origin (never *).
 */
export function isCredentialedPath(pathname: string): boolean {
  return (
    pathname.startsWith('/api/auth/') ||
    pathname === '/api/me' ||
    pathname.startsWith('/api/billing/') ||
    pathname === '/api/archive' ||
    CREDENTIALED_ROUND.test(pathname)
  );
}

export function corsHeaders(origin: string, credentials = false): Record<string, string> {
  return {
    ...(credentials ? { 'Access-Control-Allow-Credentials': 'true' } : {}),
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
  };
}
