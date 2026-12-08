import type {
  AnswerRequest,
  AnswerResponse,
  ApiErrorBody,
  ArchiveResponse,
  BillingConfigResponse,
  BillingPlanId,
  ChallengeResponse,
  CheckoutResponse,
  MeResponse,
  PortalResponse,
  FinishRequest,
  FinishResponse,
} from '@gof/core';

/** Client-side error codes in addition to the server's ApiErrorCode values. */
export type ClientErrorCode = 'FEED_TIMEOUT' | 'NETWORK' | 'BAD_RESPONSE';

export class ApiError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status = 0) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
  }

  /** 4xx errors won't fix themselves by retrying. */
  get isClientError(): boolean {
    return this.status >= 400 && this.status < 500 && this.status !== 429;
  }
}

const TIMEOUT_MS = 10_000;

/**
 * API origin from the build (Cloudflare Pages: VITE_API_BASE_URL per Preview/Production).
 * Only https origins (or http on localhost) are accepted; anything else falls back to same-origin.
 */
export function apiBase(raw: string | undefined = import.meta.env.VITE_API_BASE_URL): string {
  if (!raw) return '';
  try {
    const url = new URL(raw);
    const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
    if (url.protocol === 'https:' || (local && url.protocol === 'http:')) return url.origin;
  } catch {
    // fall through
  }
  console.warn('Ignoring invalid VITE_API_BASE_URL; using same-origin /api');
  return '';
}

const API_BASE = apiBase();

export function withTimeout(signal?: AbortSignal | null): AbortSignal {
  const timeout = AbortSignal.timeout(TIMEOUT_MS);
  if (!signal) return timeout;
  return typeof AbortSignal.any === 'function' ? AbortSignal.any([signal, timeout]) : signal;
}

/**
 * Only account, billing and dated-round calls send the session cookie (the Worker answers those with
 * Access-Control-Allow-Credentials for the exact site origin). Everything else stays credential-free.
 */
type RequestOptions = RequestInit & { withSession?: boolean };

async function request<T>(path: string, init: RequestOptions = {}): Promise<T> {
  const { withSession = false, ...rest } = init;
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...rest,
      credentials: withSession ? 'include' : 'omit',
      headers: { accept: 'application/json', ...(rest.body ? { 'content-type': 'application/json' } : {}), ...rest.headers },
      signal: withTimeout(rest.signal),
    });
  } catch (error) {
    const name = (error as Error).name;
    if (name === 'TimeoutError') throw new ApiError('FEED_TIMEOUT', 'The server took too long to respond.');
    if (name === 'AbortError') throw error;
    throw new ApiError('NETWORK', 'Could not reach the server.');
  }

  let body: unknown;
  try {
    body = await res.json();
  } catch {
    throw new ApiError('BAD_RESPONSE', `Unexpected response (HTTP ${res.status}).`, res.status);
  }
  if (!res.ok) {
    const err = (body as Partial<ApiErrorBody>)?.error;
    throw new ApiError(err?.code ?? 'BAD_RESPONSE', err?.message ?? `HTTP ${res.status}`, res.status);
  }
  return body as T;
}

const post = (body: unknown = {}): RequestOptions => ({ method: 'POST', body: JSON.stringify(body), withSession: true });

/** Talks to the Cloudflare Worker API (apps/worker). */
export const httpApi = {
  challenge: (id: 'today' | string, signal?: AbortSignal) =>
    // "today" is free and publicly cached; a dated round may be a premium (past) round.
    request<ChallengeResponse>(`/api/challenge/${encodeURIComponent(id)}`, { withSession: id !== 'today', ...(signal ? { signal } : {}) }),
  archive: (signal?: AbortSignal) => request<ArchiveResponse>('/api/archive', { withSession: true, ...(signal ? { signal } : {}) }),
  answer: (challengeId: string, body: AnswerRequest) =>
    request<AnswerResponse>(`/api/challenge/${encodeURIComponent(challengeId)}/answer`, post(body)),
  finish: (challengeId: string, body: FinishRequest) =>
    request<FinishResponse>(`/api/challenge/${encodeURIComponent(challengeId)}/finish`, post(body)),

  // --- accounts (Better Auth on the Worker) + billing (Paddle) ---------------------------
  me: (signal?: AbortSignal) => request<MeResponse>('/api/me', { withSession: true, ...(signal ? { signal } : {}) }),
  billingConfig: (signal?: AbortSignal) => request<BillingConfigResponse>('/api/billing/config', signal ? { signal } : {}),
  /** Starts Google sign-in; the browser then navigates to the returned Google URL. */
  signInWithGoogle: (callbackURL: string, errorCallbackURL: string) =>
    request<{ url?: string; redirect?: boolean }>('/api/auth/sign-in/social', post({ provider: 'google', callbackURL, errorCallbackURL })),
  signOut: () => request<{ success: boolean }>('/api/auth/sign-out', post()),
  deleteAccount: () => request<{ success: boolean }>('/api/auth/delete-user', post()),
  checkout: (plan: BillingPlanId) => request<CheckoutResponse>('/api/billing/checkout', post({ plan })),
  portal: () => request<PortalResponse>('/api/billing/portal', post()),
};
