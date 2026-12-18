import type { CatalogItem, Mode } from './types';

const dim: Mode[] = [{ name: 'Dimmer 1ch', channels: 1 }];
const m = (...pairs: [string, number][]): Mode[] => pairs.map(([name, channels]) => ({ name, channels }));

const STRUCTURE: CatalogItem[] = [
  { id: 'vara', name: 'Vara de luz', layer: 'estrutura', category: 'Varas e treliças', symbol: 'bar', w: 8, h: 0.08, powerW: 0, weightKg: 0, bar: { length: 8, maxLoadKg: 250 } },
  { id: 'trelica_q30', name: 'Treliça Q30', layer: 'estrutura', category: 'Varas e treliças', symbol: 'truss', w: 6, h: 0.3, powerW: 0, weightKg: 0, bar: { length: 6, maxLoadKg: 400 } },
  { id: 'trelica_q50', name: 'Treliça Q50', layer: 'estrutura', category: 'Varas e treliças', symbol: 'truss', w: 10, h: 0.5, powerW: 0, weightKg: 0, bar: { length: 10, maxLoadKg: 900 } },
  { id: 'boom', name: 'Torre lateral (boom)', layer: 'estrutura', category: 'Varas e treliças', symbol: 'bar', w: 2, h: 0.08, powerW: 0, weightKg: 0, bar: { length: 2, maxLoadKg: 80 } },
  { id: 'torre', name: 'Torre ground support', layer: 'estrutura', category: 'Apoios', symbol: 'tower', w: 0.6, h: 0.6, powerW: 0, weightKg: 0 },
  { id: 'tripe', name: 'Tripé / T de luz', layer: 'estrutura', category: 'Apoios', symbol: 'tripod', w: 0.6, h: 0.6, powerW: 0, weightKg: 0 },
  { id: 'talha', name: 'Talha (1 t)', layer: 'estrutura', category: 'Apoios', symbol: 'hoist', w: 0.4, h: 0.4, powerW: 750, weightKg: 0 },
  { id: 'praticavel_2x1', name: 'Praticável 2×1 m', layer: 'estrutura', category: 'Praticáveis', symbol: 'riser', w: 2, h: 1, powerW: 0, weightKg: 0, resize: 'wh', step: 0.5 },
  { id: 'praticavel_1x1', name: 'Praticável 1×1 m', layer: 'estrutura', category: 'Praticáveis', symbol: 'riser', w: 1, h: 1, powerW: 0, weightKg: 0, resize: 'wh', step: 0.5 },
  { id: 'praticavel_2x05', name: 'Praticável 2×0,5 m', layer: 'estrutura', category: 'Praticáveis', symbol: 'riser', w: 2, h: 0.5, powerW: 0, weightKg: 0, resize: 'wh', step: 0.5 },
  // Painel de LED: gabinetes de 0,5 × 0,5 m. Consumo médio e peso por m² são valores típicos; conferir com o fornecedor.
  { id: 'telao', name: 'Painel de LED', layer: 'estrutura', category: 'Cenografia', symbol: 'screen', w: 4, h: 0.15, powerW: 0, weightKg: 0, resize: 'w', step: 0.5, tall: 2.5, perM2: { powerW: 300, weightKg: 30 }, color: '#1e3a8a' },
  { id: 'tela_projecao', name: 'Tela de projeção', layer: 'estrutura', category: 'Cenografia', symbol: 'screen', w: 4, h: 0.08, powerW: 0, weightKg: 0, resize: 'w', step: 0.1, tall: 2.25, color: '#94a3b8' },
  { id: 'pulpito', name: 'Púlpito', layer: 'estrutura', category: 'Cenografia', symbol: 'pulpit', w: 0.7, h: 0.5, powerW: 0, weightKg: 0 },
];

const L = (
  id: string, name: string, category: string, symbol: CatalogItem['symbol'],
  powerW: number, weightKg: number, modes: Mode[], extra: Partial<CatalogItem> = {},
): CatalogItem => ({ id, name, layer: 'luz', category, symbol, w: 0.45, h: 0.45, powerW, weightKg, modes, hang: true, ...extra });

const LIGHTING: CatalogItem[] = [
  L('elipsoidal_19', 'Elipsoidal 19°', 'Convencionais', 'ellipsoidal', 750, 7, dim, { h: 0.6 }),
  L('elipsoidal_26', 'Elipsoidal 26°', 'Convencionais', 'ellipsoidal', 750, 7, dim, { h: 0.6 }),
  L('elipsoidal_36', 'Elipsoidal 36°', 'Convencionais', 'ellipsoidal', 750, 7, dim, { h: 0.6 }),
  L('elipsoidal_50', 'Elipsoidal 50°', 'Convencionais', 'ellipsoidal', 750, 7, dim, { h: 0.6 }),
  L('fresnel_1k', 'Fresnel 1000 W', 'Convencionais', 'fresnel', 1000, 6, dim),
  L('fresnel_2k', 'Fresnel 2000 W', 'Convencionais', 'fresnel', 2000, 10, dim, { w: 0.55, h: 0.55 }),
  L('pc_1k', 'PC (plano-convexo) 1000 W', 'Convencionais', 'pc', 1000, 6, dim),
  L('par64', 'PAR 64 (foco 1/2/5)', 'Convencionais', 'par', 1000, 3.5, dim),
  L('par56', 'PAR 56', 'Convencionais', 'par', 300, 2.5, dim, { w: 0.38, h: 0.38 }),
  L('set_light', 'Set light', 'Convencionais', 'flood', 1000, 3, dim),
  L('ciclorama', 'Ciclorama (cyc)', 'Convencionais', 'cyc', 1000, 5, dim, { w: 0.6 }),
  L('ribalta', 'Ribalta', 'Convencionais', 'footlight', 500, 6, dim, { w: 1, hang: false }),
  L('canhao', 'Canhão seguidor', 'Convencionais', 'followspot', 1200, 30, dim, { w: 0.5, h: 1, hang: false }),

  L('par_led', 'PAR LED RGBW', 'LED', 'parled', 180, 3, m(['4ch', 4], ['7ch', 7], ['8ch', 8])),
  L('cob_led', 'COB LED 200 W', 'LED', 'parled', 200, 4, m(['3ch', 3], ['6ch', 6])),
  L('barra_led', 'Barra LED 1 m', 'LED', 'ledbar', 150, 5, m(['3ch', 3], ['6ch', 6], ['12ch', 12]), { w: 1, h: 0.15 }),
  L('pixel_bar', 'Pixel bar', 'LED', 'ledbar', 120, 4, m(['12ch', 12], ['36ch', 36]), { w: 1, h: 0.15 }),
  L('ribalta_led', 'Ribalta LED', 'LED', 'footlight', 200, 7, m(['4ch', 4], ['16ch', 16]), { w: 1, h: 0.2, hang: false }),
  L('elipsoidal_led', 'Elipsoidal LED', 'LED', 'ellipsoidal', 250, 8, m(['1ch', 1], ['5ch', 5], ['9ch', 9]), { h: 0.6 }),

  L('moving_spot', 'Moving spot', 'Móveis', 'movingspot', 600, 22, m(['Basic 16ch', 16], ['Extended 24ch', 24]), { w: 0.55, h: 0.55 }),
  L('moving_wash', 'Moving wash', 'Móveis', 'movingwash', 450, 15, m(['Basic 14ch', 14], ['Extended 21ch', 21]), { w: 0.55, h: 0.55 }),
  L('moving_beam', 'Moving beam', 'Móveis', 'movingbeam', 350, 16, m(['16ch', 16], ['20ch', 20]), { w: 0.55, h: 0.55 }),
  L('moving_hibrido', 'Moving híbrido', 'Móveis', 'movingspot', 550, 24, m(['24ch', 24], ['32ch', 32]), { w: 0.55, h: 0.55 }),

  L('strobo', 'Strobo', 'Efeitos', 'strobe', 1500, 6, m(['2ch', 2], ['4ch', 4]), { w: 0.6, h: 0.3 }),
  L('mini_brut_2', 'Mini brut 2 lâmpadas', 'Efeitos', 'blinder', 1300, 4, dim, { w: 0.5, h: 0.3 }),
  L('mini_brut_4', 'Mini brut 4 lâmpadas', 'Efeitos', 'blinder', 2600, 7, m(['2ch', 2]), { w: 0.5, h: 0.5 }),
  L('mini_brut_8', 'Mini brut 8 lâmpadas', 'Efeitos', 'blinder', 5200, 12, m(['4ch', 4]), { w: 1, h: 0.5 }),
  L('laser', 'Laser', 'Efeitos', 'laser', 100, 8, m(['9ch', 9]), { w: 0.4, h: 0.4 }),
  L('fumaca', 'Máquina de fumaça', 'Atmosfera', 'fog', 1500, 9, m(['1ch', 1], ['2ch', 2]), { w: 0.5, h: 0.4, hang: false }),
  L('haze', 'Haze', 'Atmosfera', 'fog', 700, 12, m(['2ch', 2]), { w: 0.5, h: 0.4, hang: false }),
  L('low_fog', 'Low fog (gelo seco)', 'Atmosfera', 'fog', 3000, 35, m(['2ch', 2]), { w: 0.7, h: 0.5, hang: false }),

  L('mesa_luz', 'Mesa de luz', 'Controle', 'console', 300, 15, [], { w: 1.2, h: 0.6, hang: false }),
  L('rack_dimmer', 'Rack dimmer 12 canais', 'Controle', 'rack', 0, 25, m(['12ch', 12]), { w: 0.6, h: 0.5, hang: false }),
  L('splitter_dmx', 'Splitter DMX', 'Controle', 'box', 20, 2, [], { w: 0.4, h: 0.25, hang: false }),
  L('node_artnet', 'Nó Art-Net / sACN', 'Controle', 'box', 20, 2, [], { w: 0.4, h: 0.25, hang: false }),
  L('main_power', 'Main power', 'Controle', 'power', 0, 30, [], { w: 0.6, h: 0.5, hang: false }),
];

const S = (
  id: string, name: string, category: string, symbol: CatalogItem['symbol'],
  w: number, h: number, powerW: number, extra: Partial<CatalogItem> = {},
): CatalogItem => ({ id, name, layer: 'som', category, symbol, w, h, powerW, weightKg: 0, ...extra });

// Instrumento: pegada aproximada, com ícone próprio.
const I = (id: string, name: string, category: string, icon: CatalogItem['icon'], w: number, h: number, powerW = 0): CatalogItem =>
  S(id, name, category, 'box', w, h, powerW, { icon });

const AUDIO: CatalogItem[] = [
  S('line_array', 'Line array (por lado)', 'P.A.', 'linearray', 1.1, 0.6, 4000, { weightKg: 300, hang: true }),
  S('subwoofer', 'Subwoofer', 'P.A.', 'sub', 1.1, 0.8, 2000, { weightKg: 60 }),
  S('front_fill', 'Front fill', 'P.A.', 'speaker', 0.5, 0.35, 500),
  S('out_fill', 'Out fill', 'P.A.', 'speaker', 0.6, 0.45, 1000),
  S('torre_delay', 'Torre de delay', 'P.A.', 'linearray', 1.1, 0.6, 2000, { weightKg: 150 }),

  S('monitor', 'Monitor de chão', 'Monitoração', 'wedge', 0.6, 0.45, 500, { audio: 'mix', mixKind: 'Monitor de chão' }),
  S('side_fill', 'Side fill', 'Monitoração', 'speaker', 0.7, 0.6, 1500, { audio: 'mix', mixKind: 'Side fill' }),
  S('drum_fill', 'Drum fill', 'Monitoração', 'sub', 0.7, 0.6, 1200, { audio: 'mix', mixKind: 'Drum fill' }),
  S('iem', 'In-ear (IEM)', 'Monitoração', 'iem', 0.35, 0.35, 15, { audio: 'mix', mixKind: 'In-ear' }),

  S('mic_vocal', 'Microfone vocal', 'Captação', 'mic', 0.35, 0.35, 0, { audio: 'input', mic: 'Dinâmico vocal (SM58)', stand: 'Girafa' }),
  S('mic_sem_fio', 'Microfone sem fio', 'Captação', 'mic', 0.35, 0.35, 0, { audio: 'input', mic: 'Sem fio bastão', stand: 'Reto' }),
  S('mic_instrumento', 'Microfone de instrumento', 'Captação', 'mic', 0.35, 0.35, 0, { audio: 'input', mic: 'Dinâmico instrumento (SM57)', stand: 'Curto' }),
  S('mic_condensador', 'Microfone condensador', 'Captação', 'mic', 0.35, 0.35, 0, { audio: 'input', mic: 'Condensador', stand: 'Girafa', phantom: true }),
  S('mic_bumbo', 'Microfone de bumbo', 'Captação', 'mic', 0.35, 0.35, 0, { audio: 'input', mic: 'Bumbo (Beta 52)', stand: 'Curto' }),
  S('mic_overhead', 'Overhead', 'Captação', 'mic', 0.35, 0.35, 0, { audio: 'input', mic: 'Condensador overhead', stand: 'Girafa', phantom: true }),
  S('mic_lapela', 'Lapela / headset', 'Captação', 'mic', 0.35, 0.35, 0, { audio: 'input', mic: 'Lapela sem fio', stand: '—' }),
  S('di', 'Direct box (DI)', 'Captação', 'di', 0.3, 0.3, 0, { audio: 'input', mic: 'DI passivo', stand: '—' }),
  S('di_ativo', 'DI ativo', 'Captação', 'di', 0.3, 0.3, 0, { audio: 'input', mic: 'DI ativo', stand: '—', phantom: true }),
  S('di_estereo', 'DI estéreo', 'Captação', 'di', 0.35, 0.3, 0, { audio: 'input', mic: 'DI estéreo', stand: '—' }),

  S('musico', 'Músico / pessoa', 'Backline', 'person', 0.5, 0.5, 0),
  S('bateria', 'Bateria', 'Backline', 'drums', 2, 1.8, 0),
  S('amp_guitarra', 'Amplificador de guitarra', 'Backline', 'amp', 0.7, 0.4, 150),
  S('amp_baixo', 'Amplificador de baixo', 'Backline', 'amp', 0.7, 0.5, 500),
  S('teclado', 'Teclado', 'Backline', 'keys', 1.3, 0.4, 50),
  S('percussao', 'Percussão', 'Backline', 'percussion', 1.2, 1, 0),
  S('cabine_dj', 'Cabine de DJ', 'Backline', 'dj', 2, 0.8, 300),

  I('guitarra', 'Guitarra', 'Cordas', 'guitarra', 0.4, 1),
  I('baixo', 'Baixo', 'Cordas', 'baixo', 0.4, 1.1),
  I('violao', 'Violão', 'Cordas', 'violao', 0.4, 1),
  I('cavaquinho', 'Cavaquinho', 'Cordas', 'cavaquinho', 0.25, 0.6),
  I('violino', 'Violino', 'Cordas', 'violino', 0.25, 0.6),
  I('viola', 'Viola (de arco)', 'Cordas', 'viola', 0.3, 0.7),
  I('violoncelo', 'Violoncelo', 'Cordas', 'violoncelo', 0.5, 0.9),
  I('contrabaixo', 'Contrabaixo acústico', 'Cordas', 'contrabaixo', 0.6, 1.2),
  I('harpa', 'Harpa', 'Cordas', 'harpa', 1, 1),

  I('piano_cauda', 'Piano de cauda', 'Teclas', 'piano-cauda', 1.5, 2.2),
  I('piano_armario', 'Piano de armário', 'Teclas', 'piano-armario', 1.5, 0.6),
  I('acordeon', 'Acordeon (sanfona)', 'Teclas', 'acordeon', 0.5, 0.4),
  I('celesta', 'Celesta', 'Teclas', 'celesta', 1.1, 0.6),

  I('saxofone', 'Saxofone', 'Sopros', 'saxofone', 0.4, 0.7),
  I('trompete', 'Trompete', 'Sopros', 'trompete', 0.25, 0.5),
  I('trombone', 'Trombone', 'Sopros', 'trombone', 0.3, 1),
  I('flauta', 'Flauta', 'Sopros', 'flauta', 0.5, 0.5),
  I('clarinete', 'Clarinete', 'Sopros', 'clarinete', 0.2, 0.65),
  I('flautim', 'Flautim (piccolo)', 'Sopros', 'flautim', 0.35, 0.35),
  I('oboe', 'Oboé', 'Sopros', 'oboe', 0.2, 0.65),
  I('corne_ingles', 'Corne inglês', 'Sopros', 'corne-ingles', 0.2, 0.8),
  I('clarone', 'Clarone (clarinete baixo)', 'Sopros', 'clarone', 0.35, 1.2),
  I('fagote', 'Fagote', 'Sopros', 'fagote', 0.3, 1.3),
  I('contrafagote', 'Contrafagote', 'Sopros', 'contrafagote', 0.5, 1.5),
  I('trompa', 'Trompa', 'Sopros', 'trompa', 0.5, 0.5),
  I('tuba', 'Tuba', 'Sopros', 'tuba', 0.7, 0.9),

  I('cajon', 'Cajón', 'Percussão', 'cajon', 0.35, 0.5),
  I('pandeiro', 'Pandeiro', 'Percussão', 'pandeiro', 0.3, 0.3),
  I('surdo', 'Surdo', 'Percussão', 'surdo', 0.55, 0.55),
  I('zabumba', 'Zabumba', 'Percussão', 'surdo', 0.5, 0.5),
  I('triangulo', 'Triângulo', 'Percussão', 'triangulo', 0.25, 0.25),
  I('bateria_eletronica', 'Bateria eletrônica', 'Percussão', 'bateria-eletronica', 1.5, 1.2, 50),
  I('marimba', 'Marimba / xilofone', 'Percussão', 'marimba', 2, 0.9),
  I('timpanos', 'Tímpanos (jogo de 4)', 'Percussão', 'timpanos', 2.5, 1.5),
  I('bumbo_sinfonico', 'Bumbo sinfônico', 'Percussão', 'bumbo-sinfonico', 1, 0.9),
  I('pratos', 'Pratos a dois', 'Percussão', 'pratos', 0.6, 0.6),
  I('caixa_clara', 'Caixa clara', 'Percussão', 'caixa-clara', 0.6, 0.6),
  I('glockenspiel', 'Glockenspiel', 'Percussão', 'glockenspiel', 0.9, 0.4),
  I('vibrafone', 'Vibrafone', 'Percussão', 'vibrafone', 1.6, 0.9, 50),
  I('sinos_tubulares', 'Sinos tubulares', 'Percussão', 'sinos-tubulares', 1.5, 0.8),

  S('estante_partitura', 'Estante de partitura', 'Backline', 'box', 0.5, 0.35, 0, { icon: 'estante-partitura' }),
  S('cadeira', 'Cadeira de músico', 'Orquestra', 'chair', 0.5, 0.5, 0, { weightKg: 6 }),
  S('podio_regente', 'Pódio do regente', 'Orquestra', 'podium', 1, 1, 0, { weightKg: 40 }),

  S('mesa_foh', 'Console FOH', 'Mesas e sinal', 'console', 1.4, 0.8, 400),
  S('mesa_monitor', 'Console de monitor', 'Mesas e sinal', 'console', 1.2, 0.7, 400),
  S('stage_box', 'Stage box', 'Mesas e sinal', 'box', 0.5, 0.35, 60),
  S('sub_snake', 'Sub-snake', 'Mesas e sinal', 'box', 0.4, 0.25, 0),
  S('ponto_ac', 'Ponto de AC', 'Elétrica', 'power', 0.3, 0.3, 0),
];

const NOTES: CatalogItem[] = [
  { id: 'nota', name: 'Texto', layer: 'notas', category: 'Anotações', symbol: 'text', w: 1.5, h: 0.4, powerW: 0, weightKg: 0 },
];

export const CATALOG: CatalogItem[] = [...STRUCTURE, ...LIGHTING, ...AUDIO, ...NOTES];

const BY_ID = new Map(CATALOG.map((i) => [i.id, i]));

const UNKNOWN: CatalogItem = { id: '?', name: 'Item desconhecido', layer: 'notas', category: '', symbol: 'box', w: 0.4, h: 0.4, powerW: 0, weightKg: 0 };

export const catalogItem = (id: string): CatalogItem => BY_ID.get(id) ?? UNKNOWN;
