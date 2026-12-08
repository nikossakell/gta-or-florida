/**
 * Paddle Billing (merchant of record): webhook verification + subscription sync, server-side checkout
 * transactions and customer-portal sessions. Paddle sells to the customer, collects EU VAT and issues
 * receipts; this Worker only records what entitlement needs.
 *
 * Docs (read 2026-12-07): Paddle-Signature is "ts=<unix>;h1=<hex>" (several h1 during secret rotation),
 * h1 = HMAC-SHA256(secret, `${ts}:${rawBody}`).
 */
import { BILLING_PLAN_IDS, type BillingConfigResponse, type BillingPlanId } from '@gof/core';
import type { Env } from '../env.ts';
import { HttpError } from '../http.ts';
import { timingSafeEqualStrings } from '../security/auth.ts';

const SIGNATURE_TOLERANCE_SECONDS = 300;
export const MAX_WEBHOOK_BYTES = 256 * 1024;
const STATUSES = new Set(['active', 'trialing', 'past_due', 'paused', 'canceled']);

export function paddleEnvironment(env: Env): 'sandbox' | 'production' {
  return env.PADDLE_ENV === 'production' ? 'production' : 'sandbox';
}

function apiBase(env: Env): string {
  return paddleEnvironment(env) === 'production' ? 'https://api.paddle.com' : 'https://sandbox-api.paddle.com';
}

export function priceFor(env: Env, plan: BillingPlanId): string | null {
  return (plan === 'monthly' ? env.PADDLE_PRICE_MONTHLY : env.PADDLE_PRICE_YEARLY)?.trim() || null;
}

export function billingConfigured(env: Env): boolean {
  return Boolean(env.PADDLE_API_KEY && env.PADDLE_CLIENT_TOKEN && (env.PADDLE_PRICE_MONTHLY || env.PADDLE_PRICE_YEARLY));
}

export function billingConfig(env: Env): BillingConfigResponse {
  const enabled = billingConfigured(env);
  return {
    enabled,
    environment: paddleEnvironment(env),
    clientToken: enabled ? env.PADDLE_CLIENT_TOKEN! : null,
    plans: enabled ? BILLING_PLAN_IDS.flatMap((id) => (priceFor(env, id) ? [{ id, priceId: priceFor(env, id)! }] : [])) : [],
  };
}

async function hmacHex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message)));
  return [...sig].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** True only for a fresh, correctly signed body. */
export async function verifyPaddleSignature(header: string | null, rawBody: string, secret: string, now: Date): Promise<boolean> {
  if (!header || !secret) return false;
  let ts: string | null = null;
  const h1: string[] = [];
  for (const part of header.split(';')) {
    const [k, v] = part.split('=', 2).map((x) => x?.trim());
    if (k === 'ts' && v) ts = v;
    if (k === 'h1' && v) h1.push(v.toLowerCase());
  }
  if (!ts || !/^\d{1,12}$/.test(ts) || h1.length === 0) return false;
  if (Math.abs(now.getTime() / 1000 - Number(ts)) > SIGNATURE_TOLERANCE_SECONDS) return false;
  const expected = await hmacHex(secret, `${ts}:${rawBody}`);
  let ok = false;
  for (const candidate of h1) if (await timingSafeEqualStrings(candidate, expected)) ok = true;
  return ok;
}

type PaddleSubscription = {
  id?: unknown;
  status?: unknown;
  customer_id?: unknown;
  custom_data?: { userId?: unknown } | null;
  items?: { price?: { id?: unknown } }[];
  current_billing_period?: { ends_at?: unknown } | null;
  scheduled_change?: { action?: unknown; effective_at?: unknown } | null;
};
type PaddleEvent = { event_id?: unknown; event_type?: unknown; occurred_at?: unknown; data?: PaddleSubscription };

const str = (v: unknown, max = 200): string | null => (typeof v === 'string' && v.length > 0 && v.length <= max ? v : null);

export type WebhookOutcome = 'applied' | 'duplicate' | 'ignored' | 'stale';

/** Apply one verified webhook. Idempotent per event_id; out-of-order events never overwrite newer state. */
export async function applyPaddleEvent(db: D1Database, event: PaddleEvent, now: Date): Promise<WebhookOutcome> {
  const eventId = str(event.event_id);
  const type = str(event.event_type, 80);
  const occurredAt = str(event.occurred_at, 40);
  if (!eventId || !type || !occurredAt) throw new HttpError(400, 'BAD_REQUEST', 'Not a Paddle event.');
  const seen = await db.prepare('SELECT 1 AS ok FROM paddle_events WHERE event_id = ?').bind(eventId).first();
  if (seen) return 'duplicate';
  const record = db.prepare('INSERT OR IGNORE INTO paddle_events (event_id, event_type, received_at) VALUES (?, ?, ?)').bind(eventId, type, now.toISOString());

  if (!type.startsWith('subscription.')) {
    await record.run();
    return 'ignored';
  }
  const s = event.data ?? {};
  const subscriptionId = str(s.id, 80);
  const status = str(s.status, 20);
  if (!subscriptionId || !status || !STATUSES.has(status)) throw new HttpError(400, 'BAD_REQUEST', 'Subscription event without id/status.');

  // The user id travels in custom_data (set server-side when the checkout transaction is created).
  let userId = str(s.custom_data?.userId, 80);
  if (userId) {
    const user = await db.prepare('SELECT 1 AS ok FROM "user" WHERE id = ?').bind(userId).first();
    if (!user) userId = null;
  }
  if (!userId) {
    const known = await db.prepare('SELECT user_id FROM subscriptions WHERE paddle_subscription_id = ?').bind(subscriptionId).first<{ user_id: string }>();
    userId = known?.user_id ?? null;
  }
  if (!userId) {
    console.warn('[paddle] subscription event for an unknown user', { eventId, type, subscriptionId });
    await record.run();
    return 'ignored';
  }

  const cancelAt = s.scheduled_change?.action === 'cancel' ? str(s.scheduled_change.effective_at, 40) : null;
  const result = await db.batch([
    record,
    db
      .prepare(
        `INSERT INTO subscriptions (paddle_subscription_id, user_id, paddle_customer_id, status, price_id, current_period_end, scheduled_cancel_at, event_occurred_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
         ON CONFLICT (paddle_subscription_id) DO UPDATE SET
           paddle_customer_id = excluded.paddle_customer_id, status = excluded.status, price_id = excluded.price_id,
           current_period_end = excluded.current_period_end, scheduled_cancel_at = excluded.scheduled_cancel_at,
           event_occurred_at = excluded.event_occurred_at, updated_at = excluded.updated_at
         WHERE excluded.event_occurred_at >= subscriptions.event_occurred_at`,
      )
      .bind(
        subscriptionId,
        userId,
        str(s.customer_id, 80),
        status,
        str(s.items?.[0]?.price?.id, 80),
        str(s.current_billing_period?.ends_at, 40),
        cancelAt,
        occurredAt,
        now.toISOString(),
      ),
  ]);
  return result[1]?.meta.changes ? 'applied' : 'stale';
}

async function paddleApi<T>(env: Env, path: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${apiBase(env)}${path}`, {
      method: 'POST',
      headers: { authorization: `Bearer ${env.PADDLE_API_KEY}`, 'content-type': 'application/json', 'paddle-version': '1' },
      body: JSON.stringify(body),
    });
  } catch (error) {
    console.error('[paddle] request failed', path, (error as Error)?.message);
    throw new HttpError(502, 'PAYMENT_PROVIDER_ERROR', 'The payment provider is unavailable. Please try again.');
  }
  const json = (await res.json().catch(() => null)) as { data?: T; error?: { code?: string } } | null;
  if (!res.ok || !json?.data) {
    console.error('[paddle] API error', path, res.status, json?.error?.code ?? 'unknown');
    throw new HttpError(502, 'PAYMENT_PROVIDER_ERROR', 'The payment provider is unavailable. Please try again.');
  }
  return json.data;
}

/** A draft transaction bound to this user; Paddle.js opens checkout for it. */
export async function createCheckoutTransaction(env: Env, userId: string, plan: BillingPlanId, customerId: string | null): Promise<string> {
  const priceId = priceFor(env, plan);
  if (!priceId) throw new HttpError(400, 'BAD_REQUEST', 'That plan is not available.');
  const data = await paddleApi<{ id: string }>(env, '/transactions', {
    items: [{ price_id: priceId, quantity: 1 }],
    custom_data: { userId },
    ...(customerId ? { customer_id: customerId } : {}),
  });
  return data.id;
}

/** A short-lived Paddle customer-portal link (cancel, change card, invoices). */
export async function createPortalUrl(env: Env, customerId: string, subscriptionId: string): Promise<string> {
  const data = await paddleApi<{ urls?: { general?: { overview?: string } } }>(env, `/customers/${encodeURIComponent(customerId)}/portal-sessions`, {
    subscription_ids: [subscriptionId],
  });
  const url = data.urls?.general?.overview;
  if (!url || !/^https:\/\/[a-z0-9.-]*paddle\.com\//.test(url)) throw new HttpError(502, 'PAYMENT_PROVIDER_ERROR', 'The payment provider returned an unexpected link.');
  return url;
}
