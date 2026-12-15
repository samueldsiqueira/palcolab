// Gera os ícones PNG do PWA a partir do mesmo desenho de public/icon.svg, sem dependências.
// Uso: node scripts/make-icons.mjs
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const BG = hex('#0f172a');
const AMBER = hex('#fbbf24');
const LIGHT = hex('#e2e8f0');

const inRound = (x, y, rx, ry, w, h, r) => {
  const dx = Math.max(rx + r - x, 0, x - (rx + w - r));
  const dy = Math.max(ry + r - y, 0, y - (ry + h - r));
  return x >= rx && x <= rx + w && y >= ry && y <= ry + h && dx * dx + dy * dy <= r * r;
};
// Facho: triângulo com vértice em (cx, 176) e base de 128 em y = 372.
const inBeam = (x, y, cx) => y >= 176 && y <= 372 && Math.abs(x - cx) <= ((y - 176) / 196) * 64;
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// Cor de um ponto no espaço de 512 × 512 do SVG.
function colorAt(x, y) {
  let c = BG;
  if ([176, 256, 336].some((cx) => inBeam(x, y, cx))) c = mix(c, AMBER, 0.28);
  if (inRound(x, y, 120, 128, 272, 16, 8)) c = LIGHT;
  if ([156, 236, 316].some((fx) => inRound(x, y, fx, 144, 40, 40, 8))) c = AMBER;
  if (inRound(x, y, 104, 372, 304, 24, 4)) c = LIGHT;
  return c;
}

const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  let crc = 0xffffffff;
  for (const b of body) crc = CRC[(crc ^ b) & 0xff] ^ (crc >>> 8);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE((crc ^ 0xffffffff) >>> 0, body.length + 4);
  return out;
}

function png(size) {
  const SS = 4; // amostras por eixo, para suavizar as bordas
  const raw = Buffer.alloc(size * (size * 3 + 1));
  for (let py = 0; py < size; py++) {
    const row = py * (size * 3 + 1);
    for (let px = 0; px < size; px++) {
      const sum = [0, 0, 0];
      for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) {
        const c = colorAt(((px + (sx + 0.5) / SS) / size) * 512, ((py + (sy + 0.5) / SS) / size) * 512);
        sum[0] += c[0]; sum[1] += c[1]; sum[2] += c[2];
      }
      for (let i = 0; i < 3; i++) raw[row + 1 + px * 3 + i] = Math.round(sum[i] / (SS * SS));
    }
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0);
  head.writeUInt32BE(size, 4);
  head.set([8, 2, 0, 0, 0], 8); // 8 bits, RGB
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

// ICO com um único PNG embutido.
function ico(size) {
  const data = png(size);
  const head = Buffer.alloc(22);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(1, 4);
  head.set([size, size, 0, 0], 6);
  head.writeUInt16LE(1, 10);
  head.writeUInt16LE(24, 12);
  head.writeUInt32LE(data.length, 14);
  head.writeUInt32LE(22, 18);
  return Buffer.concat([head, data]);
}

// O desenho ocupa só o miolo do quadro, então o mesmo ícone serve como "maskable".
const out = new URL('../public/', import.meta.url);
for (const [name, size] of [['pwa-64x64.png', 64], ['pwa-192x192.png', 192], ['pwa-512x512.png', 512], ['maskable-icon-512x512.png', 512], ['apple-touch-icon-180x180.png', 180]]) {
  writeFileSync(new URL(name, out), png(size));
}
writeFileSync(new URL('favicon.ico', out), ico(48));
console.log('Ícones gerados em public/');
