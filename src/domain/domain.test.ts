import { describe, expect, it } from 'vitest';
import { STAGE_TEMPLATES, buildStage, defaultParams, stageBounds } from '../catalog/stages';
import { CATALOG } from '../catalog/items';
import { alignOffsets, rotatedBox } from './align';
import { fitCamera, screenToWorld, worldToScreen, zoomAt } from './geometry';
import { barLoads, patchRows, powerSummary, warnings } from './loads';
import { arrangedZ, drawOrder } from './order';
import { autoPatch, findOverlaps } from './patch';
import { addObject, faceAreaOf, newProject, powerOf, removeObjects, sizeOf, weightOf } from './project';
import { normalizeAngle, placeInSlot, repeatSlots, slotCount, type RepeatSpec } from './repeat';
import { addDefaultRig } from './rig';
import { parseProject } from './schema';
import { findBar, followBar, positionAlong, snapOnBar } from './snap';
import { TEMPLATES } from '../templates';

const close = (a: number, b: number) => expect(a).toBeCloseTo(b, 6);

describe('alinhar e distribuir', () => {
  const box = (minX: number, minY: number, w: number, h: number) => ({ minX, minY, maxX: minX + w, maxY: minY + h });
  const units = [
    { id: 'a', box: box(0, 0, 2, 1) },
    { id: 'b', box: box(5, 3, 1, 1) },
    { id: 'c', box: box(2, -2, 1, 3) },
  ];

  it('alinha bordas e centros pela caixa do conjunto', () => {
    const left = alignOffsets(units, 'left');
    close(left.get('b')!.x, -5);
    close(left.get('c')!.x, -2);
    expect(left.get('a')).toEqual({ x: 0, y: 0 });
    const bottom = alignOffsets(units, 'bottom');
    close(bottom.get('a')!.y, 3);
    close(bottom.get('c')!.y, 3);
    const cx = alignOffsets(units, 'centerX');
    close(cx.get('a')!.x, 2); // centro do conjunto em x = 3
    close(cx.get('b')!.x, -2.5);
  });

  it('distribui com vãos iguais e mantém as pontas', () => {
    const d = alignOffsets(units, 'spreadX'); // ordem por centro: a (1), c (2.5), b (5.5)
    expect(d.get('a')!.x).toBe(0);
    close(d.get('b')!.x, 0);
    // largura livre: 6 - (2 + 1 + 1) = 2 → vão de 1; c começa em 3
    close(d.get('c')!.x, 1);
  });

  it('não faz nada sem itens suficientes', () => {
    expect(alignOffsets(units.slice(0, 1), 'left').size).toBe(0);
    expect(alignOffsets(units.slice(0, 2), 'spreadY').size).toBe(0);
  });

  it('caixa de peça girada a 90° troca largura e profundidade', () => {
    const b = rotatedBox({ x: 1, y: 1 }, 4, 2, 90);
    close(b.minX, 0);
    close(b.maxX, 2);
    close(b.minY, -1);
    close(b.maxY, 3);
  });
});

describe('geometria', () => {
  it('converte metros para pixels e volta', () => {
    const cam = { x: 120, y: -40, ppm: 37.5 };
    const w = { x: 3.2, y: -7.1 };
    const back = screenToWorld(cam, worldToScreen(cam, w));
    close(back.x, w.x);
    close(back.y, w.y);
  });

  it('mantém o ponto sob o cursor ao dar zoom', () => {
    const cam = { x: 10, y: 20, ppm: 50 };
    const cursor = { x: 300, y: 200 };
    const before = screenToWorld(cam, cursor);
    const after = screenToWorld(zoomAt(cam, cursor, 1.3), cursor);
    close(after.x, before.x);
    close(after.y, before.y);
  });

  it('enquadra os limites na tela', () => {
    const cam = fitCamera({ minX: -5, minY: -8, maxX: 5, maxY: 2 }, 1000, 600, 50);
    close(cam.ppm, 50);
    close(worldToScreen(cam, { x: 0, y: -3 }).x, 500);
    close(worldToScreen(cam, { x: 0, y: -3 }).y, 300);
  });
});

describe('snap em vara', () => {
  const bar = { id: 'b', x: 0, y: -4, rotation: 0, length: 8 };

  it('projeta no eixo e limita às pontas', () => {
    expect(snapOnBar(bar, { x: 1.3, y: -3.7 })).toEqual({ x: 1.3, y: -4 });
    close(snapOnBar(bar, { x: 9, y: -4.2 }).x, 4);
  });

  it('funciona com vara rotacionada 90°', () => {
    const v = { ...bar, rotation: 90 };
    const s = snapOnBar(v, { x: 0.3, y: -2 });
    close(s.x, 0);
    close(s.y, -2);
  });

  it('encaixa no passo', () => {
    close(snapOnBar(bar, { x: 1.3, y: -4 }, 0.5).x, 1.5);
  });

  it('acha a vara mais próxima dentro da tolerância', () => {
    const other = { ...bar, id: 'c', y: -2 };
    expect(findBar([bar, other], { x: 0, y: -2.2 })?.id).toBe('c');
    expect(findBar([bar, other], { x: 0, y: 3 })).toBeNull();
  });

  it('filho acompanha translação e rotação da vara', () => {
    const moved = followBar(bar, { ...bar, x: 2, y: -6, rotation: 90 }, { x: 3, y: -4 });
    close(moved.x, 2);
    close(moved.y, -3);
    close(positionAlong(bar, { x: -4, y: -4 }), 0);
  });
});

describe('patch DMX', () => {
  it('endereça em sequência', () => {
    const r = autoPatch([{ id: 'a', channels: 7, universe: 1 }, { id: 'b', channels: 16, universe: 1 }, { id: 'c', channels: 1, universe: 1 }]);
    expect(r.map((x) => x.address)).toEqual([1, 8, 24]);
  });

  it('vira o universo ao passar de 512 sem sobrepor', () => {
    const items = Array.from({ length: 40 }, (_, i) => ({ id: `m${i}`, channels: 24, universe: 1 }));
    const r = autoPatch(items);
    expect(r[21]).toMatchObject({ universe: 2, address: 1 });
    expect(r.every((x) => x.address + 24 - 1 <= 512)).toBe(true);
    expect(findOverlaps(r.map((x) => ({ ...x, channels: 24 })))).toEqual([]);
  });

  it('detecta sobreposição', () => {
    const o = findOverlaps([{ id: 'a', universe: 1, address: 1, channels: 8 }, { id: 'b', universe: 1, address: 5, channels: 4 }, { id: 'c', universe: 2, address: 5, channels: 4 }]);
    expect(o).toEqual([['a', 'b']]);
  });
});

describe('projeto', () => {
  it('soma potência, peso e alerta vara sobrecarregada', () => {
    const p = newProject('italiano');
    const bar = addObject(p, 'vara', { x: 0, y: -4 });
    bar.maxLoadKg = 40;
    for (let i = 0; i < 3; i++) addObject(p, 'moving_spot', { x: i - 1, y: -4 }, bar.id);
    addObject(p, 'line_array', { x: -6, y: 0 });
    const power = powerSummary(p);
    expect(power.lightW).toBe(1800);
    expect(power.soundW).toBe(4000);
    close(power.totalAmps, 5800 / 220);
    const [load] = barLoads(p);
    expect(load).toMatchObject({ count: 3, weightKg: 66, over: true });
    expect(warnings(p).some((w) => w.includes('acima do limite'))).toBe(true);
  });

  it('painel de LED calcula potência e peso pela área da face', () => {
    const p = newProject('endstage');
    const led = addObject(p, 'telao', { x: 0, y: -5 });
    expect(sizeOf(led)).toEqual({ w: 4, h: 0.15 });
    expect(faceAreaOf(led)).toBe(10);
    expect([powerOf(led), weightOf(led)]).toEqual([3000, 300]);
    led.w = 8;
    led.tall = 4.5;
    expect(faceAreaOf(led)).toBe(36);
    expect([powerOf(led), weightOf(led)]).toEqual([10800, 1080]);
    expect(powerSummary(p).otherW).toBe(10800);
    led.powerW = 9000;
    expect(powerOf(led)).toBe(9000);
    const riser = addObject(p, 'praticavel_2x1', { x: 0, y: -2 });
    riser.w = 4;
    riser.h = 3;
    expect(sizeOf(riser)).toEqual({ w: 4, h: 3 });
    expect(() => parseProject(JSON.parse(JSON.stringify(p)))).not.toThrow();
  });

  it('numera canais e ordena unidades ao longo da vara', () => {
    const p = newProject('endstage');
    const bar = addObject(p, 'vara', { x: 0, y: -3 });
    const right = addObject(p, 'fresnel_1k', { x: 2, y: -3 }, bar.id);
    const left = addObject(p, 'par64', { x: -2, y: -3 }, bar.id);
    expect([right.light?.channel, left.light?.channel]).toEqual([1, 2]);
    const rows = patchRows(p);
    expect(rows.find((r) => r.id === left.id)?.unit).toBe(1);
    expect(rows.find((r) => r.id === right.id)?.unit).toBe(2);
  });

  it('mantém input list e mapa de palco em sincronia', () => {
    const p = newProject('endstage');
    const mic = addObject(p, 'mic_vocal', { x: 0, y: -1 });
    const wedge = addObject(p, 'monitor', { x: 0, y: -0.5 });
    expect(p.inputs).toHaveLength(1);
    expect(p.inputs[0]).toMatchObject({ ch: 1, objectId: mic.id });
    expect(p.mixes[0]).toMatchObject({ n: 1, objectId: wedge.id });
    expect(warnings(p)).toEqual([]);
    removeObjects(p, [mic.id]);
    expect(p.inputs).toHaveLength(0);
  });

  it('JSON vai e volta pelo schema', () => {
    const p = TEMPLATES[0].build();
    const back = parseProject(JSON.parse(JSON.stringify(p)));
    expect(back).toEqual(p);
    expect(() => parseProject({ ...p, version: 99 })).toThrow();
  });
});

describe('catálogos', () => {
  it('todo template de palco gera contorno com limites finitos', () => {
    for (const t of STAGE_TEMPLATES) {
      const shapes = buildStage({ templateId: t.id, params: defaultParams(t) });
      const b = stageBounds(shapes);
      expect(shapes.some((s) => s.kind === 'poly' && s.style === 'stage'), t.id).toBe(true);
      expect(Number.isFinite(b.maxX - b.minX) && b.maxX > b.minX, t.id).toBe(true);
    }
  });

  it('todo palco recebe varas padrão dentro da área desenhada', () => {
    for (const t of STAGE_TEMPLATES) {
      const p = newProject(t.id);
      const n = addDefaultRig(p);
      const b = stageBounds(buildStage(p.stage));
      expect(n, t.id).toBeGreaterThan(0);
      expect(p.objects, t.id).toHaveLength(n);
      for (const o of p.objects) {
        expect(o.length, t.id).toBeGreaterThanOrEqual(1);
        expect(o.label, t.id).not.toBe('');
        expect(o.x >= b.minX - 1.5 && o.x <= b.maxX + 1.5 && o.y >= b.minY - 1.5 && o.y <= b.maxY + 1.5, `${t.id}: ${o.label}`).toBe(true);
      }
    }
  });

  it('varas do italiano acompanham as medidas do palco', () => {
    const p = newProject('italiano', { width: 14, depth: 12, apron: 2, wings: 3, pit: 0 });
    addDefaultRig(p);
    const [foh, ...stage] = p.objects;
    expect(foh).toMatchObject({ label: 'Vara de frente (FOH)', y: 5, length: 16 });
    expect(stage).toHaveLength(6);
    expect(stage.at(-1)).toMatchObject({ label: 'Vara 6 (contra)', y: -11.4 });
    const hung = addObject(p, 'fresnel_1k', { x: 0, y: stage[0].y }, stage[0].id);
    expect(barLoads(p).find((l) => l.id === stage[0].id)?.weightKg).toBe(6);
    expect(hung.parentId).toBe(stage[0].id);
  });

  it('ids do catálogo são únicos', () => {
    expect(new Set(CATALOG.map((i) => i.id)).size).toBe(CATALOG.length);
  });

  it('templates de projeto são válidos e sem avisos', () => {
    for (const t of TEMPLATES) {
      const p = t.build();
      expect(() => parseProject(p), t.id).not.toThrow();
      expect(warnings(p), t.id).toEqual([]);
    }
  });
});

describe('ordem na planta', () => {
  const mk = () => {
    const p = newProject('endstage', { width: 8, depth: 6 }, 't');
    const riser = addObject(p, 'praticavel_2x1', { x: 0, y: -2 });
    const mic = addObject(p, 'mic_vocal', { x: 0, y: -2 });
    const note = addObject(p, 'nota', { x: 0, y: -2 });
    return { p, riser, mic, note };
  };

  it('sem nível usa a camada; nível maior passa por cima', () => {
    const { p, riser, mic, note } = mk();
    expect(drawOrder(p.objects).map((o) => o.id)).toEqual([riser.id, mic.id, note.id]);
    riser.z = 1;
    expect(drawOrder(p.objects).map((o) => o.id)).toEqual([mic.id, note.id, riser.id]);
  });

  it('vara fica acima do chão, com o que está pendurado nela logo em seguida', () => {
    const { p, riser, mic } = mk();
    const vara = addObject(p, 'vara', { x: 0, y: -2 });
    vara.length = 6;
    const spot = addObject(p, 'par_led', { x: 1, y: -2 }, vara.id);
    const pa = addObject(p, 'line_array', { x: -1, y: -2 }, vara.id);
    const vara2 = addObject(p, 'vara', { x: 0, y: -4 });
    vara2.length = 6;
    mic.z = 9;
    const ids = drawOrder(p.objects).map((o) => o.id);
    // Chão (mesmo com nível alto) embaixo; cada vara seguida dos seus aparelhos.
    expect(ids.indexOf(mic.id)).toBeLessThan(ids.indexOf(vara.id));
    expect(ids.indexOf(riser.id)).toBeLessThan(ids.indexOf(vara.id));
    expect(ids.slice(ids.indexOf(vara.id), ids.indexOf(vara.id) + 3)).toEqual([vara.id, spot.id, pa.id]);
    expect(ids.at(-1)).toBe(vara2.id);
    vara.z = 1;
    expect(drawOrder(p.objects).map((o) => o.id).slice(-3)).toEqual([vara.id, spot.id, pa.id]);
  });

  it('line array pendura em vara', () => {
    expect(CATALOG.find((i) => i.id === 'line_array')!.hang).toBe(true);
  });

  it('frente e trás passam de todos; subir e descer andam um nível', () => {
    const { p, riser, mic, note } = mk();
    note.z = 3;
    expect(arrangedZ(p.objects, new Set([mic.id]), 'front').get(mic.id)).toBe(4);
    expect(arrangedZ(p.objects, new Set([note.id]), 'back').get(note.id)).toBe(-1);
    expect(arrangedZ(p.objects, new Set([riser.id]), 'up').get(riser.id)).toBe(1);
    expect(arrangedZ(p.objects, new Set([riser.id]), 'down').get(riser.id)).toBe(-1);
    // Vários juntos mantêm a ordem entre si.
    mic.z = 1;
    const m = arrangedZ(p.objects, new Set([riser.id, mic.id]), 'front');
    expect(m.get(riser.id)).toBe(4);
    expect(m.get(mic.id)).toBe(5);
  });

  it('nível sobrevive ao JSON', () => {
    const { p, mic } = mk();
    mic.z = -2;
    expect(parseProject(JSON.parse(JSON.stringify(p))).objects.find((o) => o.id === mic.id)!.z).toBe(-2);
  });
});

describe('repetir', () => {
  const base: RepeatSpec = { perRow: 4, rows: 2, shape: 'linha', spacing: 1, rowGap: 1.5, radius: 3, dir: 1 };

  it('fileira reta começa no original e vai para o fundo', () => {
    const slots = repeatSlots({ x: 2, y: -1 }, base);
    expect(slots).toHaveLength(slotCount(base));
    expect(slots[0]).toEqual({ x: 2, y: -1, angle: 0 });
    expect(slots[3]).toEqual({ x: 5, y: -1, angle: 0 });
    expect(slots[4]).toEqual({ x: 2, y: -2.5, angle: 0 });
    expect(repeatSlots({ x: 0, y: 0 }, { ...base, dir: -1 })[1].x).toBe(-1);
  });

  it('arco mantém a distância ao regente e gira de frente para ele', () => {
    const s: RepeatSpec = { ...base, shape: 'arco' };
    const origin = { x: 0, y: -3 };
    const center = { x: 0, y: 0 };
    const slots = repeatSlots(origin, s);
    close(slots[0].x, 0);
    close(slots[0].y, -3);
    close(slots[0].angle, 0);
    for (const [k, R] of [[1, 3], [5, 4.5]] as const) {
      close(Math.hypot(slots[k].x - center.x, slots[k].y - center.y), R);
      // Frente do item (para a plateia, +Y) girada pelo ângulo aponta para o centro.
      const front = placeInSlot({ x: 0, y: 1 }, { ...slots[k], x: 0, y: 0 });
      const toCenter = { x: (center.x - slots[k].x) / R, y: (center.y - slots[k].y) / R };
      close(front.x, toCenter.x);
      close(front.y, toCenter.y);
    }
    // Espaçamento medido no arco.
    close(slots[1].angle, (1 / 3) * (180 / Math.PI));
    expect(slots[1].x).toBeGreaterThan(0);
  });

  it('peças do conjunto giram junto com a vaga', () => {
    const p = placeInSlot({ x: 0, y: -0.5 }, { x: 1, y: 1, angle: 90 });
    close(p.x, 1.5);
    close(p.y, 1);
    close(normalizeAngle(190), -170);
  });
});
