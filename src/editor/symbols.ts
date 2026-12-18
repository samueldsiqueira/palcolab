import { STAGE_ICON_SVG, type StageIconKey } from 'stagekit-icons';
import type { CatalogItem, SymbolId } from '../catalog/types';

type Ctx = CanvasRenderingContext2D;

const INK = '#0f172a';
export const LAYER_FILL: Record<string, string> = { luz: '#fde68a', som: '#bfdbfe', estrutura: '#e2e8f0', notas: '#ffffff' };

const poly = (c: Ctx, pts: number[]) => {
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.closePath();
  c.fill();
  c.stroke();
};
const box = (c: Ctx, x: number, y: number, w: number, h: number) => { c.beginPath(); c.rect(x, y, w, h); c.fill(); c.stroke(); };
const circ = (c: Ctx, x: number, y: number, r: number, fill = true) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); if (fill) c.fill(); c.stroke(); };
const seg = (c: Ctx, ...p: number[]) => { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
const dot = (c: Ctx, x: number, y: number, r: number) => { c.save(); c.fillStyle = INK; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); c.restore(); };
const text = (c: Ctx, t: string, size: number, y = 0) => {
  c.save();
  c.fillStyle = INK;
  c.font = `700 ${size}px system-ui, sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(t, 0, y);
  c.restore();
};

// Desenha o símbolo centrado na origem, ocupando w × h. A frente do aparelho aponta para +Y.
export function drawSymbol(c: Ctx, symbol: SymbolId, w: number, h: number, fill: string, lw: number): void {
  const x = -w / 2;
  const y = -h / 2;
  const m = Math.min(w, h);
  c.save();
  c.lineWidth = lw;
  c.lineJoin = 'round';
  c.strokeStyle = INK;
  c.fillStyle = fill;
  switch (symbol) {
    case 'bar': c.fillStyle = INK; c.fillRect(x, -Math.max(h, lw * 3) / 2, w, Math.max(h, lw * 3)); break;
    case 'truss': {
      box(c, x, y, w, h);
      const n = Math.max(2, Math.round(w / Math.max(h, 0.01)));
      const pts: number[] = [];
      for (let i = 0; i <= n; i++) pts.push(x + (w * i) / n, i % 2 ? y + h : y);
      seg(c, ...pts);
      break;
    }
    case 'tower': box(c, x, y, w, h); seg(c, x, y, x + w, y + h); seg(c, x + w, y, x, y + h); break;
    case 'tripod': for (const a of [90, 210, 330]) seg(c, 0, 0, (m / 2) * Math.cos((a * Math.PI) / 180), (m / 2) * Math.sin((a * Math.PI) / 180)); circ(c, 0, 0, m * 0.18); break;
    case 'hoist': circ(c, 0, 0, m / 2); seg(c, -m / 2, 0, m / 2, 0); seg(c, 0, -m / 2, 0, m / 2); break;
    case 'riser': box(c, x, y, w, h); seg(c, x, y, x + w, y + h); break;
    case 'ellipsoidal': poly(c, [-w * 0.3, y, w * 0.3, y, w * 0.5, y + h * 0.75, -w * 0.5, y + h * 0.75]); box(c, -w * 0.38, y + h * 0.75, w * 0.76, h * 0.25); break;
    case 'fresnel': box(c, x, y, w, h * 0.8); box(c, -w * 0.3, y + h * 0.8, w * 0.6, h * 0.2); circ(c, 0, y + h * 0.4, m * 0.28, false); circ(c, 0, y + h * 0.4, m * 0.14, false); break;
    case 'pc': box(c, x, y, w, h * 0.8); box(c, -w * 0.3, y + h * 0.8, w * 0.6, h * 0.2); circ(c, 0, y + h * 0.4, m * 0.24, false); break;
    case 'par': box(c, -w * 0.25, y, w * 0.5, h * 0.3); circ(c, 0, h * 0.1, m * 0.4); break;
    case 'parled': circ(c, 0, 0, m / 2); for (const a of [0, 72, 144, 216, 288]) dot(c, m * 0.26 * Math.cos((a * Math.PI) / 180), m * 0.26 * Math.sin((a * Math.PI) / 180), m * 0.07); break;
    case 'flood': poly(c, [-w * 0.3, y, w * 0.3, y, w * 0.5, y + h, -w * 0.5, y + h]); break;
    case 'cyc':
    case 'footlight': poly(c, [-w * 0.4, y, w * 0.4, y, w * 0.5, y + h, -w * 0.5, y + h]); seg(c, -w * 0.45, 0, w * 0.45, 0); break;
    case 'ledbar': { box(c, x, y, w, h); const n = 8; for (let i = 0; i < n; i++) dot(c, x + (w * (i + 0.5)) / n, 0, Math.min(h * 0.28, w / n / 3)); break; }
    case 'followspot': box(c, -w * 0.3, y, w * 0.6, h); circ(c, 0, y + h * 0.25, w * 0.5, false); break;
    case 'movingspot': box(c, x, y, w, h); circ(c, 0, 0, m * 0.36); dot(c, 0, 0, m * 0.16); break;
    case 'movingwash': box(c, x, y, w, h); circ(c, 0, 0, m * 0.36); seg(c, -m * 0.25, 0, m * 0.25, 0); seg(c, 0, -m * 0.25, 0, m * 0.25); break;
    case 'movingbeam': box(c, x, y, w, h); circ(c, 0, 0, m * 0.36); c.fillStyle = INK; poly(c, [0, m * 0.24, -m * 0.2, -m * 0.14, m * 0.2, -m * 0.14]); break;
    case 'strobe': box(c, x, y, w, h); seg(c, -w * 0.3, y + h * 0.25, 0, h * 0.1, 0, -h * 0.1, w * 0.3, y + h * 0.75); break;
    case 'blinder': { box(c, x, y, w, h); const cols = w > h * 1.5 ? 4 : 2; const rows = h > w * 0.8 ? 2 : 1; for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) circ(c, x + (w * (i + 0.5)) / cols, y + (h * (j + 0.5)) / rows, Math.min(w / cols, h / rows) * 0.32, false); break; }
    case 'laser': box(c, x, y, w, h); for (const a of [50, 90, 130]) seg(c, 0, 0, m * 0.4 * Math.cos((a * Math.PI) / 180), m * 0.4 * Math.sin((a * Math.PI) / 180)); break;
    case 'fog': box(c, x, y, w, h * 0.7); c.beginPath(); c.arc(-w * 0.2, y + h * 0.82, h * 0.14, 0, Math.PI * 2); c.arc(w * 0.05, y + h * 0.86, h * 0.14, 0, Math.PI * 2); c.arc(w * 0.28, y + h * 0.82, h * 0.14, 0, Math.PI * 2); c.stroke(); break;
    case 'console': { box(c, x, y, w, h); for (let i = 1; i < 6; i++) seg(c, x + (w * i) / 6, y + h * 0.25, x + (w * i) / 6, y + h * 0.75); break; }
    case 'rack': box(c, x, y, w, h); for (let i = 1; i < 4; i++) seg(c, x, y + (h * i) / 4, x + w, y + (h * i) / 4); break;
    case 'box': box(c, x, y, w, h); break;
    case 'power': box(c, x, y, w, h); seg(c, m * 0.1, -m * 0.3, -m * 0.12, m * 0.03, m * 0.12, m * 0.03, -m * 0.1, m * 0.3); break;
    case 'linearray': box(c, x, y, w, h); c.save(); c.lineWidth = lw * 3; seg(c, x, y + h, x + w, y + h); c.restore(); for (let i = 1; i < 4; i++) seg(c, x + (w * i) / 4, y, x + (w * i) / 4, y + h); break;
    case 'sub': box(c, x, y, w, h); circ(c, 0, 0, m * 0.3, false); break;
    case 'speaker': poly(c, [-w * 0.32, y, w * 0.32, y, w * 0.5, y + h, -w * 0.5, y + h]); break;
    case 'wedge': poly(c, [-w * 0.5, y, w * 0.5, y, w * 0.3, y + h, -w * 0.3, y + h]); seg(c, -w * 0.4, y + h * 0.35, w * 0.4, y + h * 0.35); break;
    case 'iem': circ(c, 0, 0, m / 2); text(c, 'IE', m * 0.45); break;
    case 'mic': circ(c, 0, 0, m / 2); seg(c, -m * 0.3, -m * 0.3, m * 0.3, m * 0.3); seg(c, m * 0.3, -m * 0.3, -m * 0.3, m * 0.3); break;
    case 'di': box(c, x, y, w, h); text(c, 'DI', m * 0.5); break;
    case 'drums': circ(c, 0, h * 0.08, m * 0.24); circ(c, -w * 0.22, h * 0.22, m * 0.14); circ(c, w * 0.26, h * 0.18, m * 0.17); circ(c, -w * 0.14, -h * 0.2, m * 0.12); circ(c, w * 0.12, -h * 0.2, m * 0.12); circ(c, -w * 0.38, -h * 0.05, m * 0.13, false); circ(c, w * 0.38, -h * 0.25, m * 0.15, false); break;
    case 'amp': box(c, x, y, w, h); c.save(); c.lineWidth = lw * 3; seg(c, x, y + h, x + w, y + h); c.restore(); break;
    case 'keys': { box(c, x, y, w, h); const n = 10; for (let i = 1; i < n; i++) seg(c, x + (w * i) / n, y + h * 0.4, x + (w * i) / n, y + h); break; }
    case 'percussion': circ(c, -w * 0.22, 0, m * 0.3); circ(c, w * 0.22, 0, m * 0.36); break;
    case 'dj': box(c, x, y, w, h); circ(c, -w * 0.28, 0, m * 0.32, false); circ(c, w * 0.28, 0, m * 0.32, false); break;
    case 'person': c.beginPath(); c.ellipse(0, 0, w / 2, h * 0.28, 0, 0, Math.PI * 2); c.fill(); c.stroke(); circ(c, 0, 0, m * 0.22); break;
    case 'screen': box(c, x, -Math.max(h, lw * 4) / 2, w, Math.max(h, lw * 4)); break;
    case 'pulpit': poly(c, [-w * 0.5, y, w * 0.5, y, w * 0.35, y + h, -w * 0.35, y + h]); break;
    // Cadeira: assento com o encosto atrás (lado oposto à frente, que aponta para +Y).
    case 'chair':
      box(c, x + w * 0.08, y + h * 0.2, w * 0.84, h * 0.76);
      c.save(); c.fillStyle = INK; c.fillRect(x, y, w, h * 0.16); c.restore();
      break;
    // Pódio do regente: tablado com guarda-corpo atrás e nas laterais; o regente olha para -Y.
    case 'podium':
      box(c, x, y, w, h);
      c.save(); c.lineWidth = lw * 2.5; seg(c, x + w * 0.1, y + h * 0.35, x + w * 0.1, y + h * 0.9, x + w * 0.9, y + h * 0.9, x + w * 0.9, y + h * 0.35); c.restore();
      dot(c, 0, y + h * 0.4, m * 0.08);
      break;
    case 'text': break;
  }
  c.restore();
}

// ---------- Ícones desenhados (stagekit-icons) ----------

// Símbolos sem entrada aqui têm tamanho variável (vara, treliça, praticável, painel) e seguem geométricos.
const ICON: Partial<Record<SymbolId, StageIconKey>> = {
  tripod: 'tripe', hoist: 'talha',
  ellipsoidal: 'elipsoidal', fresnel: 'fresnel', pc: 'pc', par: 'par-64', parled: 'par-led', flood: 'set-light',
  cyc: 'ciclorama', footlight: 'ribalta', ledbar: 'barra-led', followspot: 'canhao',
  movingspot: 'moving-spot', movingwash: 'moving-wash', movingbeam: 'moving-beam',
  strobe: 'strobo', blinder: 'mini-brut', laser: 'laser', fog: 'maquina-fumaca',
  console: 'mesa-luz', rack: 'dimmer', box: 'caixa-sinal', power: 'ponto-energia',
  linearray: 'line-array', sub: 'subwoofer', speaker: 'caixa-pa', wedge: 'monitor', iem: 'in-ear',
  mic: 'microfone', di: 'direct-box', drums: 'bateria', amp: 'amplificador', keys: 'teclado',
  percussion: 'percussao', dj: 'cabine-dj', person: 'musico', pulpit: 'pulpito',
};

// Os cinzas claros do ícone viram a cor da camada: som azul, apoio de luz amarelo, estrutura cinza.
// Refletores já vêm em vermelho e não usam esses cinzas.
const TINT: Record<string, [string, string] | undefined> = { luz: ['#fef3c7', '#fde68a'], som: ['#dbeafe', '#bfdbfe'] };

// O ícone ocupa um quadrado um pouco maior que o lado longo da pegada, para compensar a margem do desenho.
const ICON_SCALE = 1.12;

function iconSvg(item: CatalogItem): string | null {
  const key = item.icon ?? ICON[item.symbol];
  const base = key && STAGE_ICON_SVG[key];
  if (!base) return null;
  let svg = base.replace('width="64" height="64"', 'width="256" height="256"');
  const tint = TINT[item.layer];
  if (tint) svg = svg.split('#f3f4f6').join(tint[0]).split('#d1d5db').join(tint[1]);
  return svg;
}

// Endereço do ícone para <img>; null quando o item usa símbolo geométrico.
export function iconSrc(item: CatalogItem): string | null {
  const svg = iconSvg(item);
  return svg ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` : null;
}

interface Entry { img: HTMLImageElement; ok: boolean; done: Promise<void> }
const entries = new Map<string, Entry>();
const listeners = new Set<() => void>();

// Avisa quando um ícone termina de carregar, para a planta redesenhar.
export function onIconLoad(fn: () => void): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

function entryOf(item: CatalogItem): Entry | null {
  const src = iconSrc(item);
  if (!src) return null;
  const id = `${item.icon ?? item.symbol}|${item.layer}`;
  let e = entries.get(id);
  if (!e) {
    const img = new Image();
    const created: Entry = { img, ok: false, done: Promise.resolve() };
    created.done = new Promise<void>((resolve) => {
      img.onload = () => { created.ok = true; resolve(); listeners.forEach((fn) => fn()); };
      img.onerror = () => resolve();
    });
    img.src = src;
    entries.set(id, created);
    e = created;
  }
  return e;
}

// Desenha o item centrado na origem: ícone quando existe e já carregou, senão o símbolo geométrico.
// `minSize` (na mesma unidade de w e h) impede o ícone de sumir quando a planta está longe.
export function drawItem(c: Ctx, item: CatalogItem, w: number, h: number, lw: number, minSize = 0): void {
  const e = entryOf(item);
  if (e?.ok) {
    const s = Math.max(Math.max(w, h) * ICON_SCALE, minSize);
    c.drawImage(e.img, -s / 2, -s / 2, s, s);
    return;
  }
  drawSymbol(c, item.symbol, w, h, item.color ?? LAYER_FILL[item.layer], lw);
}

// Miniatura PNG com o ícone já carregado, para o PDF.
export async function symbolPng(item: CatalogItem, px = 64): Promise<string> {
  await entryOf(item)?.done;
  return symbolDataUrl(item, px);
}

// Miniatura do símbolo para biblioteca, legenda e PDF.
export function symbolDataUrl(item: CatalogItem, px = 64): string {
  const canvas = document.createElement('canvas');
  canvas.width = px;
  canvas.height = px;
  const c = canvas.getContext('2d')!;
  const scale = (px * 0.8) / Math.max(item.w, item.h);
  const w = Math.max(item.w * scale, px * 0.08);
  const h = Math.max(item.h * scale, px * 0.08);
  c.translate(px / 2, px / 2);
  drawItem(c, item, w, h, px / 32);
  if (item.symbol === 'text') { c.fillStyle = '#0f172a'; c.font = `700 ${px * 0.6}px system-ui`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('T', 0, 0); }
  return canvas.toDataURL('image/png');
}
