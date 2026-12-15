import type { Point } from './schema';

export interface Camera {
  x: number; // deslocamento em pixels
  y: number;
  ppm: number; // pixels por metro
}

export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export const worldToScreen = (cam: Camera, p: Point): Point => ({
  x: p.x * cam.ppm + cam.x,
  y: p.y * cam.ppm + cam.y,
});

export const screenToWorld = (cam: Camera, p: Point): Point => ({
  x: (p.x - cam.x) / cam.ppm,
  y: (p.y - cam.y) / cam.ppm,
});

export const distance = (a: Point, b: Point): number => Math.hypot(b.x - a.x, b.y - a.y);

const rad = (deg: number) => (deg * Math.PI) / 180;

// Converte ponto do mundo para o referencial local de um objeto rotacionado.
export function toLocal(origin: Point, rotation: number, p: Point): Point {
  const a = rad(rotation);
  const dx = p.x - origin.x;
  const dy = p.y - origin.y;
  return { x: Math.cos(a) * dx + Math.sin(a) * dy, y: -Math.sin(a) * dx + Math.cos(a) * dy };
}

export function toWorld(origin: Point, rotation: number, local: Point): Point {
  const a = rad(rotation);
  return {
    x: origin.x + Math.cos(a) * local.x - Math.sin(a) * local.y,
    y: origin.y + Math.sin(a) * local.x + Math.cos(a) * local.y,
  };
}

export function boundsOf(points: Point[]): Bounds {
  if (points.length === 0) return { minX: -1, minY: -1, maxX: 1, maxY: 1 };
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  return { minX, minY, maxX, maxY };
}

// Câmera que enquadra os limites dentro da área de visualização, com margem em pixels.
export function fitCamera(b: Bounds, viewW: number, viewH: number, margin = 40): Camera {
  const w = Math.max(b.maxX - b.minX, 0.001);
  const h = Math.max(b.maxY - b.minY, 0.001);
  const ppm = Math.max(1, Math.min((viewW - margin * 2) / w, (viewH - margin * 2) / h));
  return {
    ppm,
    x: viewW / 2 - ((b.minX + b.maxX) / 2) * ppm,
    y: viewH / 2 - ((b.minY + b.maxY) / 2) * ppm,
  };
}

// Mantém o ponto do mundo sob o cursor parado ao mudar o zoom.
export function zoomAt(cam: Camera, screen: Point, factor: number, min = 4, max = 600): Camera {
  const ppm = Math.max(min, Math.min(max, cam.ppm * factor));
  const w = screenToWorld(cam, screen);
  return { ppm, x: screen.x - w.x * ppm, y: screen.y - w.y * ppm };
}

export const snapTo = (v: number, step: number): number => (step > 0 ? Math.round(v / step) * step : v);
