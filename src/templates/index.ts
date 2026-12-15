import { addObject, applyAutoPatch, newProject } from '../domain/project';
import type { Project, StageObject } from '../domain/schema';

export interface ProjectTemplate {
  id: string;
  name: string;
  description: string;
  build: () => Project;
}

function bar(p: Project, catalogId: string, y: number, length: number, label: string, x = 0): StageObject {
  const b = addObject(p, catalogId, { x, y });
  b.length = length;
  b.label = label;
  return b;
}

interface HangOpts { purpose?: string; color?: string; circuit?: string; inset?: number }

// Distribui `n` aparelhos em intervalos iguais ao longo da vara (rotação 0).
function hang(p: Project, b: StageObject, catalogId: string, n: number, o: HangOpts = {}): void {
  const len = (b.length ?? 1) - (o.inset ?? 1);
  for (let i = 0; i < n; i++) {
    const x = b.x + (n === 1 ? 0 : -len / 2 + (len * i) / (n - 1));
    const f = addObject(p, catalogId, { x, y: b.y }, b.id);
    if (f.light) {
      f.light.purpose = o.purpose ?? '';
      f.light.color = o.color ?? '';
      if (o.circuit) f.light.circuit = `${o.circuit}${i + 1}`;
    }
  }
}

function place(p: Project, catalogId: string, x: number, y: number, rotation = 0, label = ''): StageObject {
  const o = addObject(p, catalogId, { x, y });
  o.rotation = rotation;
  o.label = label;
  return o;
}

function input(p: Project, catalogId: string, x: number, y: number, source: string): void {
  const o = addObject(p, catalogId, { x, y });
  const row = p.inputs.find((i) => i.objectId === o.id);
  if (row) row.source = source;
}

function mix(p: Project, catalogId: string, x: number, y: number, name: string, rotation = 0): void {
  const o = place(p, catalogId, x, y, rotation);
  const row = p.mixes.find((m) => m.objectId === o.id);
  if (row) row.name = name;
}

function teatro(): Project {
  const p = newProject('italiano', { width: 10, depth: 8, apron: 1.5, wings: 3 }, 'Teatro italiano — plano básico');
  hang(p, bar(p, 'vara', 4, 10, 'Vara de frente (FOH)'), 'elipsoidal_26', 6, { purpose: 'Geral frontal', color: 'L201', circuit: 'F' });
  hang(p, bar(p, 'vara', -1.5, 10, 'Vara 1'), 'fresnel_1k', 6, { purpose: 'Geral a pino', color: 'L152', circuit: 'A' });
  hang(p, bar(p, 'vara', -4.5, 10, 'Vara 2'), 'par_led', 6, { purpose: 'Cor / ambiente' });
  hang(p, bar(p, 'vara', -7.3, 10, 'Vara 3 (contra)'), 'par64', 6, { purpose: 'Contraluz', color: 'L119', circuit: 'C' });
  place(p, 'ribalta', 0, 1.2).light!.purpose = 'Ribalta';
  place(p, 'fumaca', -6, -6.5);
  place(p, 'mesa_luz', 0, 7, 0, 'Cabine');
  applyAutoPatch(p);
  return p;
}

function banda(): Project {
  const p = newProject('endstage', { width: 8, depth: 6 }, 'Banda 4 peças — show');
  hang(p, bar(p, 'trelica_q30', -0.3, 8, 'Treliça frontal'), 'par_led', 6, { purpose: 'Frontal' });
  const back = bar(p, 'trelica_q30', -5.6, 8, 'Treliça de fundo');
  hang(p, back, 'moving_wash', 4, { purpose: 'Contra / cor', inset: 2 });
  hang(p, back, 'moving_beam', 2, { purpose: 'Efeito', inset: 0.6 });

  place(p, 'praticavel_2x1', 0, -4.9);
  place(p, 'praticavel_2x1', 0, -3.9);
  place(p, 'bateria', 0, -4.4);
  place(p, 'amp_baixo', -2.6, -4.6);
  place(p, 'amp_guitarra', 2.6, -4.6);
  place(p, 'musico', -2.4, -1.6, 0, 'Baixo');
  place(p, 'musico', 0, -1.4, 0, 'Voz / guitarra');
  place(p, 'musico', 2.4, -1.6, 0, 'Guitarra');

  input(p, 'mic_bumbo', 0, -3.7, 'Bumbo');
  input(p, 'mic_instrumento', -0.5, -4.1, 'Caixa');
  input(p, 'mic_condensador', -0.9, -4.3, 'Hi-hat');
  input(p, 'mic_instrumento', 0.5, -4.6, 'Tons');
  input(p, 'mic_overhead', -0.7, -5.1, 'Overhead L');
  input(p, 'mic_overhead', 0.7, -5.1, 'Overhead R');
  input(p, 'di_ativo', -2.6, -4, 'Baixo');
  input(p, 'mic_instrumento', 2.6, -4, 'Guitarra');
  input(p, 'di', 0.5, -1.7, 'Violão / guitarra voz');
  input(p, 'mic_vocal', 0, -0.9, 'Voz principal');
  input(p, 'mic_vocal', -2.4, -1.1, 'Backing baixo');
  input(p, 'mic_vocal', 2.4, -1.1, 'Backing guitarra');

  mix(p, 'monitor', -2.4, -0.5, 'Baixo');
  mix(p, 'monitor', 0, -0.4, 'Voz');
  mix(p, 'monitor', 2.4, -0.5, 'Guitarra');
  mix(p, 'drum_fill', -1.6, -4.6, 'Bateria');

  place(p, 'line_array', -5, -0.5);
  place(p, 'line_array', 5, -0.5);
  place(p, 'subwoofer', -5, 0.6);
  place(p, 'subwoofer', 5, 0.6);
  place(p, 'ponto_ac', -3.4, -4.6, 0, '220 V');
  place(p, 'ponto_ac', 3.4, -4.6, 0, '220 V');
  place(p, 'stage_box', -3.6, -3);
  place(p, 'mesa_foh', 0, 6.5, 0, 'House mix');
  applyAutoPatch(p);
  return p;
}

function festival(): Project {
  const p = newProject('festival', { width: 20, depth: 14, wing: 4, pit: 3, foh: 30, delays: 2 }, 'Festival — palco principal');
  const front = bar(p, 'trelica_q50', -1, 20, 'Treliça 1 (frontal)');
  hang(p, front, 'moving_wash', 8, { purpose: 'Frontal', inset: 2 });
  hang(p, front, 'mini_brut_4', 4, { purpose: 'Blinder público', inset: 5 });
  const mid = bar(p, 'trelica_q50', -7, 20, 'Treliça 2 (meio)');
  hang(p, mid, 'moving_spot', 8, { purpose: 'Spot', inset: 2 });
  hang(p, mid, 'strobo', 4, { purpose: 'Strobo', inset: 6 });
  const back = bar(p, 'trelica_q50', -13, 20, 'Treliça 3 (fundo)');
  hang(p, back, 'moving_beam', 10, { purpose: 'Beam', inset: 1.5 });
  for (const x of [-7, -3.5, 3.5, 7]) place(p, 'moving_beam', x, -11.5).light!.purpose = 'Chão';
  place(p, 'haze', -9, -12.5);
  place(p, 'haze', 9, -12.5);
  Object.assign(place(p, 'telao', 0, -13.6, 0, 'Painel de fundo'), { w: 12, tall: 5 });

  for (const sx of [-1, 1]) {
    place(p, 'line_array', sx * 12, -1.5, 0, 'Main');
    place(p, 'out_fill', sx * 13.2, -3, sx * 30);
    for (let i = 0; i < 3; i++) place(p, 'subwoofer', sx * (2 + i * 2.4), 1.2);
    place(p, 'front_fill', sx * 4, 0.3);
    place(p, 'front_fill', sx * 8, 0.3);
    mix(p, 'side_fill', sx * 9, -6, sx < 0 ? 'Side L' : 'Side R', sx * 90);
    place(p, 'torre_delay', sx * 10, 40, 0, 'Delay');
  }
  place(p, 'mesa_foh', -1, 30, 0, 'FOH som');
  place(p, 'mesa_luz', 1.5, 30, 0, 'FOH luz');
  place(p, 'mesa_monitor', -11, -8, 90, 'Monitor');
  place(p, 'main_power', 11.5, -12, 0, 'Main power');
  applyAutoPatch(p);
  return p;
}

function corporativo(): Project {
  const p = newProject('corporativo', { width: 8, depth: 4, screen: 3 }, 'Corporativo — palestra');
  hang(p, bar(p, 'trelica_q30', 3, 8, 'Treliça frontal'), 'elipsoidal_led', 4, { purpose: 'Luz de rosto' });
  for (const x of [-3, -1, 1, 3]) place(p, 'par_led', x, -3.6).light!.purpose = 'Backdrop';
  place(p, 'pulpito', -2.6, -0.8);
  input(p, 'mic_condensador', -2.6, -1.1, 'Púlpito');
  input(p, 'mic_sem_fio', 0, -1.5, 'Bastão 1');
  input(p, 'mic_sem_fio', 0.6, -1.5, 'Bastão 2');
  input(p, 'mic_lapela', 2, -1.5, 'Lapela palestrante');
  input(p, 'di_estereo', 3.4, -3.2, 'Notebook (áudio)');
  mix(p, 'monitor', 0, -0.4, 'Retorno palco');
  place(p, 'out_fill', -5, 0.3, 0, 'P.A. L');
  place(p, 'out_fill', 5, 0.3, 0, 'P.A. R');
  place(p, 'mesa_foh', -1, 11, 0, 'Som');
  place(p, 'mesa_luz', 1, 11, 0, 'Luz');
  applyAutoPatch(p);
  return p;
}

export const TEMPLATES: ProjectTemplate[] = [
  { id: 'teatro', name: 'Teatro italiano básico', description: '4 varas, geral frontal, a pino, cor e contraluz.', build: teatro },
  { id: 'banda', name: 'Banda de 4 peças', description: 'Backline, 12 canais de input, 4 mixes de monitor, P.A. e luz de show.', build: banda },
  { id: 'festival', name: 'Festival', description: 'Três treliças com moving heads, P.A. com subs, fills, delay e house mix.', build: festival },
  { id: 'corporativo', name: 'Corporativo', description: 'Púlpito, microfones sem fio, luz de rosto e backdrop.', build: corporativo },
];
