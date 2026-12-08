-- Accounts (Better Auth, Google sign-in) and premium subscriptions (Paddle).
-- The four auth tables are exactly what better-auth 1.7 generates for SQLite; keep them in sync on upgrades.
-- Data minimisation: OAuth tokens and IP addresses are never stored (see src/auth/auth.ts), so those columns stay NULL.

create table "user" ("id" text not null primary key, "name" text not null, "email" text not null unique, "emailVerified" integer not null, "image" text, "createdAt" date not null, "updatedAt" date not null);

create table "session" ("id" text not null primary key, "expiresAt" date not null, "token" text not null unique, "createdAt" date not null, "updatedAt" date not null, "ipAddress" text, "userAgent" text, "userId" text not null references "user" ("id") on delete cascade);

create table "account" ("id" text not null primary key, "accountId" text not null, "providerId" text not null, "userId" text not null references "user" ("id") on delete cascade, "accessToken" text, "refreshToken" text, "idToken" text, "accessTokenExpiresAt" date, "refreshTokenExpiresAt" date, "scope" text, "password" text, "createdAt" date not null, "updatedAt" date not null);

create table "verification" ("id" text not null primary key, "identifier" text not null, "value" text not null, "expiresAt" date not null, "createdAt" date not null, "updatedAt" date not null);

create index "session_userId_idx" on "session" ("userId");

create index "account_userId_idx" on "account" ("userId");

create index "verification_identifier_idx" on "verification" ("identifier");

-- One row per Paddle subscription. Paddle is the merchant of record; we only keep what entitlement needs.
CREATE TABLE subscriptions (
  paddle_subscription_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
  paddle_customer_id TEXT,
  status TEXT NOT NULL CHECK (status IN ('active', 'trialing', 'past_due', 'paused', 'canceled')),
  price_id TEXT,
  current_period_end TEXT,
  scheduled_cancel_at TEXT,
  -- Paddle's occurred_at of the event that last wrote this row: older, out-of-order events are ignored.
  event_occurred_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX subscriptions_user_idx ON subscriptions (user_id);

-- Webhook idempotency: Paddle retries deliveries, each event is applied once.
CREATE TABLE paddle_events (
  event_id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  received_at TEXT NOT NULL
);
