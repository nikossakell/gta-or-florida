/**
 * Pixel scenery painters (sky bands, sun, palms) for the menu thumbnails and the Gator Jump backdrop.
 * Same drawing rules as the Daily Drive engine; the random detail is seeded so a scene never flickers.
 */
export type Ctx = CanvasRenderingContext2D;

export const F = (c: Ctx, col: string, x: number, y: number, w: number, h: number) => {
  c.fillStyle = col;
  c.fillRect(x, y, w, h);
};

/** Park–Miller generator, identical to the engine's (seed → same stars and windows every time). */
export function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function sun(c: Ctx, cx: number, hz: number, r: number) {
  for (let y = hz - r; y < hz; y++) {
    const d = hz - y;
    if ([1, 2, 4, 5, 8, 12].includes(d)) continue;
    const hw = Math.floor(Math.sqrt(r * r - d * d));
    const k = (y - (hz - r)) / r;
    F(c, k < 0.35 ? '#FFD25A' : k < 0.6 ? '#FF9F45' : k < 0.8 ? '#FF6E6E' : '#FF5FA2', cx - hw, y, hw * 2, 1);
  }
}

export function skyBands(c: Ctx, W: number, hz: number, rnd: () => number, night = false) {
  const cols = night
    ? ['#0B0820', '#120C2A', '#1A1036', '#24124A', '#33185A', '#4A1F63', '#6B2468']
    : ['#140F2B', '#1D1340', '#2B1852', '#431D61', '#6B2468', '#A42F6C', '#E0476A'];
  for (let i = 0; i < cols.length; i++) {
    const a = Math.round((hz * i) / cols.length);
    const b = Math.round((hz * (i + 1)) / cols.length);
    F(c, cols[i]!, 0, a, W, b - a);
  }
  for (let i = 0; i < (night ? 60 : 26); i++) F(c, rnd() < 0.7 ? '#FFF1D6' : '#8EE6FF', Math.floor(rnd() * W), Math.floor(rnd() * hz * 0.55), 1, 1);
}

export function palm(c: Ctx, x: number, by: number, h: number, trunk: string, fr: string) {
  let tx = x;
  for (let i = 0; i < h; i++) {
    tx = x + Math.round(Math.sin((i / h) * 1.2) * 3);
    F(c, trunk, tx, by - i, 2, 1);
  }
  const ty = by - h;
  F(c, fr, tx - 6, ty, 6, 1);
  F(c, fr, tx - 7, ty + 1, 2, 2);
  F(c, fr, tx + 2, ty, 6, 1);
  F(c, fr, tx + 7, ty + 1, 2, 2);
  F(c, fr, tx - 3, ty - 2, 4, 1);
  F(c, fr, tx + 1, ty - 2, 4, 1);
  F(c, fr, tx - 1, ty - 3, 3, 1);
  F(c, fr, tx - 5, ty + 1, 1, 2);
  F(c, fr, tx + 6, ty + 1, 1, 2);
}

/** Load an image once per URL (assets are tiny, same-origin PNGs). */
const images = new Map<string, HTMLImageElement>();
export function loadImage(url: string): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  let img = images.get(url);
  if (!img) {
    img = new Image();
    img.decoding = 'async';
    img.src = url;
    images.set(url, img);
  }
  return img;
}

/** Draw a 4×-scale PNG sprite at 1× logical size (nearest-neighbour), once it has loaded. */
export function drawAt1x(c: Ctx, img: HTMLImageElement | null, x: number, y: number): boolean {
  if (!img || !img.complete || img.naturalWidth === 0) return false;
  c.drawImage(img, x, y, img.naturalWidth / 4, img.naturalHeight / 4);
  return true;
}
