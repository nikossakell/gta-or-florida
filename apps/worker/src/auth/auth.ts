/**
 * Accounts: Better Auth with Google sign-in, stored in this Worker's D1 (tables from migration 0005).
 * Mounted at /api/auth/*. Disabled (null) unless BETTER_AUTH_URL, BETTER_AUTH_SECRET and the Google
 * client id + secret are all set.
 *
 * Data minimisation (README → Privacy): no passwords, no OAuth access/refresh/id tokens and no IP
 * addresses or user agents are stored. Google is used only to prove who the user is.
 */
import { betterAuth } from 'better-auth';
import { APIError } from 'better-auth/api';
import type { Env } from '../env.ts';
import { allowedOrigin } from '../security/cors.ts';
import { hasBlockingSubscription } from '../premium/entitlement.ts';

const MIN_SECRET_LENGTH = 32;

export function authConfigured(env: Env): boolean {
  return Boolean(
    env.BETTER_AUTH_URL && env.BETTER_AUTH_SECRET && env.BETTER_AUTH_SECRET.length >= MIN_SECRET_LENGTH && env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET,
  );
}

const NO_TOKENS = {
  accessToken: null,
  refreshToken: null,
  idToken: null,
  accessTokenExpiresAt: null,
  refreshTokenExpiresAt: null,
} as const;

function build(env: Env) {
  const sameSite = env.AUTH_COOKIE_SAMESITE === 'none' ? 'none' : 'lax';
  const secure = new URL(env.BETTER_AUTH_URL!).protocol === 'https:';
  return betterAuth({
    appName: 'Wasted or Florida?',
    baseURL: env.BETTER_AUTH_URL!,
    basePath: '/api/auth',
    secret: env.BETTER_AUTH_SECRET!,
    database: env.DB,
    telemetry: { enabled: false },
    // Only the exact frontend origins the public CORS allowlist accepts may start sign-in or receive redirects.
    trustedOrigins: async (request) => {
      const origin = allowedOrigin(request?.headers.get('origin') ?? null, env);
      return [env.FRONTEND_ORIGIN, ...(env.EXTRA_ORIGINS ?? '').split(','), origin].map((o) => o?.trim()).filter((o): o is string => Boolean(o));
    },
    emailAndPassword: { enabled: false },
    socialProviders: {
      google: {
        clientId: env.GOOGLE_CLIENT_ID!,
        clientSecret: env.GOOGLE_CLIENT_SECRET!,
        prompt: 'select_account',
      },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 30,
      updateAge: 60 * 60 * 24,
    },
    user: {
      deleteUser: {
        enabled: true,
        // Paddle keeps billing a deleted account otherwise: cancel first (customer portal), then delete.
        beforeDelete: async (user) => {
          if (await hasBlockingSubscription(env.DB, user.id, new Date())) {
            throw new APIError('BAD_REQUEST', { message: 'Cancel your subscription first (Account → Manage billing), then delete your account.' });
          }
        },
      },
    },
    advanced: {
      // Cloudflare sets CF-Connecting-IP; X-Forwarded-For is client-controlled. Used for auth rate limiting only.
      ipAddress: { ipAddressHeaders: ['cf-connecting-ip'] },
      useSecureCookies: secure,
      defaultCookieAttributes: { httpOnly: true, secure, sameSite },
    },
    databaseHooks: {
      session: {
        create: { before: async (session) => ({ data: { ...session, ipAddress: null, userAgent: null } }) },
      },
      account: {
        create: { before: async (account) => ({ data: { ...account, ...NO_TOKENS } }) },
        update: { before: async (account) => ({ data: { ...account, ...NO_TOKENS } }) },
      },
    },
  });
}

export type Auth = ReturnType<typeof build>;

// One instance per Env object (per isolate): building Better Auth on every request would be wasteful.
const cache = new WeakMap<Env, Auth>();

export function getAuth(env: Env): Auth | null {
  if (!authConfigured(env)) return null;
  let auth = cache.get(env);
  if (!auth) {
    auth = build(env);
    cache.set(env, auth);
  }
  return auth;
}

export type Viewer = { id: string; name: string; email: string; image: string | null };

/** The signed-in user for this request, or null (no session, expired, or accounts disabled). */
export async function getViewer(request: Request, env: Env): Promise<Viewer | null> {
  const auth = getAuth(env);
  if (!auth || !request.headers.get('cookie')) return null;
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return null;
  const u = session.user;
  return { id: u.id, name: u.name, email: u.email, image: u.image ?? null };
}
