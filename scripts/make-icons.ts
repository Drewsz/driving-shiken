// Generates the app icons procedurally (no image tools needed): a blue square with a bold white ○ ring.
// Usage: npm run icons
//
// Writes to public/:
//   apple-touch-icon.png  180×180  full-bleed square (iOS applies its own rounded mask)
//   pwa-192.png           192×192  rounded square, transparent corners
//   pwa-512.png           512×512  rounded square, transparent corners
//   maskable-512.png      512×512  full-bleed, ring inside the 80% safe zone
//   favicon-32.png        32×32    rounded square
//   favicon.svg           vector version of the same design

import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');

const BG: RGB = [0x1f, 0x4f, 0xa3]; // theme colour
const BG_DARK: RGB = [0x17, 0x3d, 0x80]; // subtle bottom shade
const FG: RGB = [0xff, 0xff, 0xff];

type RGB = [number, number, number];

interface Design {
  size: number;
  /** Corner radius as a fraction of size; 0 = full-bleed square. */
  corner: number;
  /** Ring outer radius and stroke width as fractions of size. */
  ringR: number;
  ringW: number;
}

// --- geometry (all in unit coordinates 0..1) --------------------------------

function insideRoundedSquare(x: number, y: number, r: number): boolean {
  if (r <= 0) return x >= 0 && x <= 1 && y >= 0 && y <= 1;
  const cx = Math.min(Math.max(x, r), 1 - r);
  const cy = Math.min(Math.max(y, r), 1 - r);
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
}

function insideRing(x: number, y: number, outer: number, width: number): boolean {
  const d = Math.hypot(x - 0.5, y - 0.5);
  return d <= outer && d >= outer - width;
}

// --- rasteriser with 4×4 supersampling ---------------------------------------

function render(d: Design): Buffer {
  const { size } = d;
  const S = 4;
  const px = Buffer.alloc(size * size * 4);
  for (let py = 0; py < size; py++) {
    for (let pxl = 0; pxl < size; pxl++) {
      let bgCover = 0;
      let fgCover = 0;
      for (let sy = 0; sy < S; sy++) {
        for (let sx = 0; sx < S; sx++) {
          const x = (pxl + (sx + 0.5) / S) / size;
          const y = (py + (sy + 0.5) / S) / size;
          if (!insideRoundedSquare(x, y, d.corner)) continue;
          bgCover++;
          if (insideRing(x, y, d.ringR, d.ringW)) fgCover++;
        }
      }
      const n = S * S;
      const a = bgCover / n;
      const f = bgCover ? fgCover / bgCover : 0;
      const t = py / size; // vertical gradient
      const bg = BG.map((c, i) => c + (BG_DARK[i] - c) * t);
      const o = (py * size + pxl) * 4;
      for (let i = 0; i < 3; i++) px[o + i] = Math.round(bg[i] * (1 - f) + FG[i] * f);
      px[o + 3] = Math.round(a * 255);
    }
  }
  return px;
}

// --- minimal PNG encoder (RGBA, 8-bit, no interlace) -------------------------

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

function encodePng(rgba: Buffer, size: number, opaque: boolean): Buffer {
  const channels = opaque ? 3 : 4;
  const raw = Buffer.alloc((size * channels + 1) * size);
  for (let y = 0; y < size; y++) {
    const row = y * (size * channels + 1);
    raw[row] = 0; // filter: none
    for (let x = 0; x < size; x++) {
      const s = (y * size + x) * 4;
      const d = row + 1 + x * channels;
      raw[d] = rgba[s];
      raw[d + 1] = rgba[s + 1];
      raw[d + 2] = rgba[s + 2];
      if (!opaque) raw[d + 3] = rgba[s + 3];
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = opaque ? 2 : 6; // colour type: RGB / RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// --- outputs -----------------------------------------------------------------

const icons: { file: string; design: Design; opaque: boolean }[] = [
  { file: 'apple-touch-icon.png', design: { size: 180, corner: 0, ringR: 0.3, ringW: 0.085 }, opaque: true },
  { file: 'pwa-192.png', design: { size: 192, corner: 0.2, ringR: 0.31, ringW: 0.088 }, opaque: false },
  { file: 'pwa-512.png', design: { size: 512, corner: 0.2, ringR: 0.31, ringW: 0.088 }, opaque: false },
  { file: 'maskable-512.png', design: { size: 512, corner: 0, ringR: 0.26, ringW: 0.075 }, opaque: true },
  { file: 'favicon-32.png', design: { size: 32, corner: 0.2, ringR: 0.33, ringW: 0.12 }, opaque: false },
];

for (const { file, design, opaque } of icons) {
  const png = encodePng(render(design), design.size, opaque);
  writeFileSync(join(outDir, file), png);
  console.log(`wrote public/${file} (${design.size}×${design.size}, ${png.length} bytes)`);
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f4fa3"/><stop offset="1" stop-color="#173d80"/></linearGradient></defs>
<rect width="64" height="64" rx="12.8" fill="url(#g)"/>
<circle cx="32" cy="32" r="17.1" fill="none" stroke="#fff" stroke-width="6.4"/>
</svg>
`;
writeFileSync(join(outDir, 'favicon.svg'), svg);
console.log('wrote public/favicon.svg');
