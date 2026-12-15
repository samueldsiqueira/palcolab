import { catalogItem } from '../catalog/items';
import { findOverlaps } from './patch';
import { channelsOf, nameOf, powerOf, weightOf } from './project';
import type { Project, StageObject } from './schema';
import { isBar, positionAlong } from './snap';

export interface CircuitLoad {
  circuit: string;
  powerW: number;
  amps: number;
  count: number;
}

export interface PowerSummary {
  totalW: number;
  totalAmps: number;
  lightW: number;
  soundW: number;
  otherW: number;
  circuits: CircuitLoad[];
}

export function powerSummary(p: Project): PowerSummary {
  const v = p.meta.voltage || 220;
  let lightW = 0;
  let soundW = 0;
  let otherW = 0;
  const circuits = new Map<string, CircuitLoad>();
  for (const o of p.objects) {
    const w = powerOf(o);
    if (o.layerId === 'luz') lightW += w;
    else if (o.layerId === 'som') soundW += w;
    else otherW += w;
    if (o.light && w > 0) {
      const key = o.light.circuit.trim() || 'Sem circuito';
      const c = circuits.get(key) ?? { circuit: key, powerW: 0, amps: 0, count: 0 };
      c.powerW += w;
      c.count += 1;
      c.amps = c.powerW / v;
      circuits.set(key, c);
    }
  }
  const totalW = lightW + soundW + otherW;
  return {
    totalW, totalAmps: totalW / v, lightW, soundW, otherW,
    circuits: [...circuits.values()].sort((a, b) => a.circuit.localeCompare(b.circuit, 'pt', { numeric: true })),
  };
}

export interface BarLoad {
  id: string;
  name: string;
  count: number;
  weightKg: number;
  maxLoadKg: number;
  over: boolean;
}

export const barName = (p: Project, bar: StageObject): string => {
  if (bar.label) return bar.label;
  const same = p.objects.filter((o) => o.catalogId === bar.catalogId);
  return `${nameOf(bar)} ${same.indexOf(bar) + 1}`;
};

export function barLoads(p: Project): BarLoad[] {
  return p.objects.filter(isBar).map((bar) => {
    const kids = p.objects.filter((o) => o.parentId === bar.id);
    const weightKg = kids.reduce((s, o) => s + weightOf(o), 0);
    const maxLoadKg = bar.maxLoadKg ?? 0;
    return { id: bar.id, name: barName(p, bar), count: kids.length, weightKg, maxLoadKg, over: maxLoadKg > 0 && weightKg > maxLoadKg };
  });
}

export interface EquipmentRow {
  catalogId: string;
  name: string;
  layer: string;
  qty: number;
  powerW: number;
  weightKg: number;
}

export function equipmentSummary(p: Project): EquipmentRow[] {
  const rows = new Map<string, EquipmentRow>();
  for (const o of p.objects) {
    const item = catalogItem(o.catalogId);
    if (item.symbol === 'text') continue;
    const r = rows.get(o.catalogId) ?? { catalogId: o.catalogId, name: item.name, layer: item.layer, qty: 0, powerW: 0, weightKg: 0 };
    r.qty += 1;
    r.powerW += powerOf(o);
    r.weightKg += weightOf(o);
    rows.set(o.catalogId, r);
  }
  return [...rows.values()].sort((a, b) => a.layer.localeCompare(b.layer) || a.name.localeCompare(b.name, 'pt'));
}

export interface PatchRow {
  id: string;
  channel: number | null;
  name: string;
  position: string;
  unit: number | null;
  purpose: string;
  color: string;
  gobo: string;
  mode: string;
  channels: number;
  universe: number;
  address: number;
  circuit: string;
  powerW: number;
}

// Tabela de patch: posição = vara/treliça onde o aparelho está; unidade = ordem ao longo dela.
export function patchRows(p: Project): PatchRow[] {
  const bars = new Map(p.objects.filter(isBar).map((b) => [b.id, b]));
  const unit = new Map<string, number>();
  for (const bar of bars.values()) {
    p.objects
      .filter((o) => o.parentId === bar.id)
      .sort((a, b) => positionAlong(bar, a) - positionAlong(bar, b))
      .forEach((o, i) => unit.set(o.id, i + 1));
  }
  return p.objects
    .filter((o) => o.light)
    .map((o) => {
      const item = catalogItem(o.catalogId);
      const bar = o.parentId ? bars.get(o.parentId) : undefined;
      const light = o.light!;
      return {
        id: o.id, channel: light.channel, name: item.name,
        position: bar ? barName(p, bar) : 'Chão / avulso', unit: unit.get(o.id) ?? null,
        purpose: light.purpose, color: light.color, gobo: light.gobo,
        mode: item.modes?.[light.mode]?.name ?? '—', channels: channelsOf(o),
        universe: light.universe, address: light.address, circuit: light.circuit, powerW: powerOf(o),
      };
    })
    .sort((a, b) => (a.channel ?? 1e9) - (b.channel ?? 1e9));
}

export function warnings(p: Project): string[] {
  const out: string[] = [];
  for (const b of barLoads(p)) if (b.over) out.push(`${b.name}: ${b.weightKg.toFixed(0)} kg acima do limite de ${b.maxLoadKg} kg.`);

  const dmx = p.objects.filter((o) => o.light && channelsOf(o) > 0);
  const overlaps = findOverlaps(dmx.map((o) => ({ id: o.id, universe: o.light!.universe, address: o.light!.address, channels: channelsOf(o) })));
  if (overlaps.length > 0) out.push(`${overlaps.length} sobreposição(ões) de endereço DMX. Rode o auto-patch.`);

  const seen = new Map<number, number>();
  for (const o of dmx) if (o.light!.channel != null) seen.set(o.light!.channel, (seen.get(o.light!.channel) ?? 0) + 1);
  const dupCh = [...seen].filter(([, n]) => n > 1).map(([c]) => c);
  if (dupCh.length > 0) out.push(`Canais de luz repetidos: ${dupCh.join(', ')}.`);

  const inputCh = new Map<number, number>();
  for (const i of p.inputs) inputCh.set(i.ch, (inputCh.get(i.ch) ?? 0) + 1);
  const dupIn = [...inputCh].filter(([, n]) => n > 1).map(([c]) => c);
  if (dupIn.length > 0) out.push(`Canais repetidos na input list: ${dupIn.join(', ')}.`);

  const orphan = p.inputs.filter((i) => !i.objectId).length;
  if (orphan > 0) out.push(`${orphan} linha(s) da input list sem posição no mapa de palco.`);

  const ids = new Set(p.inputs.map((i) => i.objectId));
  const unlisted = p.objects.filter((o) => catalogItem(o.catalogId).audio === 'input' && !ids.has(o.id)).length;
  if (unlisted > 0) out.push(`${unlisted} microfone(s)/DI no mapa sem linha na input list.`);

  return out;
}
