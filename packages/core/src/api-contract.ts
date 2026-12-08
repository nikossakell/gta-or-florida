/** Contract for this app's own HTTP API (not a third-party API). */
import type { ResultCell } from './game.ts';
import type { Answer, PlayerChoice, PublicQuestion, RevealedQuestion } from './types.ts';

export type ChallengeResponse = {
  challengeId: string;
  date: string;
  number: number;
  /** Server's current UTC date, so clients don't trust their own clock for "today". */
  today: string;
  timeLimitSeconds: number;
  /** True when any question is development placeholder content. */
  sample: boolean;
  questions: PublicQuestion[];
};

export type AnswerRequest = { questionId: string; choice: Answer };

export type AnswerResponse = {
  questionId: string;
  choice: Answer;
  correct: boolean;
  question: RevealedQuestion;
};

export type FinishRequest = {
  answers: { questionId: string; choice: PlayerChoice }[];
};

export type FinishResponse = {
  challengeId: string;
  date: string;
  number: number;
  score: number;
  total: number;
  cells: ResultCell[];
  questions: RevealedQuestion[];
};

export type ArchiveEntry = {
  date: string;
  number: number;
  challengeId: string;
  isToday: boolean;
  /** Premium mode: a past round the viewer can't open without a subscription. */
  locked?: boolean;
};

export type ArchiveResponse = {
  today: string;
  days: ArchiveEntry[];
  /** Present when premium mode is on: whether the viewer has an active subscription. */
  premium?: boolean;
};

export const BILLING_PLAN_IDS = ['monthly', 'yearly'] as const;
export type BillingPlanId = (typeof BILLING_PLAN_IDS)[number];

/** GET /api/me: who is signed in and what they can access. Never includes tokens or payment details. */
export type MeResponse = {
  /** Accounts (Google sign-in) are configured on this deployment. */
  accounts: boolean;
  /** Past rounds require a subscription on this deployment. */
  premiumMode: boolean;
  user: { id: string; name: string; email: string; image: string | null } | null;
  premium: boolean;
  subscription: { status: string; renewsAt: string | null; cancelsAt: string | null; plan: BillingPlanId | null } | null;
};

/** GET /api/billing/config: public Paddle.js settings (the client token and price ids are public by design). */
export type BillingConfigResponse = {
  enabled: boolean;
  environment: 'sandbox' | 'production';
  clientToken: string | null;
  plans: { id: BillingPlanId; priceId: string }[];
};

export type CheckoutRequest = { plan: BillingPlanId };
export type CheckoutResponse = { transactionId: string };
export type PortalResponse = { url: string };

/** GET /api/health: liveness only. No secrets, paths, bindings or inventory internals. */
export type HealthResponse = {
  status: 'ok' | 'degraded';
  time: string;
  version: string;
  runtime: 'cloudflare-workers';
  db: 'ok' | 'error';
  todayReady: boolean;
};

export const API_ERROR_CODES = [
  'BAD_REQUEST',
  'DAILY_NOT_READY',
  'ROUND_WITHDRAWN',
  'QUESTION_NOT_FOUND',
  'UNAUTHORIZED',
  'FORBIDDEN',
  'CONFLICT',
  'IDEMPOTENCY_CONFLICT',
  'VALIDATION_FAILED',
  'NOT_FOUND',
  'FUTURE_CHALLENGE',
  'CONTENT_UNAVAILABLE',
  'METHOD_NOT_ALLOWED',
  'PAYLOAD_TOO_LARGE',
  'UNSUPPORTED_MEDIA_TYPE',
  'RATE_LIMITED',
  'PREMIUM_REQUIRED',
  'PAYMENT_PROVIDER_ERROR',
  'INTERNAL',
] as const;
export type ApiErrorCode = (typeof API_ERROR_CODES)[number];

export type ApiErrorBody = { error: { code: ApiErrorCode; message: string } };
