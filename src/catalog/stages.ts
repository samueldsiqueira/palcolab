import type { Point, Stage } from '../domain/schema';
import { boundsOf, type Bounds } from '../domain/geometry';

// Referencial: origem na linha de centro × boca de cena. Palco em Y ≤ 0, plateia em Y > 0.

export type ShapeStyle = 'stage' | 'audience' | 'structure' | 'wall' | 'guide' | 'zone' | 'room';

export type StageShape =
  | { kind: 'poly'; points: Point[]; style: ShapeStyle; closed: boolean }
  | { kind: 'label'; x: number; y: number; text: string; small?: boolean };

export interface ParamDef {
  key: string;
  label: string;
  def: number;
  min: number;
  max: number;
  step: number;
  // Opções nomeadas para parâmetros de escolha (valor → rótulo).
  options?: Record<number, string>;
}

export interface StageTemplate {
  id: string;
  name: string;
  group: 'Teatro' | 'Shows e eventos';
  description: string;
  params: ParamDef[];
  build: (p: Record<string, number>, points?: Point[]) => StageShape[];
}

const P = (key: string, label: string, def: number, min: number, max: number, step = 0.5): ParamDef => ({ key, label, def, min, max, step });

const rect = (x0: number, y0: number, x1: number, y1: number, style: ShapeStyle): StageShape => ({
  kind: 'poly', style, closed: true,
  points: [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }],
});
const line = (x0: number, y0: number, x1: number, y1: number, style: ShapeStyle): StageShape => ({
  kind: 'poly', style, closed: false, points: [{ x: x0, y: y0 }, { x: x1, y: y1 }],
});
const square = (cx: number, cy: number, s: number, style: ShapeStyle) => rect(cx - s / 2, cy - s / 2, cx + s / 2, cy + s / 2, style);
const label = (x: number, y: number, text: string, small = false): StageShape => ({ kind: 'label', x, y, text, small });

function arc(cx: number, cy: number, r: number, from: number, to: number, n = 40): Point[] {
  const pts: Point[] = [];
  for (let i = 0; i <= n; i++) {
    const a = ((from + ((to - from) * i) / n) * Math.PI) / 180;
    pts.push({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) });
  }
  return pts;
}
const circle = (cx: number, cy: number, r: number, style: ShapeStyle): StageShape => ({ kind: 'poly', style, closed: true, points: arc(cx, cy, r, 0, 360, 64).slice(0, -1) });

// Divisão em 9 áreas de atuação. Esquerda/direita do ponto de vista do ator.
function zones(x0: number, y0: number, x1: number, y1: number): StageShape[] {
  const out: StageShape[] = [];
  const w = (x1 - x0) / 3;
  const h = (y1 - y0) / 3;
  for (let i = 1; i < 3; i++) {
    out.push(line(x0 + w * i, y0, x0 + w * i, y1, 'zone'));
    out.push(line(x0, y0 + h * i, x1, y0 + h * i, 'zone'));
  }
  const rows = ['Fundo', 'Centro', 'Frente'];
  const cols = ['Dir.', 'Centro', 'Esq.'];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    const text = r === 1 && c === 1 ? 'Centro' : `${rows[r]} ${cols[c]}`;
    out.push(label(x0 + w * (c + 0.5), y0 + h * (r + 0.5), text, true));
  }
  return out;
}

const centerline = (y0: number, y1: number): StageShape => line(0, y0, 0, y1, 'guide');

function frontAudience(w: number, y: number, depth: number): StageShape[] {
  return [rect(-w / 2, y, w / 2, y + depth, 'audience'), label(0, y + depth / 2, 'PLATEIA')];
}

export const STAGE_TEMPLATES: StageTemplate[] = [
  {
    id: 'italiano', name: 'Italiano (proscênio)', group: 'Teatro',
    description: 'Palco emoldurado pela boca de cena, público de um lado, coxias laterais e varas.',
    params: [P('width', 'Boca de cena (m)', 10, 4, 30), P('depth', 'Profundidade (m)', 8, 3, 30), P('apron', 'Proscênio / avanço (m)', 1.5, 0, 6), P('wings', 'Coxias (m)', 3, 0, 10), P('pit', 'Fosso (m)', 0, 0, 6)],
    build: (p) => {
      const hw = p.width / 2;
      const s: StageShape[] = [rect(-hw - p.wings, -p.depth, hw + p.wings, 0, 'stage')];
      if (p.apron > 0) s.push(rect(-hw, 0, hw, p.apron, 'stage'));
      s.push(line(-hw - p.wings, 0, -hw, 0, 'wall'), line(hw, 0, hw + p.wings, 0, 'wall'));
      s.push(...zones(-hw, -p.depth, hw, 0));
      if (p.wings > 0) s.push(label(-hw - p.wings / 2, -p.depth / 2, 'Coxia', true), label(hw + p.wings / 2, -p.depth / 2, 'Coxia', true));
      let y = p.apron;
      if (p.pit > 0) { s.push(rect(-hw, y, hw, y + p.pit, 'room'), label(0, y + p.pit / 2, 'Fosso', true)); y += p.pit; }
      s.push(...frontAudience(p.width + 2, y + 1, Math.max(4, p.depth * 0.7)), centerline(-p.depth, y + 1));
      return s;
    },
  },
  {
    id: 'thrust', name: 'Elisabetano / semi-arena (thrust)', group: 'Teatro',
    description: 'Avanço que entra na plateia; público em três lados.',
    params: [P('width', 'Largura do fundo (m)', 12, 4, 30), P('backDepth', 'Profundidade do fundo (m)', 4, 1, 20), P('thrustW', 'Largura do avanço (m)', 7, 2, 20), P('thrustD', 'Profundidade do avanço (m)', 6, 1, 20)],
    build: (p) => {
      const hw = p.width / 2;
      const tw = Math.min(p.thrustW, p.width) / 2;
      const yb = -p.backDepth;
      const stage: StageShape = { kind: 'poly', style: 'stage', closed: true, points: [{ x: -hw, y: yb }, { x: hw, y: yb }, { x: hw, y: 0 }, { x: tw, y: 0 }, { x: tw, y: p.thrustD }, { x: -tw, y: p.thrustD }, { x: -tw, y: 0 }, { x: -hw, y: 0 }] };
      return [
        stage, ...zones(-tw, 0, tw, p.thrustD),
        rect(-tw - 5, 0.8, -tw - 1, p.thrustD, 'audience'), rect(tw + 1, 0.8, tw + 5, p.thrustD, 'audience'),
        ...frontAudience(p.thrustW + 10, p.thrustD + 1, 4), centerline(yb, p.thrustD + 1),
      ];
    },
  },
  {
    id: 'arena', name: 'Arena (in-the-round)', group: 'Teatro',
    description: 'Palco central com público nos quatro lados.',
    params: [{ ...P('shape', 'Forma', 0, 0, 1, 1), options: { 0: 'Círculo', 1: 'Quadrado' } }, P('size', 'Diâmetro / lado (m)', 8, 3, 30), P('ring', 'Faixa de plateia (m)', 4, 1, 20)],
    build: (p) => {
      const r = p.size / 2;
      const cy = -r;
      const out = r + 1 + p.ring;
      if (p.shape === 1) return [rect(-out, cy - out, out, cy + out, 'audience'), rect(-r - 1, cy - r - 1, r + 1, cy + r + 1, 'room'), rect(-r, cy - r, r, cy + r, 'stage'), ...zones(-r, cy - r, r, cy + r), label(0, cy + r + 1 + p.ring / 2, 'PLATEIA')];
      return [circle(0, cy, out, 'audience'), circle(0, cy, r + 1, 'room'), circle(0, cy, r, 'stage'), label(0, cy, 'Centro', true), label(0, cy + r + 1 + p.ring / 2, 'PLATEIA')];
    },
  },
  {
    id: 'traverse', name: 'Passarela (traverse)', group: 'Teatro',
    description: 'Palco comprido e estreito com público em dois lados opostos.',
    params: [P('length', 'Comprimento (m)', 14, 4, 40), P('width', 'Largura (m)', 4, 1.5, 12), P('seats', 'Faixa de plateia (m)', 4, 1, 15)],
    build: (p) => {
      const hl = p.length / 2;
      return [
        rect(-hl, -p.width, hl, 0, 'stage'),
        rect(-hl, 1, hl, 1 + p.seats, 'audience'), label(0, 1 + p.seats / 2, 'PLATEIA'),
        rect(-hl, -p.width - 1 - p.seats, hl, -p.width - 1, 'audience'), label(0, -p.width - 1 - p.seats / 2, 'PLATEIA'),
      ];
    },
  },
  {
    id: 'endstage', name: 'End stage', group: 'Teatro',
    description: 'Palco em uma ponta da sala, sem moldura de boca de cena.',
    params: [P('width', 'Largura (m)', 10, 3, 40), P('depth', 'Profundidade (m)', 6, 2, 30)],
    build: (p) => [rect(-p.width / 2, -p.depth, p.width / 2, 0, 'stage'), ...zones(-p.width / 2, -p.depth, p.width / 2, 0), ...frontAudience(p.width, 1.5, Math.max(4, p.depth)), centerline(-p.depth, 1.5)],
  },
  {
    id: 'blackbox', name: 'Caixa preta (black box)', group: 'Teatro',
    description: 'Sala flexível com grid técnico; a área de cena é definida livremente.',
    params: [P('roomW', 'Largura da sala (m)', 12, 5, 40), P('roomD', 'Profundidade da sala (m)', 12, 5, 40), P('stageW', 'Largura da cena (m)', 8, 2, 40), P('stageD', 'Profundidade da cena (m)', 6, 2, 40), P('grid', 'Malha do grid (m)', 2, 0, 5)],
    build: (p) => {
      const hw = p.roomW / 2;
      const sd = Math.min(p.stageD, p.roomD - 1);
      const sw = Math.min(p.stageW, p.roomW) / 2;
      const yTop = -sd - 0.5;
      const yBot = yTop + p.roomD;
      const s: StageShape[] = [rect(-hw, yTop, hw, yBot, 'room'), rect(-sw, -sd, sw, 0, 'stage')];
      if (p.grid > 0) {
        for (let x = -hw + p.grid; x < hw - 0.01; x += p.grid) s.push(line(x, yTop, x, yBot, 'structure'));
        for (let y = yTop + p.grid; y < yBot - 0.01; y += p.grid) s.push(line(-hw, y, hw, y, 'structure'));
      }
      s.push(...zones(-sw, -sd, sw, 0));
      if (yBot > 2) s.push(label(0, (1 + yBot) / 2, 'PLATEIA'));
      return s;
    },
  },
  {
    id: 'anfiteatro', name: 'Anfiteatro / concha acústica', group: 'Teatro',
    description: 'Palco semicircular com plateia em leque.',
    params: [P('radius', 'Raio do palco (m)', 6, 2, 20), P('angle', 'Abertura da plateia (°)', 140, 60, 180, 10), P('seats', 'Profundidade da plateia (m)', 10, 2, 40)],
    build: (p) => {
      const half = p.angle / 2;
      const inner = arc(0, 0, 2, 90 - half, 90 + half);
      const outer = arc(0, 0, 2 + p.seats, 90 + half, 90 - half);
      return [
        { kind: 'poly', style: 'audience', closed: true, points: [...inner, ...outer] },
        { kind: 'poly', style: 'stage', closed: true, points: arc(0, 0, p.radius, 180, 360) },
        label(0, -p.radius / 2, 'Centro', true), label(0, 2 + p.seats / 2, 'PLATEIA'), centerline(-p.radius, 2),
      ];
    },
  },
  {
    id: 'groundsupport', name: 'Palco com ground support', group: 'Shows e eventos',
    description: 'Palco retangular com torres e grid de box truss (Q30/Q50).',
    params: [P('width', 'Largura (m)', 12, 4, 40), P('depth', 'Profundidade (m)', 10, 3, 30), P('height', 'Altura do piso (m)', 1.5, 0, 3, 0.1), P('clearance', 'Pé-direito (m)', 7, 3, 20), P('trusses', 'Treliças do grid', 3, 2, 8, 1)],
    build: (p) => {
      const hw = p.width / 2;
      const s: StageShape[] = [rect(-hw, -p.depth, hw, 0, 'stage'), ...zones(-hw, -p.depth, hw, 0)];
      for (const [x, y] of [[-hw, 0], [hw, 0], [-hw, -p.depth], [hw, -p.depth]]) s.push(square(x, y, 0.6, 'structure'));
      s.push(line(-hw, 0, -hw, -p.depth, 'structure'), line(hw, 0, hw, -p.depth, 'structure'));
      const n = Math.max(2, Math.round(p.trusses));
      for (let i = 0; i < n; i++) { const y = (-p.depth * i) / (n - 1); s.push(line(-hw, y, hw, y, 'structure')); }
      s.push(label(0, -p.depth - 0.6, `Piso ${p.height.toFixed(1)} m • Pé-direito ${p.clearance.toFixed(1)} m`, true));
      s.push(...frontAudience(p.width + 6, 3, 8), line(-hw - 3, 2.5, hw + 3, 2.5, 'wall'), label(0, 2, 'Barricada', true), centerline(-p.depth, 3));
      return s;
    },
  },
  {
    id: 'cobertura', name: 'Cobertura duas águas / arco / concha', group: 'Shows e eventos',
    description: 'Palco coberto por estrutura de duas águas, arco (geo/orbital) ou concha.',
    params: [{ ...P('roof', 'Tipo de cobertura', 0, 0, 2, 1), options: { 0: 'Duas águas', 1: 'Arco (geo/orbital)', 2: 'Concha' } }, P('width', 'Largura (m)', 14, 4, 40), P('depth', 'Profundidade (m)', 10, 3, 30), P('ridge', 'Altura da cumeeira (m)', 8, 3, 20)],
    build: (p) => {
      const hw = p.width / 2;
      const s: StageShape[] = [];
      if (p.roof === 2) s.push({ kind: 'poly', style: 'stage', closed: true, points: [...arc(0, 0, hw, 180, 360).map((q) => ({ x: q.x, y: (q.y * p.depth) / hw })), { x: hw, y: 0 }] });
      else s.push(rect(-hw, -p.depth, hw, 0, 'stage'));
      s.push(rect(-hw - 0.5, -p.depth - 0.5, hw + 0.5, 0.5, 'structure'));
      if (p.roof === 0) s.push(line(0, -p.depth - 0.5, 0, 0.5, 'structure'));
      if (p.roof === 1) for (let i = 0; i <= 4; i++) s.push(line(-hw - 0.5, 0.5 - ((p.depth + 1) * i) / 4, hw + 0.5, 0.5 - ((p.depth + 1) * i) / 4, 'structure'));
      s.push(label(0, -p.depth - 1.1, `Cumeeira ${p.ridge.toFixed(1)} m`, true), ...frontAudience(p.width + 6, 3, 8));
      return s;
    },
  },
  {
    id: 'passarela', name: 'Palco com passarela e B-stage', group: 'Shows e eventos',
    description: 'Palco principal ligado por passarela (catwalk) a um palco secundário no meio do público.',
    params: [P('width', 'Largura (m)', 16, 6, 60), P('depth', 'Profundidade (m)', 10, 3, 30), P('runL', 'Comprimento da passarela (m)', 10, 2, 60), P('runW', 'Largura da passarela (m)', 2.4, 1, 8, 0.2), P('bstage', 'B-stage — diâmetro (m, 0 = sem)', 5, 0, 20)],
    build: (p) => {
      const hw = p.width / 2;
      const rw = p.runW / 2;
      const s: StageShape[] = [
        rect(-hw - 4, 1.5, -rw - 1, p.runL + p.bstage, 'audience'), rect(rw + 1, 1.5, hw + 4, p.runL + p.bstage, 'audience'),
        rect(-hw, -p.depth, hw, 0, 'stage'), rect(-rw, 0, rw, p.runL, 'stage'), ...zones(-hw, -p.depth, hw, 0),
      ];
      if (p.bstage > 0) s.push(circle(0, p.runL + p.bstage / 2 - 0.2, p.bstage / 2, 'stage'), label(0, p.runL + p.bstage / 2, 'B-stage', true));
      s.push(label(-hw / 2 - 2, p.runL / 2 + 1, 'PLATEIA'), label(hw / 2 + 2, p.runL / 2 + 1, 'PLATEIA'));
      return s;
    },
  },
  {
    id: 'central360', name: 'Palco 360° / central', group: 'Shows e eventos',
    description: 'Palco no centro da arena, público em toda a volta; mais caro para iluminar e sonorizar.',
    params: [{ ...P('shape', 'Forma', 0, 0, 1, 1), options: { 0: 'Círculo', 1: 'Quadrado' } }, P('size', 'Diâmetro / lado (m)', 12, 4, 40), P('bridge', 'Ponte de acesso (m, 0 = sem)', 8, 0, 40), P('ring', 'Faixa de público (m)', 10, 2, 60)],
    build: (p) => {
      const r = p.size / 2;
      const cy = -r;
      const s: StageShape[] = [circle(0, cy, r + p.ring, 'audience')];
      if (p.bridge > 0) s.push(rect(-1, cy - r - p.bridge, 1, cy - r + 0.3, 'stage'));
      s.push(p.shape === 1 ? rect(-r, cy - r, r, cy + r, 'stage') : circle(0, cy, r, 'stage'));
      for (const a of [45, 135, 225, 315]) s.push(square(r * 0.9 * Math.cos((a * Math.PI) / 180), cy + r * 0.9 * Math.sin((a * Math.PI) / 180), 0.6, 'structure'));
      s.push(label(0, cy, 'Centro', true), label(0, cy + r + p.ring / 2, 'PÚBLICO'));
      return s;
    },
  },
  {
    id: 'festival', name: 'Festival', group: 'Shows e eventos',
    description: 'Palco grande com asas de P.A., fosso, barricada, house mix e torres de delay.',
    params: [P('width', 'Largura (m)', 20, 8, 60), P('depth', 'Profundidade (m)', 14, 4, 30), P('wing', 'Asas de P.A. (m)', 4, 0, 10), P('pit', 'Fosso até a barricada (m)', 3, 1, 10), P('foh', 'Distância da house mix (m)', 30, 10, 100, 1), P('delays', 'Torres de delay', 2, 0, 6, 1)],
    build: (p) => {
      const hw = p.width / 2;
      const s: StageShape[] = [rect(-hw - p.wing - 8, p.pit, hw + p.wing + 8, p.foh + 18, 'audience'), rect(-hw, -p.depth, hw, 0, 'stage'), ...zones(-hw, -p.depth, hw, 0)];
      if (p.wing > 0) s.push(rect(-hw - p.wing, -p.depth * 0.6, -hw, 0, 'structure'), rect(hw, -p.depth * 0.6, hw + p.wing, 0, 'structure'), label(-hw - p.wing / 2, -p.depth * 0.3, 'P.A.', true), label(hw + p.wing / 2, -p.depth * 0.3, 'P.A.', true));
      s.push(line(-hw - p.wing - 8, p.pit, hw + p.wing + 8, p.pit, 'wall'), label(0, p.pit / 2, 'Fosso', true));
      s.push(rect(-3, p.foh - 2, 3, p.foh + 2, 'room'), label(0, p.foh, 'House mix', true));
      const n = Math.round(p.delays);
      for (let i = 0; i < n; i++) { const x = n === 1 ? 0 : -hw + (p.width * i) / (n - 1); s.push(square(x, p.foh + 10, 1.5, 'structure'), label(x, p.foh + 11.6, 'Delay', true)); }
      s.push(label(0, (p.pit + p.foh) / 2, 'PÚBLICO'), centerline(-p.depth, p.foh - 2));
      return s;
    },
  },
  {
    id: 'corporativo', name: 'Corporativo', group: 'Shows e eventos',
    description: 'Tablado baixo com backdrop, telões laterais e púlpito para palestras e convenções.',
    params: [P('width', 'Largura (m)', 8, 3, 30), P('depth', 'Profundidade (m)', 4, 2, 15), P('screen', 'Largura dos telões (m, 0 = sem)', 3, 0, 10)],
    build: (p) => {
      const hw = p.width / 2;
      const s: StageShape[] = [rect(-hw, -p.depth, hw, 0, 'stage'), line(-hw, -p.depth, hw, -p.depth, 'wall'), label(0, -p.depth - 0.5, 'Backdrop', true)];
      if (p.screen > 0) for (const sx of [-1, 1]) { const cx = sx * (hw + 1 + p.screen / 2); s.push(rect(cx - p.screen / 2, -p.depth - 0.1, cx + p.screen / 2, -p.depth + 0.1, 'structure'), label(cx, -p.depth + 0.6, 'Telão', true)); }
      s.push(...frontAudience(p.width + 4, 2, 8), centerline(-p.depth, 2));
      return s;
    },
  },
  {
    id: 'movel', name: 'Palco móvel (carreta / trio)', group: 'Shows e eventos',
    description: 'Palco montado sobre carreta, com plataforma lateral aberta.',
    params: [P('length', 'Comprimento (m)', 14, 6, 25), P('open', 'Profundidade aberta (m)', 6, 2.6, 12), P('body', 'Largura da carreta (m)', 2.6, 2.4, 3, 0.1)],
    build: (p) => {
      const hl = p.length / 2;
      return [rect(-hl, -p.open, hl, 0, 'stage'), rect(-hl - 2.5, -p.open, hl, -p.open + p.body, 'structure'), label(-hl - 1.25, -p.open + p.body / 2, 'Cavalo', true), ...frontAudience(p.length + 6, 2, 8)];
    },
  },
  {
    id: 'livre', name: 'Livre (polígono)', group: 'Shows e eventos',
    description: 'Contorno desenhado ponto a ponto com a ferramenta Polígono.',
    params: [],
    build: (_p, points) => [{ kind: 'poly', style: 'stage', closed: true, points: points && points.length >= 3 ? points : DEFAULT_FREE_POINTS }],
  },
];

export const DEFAULT_FREE_POINTS: Point[] = [{ x: -5, y: -6 }, { x: 5, y: -6 }, { x: 5, y: 0 }, { x: -5, y: 0 }];

export const stageTemplate = (id: string): StageTemplate => STAGE_TEMPLATES.find((t) => t.id === id) ?? STAGE_TEMPLATES[0];

export function defaultParams(t: StageTemplate): Record<string, number> {
  return Object.fromEntries(t.params.map((d) => [d.key, d.def]));
}

export function buildStage(stage: Stage): StageShape[] {
  const t = stageTemplate(stage.templateId);
  return t.build({ ...defaultParams(t), ...stage.params }, stage.points);
}

export function stageBounds(shapes: StageShape[]): Bounds {
  return boundsOf(shapes.flatMap((s) => (s.kind === 'poly' ? s.points : [{ x: s.x, y: s.y }])));
}
