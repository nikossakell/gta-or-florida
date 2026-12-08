import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';

const apiTarget = process.env.API_URL ?? 'http://127.0.0.1:8787';

/**
 * Public base path. "/" for a root domain; "/<repo>/" for a GitHub Pages
 * project site (the Pages workflow sets BASE_PATH from actions/configure-pages).
 */
function basePath(raw: string | undefined): string {
  const trimmed = (raw ?? '').trim().replace(/^\/+|\/+$/g, '');
  return trimmed ? `/${trimmed}/` : '/';
}

/** Paddle.js (checkout overlay) — loaded on demand from the Account page only. */
const PADDLE = {
  script: ['https://cdn.paddle.com'],
  frame: ['https://buy.paddle.com', 'https://sandbox-buy.paddle.com'],
  connect: ['https://*.paddle.com'],
  img: ['https://cdn.paddle.com'],
};

/**
 * Google AdSense + Google's consent tool (Funding Choices). Only added when VITE_ADSENSE_CLIENT is set.
 * Static Pages can't use CSP nonces, so this is a host allowlist; if some ads don't render in staging,
 * check the browser console for CSP reports and extend it (docs/premium-accounts.md).
 */
const ADSENSE = {
  script: ['https://pagead2.googlesyndication.com', 'https://*.googlesyndication.com', 'https://*.google.com', 'https://fundingchoicesmessages.google.com', 'https://*.adtrafficquality.google', 'https://www.googletagservices.com', 'https://*.doubleclick.net'],
  frame: ['https://*.googlesyndication.com', 'https://*.doubleclick.net', 'https://*.google.com', 'https://*.adtrafficquality.google'],
  connect: ['https://*.google.com', 'https://*.googlesyndication.com', 'https://*.doubleclick.net', 'https://*.adtrafficquality.google', 'https://fundingchoicesmessages.google.com'],
  img: ['https:'],
};

/**
 * Cloudflare Pages headers (security headers + CSP). connect-src allows exactly the configured Worker API
 * origin, plus Paddle and (only when ads are configured) Google AdSense. Pages serves index.html for unknown
 * paths (SPA) on its own because the build has no 404.html.
 * style-src allows 'unsafe-inline' because the Paddle overlay and Google's consent message inject inline styles;
 * scripts stay restricted to the listed hosts.
 */
export function pagesHeaders(apiOrigin: string, opts: { ads?: boolean } = {}): string {
  const extra = opts.ads ? [PADDLE, ADSENSE] : [PADDLE];
  const list = (key: keyof typeof PADDLE, base: string[]) => [...base, ...extra.flatMap((e) => e[key])].join(' ');
  const csp = [
    "default-src 'self'",
    `script-src ${list('script', ["'self'"])}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src ${list('img', ["'self'", 'data:'])}`,
    "font-src 'self' data:",
    `connect-src ${list('connect', ["'self'", apiOrigin].filter(Boolean))}`,
    `frame-src ${list('frame', [])}`,
    "manifest-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
  ].join('; ');
  return [
    '/*',
    '  X-Content-Type-Options: nosniff',
    '  X-Frame-Options: DENY',
    '  Referrer-Policy: strict-origin-when-cross-origin',
    // same-origin-allow-popups: Paddle may open 3-D Secure / PayPal windows that must report back.
    '  Cross-Origin-Opener-Policy: same-origin-allow-popups',
    '  Permissions-Policy: camera=(), microphone=(), geolocation=()',
    `  Content-Security-Policy: ${csp}`,
    '/assets/*',
    '  Cache-Control: public, max-age=31536000, immutable',
    '',
  ].join('\n');
}

/** Public, indexable pages (gameplay, results and account pages are left out of the sitemap). */
export const SITEMAP_PATHS = ['', 'archive', 'about', 'privacy', 'terms'];

export function robotsTxt(siteUrl: string | null): string {
  return ['User-agent: *', 'Allow: /', 'Disallow: /account', '', ...(siteUrl ? [`Sitemap: ${siteUrl}/sitemap.xml`, ''] : [])].join('\n');
}

export function sitemapXml(siteUrl: string): string {
  const urls = SITEMAP_PATHS.map((p) => `  <url><loc>${siteUrl}/${p}</loc></url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

/** ads.txt line for AdSense (f08c47fec0942fa0 is Google's published certification authority id). */
export function adsTxt(client: string): string {
  return `google.com, ${client.replace(/^ca-/, '')}, DIRECT, f08c47fec0942fa0\n`;
}

export const ADSENSE_CLIENT = /^ca-pub-\d{10,20}$/;

function siteOrigin(raw: string | undefined): string | null {
  try {
    const u = raw ? new URL(raw) : null;
    return u && u.protocol === 'https:' ? u.origin : null;
  } catch {
    return null;
  }
}

function cloudflarePages(opts: { apiBase: string | undefined; publicUrl: string | undefined; adsClient: string | undefined }): Plugin {
  let origin = '';
  try {
    origin = opts.apiBase ? new URL(opts.apiBase).origin : '';
  } catch {
    origin = '';
  }
  const site = siteOrigin(opts.publicUrl);
  const client = opts.adsClient?.trim() && ADSENSE_CLIENT.test(opts.adsClient.trim()) ? opts.adsClient.trim() : null;
  return {
    name: 'cloudflare-pages-site-files',
    apply: 'build',
    // Canonical + og:url need the absolute public URL (VITE_PUBLIC_URL); without it they're omitted.
    transformIndexHtml(html) {
      if (!site) return html;
      return html.replace('</head>', `    <link rel="canonical" href="${site}/" />\n    <meta property="og:url" content="${site}/" />\n  </head>`);
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: '_headers', source: pagesHeaders(origin, { ads: Boolean(client) }) });
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robotsTxt(site) });
      if (site) this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemapXml(site) });
      if (client) this.emitFile({ type: 'asset', fileName: 'ads.txt', source: adsTxt(client) });
    },
  };
}

export default defineConfig(({ mode }) => {
  // `--mode pages`: fully static build for GitHub Pages (reads pre-generated JSON, no /api).
  const pages = mode === 'pages';
  const env = loadEnv(mode, '../..', 'VITE_');
  const apiBase = process.env.VITE_API_BASE_URL ?? env.VITE_API_BASE_URL;
  const publicUrl = process.env.VITE_PUBLIC_URL ?? env.VITE_PUBLIC_URL;
  const adsClient = process.env.VITE_ADSENSE_CLIENT ?? env.VITE_ADSENSE_CLIENT;
  return {
    base: basePath(process.env.BASE_PATH),
    plugins: [react(), ...(pages ? [] : [cloudflarePages({ apiBase, publicUrl, adsClient })])],
    // Read VITE_* variables from the repo-root .env (only VITE_* reach the browser).
    envDir: '../..',
    server: {
      port: 5173,
      proxy: { '/api': { target: apiTarget, changeOrigin: false } },
    },
    preview: pages ? {} : { proxy: { '/api': { target: apiTarget, changeOrigin: false } } },
    build: {
      // dist/       → Cloudflare Pages (talks to the Worker API)
      // dist-pages/ → legacy fully static demo (pre-generated JSON; Netlify until cutover)
      outDir: pages ? 'dist-pages' : 'dist',
      emptyOutDir: true,
      target: 'es2022',
      // No public source maps: they would publish the full original source (comments, pipeline, admin contract).
      sourcemap: false,
      // Keep fonts as files: the CSP (public/_headers) allows them from 'self'.
      assetsInlineLimit: 0,
    },
  };
});
