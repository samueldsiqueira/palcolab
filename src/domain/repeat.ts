import type { Point } from './schema';

// Repetição de um item (ou de um conjunto, ex.: músico + estante + instrumento)
// em fileiras retas ou em arcos em volta do regente.
//
// O item original ocupa a primeira vaga. As fileiras seguintes ficam atrás
// (em direção ao fundo, Y negativo). No arco, o centro fica à frente do
// original, à distância do raio: é onde estaria o pódio do regente. Cada cópia
// gira para ficar de frente para esse centro.

export type RepeatShape = 'linha' | 'arco';

export interface RepeatSpec {
  perRow: number;
  rows: number;
  shape: RepeatShape;
  // Distância entre vagas vizinhas na mesma fileira, medida ao longo da fileira.
  spacing: number;
  // Distância entre fileiras.
  rowGap: number;
  // Arco: distância do regente até a primeira fileira.
  radius: number;
  // 1 = para a direita na planta, -1 = para a esquerda.
  dir: 1 | -1;
}

export interface Slot {
  x: number;
  y: number;
  // Giro em graus, no sentido usado pela planta (horário na tela).
  angle: number;
}

export const REPEAT_MAX = 500;

export const slotCount = (s: RepeatSpec): number => Math.max(1, Math.floor(s.perRow)) * Math.max(1, Math.floor(s.rows));

// Vagas na ordem de numeração: fileira da frente primeiro, depois no sentido escolhido.
export function repeatSlots(origin: Point, s: RepeatSpec): Slot[] {
  const perRow = Math.max(1, Math.floor(s.perRow));
  const rows = Math.max(1, Math.floor(s.rows));
  const out: Slot[] = [];
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < perRow; i++) {
      if (s.shape === 'linha') {
        out.push({ x: origin.x + s.dir * i * s.spacing, y: origin.y - r * s.rowGap, angle: 0 });
      } else {
        const R = s.radius + r * s.rowGap;
        const phi = R > 0 ? (s.dir * i * s.spacing) / R : 0;
        out.push({
          x: origin.x + R * Math.sin(phi),
          y: origin.y + s.radius - R * Math.cos(phi),
          angle: (phi * 180) / Math.PI,
        });
      }
    }
  }
  return out;
}

// Posição de uma peça do conjunto, dado o seu deslocamento em relação ao centro do conjunto.
export function placeInSlot(offset: Point, slot: Slot): Point {
  const a = (slot.angle * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return { x: slot.x + offset.x * c - offset.y * s, y: slot.y + offset.x * s + offset.y * c };
}

export const normalizeAngle = (deg: number): number => ((((deg + 180) % 360) + 360) % 360) - 180;
