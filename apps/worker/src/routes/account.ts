/**
 * Account and billing routes (credentialed CORS, see index.ts):
 *   GET  /api/me                  who is signed in + premium status
 *   GET  /api/billing/config      public Paddle.js settings
 *   POST /api/billing/checkout    { plan } → Paddle transaction id bound to the signed-in user
 *   POST /api/billing/portal      → Paddle customer-portal URL
 *   POST /api/paddle/webhook      Paddle notifications (signature-verified, no CORS)
 */
import { BILLING_PLAN_IDS, type BillingPlanId, type CheckoutResponse, type MeResponse, type PortalResponse } from '@gof/core';
import { premiumModeOn, type Env } from '../env.ts';
import { HttpError, json, only, readJson } from '../http.ts';
import { authConfigured, getViewer, type Viewer } from '../auth/auth.ts';
import { currentSubscription, isPremium, planForPrice } from '../premium/entitlement.ts';
import { applyPaddleEvent, billingConfig, billingConfigured, createCheckoutTransaction, createPortalUrl, MAX_WEBHOOK_BYTES, verifyPaddleSignature } from '../premium/paddle.ts';

const PRIVATE = { 'Cache-Control': 'private, no-store' };

async function requireViewer(request: Request, env: Env): Promise<Viewer> {
  const viewer = await getViewer(request, env);
  if (!viewer) throw new HttpError(401, 'UNAUTHORIZED', 'Please sign in first.');
  return viewer;
}

export async function handleAccount(request: Request, env: Env, pathname: string, now: () => Date): Promise<Response | null> {
  if (pathname === '/api/me') {
    only(request, 'GET');
    const viewer = await getViewer(request, env);
    const sub = viewer ? await currentSubscription(env.DB, viewer.id, now()) : null;
    const body: MeResponse = {
      accounts: authConfigured(env),
      premiumMode: premiumModeOn(env),
      user: viewer,
      premium: Boolean(sub?.entitled),
      subscription: sub
        ? {
            status: sub.status,
            renewsAt: sub.scheduled_cancel_at ? null : sub.current_period_end,
            cancelsAt: sub.scheduled_cancel_at,
            plan: planForPrice(env, sub.price_id),
          }
        : null,
    };
    return json(200, body, PRIVATE);
  }

  if (pathname === '/api/billing/config') {
    only(request, 'GET');
    return json(200, billingConfig(env), { 'Cache-Control': 'public, max-age=300' });
  }

  if (pathname === '/api/billing/checkout') {
    only(request, 'POST');
    if (!billingConfigured(env)) throw new HttpError(503, 'PAYMENT_PROVIDER_ERROR', 'Subscriptions are not available yet.');
    const viewer = await requireViewer(request, env);
    const body = (await readJson(request, 1024)) as { plan?: unknown } | null;
    const plan = body?.plan;
    if (typeof plan !== 'string' || !(BILLING_PLAN_IDS as readonly string[]).includes(plan)) throw new HttpError(400, 'BAD_REQUEST', 'plan must be "monthly" or "yearly".');
    if (await isPremium(env.DB, viewer.id, now())) throw new HttpError(409, 'CONFLICT', 'You already have an active subscription.');
    const sub = await currentSubscription(env.DB, viewer.id, now());
    const transactionId = await createCheckoutTransaction(env, viewer.id, plan as BillingPlanId, sub?.paddle_customer_id ?? null);
    const res: CheckoutResponse = { transactionId };
    return json(200, res, PRIVATE);
  }

  if (pathname === '/api/billing/portal') {
    only(request, 'POST');
    if (!billingConfigured(env)) throw new HttpError(503, 'PAYMENT_PROVIDER_ERROR', 'Subscriptions are not available yet.');
    const viewer = await requireViewer(request, env);
    const sub = await currentSubscription(env.DB, viewer.id, now());
    if (!sub?.paddle_customer_id) throw new HttpError(404, 'NOT_FOUND', 'No subscription found for this account.');
    const res: PortalResponse = { url: await createPortalUrl(env, sub.paddle_customer_id, sub.paddle_subscription_id) };
    return json(200, res, PRIVATE);
  }

  if (pathname === '/api/paddle/webhook') {
    only(request, 'POST');
    if (!env.PADDLE_WEBHOOK_SECRET) throw new HttpError(404, 'NOT_FOUND', 'Unknown API route.');
    const declared = Number(request.headers.get('content-length'));
    if (Number.isFinite(declared) && declared > MAX_WEBHOOK_BYTES) throw new HttpError(413, 'PAYLOAD_TOO_LARGE', 'Request body too large.');
    const raw = await request.text();
    if (raw.length > MAX_WEBHOOK_BYTES) throw new HttpError(413, 'PAYLOAD_TOO_LARGE', 'Request body too large.');
    if (!(await verifyPaddleSignature(request.headers.get('paddle-signature'), raw, env.PADDLE_WEBHOOK_SECRET, now()))) {
      throw new HttpError(401, 'UNAUTHORIZED', 'Invalid signature.');
    }
    let event: unknown;
    try {
      event = JSON.parse(raw);
    } catch {
      throw new HttpError(400, 'BAD_REQUEST', 'Body is not valid JSON.');
    }
    const outcome = await applyPaddleEvent(env.DB, event as Parameters<typeof applyPaddleEvent>[1], now());
    return json(200, { ok: true, outcome });
  }

  return null;
}
