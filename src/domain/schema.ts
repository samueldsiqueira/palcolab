import { z } from 'zod';

// Unidade: metros. Origem: linha de centro × boca de cena.
// X cresce para a direita da planta; Y cresce em direção à plateia (fundo do palco = Y negativo).

export const SCHEMA_VERSION = 1;

export const LAYER_IDS = ['planta', 'palco', 'estrutura', 'luz', 'som', 'notas'] as const;
export const LayerIdSchema = z.enum(LAYER_IDS);

export const LayerSchema = z.object({
  id: LayerIdSchema,
  name: z.string(),
  visible: z.boolean(),
  locked: z.boolean(),
});

export const PointSchema = z.object({ x: z.number(), y: z.number() });

export const StageSchema = z.object({
  templateId: z.string(),
  params: z.record(z.string(), z.number()),
  // Usado só pelo palco livre.
  points: z.array(PointSchema).optional(),
});

export const LightDataSchema = z.object({
  channel: z.number().int().nullable(),
  purpose: z.string(),
  color: z.string(),
  gobo: z.string(),
  mode: z.number().int(),
  universe: z.number().int(),
  address: z.number().int(),
  circuit: z.string(),
});

export const ObjectSchema = z.object({
  id: z.string(),
  catalogId: z.string(),
  layerId: LayerIdSchema,
  x: z.number(),
  y: z.number(),
  rotation: z.number(),
  heightZ: z.number(),
  parentId: z.string().nullable(),
  // Composição: itens com o mesmo groupId são selecionados e movidos juntos.
  groupId: z.string().optional(),
  // Ordem na planta: maior fica por cima. Sem valor vale 0.
  z: z.number().int().optional(),
  label: z.string(),
  // Estrutura: comprimento em metros e carga máxima em kg.
  length: z.number().optional(),
  maxLoadKg: z.number().optional(),
  // Itens de tamanho variável (painel de LED, praticável): pegada na planta e altura vertical, em metros.
  w: z.number().optional(),
  h: z.number().optional(),
  tall: z.number().optional(),
  light: LightDataSchema.optional(),
  // Sobrescreve valores do catálogo quando o equipamento real difere.
  powerW: z.number().optional(),
  weightKg: z.number().optional(),
});

export const InputSchema = z.object({
  id: z.string(),
  ch: z.number().int(),
  source: z.string(),
  mic: z.string(),
  stand: z.string(),
  phantom: z.boolean(),
  notes: z.string(),
  objectId: z.string().nullable(),
});

export const MixSchema = z.object({
  id: z.string(),
  n: z.number().int(),
  name: z.string(),
  kind: z.string(),
  notes: z.string(),
  objectId: z.string().nullable(),
});

export const BackgroundSchema = z.object({
  id: z.string(),
  name: z.string(),
  dataUrl: z.string(),
  x: z.number(),
  y: z.number(),
  widthM: z.number(),
  aspect: z.number(), // altura / largura
  opacity: z.number(),
});

export const MetaSchema = z.object({
  name: z.string(),
  event: z.string(),
  venue: z.string(),
  date: z.string(),
  author: z.string(),
  voltage: z.number(),
});

export const ProjectSchema = z.object({
  version: z.literal(SCHEMA_VERSION),
  id: z.string(),
  meta: MetaSchema,
  stage: StageSchema,
  layers: z.array(LayerSchema),
  objects: z.array(ObjectSchema),
  inputs: z.array(InputSchema),
  mixes: z.array(MixSchema),
  backgrounds: z.array(BackgroundSchema),
});

export type LayerId = z.infer<typeof LayerIdSchema>;
export type Layer = z.infer<typeof LayerSchema>;
export type Point = z.infer<typeof PointSchema>;
export type Stage = z.infer<typeof StageSchema>;
export type LightData = z.infer<typeof LightDataSchema>;
export type StageObject = z.infer<typeof ObjectSchema>;
export type AudioInput = z.infer<typeof InputSchema>;
export type MonitorMix = z.infer<typeof MixSchema>;
export type Background = z.infer<typeof BackgroundSchema>;
export type Meta = z.infer<typeof MetaSchema>;
export type Project = z.infer<typeof ProjectSchema>;

export const DEFAULT_LAYERS: Layer[] = [
  { id: 'planta', name: 'Planta de fundo', visible: true, locked: true },
  { id: 'palco', name: 'Palco', visible: true, locked: true },
  { id: 'estrutura', name: 'Estrutura', visible: true, locked: false },
  { id: 'luz', name: 'Iluminação', visible: true, locked: false },
  { id: 'som', name: 'Som', visible: true, locked: false },
  { id: 'notas', name: 'Anotações', visible: true, locked: false },
];

export function uid(): string {
  return Math.random().toString(36).slice(2, 11);
}

export function parseProject(raw: unknown): Project {
  return ProjectSchema.parse(raw);
}
