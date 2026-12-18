import { produce } from 'immer';
import { create } from 'zustand';
import { catalogItem } from '../catalog/items';
import type { Camera } from '../domain/geometry';
import { addObject, applyAutoPatch, newProject, nextInputCh, nextMixN, removeObjects, sizeOf } from '../domain/project';
import { alignOffsets, minUnits, rotatedBox, unionBox, type AlignMode } from '../domain/align';
import { arrangedZ, type Arrange } from '../domain/order';
import { REPEAT_MAX, normalizeAngle, placeInSlot, repeatSlots, slotCount, type RepeatSpec } from '../domain/repeat';
import { uid, type LayerId, type Point, type Project, type StageObject } from '../domain/schema';
import { findBar, followBar, isBar, snapOnBar, type Bar } from '../domain/snap';

export type Tool = 'select' | 'pan' | 'measure' | 'calibrate' | 'polygon' | 'erase' | 'text';

const HISTORY_LIMIT = 100;

interface EditorState {
  project: Project;
  past: Project[];
  future: Project[];
  selection: string[];
  tool: Tool;
  camera: Camera;
  // Quando definido, o canvas ignora a visibilidade das camadas (usado na exportação).
  exportLayers: LayerId[] | null;
  gridSnap: number;
  // Seleção múltipla por toque: cada toque em um item entra ou sai da seleção (equivale ao Shift).
  multi: boolean;
  setMulti: (multi: boolean) => void;

  load: (p: Project) => void;
  commit: (fn: (draft: Project) => void) => void;
  checkpoint: () => void;
  apply: (fn: (draft: Project) => void) => void;
  undo: () => void;
  redo: () => void;
  select: (ids: string[]) => void;
  toggleSelect: (id: string) => void;
  setTool: (tool: Tool) => void;
  setCamera: (camera: Camera) => void;
  setExportLayers: (layers: LayerId[] | null) => void;
  setGridSnap: (step: number) => void;
}

export const useEditor = create<EditorState>()((set, get) => ({
  project: newProject('italiano'),
  past: [],
  future: [],
  selection: [],
  tool: 'select',
  camera: { x: 400, y: 400, ppm: 40 },
  exportLayers: null,
  gridSnap: 0.1,
  multi: false,
  setMulti: (multi) => set({ multi }),

  load: (p) => set({ project: p, past: [], future: [], selection: [], tool: 'select' }),
  commit: (fn) => {
    const { project, past } = get();
    const next = produce(project, fn);
    if (next !== project) set({ project: next, past: [...past, project].slice(-HISTORY_LIMIT), future: [] });
  },
  checkpoint: () => {
    const { project, past } = get();
    if (past[past.length - 1] !== project) set({ past: [...past, project].slice(-HISTORY_LIMIT), future: [] });
  },
  apply: (fn) => set({ project: produce(get().project, fn) }),
  undo: () => {
    const { project, past, future } = get();
    if (past.length === 0) return;
    set({ project: past[past.length - 1], past: past.slice(0, -1), future: [project, ...future], selection: [] });
  },
  redo: () => {
    const { project, past, future } = get();
    if (future.length === 0) return;
    set({ project: future[0], past: [...past, project], future: future.slice(1), selection: [] });
  },
  select: (ids) => set({ selection: ids }),
  toggleSelect: (id) => {
    const s = get().selection;
    set({ selection: s.includes(id) ? s.filter((x) => x !== id) : [...s, id] });
  },
  setTool: (tool) => set({ tool }),
  setCamera: (camera) => set({ camera }),
  setExportLayers: (exportLayers) => set({ exportLayers }),
  setGridSnap: (gridSnap) => set({ gridSnap }),
}));

const st = () => useEditor.getState();

// Só em desenvolvimento: acesso ao store pelo console para depurar.
if (import.meta.env.DEV && typeof window !== 'undefined') (window as unknown as { __editor: typeof useEditor }).__editor = useEditor;

const asBar = (o: StageObject): Bar => ({ id: o.id, x: o.x, y: o.y, rotation: o.rotation, length: o.length ?? 0 });
const barsOf = (p: Project, exclude: Set<string>): Bar[] => p.objects.filter((o) => isBar(o) && !exclude.has(o.id)).map(asBar);
const canHang = (o: StageObject) => !!catalogItem(o.catalogId).hang;
const roundTo = (v: number, step: number) => (step > 0 ? Math.round(v / step) * step : v);

// Prende o aparelho à vara mais próxima, ou solta se estiver longe de todas.
function settle(p: Project, o: StageObject, exclude: Set<string>): void {
  if (!canHang(o)) return;
  const bar = findBar(barsOf(p, exclude), o);
  if (bar) {
    const s = snapOnBar(bar, o);
    o.x = s.x;
    o.y = s.y;
    o.parentId = bar.id;
  } else o.parentId = null;
}

export function dropItem(catalogId: string, at: Point): void {
  let id = '';
  st().commit((p) => {
    const step = st().gridSnap;
    const o = addObject(p, catalogId, { x: roundTo(at.x, step), y: roundTo(at.y, step) });
    settle(p, o, new Set());
    id = o.id;
  });
  if (id) st().select([id]);
}

// Translada objetos; varas levam junto os aparelhos presos nelas.
function translate(p: Project, ids: string[], dx: number, dy: number): void {
  const set = new Set(ids);
  for (const o of p.objects) {
    if (set.has(o.id) || (o.parentId && set.has(o.parentId))) {
      o.x += dx;
      o.y += dy;
    }
  }
}

export const dragBy = (ids: string[], dx: number, dy: number) => st().apply((p) => translate(p, ids, dx, dy));

export function dragEnd(ids: string[]): void {
  st().apply((p) => {
    const set = new Set(ids);
    const step = st().gridSnap;
    for (const o of p.objects) {
      if (!set.has(o.id)) continue;
      const before = { x: o.x, y: o.y };
      o.x = roundTo(o.x, step);
      o.y = roundTo(o.y, step);
      if (isBar(o)) translate(p, p.objects.filter((k) => k.parentId === o.id && !set.has(k.id)).map((k) => k.id), o.x - before.x, o.y - before.y);
      else settle(p, o, set);
    }
  });
}

export function nudge(dx: number, dy: number): void {
  const ids = st().selection;
  if (ids.length === 0) return;
  st().commit((p) => translate(p, ids, dx, dy));
  dragEnd(ids);
}

export function rotateObject(id: string, rotation: number, history = true): void {
  const fn = (p: Project) => {
    const o = p.objects.find((x) => x.id === id);
    if (!o) return;
    const before = asBar(o);
    o.rotation = ((((rotation + 180) % 360) + 360) % 360) - 180;
    if (isBar(o)) for (const k of p.objects) if (k.parentId === id) Object.assign(k, followBar(before, asBar(o), k));
  };
  if (history) st().commit(fn);
  else st().apply(fn);
}

export const canResize = (o: StageObject): boolean => isBar(o) || !!catalogItem(o.catalogId).resize;

// Arraste da alça na planta: muda tamanho e centro, sem histórico (o checkpoint vem antes).
// Varas mudam o comprimento; painéis e praticáveis mudam largura e, se permitido, profundidade.
export function resizeObject(id: string, w: number, h: number, x: number, y: number): void {
  st().apply((p) => {
    const o = p.objects.find((k) => k.id === id);
    if (!o) return;
    const item = catalogItem(o.catalogId);
    const r = (v: number) => Math.max(0.1, Math.round(v * 100) / 100);
    if (isBar(o)) o.length = Math.max(0.5, r(w));
    else if (item.resize) {
      o.w = r(w);
      if (item.resize === 'wh') o.h = r(h);
    } else return;
    o.x = x;
    o.y = y;
  });
}

// Fim do arraste: encaixa no módulo do item (ex.: gabinete de LED de 0,5 m) e
// devolve para a vara os aparelhos que ficaram fora dela.
export function finishResize(id: string): void {
  st().apply((p) => {
    const o = p.objects.find((k) => k.id === id);
    if (!o) return;
    const step = catalogItem(o.catalogId).step ?? 0;
    if (step > 0) {
      if (o.w !== undefined) o.w = Math.max(step, Math.round(o.w / step) * step);
      if (o.h !== undefined) o.h = Math.max(step, Math.round(o.h / step) * step);
    }
    if (isBar(o)) for (const k of p.objects) if (k.parentId === id) Object.assign(k, snapOnBar(asBar(o), k));
  });
}

// Gira a seleção em volta do próprio centro, como uma peça só. Graus positivos: horário na planta.
// Aparelhos pendurados acompanham a vara girada; os soltos giram com o resto.
export function rotateSelection(deg: number): void {
  const ids = st().selection;
  if (ids.length === 0 || deg === 0) return;
  st().commit((p) => {
    const set = new Set(ids);
    // Peça presa a uma vara que também gira vai junto com a vara, não por conta própria.
    const objs = p.objects.filter((o) => set.has(o.id) && !(o.parentId && set.has(o.parentId)));
    if (objs.length === 0) return;
    const pivot = { x: objs.reduce((s, o) => s + o.x, 0) / objs.length, y: objs.reduce((s, o) => s + o.y, 0) / objs.length };
    for (const o of objs) {
      const before = asBar(o);
      Object.assign(o, placeInSlot({ x: o.x - pivot.x, y: o.y - pivot.y }, { ...pivot, angle: deg }));
      o.rotation = normalizeAngle(o.rotation + deg);
      if (isBar(o)) for (const k of p.objects) if (k.parentId === o.id) Object.assign(k, followBar(before, asBar(o), k));
    }
  });
}

// Alça de giro com vários itens: o Transformer move e gira cada nó em volta do centro do conjunto;
// aqui só se grava a pose que ele calculou (sem histórico: o checkpoint vem no início do gesto).
export function poseObject(id: string, x: number, y: number, rotation: number): void {
  st().apply((p) => {
    const o = p.objects.find((k) => k.id === id);
    if (!o) return;
    const before = asBar(o);
    o.x = x;
    o.y = y;
    o.rotation = normalizeAngle(rotation);
    if (isBar(o)) for (const k of p.objects) if (k.parentId === id) Object.assign(k, followBar(before, asBar(o), k));
  });
}

export function updateObject(id: string, patch: Partial<StageObject>): void {
  st().commit((p) => {
    const o = p.objects.find((x) => x.id === id);
    if (!o) return;
    const before = asBar(o);
    Object.assign(o, patch);
    if (isBar(o) && (patch.length !== undefined || patch.x !== undefined || patch.y !== undefined)) {
      for (const k of p.objects) {
        if (k.parentId !== id) continue;
        Object.assign(k, followBar(before, asBar(o), k));
        Object.assign(k, snapOnBar(asBar(o), k));
      }
    }
  });
}

export function updateLight(ids: string[], patch: Partial<NonNullable<StageObject['light']>>): void {
  st().commit((p) => {
    for (const o of p.objects) if (ids.includes(o.id) && o.light) Object.assign(o.light, patch);
  });
}

// Frente / trás na planta para a seleção inteira, num passo de desfazer.
export function arrangeSelection(mode: Arrange): void {
  const ids = st().selection;
  if (ids.length === 0) return;
  st().commit((p) => {
    const next = arrangedZ(p.objects, new Set(ids), mode);
    for (const o of p.objects) {
      const z = next.get(o.id);
      if (z === undefined) continue;
      if (z === 0) delete o.z;
      else o.z = z;
    }
  });
}

// Solta da vara os aparelhos escolhidos; ficam no chão, no mesmo lugar.
export function unhangSelection(): void {
  const ids = new Set(st().selection);
  st().commit((p) => { for (const o of p.objects) if (ids.has(o.id) && o.parentId) o.parentId = null; });
}

// Tudo o que está em camada visível e livre.
export function selectAll(): void {
  const { project } = st();
  const off = new Set(project.layers.filter((l) => l.locked || !l.visible).map((l) => l.id));
  st().select(project.objects.filter((o) => !off.has(o.layerId)).map((o) => o.id));
}

export function deleteSelection(): void {
  const ids = st().selection;
  if (ids.length === 0) return;
  st().commit((p) => removeObjects(p, ids));
  st().select([]);
}

// Borracha: cada gesto (do toque/clique até soltar) vira um passo de desfazer só.
// O checkpoint sai no primeiro item apagado, para um gesto no vazio não criar passo.
let erasedInGesture = false;
export function eraseBegin(): void {
  erasedInGesture = false;
}

export function eraseObject(id: string): void {
  const { project, selection } = st();
  const o = project.objects.find((x) => x.id === id);
  if (!o) return;
  const layer = project.layers.find((l) => l.id === o.layerId);
  if (layer && (layer.locked || !layer.visible)) return;
  if (!erasedInGesture) { st().checkpoint(); erasedInGesture = true; }
  st().apply((p) => removeObjects(p, [id]));
  if (selection.includes(id)) st().select(selection.filter((x) => x !== id));
}

// Ferramenta Texto: põe uma anotação no ponto, já com o texto digitado.
export function placeText(at: Point, text: string): void {
  const value = text.trim();
  if (!value) return;
  let id = '';
  st().commit((p) => {
    const step = st().gridSnap;
    const o = addObject(p, 'nota', { x: roundTo(at.x, step), y: roundTo(at.y, step) });
    o.label = value;
    id = o.id;
  });
  if (id) st().select([id]);
}

// Unidades da seleção para alinhar: composição inteira ou peça solta.
// Aparelho preso a uma vara que também está na seleção acompanha a vara e não conta.
function alignUnits(p: Project, ids: string[]): { id: string; members: string[]; box: ReturnType<typeof unionBox> }[] {
  const set = new Set(ids);
  const units = new Map<string, StageObject[]>();
  for (const o of p.objects) {
    if (!set.has(o.id) || (o.parentId && set.has(o.parentId))) continue;
    const key = o.groupId ? `g:${o.groupId}` : o.id;
    units.set(key, [...(units.get(key) ?? []), o]);
  }
  return [...units].map(([id, objs]) => ({
    id,
    members: objs.map((o) => o.id),
    box: unionBox(objs.map((o) => { const s = sizeOf(o); return rotatedBox(o, s.w, s.h, o.rotation); })),
  }));
}

export const alignableCount = (p: Project, ids: string[]): number => alignUnits(p, ids).length;

export function alignSelection(mode: AlignMode): void {
  const ids = st().selection;
  const units = alignUnits(st().project, ids);
  if (units.length < minUnits(mode)) return;
  const offsets = alignOffsets(units, mode);
  st().commit((p) => {
    const moved = new Set<string>();
    for (const u of units) {
      const d = offsets.get(u.id);
      if (!d || (Math.abs(d.x) < 1e-9 && Math.abs(d.y) < 1e-9)) continue;
      translate(p, u.members, d.x, d.y);
      u.members.forEach((m) => moved.add(m));
    }
    // Aparelho alinhado sozinho volta para a vara mais próxima (ou se solta dela).
    for (const o of p.objects) if (moved.has(o.id) && !isBar(o)) settle(p, o, moved);
  });
}

let clipboard: StageObject[] = [];

export function copySelection(): void {
  const { project, selection } = st();
  const set = new Set(selection);
  // Copiar uma vara leva os aparelhos presos nela.
  clipboard = project.objects.filter((o) => set.has(o.id) || (o.parentId && set.has(o.parentId)));
}

// Cópia de um objeto em outra posição: novo id, novo canal de luz e nova linha de input/mix.
function cloneObject(p: Project, src: StageObject, at: Point): StageObject {
  const o = addObject(p, src.catalogId, at);
  const light = o.light && src.light ? { ...src.light, channel: o.light.channel } : o.light;
  Object.assign(o, { rotation: src.rotation, heightZ: src.heightZ, z: src.z, label: src.label, length: src.length, maxLoadKg: src.maxLoadKg, w: src.w, h: src.h, tall: src.tall, powerW: src.powerW, weightKg: src.weightKg, light });
  return o;
}

export const hasClipboard = (): boolean => clipboard.length > 0;

export function paste(offset = 0.5): void {
  pasteBy(offset, offset);
}

// Cola com o centro do que foi copiado no ponto dado (menu do botão direito no vazio).
export function pasteAt(at: Point): void {
  if (clipboard.length === 0) return;
  const cx = clipboard.reduce((s, o) => s + o.x, 0) / clipboard.length;
  const cy = clipboard.reduce((s, o) => s + o.y, 0) / clipboard.length;
  pasteBy(at.x - cx, at.y - cy);
}

function pasteBy(dx: number, dy: number): void {
  if (clipboard.length === 0) return;
  const ids: string[] = [];
  st().commit((p) => {
    const map = new Map<string, string>();
    // A cópia de uma composição vira outra composição, independente da original.
    const groups = new Map<string, string>();
    const sorted = [...clipboard].sort((a, b) => Number(!isBar(a)) - Number(!isBar(b)));
    for (const src of sorted) {
      const o = cloneObject(p, src, { x: src.x + dx, y: src.y + dy });
      map.set(src.id, o.id);
      o.parentId = src.parentId ? (map.get(src.parentId) ?? src.parentId) : null;
      if (src.groupId) {
        if (!groups.has(src.groupId)) groups.set(src.groupId, uid());
        o.groupId = groups.get(src.groupId);
      }
      ids.push(o.id);
    }
  });
  st().select(ids);
}

// Varas e aparelhos pendurados ficam de fora: a posição deles depende da vara.
export const canRepeat = (objs: StageObject[]): boolean => objs.length > 0 && objs.every((o) => !isBar(o) && !o.parentId);

// A peça que leva o número: a peça de maior área do conjunto (em geral o músico ou o instrumento).
function labelTarget(objs: StageObject[]): StageObject {
  const area = (o: StageObject) => { const s = sizeOf(o); return s.w * s.h; };
  return objs.reduce((best, o) => (area(o) > area(best) ? o : best));
}

// Repete a seleção nas vagas calculadas; o original fica na primeira vaga.
// Com prefixo, numera as vagas: "Vl I 1", "Vl I 2"…
export function repeatSelection(spec: RepeatSpec, prefix: string): void {
  const { project, selection } = st();
  const objs = project.objects.filter((o) => selection.includes(o.id));
  if (!canRepeat(objs)) return;
  const n = slotCount(spec);
  if (n < 2 || n * objs.length > REPEAT_MAX) return;
  const origin = { x: objs.reduce((s, o) => s + o.x, 0) / objs.length, y: objs.reduce((s, o) => s + o.y, 0) / objs.length };
  const slots = repeatSlots(origin, spec);
  const target = labelTarget(objs).id;
  const name = prefix.trim();
  const ids = objs.map((o) => o.id);
  const group = uid();
  st().commit((p) => {
    for (const o of p.objects) if (ids.includes(o.id)) o.groupId = group;
    if (name) {
      const t = p.objects.find((o) => o.id === target);
      if (t) t.label = `${name} 1`;
    }
    slots.slice(1).forEach((slot, k) => {
      for (const src of objs) {
        const at = placeInSlot({ x: src.x - origin.x, y: src.y - origin.y }, slot);
        const o = cloneObject(p, src, at);
        o.rotation = normalizeAngle(src.rotation + slot.angle);
        o.groupId = group;
        if (name && src.id === target) o.label = `${name} ${k + 2}`;
        ids.push(o.id);
      }
    });
  });
  st().select(ids);
}

// Seleção com as composições completas: quem pega uma peça pega o grupo inteiro.
export function withGroups(p: Project, ids: string[]): string[] {
  const groups = new Set(p.objects.filter((o) => ids.includes(o.id) && o.groupId).map((o) => o.groupId));
  if (groups.size === 0) return ids;
  const out = new Set(ids);
  for (const o of p.objects) if (o.groupId && groups.has(o.groupId)) out.add(o.id);
  return [...out];
}

export const groupIdsOf = (p: Project, ids: string[]): Set<string> =>
  new Set(p.objects.filter((o) => ids.includes(o.id) && o.groupId).map((o) => o.groupId!));

// Clique em um item: sem modificador pega a composição; Alt pega só a peça; Shift soma ou tira.
export function pickObject(id: string, mode: 'replace' | 'toggle' | 'single'): void {
  const { project, selection } = st();
  if (mode === 'single') { st().select([id]); return; }
  const unit = withGroups(project, [id]);
  if (mode === 'toggle') {
    st().select(selection.includes(id) ? selection.filter((x) => !unit.includes(x)) : [...new Set([...selection, ...unit])]);
  } else if (!selection.includes(id)) st().select(unit);
}

// Junta a seleção numa composição; itens que estavam em outra composição saem dela.
export function groupSelection(): void {
  const ids = st().selection;
  if (ids.length < 2) return;
  const group = uid();
  st().commit((p) => { for (const o of p.objects) if (ids.includes(o.id)) o.groupId = group; });
}

export function ungroupSelection(): void {
  const ids = st().selection;
  st().commit((p) => { for (const o of p.objects) if (ids.includes(o.id)) delete o.groupId; });
}

export const runAutoPatch =() => st().commit(applyAutoPatch);

// Renumera canais de luz: por vara (de cima para baixo na planta) e da esquerda para a direita.
export function renumberChannels(): void {
  st().commit((p) => {
    const bars = new Map(p.objects.filter(isBar).map((b) => [b.id, b]));
    const key = (o: StageObject) => {
      const b = o.parentId ? bars.get(o.parentId) : undefined;
      return [b ? b.y : o.y, b ? 0 : 1, o.x] as const;
    };
    const lights = p.objects.filter((o) => o.light && o.light.channel != null);
    lights.sort((a, b) => { const ka = key(a); const kb = key(b); return kb[0] - ka[0] || ka[1] - kb[1] || ka[2] - kb[2]; });
    lights.forEach((o, i) => { o.light!.channel = i + 1; });
  });
}

export function setLayer(id: LayerId, patch: { visible?: boolean; locked?: boolean }): void {
  st().commit((p) => {
    const l = p.layers.find((x) => x.id === id);
    if (l) Object.assign(l, patch);
  });
  if (patch.locked || patch.visible === false) {
    const { project, selection } = st();
    st().select(selection.filter((sid) => project.objects.find((o) => o.id === sid)?.layerId !== id));
  }
}

export function addInput(): void {
  st().commit((p) => { p.inputs.push({ id: uid(), ch: nextInputCh(p), source: '', mic: '', stand: '', phantom: false, notes: '', objectId: null }); });
}
export function addMix(): void {
  st().commit((p) => { p.mixes.push({ id: uid(), n: nextMixN(p), name: '', kind: 'Monitor de chão', notes: '', objectId: null }); });
}
export function removeInput(id: string): void {
  st().commit((p) => { p.inputs = p.inputs.filter((i) => i.id !== id); });
}
export function removeMix(id: string): void {
  st().commit((p) => { p.mixes = p.mixes.filter((i) => i.id !== id); });
}
