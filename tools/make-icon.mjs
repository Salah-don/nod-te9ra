// Renders the Obsidian & Gold "N" app icon to PNG (no dependencies): node tools/make-icon.mjs
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const OUT = fileURLToPath(new URL('../icons/', import.meta.url));
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

const seg = (px, py, ax, ay, bx, by, r) => {
  const dx = bx - ax, dy = by - ay;
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy));
  return Math.hypot(px - ax - t * dx, py - ay - t * dy) - r;
};
const N = (x, y) => Math.min(seg(x, y, 170, 148, 170, 364, 34), seg(x, y, 342, 148, 342, 364, 34), seg(x, y, 170, 148, 342, 364, 32));
const plate = (x, y) => { // rounded square, 36px margin
  const qx = Math.abs(x - 256) - (220 - 96), qy = Math.abs(y - 256) - (220 - 96);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - 96;
};

// Pillow shading from a signed distance field: height rises from the edge inward.
function shade(sdf, x, y, base, depth) {
  const h = (a, b) => { const t = clamp(-sdf(a, b) / depth); return Math.sqrt(1 - (1 - t) * (1 - t)); };
  const k = 9;
  const nx = -(h(x + 1, y) - h(x - 1, y)) * k, ny = -(h(x, y + 1) - h(x, y - 1)) * k;
  const len = Math.hypot(nx, ny, 1);
  const n = [nx / len, ny / len, 1 / len];
  const L = [-0.5, -0.65, 0.58];
  const diff = clamp(n[0] * L[0] + n[1] * L[1] + n[2] * L[2]);
  const spec = Math.pow(clamp(n[0] * -0.3 + n[1] * -0.45 + n[2] * 0.84), 28) * 0.4;
  return base.map((c) => clamp((c * (0.5 + 0.75 * diff) + 255 * spec) / 255) * 255);
}

function pixel(x, y) {
  let c = mix([28, 26, 22], [8, 8, 8], clamp((y + x * 0.3) / 620)); // background
  const sh = (sdf, ox, oy, blur, a) => { c = mix(c, [0, 0, 0], a * (1 - clamp((sdf(x - ox, y - oy) + blur * 0.3) / blur))); };
  sh(plate, 12, 18, 34, 0.7);
  const pd = plate(x, y);
  if (pd < 1) c = mix(c, shade(plate, x, y, [34, 32, 24], 46), clamp(0.5 - pd));
  if (pd < 0) c = mix(c, [212, 175, 55], 0.9 * clamp(1 - Math.abs(pd + 7) / 1.6)); // thin gold rim
  sh(N, 9, 14, 20, 0.6);
  const nd = N(x, y);
  if (nd < 1) c = mix(c, shade(N, x, y, [226, 188, 70], 30), clamp(0.5 - nd));
  return c;
}

const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = ~0; for (const v of b) c = crcT[(c ^ v) & 255] ^ (c >>> 8); return ~c >>> 0; };
const chunk = (type, data) => {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
};

function png(size) {
  const SS = 3, scale = 512 / size;
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let j = 0; j < size; j++) {
    raw[j * (size * 4 + 1)] = 0;
    for (let i = 0; i < size; i++) {
      const acc = [0, 0, 0];
      for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) {
        const c = pixel((i + (sx + 0.5) / SS) * scale, (j + (sy + 0.5) / SS) * scale);
        acc[0] += c[0]; acc[1] += c[1]; acc[2] += c[2];
      }
      const o = j * (size * 4 + 1) + 1 + i * 4;
      raw[o] = acc[0] / SS / SS; raw[o + 1] = acc[1] / SS / SS; raw[o + 2] = acc[2] / SS / SS; raw[o + 3] = 255;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

for (const s of [180, 192, 512]) { writeFileSync(`${OUT}icon-${s}.png`, png(s)); console.log('icon', s); }
