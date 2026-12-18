import type { Bounds } from './geometry';
import type { Point } from './schema';

export type AlignMode = 'left' | 'centerX' | 'right' | 'top' | 'centerY' | 'bottom' | 'spreadX' | 'spreadY';

// Unidade que se move inteira: uma peça solta ou uma composição.
export interface AlignUnit {
  id: string;
  box: Bounds;
}

// Caixa alinhada aos eixos de um retângulo w × h girado em volta do centro (graus).
export function rotatedBox(c: Point, w: number, h: number, rotation: number): Bounds {
  const a = (rotation * Math.PI) / 180;
  const ex = (Math.abs(Math.cos(a)) * w + Math.abs(Math.sin(a)) * h) / 2;
  const ey = (Math.abs(Math.sin(a)) * w + Math.abs(Math.cos(a)) * h) / 2;
  return { minX: c.x - ex, minY: c.y - ey, maxX: c.x + ex, maxY: c.y + ey };
}

export const unionBox = (boxes: Bounds[]): Bounds => ({
  minX: Math.min(...boxes.map((b) => b.minX)),
  minY: Math.min(...boxes.map((b) => b.minY)),
  maxX: Math.max(...boxes.map((b) => b.maxX)),
  maxY: Math.max(...boxes.map((b) => b.maxY)),
});

export const minUnits = (mode: AlignMode): number => (mode === 'spreadX' || mode === 'spreadY' ? 3 : 2);

// Deslocamento de cada unidade. Alinhar usa a caixa de todas juntas como referência;
// distribuir mantém as duas pontas e iguala o vão livre entre caixas vizinhas.
export function alignOffsets(units: AlignUnit[], mode: AlignMode): Map<string, Point> {
  const out = new Map<string, Point>();
  if (units.length < minUnits(mode)) return out;
  const all = unionBox(units.map((u) => u.box));
  const cx = (b: Bounds) => (b.minX + b.maxX) / 2;
  const cy = (b: Bounds) => (b.minY + b.maxY) / 2;
  if (mode === 'spreadX' || mode === 'spreadY') {
    const x = mode === 'spreadX';
    const lo = (b: Bounds) => (x ? b.minX : b.minY);
    const hi = (b: Bounds) => (x ? b.maxX : b.maxY);
    const sorted = [...units].sort((a, b) => (x ? cx(a.box) - cx(b.box) : cy(a.box) - cy(b.box)));
    const total = sorted.reduce((s, u) => s + hi(u.box) - lo(u.box), 0);
    const gap = (hi(all) - lo(all) - total) / (sorted.length - 1);
    let at = lo(sorted[0].box);
    for (const u of sorted) {
      const d = at - lo(u.box);
      out.set(u.id, x ? { x: d, y: 0 } : { x: 0, y: d });
      at += hi(u.box) - lo(u.box) + gap;
    }
    return out;
  }
  for (const u of units) {
    const b = u.box;
    const d =
      mode === 'left' ? { x: all.minX - b.minX, y: 0 }
      : mode === 'right' ? { x: all.maxX - b.maxX, y: 0 }
      : mode === 'centerX' ? { x: cx(all) - cx(b), y: 0 }
      : mode === 'top' ? { x: 0, y: all.minY - b.minY }
      : mode === 'bottom' ? { x: 0, y: all.maxY - b.maxY }
      : { x: 0, y: cy(all) - cy(b) };
    out.set(u.id, d);
  }
  return out;
}
