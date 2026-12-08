/**
 * /account — Google sign-in (Better Auth on the Worker), Premium status and Paddle checkout/portal.
 * Payment details never touch this app: Paddle (merchant of record) runs checkout and the billing portal.
 */
import type { BillingPlanId, MeResponse } from '@gof/core';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useSearch } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { api } from '../api/index.ts';
import { ApiError } from '../api/client.ts';
import { billingConfigQuery, meQuery } from '../api/queries.ts';
import { ArcadeButton } from '../daily-drive/components/ArcadeButton.tsx';
import { EmptyState, ErrorState, LoadingState, Page } from '../daily-drive/components/Page.tsx';
import { getPaddle, onPaddleEvent } from '../lib/paddle.ts';
import { usePageMeta } from '../lib/seo.ts';

const PLAN_LABELS: Record<BillingPlanId, { name: string; note: string }> = {
  monthly: { name: 'Monthly', note: 'Billed every month. Cancel any time.' },
  yearly: { name: 'Yearly', note: 'Billed once a year — the best value.' },
};

function accountUrl(search = ''): string {
  return `${window.location.origin}${import.meta.env.BASE_URL.replace(/\/?$/, '/')}account${search}`;
}

function friendly(error: unknown, fallback: string): string {
  return error instanceof ApiError && error.isClientError ? error.message : fallback;
}

const shortDate = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }) : null);

function PremiumPerks() {
  return (
    <ul className="perks">
      <li>Every past round, back to day one — not just today’s</li>
      <li>No ads, anywhere</li>
      <li>Supports a small independent game</li>
    </ul>
  );
}

function SignIn({ error }: { error?: string }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(error ? 'Sign-in didn’t complete. Please try again.' : '');
  return (
    <section className="panel account">
      <h2>Sign in</h2>
      <p>Sign in with your Google account to unlock Premium. We only receive your name, email address and profile picture from Google.</p>
      <button
        type="button"
        className="btn2 google"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setMessage('');
          try {
            const { url } = await api.signInWithGoogle(accountUrl(), accountUrl('?error=signin'));
            if (!url) throw new Error('no url');
            window.location.assign(url);
          } catch (e) {
            setMessage(friendly(e, 'Couldn’t start Google sign-in. Please try again.'));
            setBusy(false);
          }
        }}
      >
        {busy ? 'Opening Google…' : 'Continue with Google'}
      </button>
      <p role="status" className="err-text">
        {message}
      </p>
      <p className="fine">
        By signing in you agree to the <Link to="/terms">Terms</Link> and acknowledge the <Link to="/privacy">Privacy policy</Link>.
      </p>
    </section>
  );
}

function Upgrade({ me }: { me: MeResponse }) {
  const config = useQuery(billingConfigQuery());
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState<BillingPlanId | null>(null);
  const [status, setStatus] = useState('');

  // After a completed checkout, Paddle's webhook activates Premium within seconds: poll /api/me briefly.
  useEffect(
    () =>
      onPaddleEvent((e) => {
        if (e.name !== 'checkout.completed') return;
        setStatus('Payment received — activating Premium…');
        let tries = 0;
        const timer = window.setInterval(async () => {
          tries += 1;
          const next = await queryClient.fetchQuery({ ...meQuery(), staleTime: 0 });
          if (next.premium || tries >= 15) {
            window.clearInterval(timer);
            setStatus(next.premium ? 'Premium is active. Enjoy!' : 'Payment received. Premium will appear here shortly — refresh in a minute.');
          }
        }, 2000);
      }),
    [queryClient],
  );

  if (config.isPending) return <LoadingState label="Loading plans…" />;
  if (config.isError || !config.data.enabled || config.data.plans.length === 0) {
    return (
      <section className="panel account">
        <h2>Premium</h2>
        <PremiumPerks />
        <p>Subscriptions open soon.</p>
      </section>
    );
  }
  return (
    <section className="panel account">
      <h2>Go Premium</h2>
      <PremiumPerks />
      <div className="plans">
        {config.data.plans.map((p) => (
          <div key={p.id} className="plan">
            <h3>{PLAN_LABELS[p.id].name}</h3>
            <p>{PLAN_LABELS[p.id].note}</p>
            <ArcadeButton
              variant="primary"
              big={busy === p.id ? 'OPENING…' : 'SUBSCRIBE'}
              disabled={busy !== null}
              onClick={async () => {
                setBusy(p.id);
                setStatus('');
                try {
                  const [paddle, { transactionId }] = await Promise.all([getPaddle(config.data), api.checkout(p.id)]);
                  paddle.Checkout.open({ transactionId, ...(me.user ? { customer: { email: me.user.email } } : {}) });
                } catch (e) {
                  setStatus(friendly(e, 'Couldn’t open checkout. Please try again.'));
                } finally {
                  setBusy(null);
                }
              }}
            />
          </div>
        ))}
      </div>
      <p className="fine">
        Prices including VAT for your country are shown at checkout. Payments are handled by Paddle.com, our reseller and merchant of record, which
        issues your receipts. Premium starts right away; cancel any time from this page.
      </p>
      <p role="status" className="ok">
        {status}
      </p>
    </section>
  );
}

function Membership({ me }: { me: MeResponse }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const sub = me.subscription;
  return (
    <section className="panel account">
      <h2>Premium is active</h2>
      <PremiumPerks />
      {sub?.cancelsAt ? (
        <p>Cancelled — Premium stays active until {shortDate(sub.cancelsAt)}.</p>
      ) : sub?.renewsAt ? (
        <p>
          {sub.plan ? `${PLAN_LABELS[sub.plan].name} plan. ` : ''}Renews on {shortDate(sub.renewsAt)}.
        </p>
      ) : null}
      {sub?.status === 'past_due' && <p className="err-text">Your last payment didn’t go through. Update your payment method to keep Premium.</p>}
      <button
        type="button"
        className="btn2"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setMessage('');
          try {
            window.location.assign((await api.portal()).url);
          } catch (e) {
            setMessage(friendly(e, 'Couldn’t open billing. Please try again.'));
            setBusy(false);
          }
        }}
      >
        Manage billing, receipts or cancel
      </button>
      <p role="status" className="err-text">
        {message}
      </p>
    </section>
  );
}

function Profile({ me }: { me: MeResponse }) {
  const queryClient = useQueryClient();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [message, setMessage] = useState('');
  const refresh = () => queryClient.invalidateQueries();
  return (
    <section className="panel account">
      <h2>Your account</h2>
      <p>
        Signed in as <strong>{me.user!.name}</strong> ({me.user!.email}).
      </p>
      <div className="acts">
        <button
          type="button"
          className="btn2"
          onClick={async () => {
            await api.signOut().catch(() => undefined);
            await refresh();
          }}
        >
          Sign out
        </button>
        {!confirmDelete ? (
          <button type="button" className="btn2" onClick={() => setConfirmDelete(true)}>
            Delete account…
          </button>
        ) : (
          <button
            type="button"
            className="btn2 danger"
            onClick={async () => {
              setMessage('');
              try {
                await api.deleteAccount();
                await refresh();
              } catch (e) {
                setMessage(friendly(e, 'Couldn’t delete your account. Sign out, sign in again, then retry.'));
              }
            }}
          >
            Yes, delete my account permanently
          </button>
        )}
      </div>
      {confirmDelete && <p className="fine">This removes your account and sign-in data. Cancel any active subscription first.</p>}
      <p role="status" className="err-text">
        {message}
      </p>
    </section>
  );
}

export function Account() {
  usePageMeta({ title: 'Account & Premium', noindex: true });
  const { error } = useSearch({ from: '/account' });
  const me = useQuery(meQuery());

  return (
    <Page label="ACCOUNT">
      <main className="doc">
        <h1 className="page-title">Account &amp; Premium</h1>
        {me.isPending ? (
          <LoadingState label="Loading your account…" />
        ) : me.isError ? (
          <ErrorState error={me.error} onRetry={() => me.refetch()} message="We couldn’t load your account. Check your connection, then try again." showArchive={false} />
        ) : !me.data.accounts ? (
          <EmptyState title="Accounts are coming soon">Today’s round is free to play — no account needed.</EmptyState>
        ) : !me.data.user ? (
          <SignIn {...(error ? { error } : {})} />
        ) : (
          <>
            {me.data.premium ? <Membership me={me.data} /> : <Upgrade me={me.data} />}
            <Profile me={me.data} />
          </>
        )}
      </main>
    </Page>
  );
}
