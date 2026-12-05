/**
 * Icon generator: pure Node (no dependencies). Draws a dark rounded tile with
 * an amber pot glyph and writes 192x192 and 512x512 PNGs.
 */

import fs from "node:fs";
import zlib from "node:zlib";

const OUT_DIR = new URL("../icons/", import.meta.url);
const SIZES = [192, 512];
const SUPERSAMPLE = 2;

/* ---------------- geometry ---------------- */

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const smooth = (edge0, edge1, x) => {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};

function roundedRectSDF(x, y, x0, y0, x1, y1, radius) {
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const hw = (x1 - x0) / 2 - radius;
  const hh = (y1 - y0) / 2 - radius;
  const dx = Math.abs(x - cx) - hw;
  const dy = Math.abs(y - cy) - hh;
  const outside = Math.hypot(Math.max(dx, 0), Math.max(dy, 0));
  const inside = Math.min(Math.max(dx, dy), 0);
  return outside + inside - radius;
}

const circleSDF = (x, y, cx, cy, radius) => Math.hypot(x - cx, y - cy) - radius;

function segmentDistance(x, y, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy || 1;
  const t = clamp(((x - x1) * dx + (y - y1) * dy) / lenSq, 0, 1);
  return Math.hypot(x - (x1 + t * dx), y - (y1 + t * dy));
}

/* ---------------- painter ---------------- */

function render(size) {
  const ss = SUPERSAMPLE;
  const W = size * ss;
  const pixels = new Float32Array(W * W * 4); // premultiplied-ish accumulating RGBA

  const put = (i, r, g, b, a) => {
    if (a <= 0) return;
    const alpha = clamp(a, 0, 1);
    const idx = i * 4;
    pixels[idx] = pixels[idx] * (1 - alpha) + r * alpha;
    pixels[idx + 1] = pixels[idx + 1] * (1 - alpha) + g * alpha;
    pixels[idx + 2] = pixels[idx + 2] * (1 - alpha) + b * alpha;
    pixels[idx + 3] = pixels[idx + 3] * (1 - alpha) + alpha;
  };

  const scale = 512 / W;
  const color = {
    amber: [0xf0, 0xb4, 0x29],
    amberSoft: [0xff, 0xc9, 0x4d],
    dark: [0x0d, 0x0f, 0x13],
  };

  for (let y = 0; y < W; y += 1) {
    for (let x = 0; x < W; x += 1) {
      const i = y * W + x;
      const px = (x + 0.5) * scale;
      const py = (y + 0.5) * scale;

      // Base: vertical gradient
      const t = py / 512;
      const bg = [
        Math.round(0x15 + (0x0b - 0x15) * t),
        Math.round(0x1a + (0x0e - 0x1a) * t),
        Math.round(0x24 + (0x12 - 0x24) * t),
      ];
      put(i, bg[0], bg[1], bg[2], 1);

      // Amber glow from the top
      const glow = clamp(1 - Math.hypot((px - 256) / 360, (py - 60) / 320), 0, 1) ** 2;
      if (glow > 0) put(i, 0xf0, 0xb4, 0x29, glow * 0.08);

      // Tile edge highlight (subtle)
      const edge = roundedRectSDF(px, py, 12, 12, 500, 500, 96);
      if (Math.abs(edge) < 2.2) put(i, 1, 1, 1, 0.05 * (1 - Math.abs(edge) / 2.2));

      // Pot body
      const body = roundedRectSDF(px, py, 140, 244, 372, 388, 34);
      if (body < 2) put(i, ...color.amber, smooth(1.5, -1.5, body));

      // Pot lid
      const lid = roundedRectSDF(px, py, 158, 210, 354, 244, 14);
      if (lid < 2) put(i, ...color.amberSoft, smooth(1.5, -1.5, lid));

      // Lid knob
      const knob = circleSDF(px, py, 256, 196, 14);
      if (knob < 2) put(i, ...color.amberSoft, smooth(1.5, -1.5, knob));

      // Handles
      const handleDist = Math.min(
        segmentDistance(px, py, 128, 266, 140, 266),
        segmentDistance(px, py, 372, 266, 384, 266),
        segmentDistance(px, py, 128, 266, 128, 286),
        segmentDistance(px, py, 384, 266, 384, 286),
      );
      if (handleDist < 8) put(i, ...color.amber, smooth(8, 4.5, handleDist));

      // Steam: three sine waves above the lid
      for (const offset of [-34, 0, 34]) {
        const sx = 256 + offset;
        for (let k = 0; k <= 40; k += 1) {
          const sy = 180 - k * 0.95;
          const wobble = Math.sin(k * 0.42 + offset) * 6;
          const d = Math.hypot(px - (sx + wobble), py - sy);
          if (d < 8) put(i, ...color.amber, 0.9 * smooth(8, 3.5, d));
        }
      }
    }
  }

  // Downsample
  const out = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sy = 0; sy < ss; sy += 1) {
        for (let sx = 0; sx < ss; sx += 1) {
          const idx = ((y * ss + sy) * W + (x * ss + sx)) * 4;
          r += pixels[idx];
          g += pixels[idx + 1];
          b += pixels[idx + 2];
          a += pixels[idx + 3];
        }
      }
      const n = ss * ss;
      const idx = (y * size + x) * 4;
      out[idx] = Math.round(clamp(r / n, 0, 255));
      out[idx + 1] = Math.round(clamp(g / n, 0, 255));
      out[idx + 2] = Math.round(clamp(b / n, 0, 255));
      out[idx + 3] = Math.round(clamp((a / n) * 255, 0, 255));
    }
  }
  return out;
}

/* ---------------- PNG encoding ---------------- */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const typeBuf = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])));
  return Buffer.concat([length, typeBuf, data, crc]);
}

function encodePng(size, rgba) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = size * 4;
  const raw = Buffer.alloc((stride + 1) * size);
  for (let y = 0; y < size; y += 1) {
    raw[y * (stride + 1)] = 0; // no filter
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }

  return Buffer.concat([
    signature,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

fs.mkdirSync(OUT_DIR, { recursive: true });
for (const size of SIZES) {
  const png = encodePng(size, render(size));
  fs.writeFileSync(new URL(`icon-${size}.png`, OUT_DIR), png);
  console.log(`icons/icon-${size}.png`, `${(png.length / 1024).toFixed(1)} KB`);
}
