/**
 * Privacy policy and Terms of service. Required for Google sign-in (OAuth consent screen), AdSense and Paddle.
 * OPERATOR below must be filled in before accounts, payments or ads go live (EU e-commerce rules require the
 * provider's identity and contact details). Have both texts reviewed before launch — this is not legal advice.
 */
import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { Page } from '../daily-drive/components/Page.tsx';
import { usePageMeta } from '../lib/seo.ts';

export const OPERATOR = {
  name: '[Operator name — to be completed before launch]',
  address: '[Postal address — to be completed before launch]',
  email: '[Contact email — to be completed before launch]',
} as const;

export const LEGAL_UPDATED = '7 December 2026';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="panel">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

function ext(href: string, label: string) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {label}
    </a>
  );
}

export function Privacy() {
  usePageMeta({ title: 'Privacy policy', description: 'How Wasted or Florida? handles your data: accounts, payments, ads and local storage.' });
  return (
    <Page label="PRIVACY">
      <main className="doc">
        <h1 className="page-title">Privacy policy</h1>
        <p className="intro">Last updated {LEGAL_UPDATED}.</p>

        <Section title="Who we are">
          <p>
            Wasted or Florida? is operated by {OPERATOR.name}, {OPERATOR.address}. Contact: {OPERATOR.email}. We are the controller for the personal data
            described here.
          </p>
        </Section>

        <Section title="Playing without an account">
          <p>
            You can play today’s round without an account. Your results, streak and in-progress round are stored only in your browser’s local storage
            (you can clear them on the <Link to="/about">About</Link> page). Your answers are graded by our server but not stored. Our hosting provider,
            Cloudflare, processes your IP address to deliver the site, protect it against abuse and keep short-lived logs; we don’t store IP addresses
            ourselves.
          </p>
        </Section>

        <Section title="Accounts (Sign in with Google)">
          <p>
            If you create an account, Google shares your name, email address, profile picture and Google account ID with us. We use them to identify
            your account and your subscription (legal basis: performing our contract with you, GDPR Art. 6(1)(b)). We do not receive your Google
            password, we do not keep Google access tokens, and we don’t store IP addresses or browser details with your sessions.
          </p>
          <p>
            Signing in sets one strictly necessary cookie that keeps you signed in for up to 30 days. It isn’t used for tracking and needs no consent.
          </p>
        </Section>

        <Section title="Premium payments">
          <p>
            Subscriptions are sold by Paddle.com, our reseller and merchant of record. Paddle processes your payment details, billing address and tax
            information under its own {ext('https://www.paddle.com/legal/privacy', 'privacy notice')}; we never see your card details. Paddle tells us your
            subscription status, plan, renewal or cancellation date and its customer and subscription IDs, so we can unlock Premium.
          </p>
        </Section>

        <Section title="Advertising">
          <p>
            Free players may see ads from Google AdSense around results and the archive (never during a round). Google and its partners may use cookies
            to show and measure ads. In the EEA, the UK and Switzerland we ask for your consent through Google’s certified consent tool before any
            personalised ads, and you can change your choice at any time from the privacy link it shows. Learn more:{' '}
            {ext('https://policies.google.com/technologies/partner-sites', 'how Google uses information from sites that use its services')}. Premium players
            see no ads and no ad scripts are loaded for them.
          </p>
        </Section>

        <Section title="Who processes your data">
          <ul>
            <li>Cloudflare, Inc. — hosting, database and security (EU–US Data Privacy Framework).</li>
            <li>Google — sign-in and, for free players, advertising.</li>
            <li>Paddle.com Market Ltd — payments, as merchant of record.</li>
          </ul>
        </Section>

        <Section title="How long we keep it">
          <p>
            Account data is kept until you delete your account (Account page → Delete account), which removes your profile, sessions and sign-in links
            immediately. Subscription records may be kept as long as tax and accounting law requires; Paddle keeps its own payment records.
          </p>
        </Section>

        <Section title="Your rights">
          <p>
            You can ask for access to, correction, deletion or a copy of your data, and object to or restrict its processing, by writing to{' '}
            {OPERATOR.email}. You can also complain to a data protection authority — in Greece, the Hellenic Data Protection Authority (
            {ext('https://www.dpa.gr/', 'dpa.gr')}).
          </p>
        </Section>
      </main>
    </Page>
  );
}

export function Terms() {
  usePageMeta({ title: 'Terms of service', description: 'Terms for playing Wasted or Florida? and for Premium subscriptions.' });
  return (
    <Page label="TERMS">
      <main className="doc">
        <h1 className="page-title">Terms of service</h1>
        <p className="intro">Last updated {LEGAL_UPDATED}.</p>

        <Section title="The game">
          <p>
            Wasted or Florida? ({OPERATOR.name}) is a casual trivia game. Today’s round is free. Headlines are our own neutral descriptions of published
            Florida news reports and of events documented in Grand Theft Auto games; links to third-party articles and references are provided for
            context, and those sites’ content is their own. The game is unofficial and not affiliated with, endorsed by or sponsored by Rockstar Games or
            Take-Two Interactive.
          </p>
        </Section>

        <Section title="Accounts">
          <p>
            You need a Google account to sign in. Keep it secure — you are responsible for activity on your account. Don’t scrape, resell or
            automatically collect rounds or answers, or interfere with the service. We may suspend accounts that do.
          </p>
        </Section>

        <Section title="Premium subscriptions">
          <p>
            Premium unlocks every past round and removes ads. Our order process is conducted by our online reseller Paddle.com, which is the merchant of
            record for all orders and handles customer service enquiries about payments and returns; Paddle’s{' '}
            {ext('https://www.paddle.com/legal/checkout-buyer-terms', 'buyer terms')} apply to your purchase.
          </p>
          <p>
            Subscriptions renew automatically each month or year until cancelled. You can cancel any time from your Account page (Manage billing);
            Premium then stays active until the end of the period you’ve paid for. Prices include VAT where applicable and are shown at checkout.
          </p>
          <p>
            EU/UK consumers normally have a 14-day right of withdrawal. Because Premium is digital content available immediately, at checkout you are
            asked to agree that access starts at once and to acknowledge that you then lose that right; refunds otherwise follow Paddle’s buyer terms.
          </p>
        </Section>

        <Section title="Changes and availability">
          <p>
            We may change the game, Premium features or these terms. We’ll tell subscribers about material changes in advance, and you can cancel before
            they take effect. We aim for the game to be available every day but can’t guarantee it.
          </p>
        </Section>

        <Section title="Liability">
          <p>
            The game is provided for entertainment. To the extent the law allows, we are not liable for indirect losses. Nothing in these terms limits
            rights you have as a consumer under the law of your country.
          </p>
        </Section>

        <Section title="Contact">
          <p>
            {OPERATOR.name}, {OPERATOR.address} — {OPERATOR.email}. See also our <Link to="/privacy">Privacy policy</Link>.
          </p>
        </Section>
      </main>
    </Page>
  );
}
