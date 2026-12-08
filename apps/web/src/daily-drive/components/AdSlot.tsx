/**
 * Google AdSense slot for free players. Renders nothing (and loads no ad script) when:
 *  - VITE_ADSENSE_CLIENT / the slot id isn't configured for this build,
 *  - the player is Premium, or we don't know yet (no flash of ads for subscribers),
 *  - during a round (ads only appear around results and the archive, never over gameplay).
 * EEA/UK consent: AdSense shows Google's certified CMP (TCF) itself when "Privacy & messaging" is set up in
 * AdSense, before any personalised ad is requested — see docs/premium-accounts.md.
 */
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { meQuery } from '../../api/queries.ts';

const CLIENT = import.meta.env.VITE_ADSENSE_CLIENT?.trim() || '';
const VALID_CLIENT = /^ca-pub-\d{10,20}$/.test(CLIENT);

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

let scriptAdded = false;
function ensureScript() {
  if (scriptAdded || !VALID_CLIENT) return;
  scriptAdded = true;
  const s = document.createElement('script');
  s.async = true;
  s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${CLIENT}`;
  s.crossOrigin = 'anonymous';
  document.head.appendChild(s);
}

export function adsEnabled(): boolean {
  return VALID_CLIENT;
}

export function AdSlot({ slot, label = 'Advertisement' }: { slot: string | undefined; label?: string }) {
  const me = useQuery(meQuery());
  const pushed = useRef(false);
  const free = me.isError || (me.isSuccess && !me.data.premium);
  const show = VALID_CLIENT && Boolean(slot) && free;

  useEffect(() => {
    if (!show || pushed.current) return;
    ensureScript();
    pushed.current = true;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      // Blocked by an ad blocker or not ready: the slot just stays empty.
    }
  }, [show]);

  if (!show) return null;
  return (
    <aside className="ad-slot" aria-label={label}>
      <p className="ad-label">{label}</p>
      <ins
        className="adsbygoogle"
        style={{ display: 'block' }}
        data-ad-client={CLIENT}
        data-ad-slot={slot}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </aside>
  );
}
