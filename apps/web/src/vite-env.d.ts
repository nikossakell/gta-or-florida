/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Public URL included in share text. Defaults to window.location.origin. */
  readonly VITE_PUBLIC_URL?: string;
  /**
   * Origin of the Cloudflare Worker API, e.g. https://wasted-or-florida-api-production.<subdomain>.workers.dev.
   * Public (baked into the bundle) — never put secrets in VITE_* variables.
   * Empty: same-origin /api (Vite dev proxy → `wrangler dev`).
   */
  readonly VITE_API_BASE_URL?: string;
  /** AdSense publisher id (ca-pub-…). Unset: no ads, no ad scripts, no ads.txt. Public. */
  readonly VITE_ADSENSE_CLIENT?: string;
  /** AdSense ad unit ids for the two slots (free players only). */
  readonly VITE_ADSENSE_SLOT_RESULTS?: string;
  readonly VITE_ADSENSE_SLOT_ARCHIVE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
