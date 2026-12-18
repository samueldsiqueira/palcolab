import { LAYER_IDS, type StageObject } from './schema';
import { isBar } from './snap';

// Ordem de empilhamento na planta.
//
// Duas alturas: primeiro o que está no chão; por cima, as varas e treliças, cada uma seguida
// do que está pendurado nela (luz, line array), para a vara e os aparelhos ficarem juntos.
// Dentro de cada altura, `z` maior fica por cima (sem `z` vale 0); no mesmo `z` manda a camada
// (estrutura < luz < som < notas) e depois a ordem em que os itens foram criados.

export const zOf = (o: StageObject): number => o.z ?? 0;

const byLevel = (list: StageObject[]): StageObject[] =>
  [...list].sort((a, b) => zOf(a) - zOf(b) || LAYER_IDS.indexOf(a.layerId) - LAYER_IDS.indexOf(b.layerId));

export function drawOrder(objs: StageObject[]): StageObject[] {
  const bars = objs.filter(isBar);
  const barIds = new Set(bars.map((b) => b.id));
  const hung = new Map<string, StageObject[]>();
  const floor: StageObject[] = [];
  for (const o of objs) {
    if (barIds.has(o.id)) continue;
    if (o.parentId && barIds.has(o.parentId)) hung.set(o.parentId, [...(hung.get(o.parentId) ?? []), o]);
    else floor.push(o);
  }
  const out = byLevel(floor);
  for (const b of byLevel(bars)) out.push(b, ...byLevel(hung.get(b.id) ?? []));
  return out;
}

export type Arrange = 'front' | 'up' | 'down' | 'back';

// Novo `z` dos itens escolhidos. Frente/trás passam de todos os outros; subir/descer andam um nível.
export function arrangedZ(all: StageObject[], ids: Set<string>, mode: Arrange): Map<string, number> {
  const picked = all.filter((o) => ids.has(o.id));
  const others = all.filter((o) => !ids.has(o.id)).map(zOf);
  const out = new Map<string, number>();
  if (picked.length === 0) return out;
  const zs = picked.map(zOf);
  const lo = Math.min(...zs);
  const hi = Math.max(...zs);
  // Frente e trás mantêm a ordem relativa entre os escolhidos.
  const shift =
    mode === 'up' ? 1
    : mode === 'down' ? -1
    : mode === 'front' ? Math.max(0, ...others) + 1 - lo
    : Math.min(0, ...others) - 1 - hi;
  for (const o of picked) out.set(o.id, zOf(o) + shift);
  return out;
}
