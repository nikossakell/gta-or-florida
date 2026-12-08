/**
 * Paddle.js (Billing v2) loaded on demand — only when someone opens checkout, never on page load,
 * so free players and premium players who never upgrade don't load Paddle at all.
 * Checkout opens for a transaction the Worker created (bound to the signed-in user server-side).
 */
import type { BillingConfigResponse } from '@gof/core';

const SRC = 'https://cdn.paddle.com/paddle/v2/paddle.js';

type PaddleEvent = { name?: string };
type PaddleGlobal = {
  Environment: { set(env: 'sandbox' | 'production'): void };
  Initialize(opts: { token: string; eventCallback?: (e: PaddleEvent) => void }): void;
  Checkout: { open(opts: { transactionId: string; customer?: { email: string }; settings?: Record<string, unknown> }): void };
};

declare global {
  interface Window {
    Paddle?: PaddleGlobal;
  }
}

let loading: Promise<PaddleGlobal> | null = null;
let listeners: ((e: PaddleEvent) => void)[] = [];

function loadScript(): Promise<PaddleGlobal> {
  if (window.Paddle) return Promise.resolve(window.Paddle);
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = SRC;
    s.async = true;
    s.onload = () => (window.Paddle ? resolve(window.Paddle) : reject(new Error('Paddle.js did not load')));
    s.onerror = () => reject(new Error('Paddle.js did not load'));
    document.head.appendChild(s);
  });
}

export function getPaddle(config: BillingConfigResponse): Promise<PaddleGlobal> {
  if (!config.enabled || !config.clientToken) return Promise.reject(new Error('Subscriptions are not available yet.'));
  loading ??= loadScript().then((paddle) => {
    if (config.environment === 'sandbox') paddle.Environment.set('sandbox');
    paddle.Initialize({ token: config.clientToken!, eventCallback: (e) => listeners.forEach((l) => l(e)) });
    return paddle;
  });
  loading.catch(() => {
    loading = null;
  });
  return loading;
}

/** Subscribe to Paddle.js events (e.g. "checkout.completed", "checkout.closed"). Returns an unsubscribe function. */
export function onPaddleEvent(listener: (e: PaddleEvent) => void): () => void {
  listeners.push(listener);
  return () => {
    listeners = listeners.filter((l) => l !== listener);
  };
}
