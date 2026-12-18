import { addObject, applyAutoPatch, newProject } from '../domain/project';
import { normalizeAngle, placeInSlot } from '../domain/repeat';
import { uid, type Project, type StageObject } from '../domain/schema';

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

// ---------- Orquestra sinfônica ----------
//
// Disposição americana em arcos em volta do regente: 1ºs violinos à esquerda da plateia,
// 2ºs violinos ao lado, violas e violoncelos à direita, contrabaixos atrás dos cellos.
// Madeiras, metais e percussão em fileiras sobre praticáveis, cada uma mais alta.
// Cada naipe é uma composição: um clique pega o naipe inteiro.

const PODIUM = { x: 0, y: -0.9 };

// Vaga no arco: R metros do regente, `deg` graus a partir da linha de centro
// (negativo = esquerda da planta). A frente do item fica virada para o regente.
const onArc = (R: number, deg: number) => {
  const a = (deg * Math.PI) / 180;
  return { x: PODIUM.x + R * Math.sin(a), y: PODIUM.y - R * Math.cos(a), angle: deg };
};

// `n` ângulos igualmente espaçados de `from` a `to`, começando pela ponta mais afastada do centro
// (onde senta o chefe de naipe, perto da plateia).
function spread(from: number, to: number, n: number): number[] {
  const out = n === 1 ? [(from + to) / 2] : Array.from({ length: n }, (_, i) => from + ((to - from) * i) / (n - 1));
  return Math.abs(from) >= Math.abs(to) ? out : out.reverse();
}

type Local = { x: number; y: number };

// Põe um item numa vaga, deslocado no referencial do músico (+Y = para o regente).
function putAt(p: Project, catalogId: string, R: number, deg: number, local: Local, group: string, label = ''): StageObject {
  const slot = onArc(R, deg);
  const at = placeInSlot(local, slot);
  const o = place(p, catalogId, at.x, at.y, normalizeAngle(slot.angle), label);
  o.groupId = group;
  return o;
}

// Músico: cadeira e instrumento ao lado (ou à frente, nos instrumentos de chão).
const INSTRUMENT_AT: Record<string, Local> = {
  violoncelo: { x: 0, y: 0.38 },
  contrabaixo: { x: 0, y: 0.5 },
  tuba: { x: 0.38, y: 0.05 },
};
function player(p: Project, inst: string, R: number, deg: number, group: string, label: string, stand: boolean): void {
  putAt(p, 'cadeira', R, deg, { x: 0, y: 0 }, group, label);
  putAt(p, inst, R, deg, INSTRUMENT_AT[inst] ?? { x: 0.32, y: 0.05 }, group);
  if (stand) putAt(p, 'estante_partitura', R, deg, { x: 0, y: 0.62 }, group);
}

// Naipe de cordas em fileiras; uma estante por estante de dois (o "desk"), entre os dois músicos.
function strings(p: Project, inst: string, abbr: string, from: number, to: number, rows: [number, number][]): void {
  const group = uid();
  let n = 1;
  for (const [R, count] of rows) {
    const degs = spread(from, to, count);
    degs.forEach((deg) => player(p, inst, R, deg, group, `${abbr} ${n++}`, false));
    for (let i = 0; i + 1 < degs.length; i += 2) putAt(p, 'estante_partitura', R, (degs[i] + degs[i + 1]) / 2, { x: 0, y: 0.6 }, group);
    if (degs.length % 2 === 1) putAt(p, 'estante_partitura', R, degs[degs.length - 1], { x: 0, y: 0.6 }, group);
  }
}

// Fileira de sopros: cada músico com estante própria.
function winds(p: Project, R: number, from: number, to: number, seats: [string, string][]): void {
  const group = uid();
  spread(from, to, seats.length).forEach((deg, i) => player(p, seats[i][0], R, deg, group, seats[i][1], true));
}

// Praticáveis de 2 × 1 m ao longo do arco, para elevar uma fileira.
function risers(p: Project, R: number, from: number, to: number, label: string): void {
  const len = (Math.abs(to - from) * Math.PI * R) / 180;
  const n = Math.max(1, Math.ceil(len / 2));
  const step = (to - from) / n;
  // Largura = corda de cada trecho, para os praticáveis fecharem o arco sem sobrar nem encavalar.
  const w = Math.round(2 * R * Math.sin((Math.abs(step) * Math.PI) / 360) * 100) / 100;
  for (let i = 0; i < n; i++) {
    const deg = from + step * (i + 0.5);
    const s = onArc(R, deg);
    place(p, 'praticavel_2x1', s.x, s.y, normalizeAngle(deg), i === 0 ? label : '').w = w;
  }
}

function orquestra(): Project {
  const p = newProject('italiano', { width: 18, depth: 13, apron: 2, wings: 3 }, 'Orquestra sinfônica — concerto');

  // Luz: frente sobre a plateia, a pino quente, a pino neutro e contraluz.
  hang(p, bar(p, 'vara', 4.5, 16, 'Vara de frente (FOH)'), 'elipsoidal_26', 8, { purpose: 'Frontal / regente', color: 'L201', circuit: 'F' });
  hang(p, bar(p, 'vara', -3, 16, 'Vara 1'), 'fresnel_1k', 8, { purpose: 'Estantes — cordas', color: 'L206', circuit: 'A' });
  hang(p, bar(p, 'vara', -6.8, 16, 'Vara 2'), 'fresnel_1k', 8, { purpose: 'Estantes — sopros', color: 'L206', circuit: 'B' });
  hang(p, bar(p, 'vara', -11, 16, 'Vara 3 (contra)'), 'par_led', 8, { purpose: 'Contraluz / concha' });

  // Praticáveis primeiro, para ficarem por baixo dos músicos.
  risers(p, 7, -26, 26, 'Madeiras +20 cm');
  risers(p, 8.1, -26, 26, 'Madeiras +40 cm');
  risers(p, 9.3, -44, 40, 'Metais +60 cm');
  risers(p, 10.6, -38, 36, 'Percussão +80 cm');

  // Regente.
  place(p, 'podio_regente', PODIUM.x, PODIUM.y, 0, 'Regente');
  place(p, 'estante_partitura', PODIUM.x, PODIUM.y - 0.75, 180);

  // Cordas.
  strings(p, 'violino', 'Vl I', -88, -42, [[3, 3], [4.2, 4], [5.4, 5]]);
  strings(p, 'violino', 'Vl II', -38, -6, [[3, 3], [4.2, 3], [5.4, 4]]);
  strings(p, 'viola', 'Vla', 40, 6, [[3, 2], [4.2, 3], [5.4, 3]]);
  strings(p, 'violoncelo', 'Vc', 88, 44, [[3, 3], [4.3, 3], [5.5, 2]]);
  strings(p, 'contrabaixo', 'Cb', 86, 52, [[6.7, 4]]);

  // Harpa e celesta atrás dos 1ºs violinos.
  const extra = uid();
  putAt(p, 'harpa', 6.7, -80, { x: 0, y: 0.45 }, extra);
  putAt(p, 'cadeira', 6.7, -80, { x: 0, y: -0.35 }, extra, 'Harpa');
  putAt(p, 'celesta', 6.9, -64, { x: 0, y: 0.3 }, extra, 'Celesta');

  // Madeiras: flautas e oboés na frente, clarinetes e fagotes atrás.
  winds(p, 7, -24, 24, [['flautim', 'Flautim'], ['flauta', 'Fl 2'], ['flauta', 'Fl 1'], ['oboe', 'Ob 1'], ['oboe', 'Ob 2'], ['corne_ingles', 'C. ingl.']]);
  winds(p, 8.1, -24, 24, [['clarone', 'Clarone'], ['clarinete', 'Cl 2'], ['clarinete', 'Cl 1'], ['fagote', 'Fg 1'], ['fagote', 'Fg 2'], ['contrafagote', 'Cfg']]);

  // Metais.
  winds(p, 9.3, -40, -16, [['trompa', 'Tpa 1'], ['trompa', 'Tpa 2'], ['trompa', 'Tpa 3'], ['trompa', 'Tpa 4']]);
  winds(p, 9.3, -10, 8, [['trompete', 'Tpt 1'], ['trompete', 'Tpt 2'], ['trompete', 'Tpt 3']]);
  winds(p, 9.3, 14, 36, [['trombone', 'Tbn 1'], ['trombone', 'Tbn 2'], ['trombone', 'Tbn 3'], ['tuba', 'Tuba']]);

  // Percussão na fileira do fundo.
  const perc = uid();
  for (const [inst, deg, label] of [
    ['sinos_tubulares', -34, 'Sinos'], ['pratos', -24, 'Pratos'], ['bumbo_sinfonico', -13, 'Bumbo'],
    ['timpanos', 0, 'Tímpanos'], ['caixa_clara', 12, 'Caixa'], ['glockenspiel', 20, 'Glock.'], ['vibrafone', 30, 'Vibrafone'],
  ] as const) putAt(p, inst, 10.6, deg, { x: 0, y: 0 }, perc, label);

  // Captação para gravação e reforço discreto.
  input(p, 'mic_condensador', -1, -2.1, 'Decca tree L');
  input(p, 'mic_condensador', 0, -2.6, 'Decca tree C');
  input(p, 'mic_condensador', 1, -2.1, 'Decca tree R');
  input(p, 'mic_condensador', -7.2, -2.5, 'Outrigger L');
  input(p, 'mic_condensador', 7.2, -2.5, 'Outrigger R');
  for (const [deg, name] of [[-12, 'Madeiras L'], [12, 'Madeiras R']] as const) { const s = onArc(7.55, deg); input(p, 'mic_condensador', s.x, s.y, name); }
  for (const [deg, name] of [[-28, 'Trompas'], [0, 'Metais']] as const) { const s = onArc(9.95, deg); input(p, 'mic_condensador', s.x, s.y, name); }
  { const s = onArc(11.6, 0); input(p, 'mic_overhead', s.x, s.y, 'Tímpanos'); }
  { const s = onArc(7.5, -86); input(p, 'mic_condensador', s.x, s.y, 'Harpa'); }
  { const s = onArc(7.6, -64); input(p, 'mic_condensador', s.x, s.y, 'Celesta'); }

  // Solista à esquerda do regente, com microfone e retorno.
  place(p, 'musico', -2, 0.5, 0, 'Solista');
  input(p, 'mic_vocal', -2, 1.05, 'Solista');
  mix(p, 'monitor', -2, -0.25, 'Solista', 180);
  mix(p, 'monitor', 0.9, -0.2, 'Regente', 180);

  // Reforço: line array e sub em cada lado da boca, front fills na beira do proscênio.
  for (const sx of [-1, 1]) {
    place(p, 'line_array', sx * 8.4, 0.5, 0, sx < 0 ? 'P.A. L' : 'P.A. R');
    place(p, 'subwoofer', sx * 8.4, 1.4, 0, 'Sub');
    for (const x of [2, 5.5]) place(p, 'front_fill', sx * x, 1.75, 0, 'Front fill');
    mix(p, 'side_fill', sx * 10.5, -5.5, sx < 0 ? 'Side L' : 'Side R', sx * 90);
  }

  place(p, 'stage_box', 8.5, -4, 0, 'Stage box');
  place(p, 'mesa_monitor', -10.5, -9.5, 90, 'Monitor');
  place(p, 'ponto_ac', 8.5, -8, 0, '220 V');
  place(p, 'mesa_foh', -1, 12, 0, 'Gravação / reforço');
  place(p, 'mesa_luz', 1.5, 12, 0, 'Luz');
  applyAutoPatch(p);
  return p;
}

export const TEMPLATES: ProjectTemplate[] = [
  { id: 'teatro', name: 'Teatro italiano básico', description: '4 varas, geral frontal, a pino, cor e contraluz.', build: teatro },
  { id: 'banda', name: 'Banda de 4 peças', description: 'Backline, 12 canais de input, 4 mixes de monitor, P.A. e luz de show.', build: banda },
  { id: 'festival', name: 'Festival', description: 'Três treliças com moving heads, P.A. com subs, fills, delay e house mix.', build: festival },
  { id: 'corporativo', name: 'Corporativo', description: 'Púlpito, microfones sem fio, luz de rosto e backdrop.', build: corporativo },
  { id: 'orquestra', name: 'Orquestra sinfônica', description: 'Cerca de 70 músicos em arcos em volta do pódio, naipes como composições, praticáveis, solista, P.A. com line array, Decca tree e luz de estante.', build: orquestra },
];
