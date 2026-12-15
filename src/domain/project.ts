import { catalogItem } from '../catalog/items';
import { defaultParams, stageTemplate } from '../catalog/stages';
import { autoPatch } from './patch';
import { DEFAULT_LAYERS, SCHEMA_VERSION, uid, type AudioInput, type MonitorMix, type Point, type Project, type StageObject } from './schema';

export function newProject(templateId: string, params?: Record<string, number>, name = 'Novo projeto'): Project {
  const t = stageTemplate(templateId);
  return {
    version: SCHEMA_VERSION,
    id: uid(),
    meta: { name, event: '', venue: '', date: '', author: '', voltage: 220 },
    stage: { templateId: t.id, params: { ...defaultParams(t), ...params } },
    layers: DEFAULT_LAYERS.map((l) => ({ ...l })),
    objects: [],
    inputs: [],
    mixes: [],
    backgrounds: [],
  };
}

export const nextChannel = (p: Project): number =>
  p.objects.reduce((max, o) => Math.max(max, o.light?.channel ?? 0), 0) + 1;

export const nextInputCh = (p: Project): number => p.inputs.reduce((max, i) => Math.max(max, i.ch), 0) + 1;
export const nextMixN = (p: Project): number => p.mixes.reduce((max, i) => Math.max(max, i.n), 0) + 1;

// Cria o objeto e, para itens de som, a linha correspondente na input list ou nos mixes.
export function addObject(p: Project, catalogId: string, at: Point, parentId: string | null = null): StageObject {
  const item = catalogItem(catalogId);
  const obj: StageObject = {
    id: uid(),
    catalogId,
    layerId: item.layer,
    x: at.x,
    y: at.y,
    rotation: 0,
    heightZ: 0,
    parentId,
    label: item.symbol === 'text' ? 'Texto' : '',
  };
  if (item.bar) {
    obj.length = item.bar.length;
    obj.maxLoadKg = item.bar.maxLoadKg;
  }
  if (item.tall) obj.tall = item.tall;
  if (item.layer === 'luz') {
    const hasDmx = (item.modes?.length ?? 0) > 0;
    obj.light = { channel: hasDmx ? nextChannel(p) : null, purpose: '', color: '', gobo: '', mode: 0, universe: 1, address: 1, circuit: '' };
  }
  p.objects.push(obj);
  if (item.audio === 'input') {
    const input: AudioInput = { id: uid(), ch: nextInputCh(p), source: item.name, mic: item.mic ?? '', stand: item.stand ?? '', phantom: !!item.phantom, notes: '', objectId: obj.id };
    p.inputs.push(input);
  } else if (item.audio === 'mix') {
    const mix: MonitorMix = { id: uid(), n: nextMixN(p), name: '', kind: item.mixKind ?? '', notes: '', objectId: obj.id };
    p.mixes.push(mix);
  }
  return obj;
}

export function removeObjects(p: Project, ids: string[]): void {
  const set = new Set(ids);
  p.objects = p.objects.filter((o) => !set.has(o.id));
  for (const o of p.objects) if (o.parentId && set.has(o.parentId)) o.parentId = null;
  p.inputs = p.inputs.filter((i) => !i.objectId || !set.has(i.objectId));
  p.mixes = p.mixes.filter((m) => !m.objectId || !set.has(m.objectId));
}

export const channelsOf = (o: StageObject): number => {
  const modes = catalogItem(o.catalogId).modes ?? [];
  return modes[o.light?.mode ?? 0]?.channels ?? 0;
};
// Pegada na planta: comprimento da vara ou tamanho próprio do objeto, senão o do catálogo.
export function sizeOf(o: StageObject): { w: number; h: number } {
  const item = catalogItem(o.catalogId);
  return { w: o.length ?? o.w ?? item.w, h: o.h ?? item.h };
}

// Área da face de um painel vertical (largura × altura), em m². Zero para os demais itens.
export function faceAreaOf(o: StageObject): number {
  const item = catalogItem(o.catalogId);
  return item.tall ? sizeOf(o).w * (o.tall ?? item.tall) : 0;
}

export function powerOf(o: StageObject): number {
  const item = catalogItem(o.catalogId);
  return o.powerW ?? (item.perM2 ? Math.round(item.perM2.powerW * faceAreaOf(o)) : item.powerW);
}

export function weightOf(o: StageObject): number {
  const item = catalogItem(o.catalogId);
  return o.weightKg ?? (item.perM2 ? Math.round(item.perM2.weightKg * faceAreaOf(o)) : item.weightKg);
}
export const nameOf = (o: StageObject): string => catalogItem(o.catalogId).name;

// Reendereça todos os aparelhos DMX na ordem dos canais.
export function applyAutoPatch(p: Project): void {
  const lights = p.objects
    .filter((o) => o.light && channelsOf(o) > 0)
    .sort((a, b) => (a.light!.channel ?? 1e9) - (b.light!.channel ?? 1e9));
  const result = autoPatch(lights.map((o) => ({ id: o.id, channels: channelsOf(o), universe: 1 })));
  const byId = new Map(result.map((r) => [r.id, r]));
  for (const o of lights) {
    const r = byId.get(o.id)!;
    o.light!.universe = r.universe;
    o.light!.address = r.address;
  }
}

// Rótulo curto mostrado no selo do objeto na planta.
export function badgeOf(p: Project, o: StageObject): string {
  if (o.light?.channel != null) return String(o.light.channel);
  const input = p.inputs.find((i) => i.objectId === o.id);
  if (input) return String(input.ch);
  const mix = p.mixes.find((m) => m.objectId === o.id);
  if (mix) return `M${mix.n}`;
  return '';
}
