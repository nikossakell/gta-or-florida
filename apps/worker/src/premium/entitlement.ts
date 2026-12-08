/** Premium entitlement from the subscriptions table (written only by verified Paddle webhooks). */
import type { BillingPlanId } from '@gof/core';
import type { Env } from '../env.ts';

export type SubscriptionRow = {
  paddle_subscription_id: string;
  user_id: string;
  paddle_customer_id: string | null;
  status: 'active' | 'trialing' | 'past_due' | 'paused' | 'canceled';
  price_id: string | null;
  current_period_end: string | null;
  scheduled_cancel_at: string | null;
};

/**
 * active/trialing → premium. past_due → premium until the paid period ends (Paddle is retrying the card).
 * paused/canceled → not premium.
 */
const ENTITLED = `(status IN ('active', 'trialing') OR (status = 'past_due' AND current_period_end > ?2))`;

export async function isPremium(db: D1Database, userId: string, now: Date): Promise<boolean> {
  const row = await db.prepare(`SELECT 1 AS ok FROM subscriptions WHERE user_id = ?1 AND ${ENTITLED} LIMIT 1`).bind(userId, now.toISOString()).first();
  return row !== null;
}

/** The subscription to show on the account page: the entitled one, else the most recently updated. */
export async function currentSubscription(db: D1Database, userId: string, now: Date): Promise<(SubscriptionRow & { entitled: number }) | null> {
  return db
    .prepare(
      `SELECT *, CASE WHEN ${ENTITLED} THEN 1 ELSE 0 END AS entitled
         FROM subscriptions WHERE user_id = ?1
        ORDER BY entitled DESC, updated_at DESC LIMIT 1`,
    )
    .bind(userId, now.toISOString())
    .first<SubscriptionRow & { entitled: number }>();
}

/** Anything Paddle may still bill: blocks account deletion until it is cancelled. */
export async function hasBlockingSubscription(db: D1Database, userId: string, now: Date): Promise<boolean> {
  const row = await db
    .prepare(`SELECT 1 AS ok FROM subscriptions WHERE user_id = ?1 AND status IN ('active', 'trialing', 'past_due', 'paused') AND (scheduled_cancel_at IS NULL OR scheduled_cancel_at > ?2) LIMIT 1`)
    .bind(userId, now.toISOString())
    .first();
  return row !== null;
}

export function planForPrice(env: Env, priceId: string | null): BillingPlanId | null {
  if (!priceId) return null;
  if (priceId === env.PADDLE_PRICE_MONTHLY) return 'monthly';
  if (priceId === env.PADDLE_PRICE_YEARLY) return 'yearly';
  return null;
}
