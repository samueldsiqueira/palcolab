import type { Point, StageObject } from './schema';
import { toLocal, toWorld } from './geometry';

// Distância máxima (m) do eixo da vara/treliça para o aparelho "grudar".
export const SNAP_TOLERANCE = 0.6;

export interface Bar {
  id: string;
  x: number;
  y: number;
  rotation: number;
  length: number;
}

export const isBar = (o: StageObject): o is StageObject & { length: number } =>
  typeof o.length === 'number' && o.length > 0;

export function isNearBar(bar: Bar, p: Point, tolerance = SNAP_TOLERANCE): boolean {
  const l = toLocal(bar, bar.rotation, p);
  return Math.abs(l.y) <= tolerance && Math.abs(l.x) <= bar.length / 2 + tolerance;
}

// Projeta o ponto no eixo da vara; `step` encaixa em intervalos regulares ao longo dela.
export function snapOnBar(bar: Bar, p: Point, step = 0): Point {
  const l = toLocal(bar, bar.rotation, p);
  let lx = step > 0 ? Math.round(l.x / step) * step : l.x;
  lx = Math.max(-bar.length / 2, Math.min(bar.length / 2, lx));
  return toWorld(bar, bar.rotation, { x: lx, y: 0 });
}

export function findBar(bars: Bar[], p: Point): Bar | null {
  let best: Bar | null = null;
  let bestD = Infinity;
  for (const bar of bars) {
    if (!isNearBar(bar, p)) continue;
    const d = Math.abs(toLocal(bar, bar.rotation, p).y);
    if (d < bestD) {
      bestD = d;
      best = bar;
    }
  }
  return best;
}

// Reposiciona um filho quando a vara passa de `before` para `after` (translação + rotação).
export function followBar(before: Bar, after: Bar, child: Point): Point {
  return toWorld(after, after.rotation, toLocal(before, before.rotation, child));
}

// Posição ao longo da vara medida a partir da extremidade esquerda, em metros.
export function positionAlong(bar: Bar, p: Point): number {
  return toLocal(bar, bar.rotation, p).x + bar.length / 2;
}
