import { defaultParams, stageTemplate } from '../catalog/stages';
import { boundsOf } from './geometry';
import { addObject } from './project';
import type { Project } from './schema';

// Posições igualmente espaçadas entre `from` e `to`, incluindo as pontas.
const spread = (from: number, to: number, n: number): number[] =>
  n <= 1 ? [(from + to) / 2] : Array.from({ length: n }, (_, i) => from + ((to - from) * i) / (n - 1));

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const r2 = (v: number) => Math.round(v * 100) / 100;

// Conjunto de varas/treliças de partida para o palco do projeto, conforme a convenção de cada formato.
// São sugestões editáveis: comprimentos seguem as medidas do palco. Devolve quantas foram criadas.
export function addDefaultRig(p: Project): number {
  const t = stageTemplate(p.stage.templateId);
  const s = { ...defaultParams(t), ...p.stage.params };
  let count = 0;
  const bar = (catalogId: string, x: number, y: number, length: number, label: string, rotation = 0) => {
    const o = addObject(p, catalogId, { x: r2(x), y: r2(y) });
    o.length = Math.max(1, r2(length));
    o.label = label;
    o.rotation = rotation;
    count += 1;
  };
  // Varas paralelas à boca de cena, da frente para o fundo; a última fica para contraluz.
  const rows = (catalogId: string, name: string, length: number, yFront: number, yBack: number, n: number) =>
    spread(yFront, yBack, n).forEach((y, i) => bar(catalogId, 0, y, length, `${name} ${i + 1}${i === n - 1 && n > 1 ? ' (contra)' : ''}`));
  // Quadro de quatro lados em volta de um palco central.
  const ring = (catalogId: string, name: string, cy: number, half: number) => {
    bar(catalogId, 0, cy + half, half * 2, `${name} frente`);
    bar(catalogId, 0, cy - half, half * 2, `${name} fundo`);
    bar(catalogId, -half, cy, half * 2, `${name} direita`, 90);
    bar(catalogId, half, cy, half * 2, `${name} esquerda`, 90);
  };

  switch (t.id) {
    case 'italiano':
      bar('vara', 0, s.apron + s.pit + 3, s.width + 2, 'Vara de frente (FOH)');
      rows('vara', 'Vara', s.width + 2, -0.8, -(s.depth - 0.6), clamp(Math.round(s.depth / 2.5) + 1, 2, 8));
      break;
    case 'endstage':
      bar('vara', 0, 2.5, s.width, 'Vara de frente');
      rows('vara', 'Vara', s.width, -0.6, -(s.depth - 0.5), clamp(Math.round(s.depth / 2.5), 2, 8));
      break;
    case 'thrust': {
      const tw = Math.min(s.thrustW, s.width) / 2;
      rows('vara', 'Vara fundo', s.width, -s.backDepth * 0.25, -s.backDepth * 0.8, 2);
      bar('vara', -tw - 1, s.thrustD / 2, s.thrustD, 'Vara lateral direita', 90);
      bar('vara', tw + 1, s.thrustD / 2, s.thrustD, 'Vara lateral esquerda', 90);
      bar('vara', 0, s.thrustD + 1.5, s.thrustW + 2, 'Vara de frente');
      break;
    }
    case 'arena':
      ring('vara', 'Vara', -s.size / 2, s.size / 2 + 0.5);
      break;
    case 'central360':
      ring('trelica_q50', 'Treliça', -s.size / 2, s.size / 2 + 0.5);
      break;
    case 'traverse':
      bar('vara', 0, 0.8, s.length, 'Vara lado plateia A');
      bar('vara', 0, -s.width - 0.8, s.length, 'Vara lado plateia B');
      break;
    case 'blackbox': {
      const depth = Math.min(s.stageD, s.roomD - 1);
      const step = Math.max(s.grid, 1.5);
      rows('vara', 'Tubo do grid', s.roomW - 1, 1, -depth, clamp(Math.round((depth + 1) / step) + 1, 2, 8));
      break;
    }
    case 'anfiteatro':
      bar('vara', 0, 1.5, s.radius * 2, 'Vara de frente');
      bar('vara', 0, -s.radius * 0.6, s.radius * 1.5, 'Vara de fundo (contra)');
      break;
    case 'groundsupport':
      rows('trelica_q30', 'Treliça', s.width, 0, -s.depth, clamp(Math.round(s.trusses), 2, 8));
      break;
    case 'cobertura':
      rows('trelica_q30', 'Treliça', s.width, -0.5, -(s.depth - 0.5), 3);
      break;
    case 'passarela':
      rows('trelica_q50', 'Treliça', s.width, -0.8, -(s.depth - 0.8), 3);
      break;
    case 'festival':
      rows('trelica_q50', 'Treliça', s.width, -1, -(s.depth - 1), clamp(Math.round(s.depth / 4), 3, 5));
      break;
    case 'corporativo':
      bar('trelica_q30', 0, 3, s.width, 'Treliça frontal');
      break;
    case 'movel':
      rows('trelica_q30', 'Treliça', s.length - 1, -0.4, -(s.open - 0.4), 2);
      break;
    default: {
      // Palco livre: frente e fundo do contorno desenhado.
      const b = boundsOf(p.stage.points ?? [{ x: -5, y: -6 }, { x: 5, y: 0 }]);
      const cx = (b.minX + b.maxX) / 2;
      const w = b.maxX - b.minX;
      bar('vara', cx, b.maxY - 0.5, w, 'Vara de frente');
      bar('vara', cx, b.minY + 0.5, w, 'Vara de fundo (contra)');
    }
  }
  return count;
}
