/** Minimal PNG decoder for test fixtures: 8-bit RGBA (colour type 6), non-interlaced. */
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';

export type Rgba = { width: number; height: number; data: Uint8Array };

export function decodePng(path: string): Rgba {
  const buf = readFileSync(path);
  let pos = 8;
  let width = 0;
  let height = 0;
  const idat: Buffer[] = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString('ascii', pos + 4, pos + 8);
    const body = buf.subarray(pos + 8, pos + 8 + len);
    if (type === 'IHDR') {
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      if (body[8] !== 8 || body[9] !== 6 || body[12] !== 0) throw new Error(`${path}: only 8-bit RGBA non-interlaced PNGs are supported`);
    } else if (type === 'IDAT') idat.push(body);
    else if (type === 'IEND') break;
    pos += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const bpp = 4;
  const stride = width * bpp;
  const out = new Uint8Array(width * height * bpp);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)]!;
    const src = y * (stride + 1) + 1;
    const dst = y * stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? out[dst + x - bpp]! : 0;
      const b = y > 0 ? out[dst - stride + x]! : 0;
      const c = x >= bpp && y > 0 ? out[dst - stride + x - bpp]! : 0;
      const v = raw[src + x]!;
      let r: number;
      if (filter === 0) r = v;
      else if (filter === 1) r = v + a;
      else if (filter === 2) r = v + b;
      else if (filter === 3) r = v + ((a + b) >> 1);
      else {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        r = v + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c);
      }
      out[dst + x] = r & 0xff;
    }
  }
  return { width, height, data: out };
}

/** '#rrggbb' at (x, y), or '' where the pixel is fully transparent. */
export function pixel(img: Rgba, x: number, y: number): string {
  const i = (y * img.width + x) * 4;
  if (img.data[i + 3] === 0) return '';
  const hex = (n: number) => n.toString(16).padStart(2, '0');
  return `#${hex(img.data[i]!)}${hex(img.data[i + 1]!)}${hex(img.data[i + 2]!)}`.toUpperCase();
}
