import type Konva from 'konva';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Circle, Group, Image as KImage, Layer, Line, Rect, Shape, Stage, Text, Transformer } from 'react-konva';
import { catalogItem } from '../catalog/items';
import { buildStage, stageBounds, type ShapeStyle, type StageShape } from '../catalog/stages';
import type { CatalogItem } from '../catalog/types';
import { boundsOf, distance, fitCamera, screenToWorld, zoomAt, type Bounds } from '../domain/geometry';
import { badgeOf, sizeOf } from '../domain/project';
import { drawOrder } from '../domain/order';
import { type Background, type LayerId, type Point, type Project, type StageObject } from '../domain/schema';
import { canResize, dragBy, dragEnd, dropItem, eraseBegin, eraseObject, finishResize, pickObject, placeText, poseObject, resizeObject, rotateObject, useEditor, withGroups } from '../store/editor';
import ContextMenu, { type MenuAt } from './ContextMenu';
import { drawItem, onIconLoad } from './symbols';

export const DRAG_MIME = 'application/x-palcolab-item';

const api: { stage: Konva.Stage | null; w: number; h: number } = { stage: null, w: 800, h: 600 };

// Telas de toque: área de clique e alças maiores.
export const COARSE = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
const HIT_PX = COARSE ? 30 : 14;
// Ícone nunca fica menor que isto na tela, mesmo com a planta inteira à vista.
const MIN_ICON_PX = 18;

// Navegadores disparam eventos de mouse simulados logo após um toque; este relógio serve para ignorá-los.
let touchedAt = 0;
const afterTouch = () => Date.now() - touchedAt < 700;

// Id do item sob o ponteiro: o grupo com id que contém a forma clicada.
function objIdOf(node: Konva.Node | null): string | null {
  let n: Konva.Node | null = node;
  while (n && n.getClassName() !== 'Stage') {
    if (n.getClassName() === 'Group' && n.id()) return n.id();
    n = n.getParent();
  }
  return null;
}

// Cursor da borracha: o desenho do botão, com o ponto ativo na ponta de baixo.
const ERASER_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="white" stroke="#0f172a" stroke-width="1.8" stroke-linejoin="round"><path d="M3.5 15.5 13 6l5 5-9.5 9.5H6z"/><path d="M8.5 10.5l5 5" fill="none"/></svg>';
const ERASER_CURSOR = `url("data:image/svg+xml,${encodeURIComponent(ERASER_SVG)}") 5 19, crosshair`;

const raw = (ctx: unknown) => (ctx as { _context: CanvasRenderingContext2D })._context;
const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

export function contentBounds(p: Project): Bounds {
  const b = stageBounds(buildStage(p.stage));
  const pts: Point[] = [{ x: b.minX, y: b.minY }, { x: b.maxX, y: b.maxY }];
  for (const o of p.objects) {
    const size = sizeOf(o);
    const r = Math.max(size.w, size.h) / 2;
    pts.push({ x: o.x - r, y: o.y - r }, { x: o.x + r, y: o.y + r });
  }
  return boundsOf(pts);
}

export function fitView(): void {
  const s = useEditor.getState();
  s.setCamera(fitCamera(contentBounds(s.project), api.w, api.h, 50));
}

// Imagem da planta mostrando só as camadas pedidas, enquadrada no conteúdo.
export async function snapshot(layers: LayerId[], pixelRatio = 2.5): Promise<string> {
  const s = useEditor.getState();
  if (!api.stage) return '';
  const camera = s.camera;
  const selection = s.selection;
  s.select([]);
  s.setExportLayers(layers);
  const b = contentBounds(s.project);
  const cam = fitCamera(b, api.w, api.h, 30);
  s.setCamera(cam);
  await nextFrame();
  await nextFrame();
  // Recorta no conteúdo, com 20 px de margem, para o mapa ocupar a página inteira.
  const x = Math.max(0, b.minX * cam.ppm + cam.x - 20);
  const y = Math.max(0, b.minY * cam.ppm + cam.y - 20);
  const width = Math.min(api.w - x, (b.maxX - b.minX) * cam.ppm + 40);
  const height = Math.min(api.h - y, (b.maxY - b.minY) * cam.ppm + 40);
  const url = api.stage.toDataURL({ pixelRatio, x, y, width, height });
  s.setExportLayers(null);
  s.setCamera(camera);
  s.select(selection);
  return url;
}

const STYLE: Record<ShapeStyle, { fill?: string; stroke: string; width: number; dash?: number[] }> = {
  stage: { fill: '#ffffff', stroke: '#0f172a', width: 2 },
  audience: { fill: 'rgba(148,163,184,0.18)', stroke: '#94a3b8', width: 1, dash: [6, 4] },
  structure: { stroke: '#64748b', width: 1.5 },
  wall: { stroke: '#0f172a', width: 5 },
  guide: { stroke: '#ef4444', width: 1, dash: [10, 4, 2, 4] },
  zone: { stroke: '#cbd5e1', width: 1, dash: [4, 4] },
  room: { fill: 'rgba(148,163,184,0.10)', stroke: '#334155', width: 1.5 },
};

const StageShapes = memo(function StageShapes({ shapes, ppm }: { shapes: StageShape[]; ppm: number }) {
  return (
    <>
      {shapes.map((s, i) => {
        if (s.kind === 'label') {
          const size = s.small ? Math.min(Math.max(0.22, 10 / ppm), 14 / ppm) : Math.min(Math.max(0.45, 14 / ppm), 28 / ppm);
          return <Text key={i} x={s.x - 10} y={s.y - size / 2} width={20} align="center" text={s.text} fontSize={size} fontStyle={s.small ? 'normal' : 'bold'} fill={s.small ? '#94a3b8' : '#64748b'} listening={false} />;
        }
        const st = STYLE[s.style];
        return <Line key={i} points={s.points.flatMap((p) => [p.x, p.y])} closed={s.closed} fill={s.closed ? st.fill : undefined} stroke={st.stroke} strokeWidth={st.width} dash={st.dash} strokeScaleEnabled={false} listening={false} />;
      })}
    </>
  );
});

function BackgroundImage({ bg }: { bg: Background }) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    const i = new window.Image();
    i.onload = () => setImg(i);
    i.src = bg.dataUrl;
  }, [bg.dataUrl]);
  if (!img) return null;
  return <KImage image={img} x={bg.x} y={bg.y} width={bg.widthM} height={bg.widthM * bg.aspect} opacity={bg.opacity} listening={false} />;
}

// erasable: a borracha acha o item pela área de clique, sem os gestos de seleção e arraste.
interface ObjProps { o: StageObject; item: CatalogItem; selected: boolean; interactive: boolean; erasable: boolean; ppm: number }

const ObjNode = memo(function ObjNode({ o, item, selected, interactive, erasable, ppm }: ObjProps) {
  const isText = item.symbol === 'text';
  const fontSize = 0.35;
  const own = sizeOf(o);
  const w = isText ? Math.max(0.6, o.label.length * fontSize * 0.58) : own.w;
  const h = own.h;
  const hitW = Math.max(w, HIT_PX / ppm);
  const hitH = Math.max(h, HIT_PX / ppm);
  const pick = (shift: boolean, alt = false) => {
    if (alt) pickObject(o.id, 'single');
    else pickObject(o.id, shift || useEditor.getState().multi ? 'toggle' : 'replace');
  };
  const ids = () => {
    const sel = useEditor.getState().selection;
    return sel.includes(o.id) ? sel : [o.id];
  };
  return (
    <Group
      id={o.id}
      x={o.x}
      y={o.y}
      rotation={o.rotation}
      draggable={interactive}
      listening={interactive || erasable}
      onMouseDown={(e) => { if (interactive && e.evt.button === 0 && !afterTouch()) pick(e.evt.shiftKey, e.evt.altKey); }}
      onTouchStart={(e) => { touchedAt = Date.now(); if (interactive && e.evt.touches.length === 1) pick(false); }}
      onDragStart={() => useEditor.getState().checkpoint()}
      onDragMove={(e) => {
        // Lê a posição atual do store: dois eventos podem chegar antes do próximo render.
        const cur = useEditor.getState().project.objects.find((x) => x.id === o.id) ?? o;
        dragBy(ids(), e.target.x() - cur.x, e.target.y() - cur.y);
      }}
      onDragEnd={() => dragEnd(ids())}
    >
      <Shape
        sceneFunc={(ctx) => drawItem(raw(ctx), item, w, h, 1.3 / ppm, MIN_ICON_PX / ppm)}
        hitFunc={(ctx, shape) => { ctx.beginPath(); ctx.rect(-hitW / 2, -hitH / 2, hitW, hitH); ctx.closePath(); ctx.fillStrokeShape(shape); }}
      />
      {isText && <Text text={o.label} x={-w / 2} y={-fontSize / 2} fontSize={fontSize} fill="#0f172a" listening={false} />}
      {selected && <Rect x={-hitW / 2 - 3 / ppm} y={-hitH / 2 - 3 / ppm} width={hitW + 6 / ppm} height={hitH + 6 / ppm} stroke="#2563eb" strokeWidth={1.5} dash={[4, 3]} strokeScaleEnabled={false} listening={false} />}
    </Group>
  );
});

function Overlay({ o, item, badge, ppm }: { o: StageObject; item: CatalogItem; badge: string; ppm: number }) {
  if (item.symbol === 'text') return null;
  const bar = o.length !== undefined;
  const own = sizeOf(o);
  // Itens largos e finos (painel, praticável) levam o rótulo logo abaixo da profundidade, como as varas.
  const reach = bar ? 0.2 : item.resize ? own.h / 2 : Math.min(0.5, Math.max(own.w, own.h) / 2);
  // Tamanho em metros, limitado em pixels para não poluir de longe nem crescer demais de perto.
  const r = Math.min(Math.max(0.15, 6 / ppm), 11 / ppm);
  const fs = Math.min(Math.max(0.2, 10 / ppm), 15 / ppm);
  return (
    <Group listening={false}>
      {badge && (
        <>
          <Circle x={o.x + reach * 0.8} y={o.y - reach * 0.8 - r * 0.6} radius={r} fill="#ffffff" stroke="#0f172a" strokeWidth={1} strokeScaleEnabled={false} />
          <Text x={o.x + reach * 0.8 - r * 2} y={o.y - reach * 0.8 - r * 0.6 - r * 0.5} width={r * 4} align="center" text={badge} fontSize={r * 1.05} fontStyle="bold" fill="#0f172a" />
        </>
      )}
      {o.label && <Text x={o.x - 5} y={o.y + reach + 0.08} width={10} align="center" text={o.label} fontSize={fs} fill="#334155" />}
    </Group>
  );
}

export default function Canvas() {
  const project = useEditor((s) => s.project);
  const selection = useEditor((s) => s.selection);
  const tool = useEditor((s) => s.tool);
  const cam = useEditor((s) => s.camera);
  const exportLayers = useEditor((s) => s.exportLayers);
  const setCamera = useEditor((s) => s.setCamera);

  const boxRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Konva.Stage>(null);
  const trRef = useRef<Konva.Transformer>(null);
  const pan = useRef<Point | null>(null);
  // Último ponto (pixels da tela) do gesto de borracha em curso; null fora do gesto.
  const erasing = useRef<Point | null>(null);
  const touch = useRef<{ mode: 'pan' | 'pinch' | null; x: number; y: number; dist: number; moved: boolean }>({ mode: null, x: 0, y: 0, dist: 0, moved: false });
  const [pinching, setPinching] = useState(false);
  const [size, setSize] = useState({ w: 800, h: 600 });
  const [space, setSpace] = useState(false);
  const [cursor, setCursor] = useState<Point>({ x: 0, y: 0 });
  const [measure, setMeasure] = useState<{ a: Point; b: Point | null } | null>(null);
  const [poly, setPoly] = useState<Point[]>([]);
  const [marquee, setMarquee] = useState<{ a: Point; b: Point } | null>(null);
  // Menu de contexto: botão direito sem arrastar, ou toque longo.
  const [menu, setMenu] = useState<(MenuAt & { touch: boolean }) | null>(null);
  const rightDown = useRef<{ x: number; y: number; id: string | null } | null>(null);
  const longPress = useRef<{ timer: number; x: number; y: number } | null>(null);

  const shapes = useMemo(() => buildStage(project.stage), [project.stage]);
  const visible = useMemo(() => new Set<LayerId>(exportLayers ?? project.layers.filter((l) => l.visible).map((l) => l.id)), [exportLayers, project.layers]);
  const locked = useMemo(() => new Set(project.layers.filter((l) => l.locked).map((l) => l.id)), [project.layers]);
  const ordered = useMemo(
    () => drawOrder(project.objects.filter((o) => visible.has(o.layerId))),
    [project.objects, visible],
  );

  useEffect(() => {
    const el = boxRef.current!;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setSize({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);

  // Ícones carregam depois do primeiro desenho; redesenha quando chegam.
  useEffect(() => onIconLoad(() => { stageRef.current?.batchDraw(); }), []);

  useEffect(() => {
    api.stage = stageRef.current;
    api.w = size.w;
    api.h = size.h;
  });

  // Enquadra ao abrir outro projeto ou quando a área útil aparece pela primeira vez.
  const fitted = useRef('');
  useEffect(() => {
    if (size.w < 50 || fitted.current === project.id) return;
    fitted.current = project.id;
    fitView();
  }, [project.id, size]);

  useEffect(() => {
    setMeasure(null);
    setPoly([]);
  }, [tool]);

  const finishPolygon = () => {
    const pts = poly.filter((p, i) => i === 0 || distance(p, poly[i - 1]) > 0.05);
    if (pts.length >= 3) useEditor.getState().commit((d) => { d.stage = { templateId: 'livre', params: {}, points: pts }; });
    setPoly([]);
    useEditor.getState().setTool('select');
  };

  useEffect(() => {
    const typing = (e: KeyboardEvent) => ['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement).tagName);
    const down = (e: KeyboardEvent) => {
      if (typing(e)) return;
      if (e.code === 'Space') { setSpace(true); e.preventDefault(); }
      if (e.key === 'Enter' && tool === 'polygon') finishPolygon();
      if (e.key === 'Escape') { setMeasure(null); setPoly([]); useEditor.getState().setTool('select'); }
    };
    const up = (e: KeyboardEvent) => { if (e.code === 'Space') setSpace(false); };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  });

  useEffect(() => {
    const tr = trRef.current;
    const stage = stageRef.current;
    if (!tr || !stage) return;
    // Um item: alças de tamanho e giro. Vários (ou uma composição): só a alça de giro do conjunto.
    const picked = !exportLayers && tool === 'select' ? project.objects.filter((o) => selection.includes(o.id) && !locked.has(o.layerId) && visible.has(o.layerId)) : [];
    const nodes = picked.length === selection.length ? picked.map((o) => stage.findOne(`#${o.id}`)).filter((n): n is Konva.Node => !!n) : [];
    // Mesmos nós: só atualiza a caixa. Trocar os nós no meio do giro zera a rotação do
    // Transformer, e o conjunto passava a girar sem parar; fora do gesto, a caixa girada
    // (e a alça) ficam na direção em que o conjunto foi deixado.
    const cur = tr.nodes();
    if (cur.length === nodes.length && cur.every((n, i) => n === nodes[i])) tr.forceUpdate();
    else tr.nodes(nodes);
    tr.getLayer()?.batchDraw();
  }, [selection, project.objects, locked, visible, exportLayers, tool]);

  const worldAt = (): Point => {
    const pos = stageRef.current?.getPointerPosition() ?? { x: 0, y: 0 };
    return screenToWorld(cam, pos);
  };
  const snapPt = (p: Point): Point => {
    const g = useEditor.getState().gridSnap;
    return g > 0 ? { x: Math.round(p.x / g) * g, y: Math.round(p.y / g) * g } : p;
  };

  const calibrate = (a: Point, b: Point) => {
    const measured = distance(a, b);
    const bg = project.backgrounds[project.backgrounds.length - 1];
    if (!bg) { window.alert('Importe uma planta (imagem, PDF ou SVG) antes de calibrar a escala.'); return; }
    if (measured < 0.01) return;
    const answer = window.prompt('Distância real entre os dois pontos, em metros:', measured.toFixed(2));
    const real = answer ? parseFloat(answer.replace(',', '.')) : NaN;
    if (!Number.isFinite(real) || real <= 0) return;
    const f = real / measured;
    useEditor.getState().commit((d) => {
      const t = d.backgrounds.find((x) => x.id === bg.id);
      if (!t) return;
      t.x = a.x + (t.x - a.x) * f;
      t.y = a.y + (t.y - a.y) * f;
      t.widthM *= f;
    });
    setMeasure(null);
    useEditor.getState().setTool('select');
  };

  // Borracha: apaga o item sob cada ponto do trajeto entre a posição anterior e a atual,
  // amostrado a cada 4 px para um arraste rápido não pular peças pequenas.
  const eraseAt = (pos: Point) => {
    const stage = stageRef.current;
    if (!stage) return;
    const from = erasing.current ?? pos;
    const n = Math.max(1, Math.ceil(distance(from, pos) / 4));
    for (let i = 1; i <= n; i++) {
      const pt = { x: from.x + ((pos.x - from.x) * i) / n, y: from.y + ((pos.y - from.y) * i) / n };
      let node: Konva.Node | null = stage.getIntersection(pt);
      while (node && node !== stage && !(node.getClassName() === 'Group' && node.id())) node = node.getParent();
      if (node && node !== stage) eraseObject(node.id());
    }
    erasing.current = pos;
  };
  const eraseStart = (pos: Point) => {
    eraseBegin();
    erasing.current = null;
    eraseAt(pos);
  };

  const askText = (w: Point) => {
    const text = window.prompt('Texto da anotação:', '');
    if (text) placeText(w, text);
    useEditor.getState().setTool('select');
  };

  // Clique ou toque com uma ferramenta ativa (régua, calibrar, polígono, texto).
  const toolClick = (w: Point) => {
    if (tool === 'text') { askText(w); return; }
    if (tool === 'measure' || tool === 'calibrate') {
      if (!measure || measure.b) setMeasure({ a: w, b: null });
      else { setMeasure({ a: measure.a, b: w }); if (tool === 'calibrate') calibrate(measure.a, w); }
    } else if (tool === 'polygon') setPoly([...poly, snapPt(w)]);
  };

  // Abre o menu sobre um item (que vira a seleção, se ainda não for) ou sobre o vazio.
  const openMenu = (client: Point, id: string | null, touchMenu: boolean) => {
    if (tool !== 'select' || exportLayers) return;
    const r = boxRef.current?.getBoundingClientRect();
    if (!r) return;
    if (id && !useEditor.getState().selection.includes(id)) pickObject(id, 'replace');
    setMarquee(null);
    setMenu({ client, world: screenToWorld(cam, { x: client.x - r.left, y: client.y - r.top }), onItem: !!id, touch: touchMenu });
  };
  const cancelLongPress = () => {
    if (longPress.current) window.clearTimeout(longPress.current.timer);
    longPress.current = null;
  };

  const onMouseDown = (e: Konva.KonvaEventObject<MouseEvent>) => {
    if (afterTouch()) return;
    const b = e.evt.button;
    if (b === 2) rightDown.current = { x: e.evt.clientX, y: e.evt.clientY, id: objIdOf(e.target) };
    if (b === 1 || b === 2 || (b === 0 && (space || tool === 'pan'))) { pan.current = { x: e.evt.clientX, y: e.evt.clientY }; return; }
    if (b !== 0) return;
    if (tool === 'erase') {
      const pos = stageRef.current?.getPointerPosition();
      if (pos) eraseStart(pos);
      return;
    }
    const w = worldAt();
    if (tool !== 'select') toolClick(w);
    else if (e.target === stageRef.current) setMarquee({ a: w, b: w });
  };

  // Toque: um dedo no vazio move a planta, dois dedos dão zoom e movem, toque curto no vazio limpa a seleção.
  const touchPts = (evt: TouchEvent): Point[] => {
    const r = boxRef.current!.getBoundingClientRect();
    return Array.from(evt.touches).map((t) => ({ x: t.clientX - r.left, y: t.clientY - r.top }));
  };
  const mid = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

  const onTouchStart = (e: Konva.KonvaEventObject<TouchEvent>) => {
    touchedAt = Date.now();
    const pts = touchPts(e.evt);
    const t = touch.current;
    if (pts.length >= 2) {
      cancelLongPress();
      // Segundo dedo encerra a borracha: o que já saiu fica no mesmo passo de desfazer.
      erasing.current = null;
      setPinching(true);
      Object.assign(t, { mode: 'pinch', ...mid(pts[0], pts[1]), dist: distance(pts[0], pts[1]), moved: true });
      return;
    }
    if (pts.length === 0) return;
    cancelLongPress();
    if (tool === 'select') {
      const touch0 = e.evt.touches[0];
      const client = { x: touch0.clientX, y: touch0.clientY };
      const id = objIdOf(e.target);
      longPress.current = {
        x: pts[0].x, y: pts[0].y,
        timer: window.setTimeout(() => {
          longPress.current = null;
          if (id) stageRef.current?.findOne(`#${id}`)?.stopDrag();
          // O dedo ainda está na tela: soltar não deve limpar a seleção nem mover a planta.
          touch.current.mode = null;
          touchedAt = Date.now();
          openMenu(client, id, true);
        }, 500),
      };
    }
    const w = screenToWorld(cam, pts[0]);
    setCursor(w);
    if (tool === 'erase') eraseStart(pts[0]);
    // Texto: um dedo arrastado move a planta; o toque curto põe a anotação ao soltar (em onTouchEnd).
    else if (tool === 'text') Object.assign(t, { mode: 'pan', x: pts[0].x, y: pts[0].y, moved: false });
    else if (tool !== 'select' && tool !== 'pan') toolClick(w);
    else if (e.target === stageRef.current) Object.assign(t, { mode: 'pan', x: pts[0].x, y: pts[0].y, moved: false });
  };

  const onTouchMove = (e: Konva.KonvaEventObject<TouchEvent>) => {
    touchedAt = Date.now();
    const pts = touchPts(e.evt);
    const t = touch.current;
    const c = useEditor.getState().camera;
    const lp = longPress.current;
    if (lp && (pts.length !== 1 || Math.hypot(pts[0].x - lp.x, pts[0].y - lp.y) > 8)) cancelLongPress();
    if (t.mode === 'pinch' && pts.length >= 2) {
      const m = mid(pts[0], pts[1]);
      const d = distance(pts[0], pts[1]);
      setCamera(zoomAt({ ...c, x: c.x + m.x - t.x, y: c.y + m.y - t.y }, m, t.dist > 0 ? d / t.dist : 1));
      Object.assign(t, { ...m, dist: d });
    } else if (t.mode === 'pan' && pts.length === 1) {
      const dx = pts[0].x - t.x;
      const dy = pts[0].y - t.y;
      if (!t.moved && Math.hypot(dx, dy) < 6) return;
      t.moved = true;
      setCamera({ ...c, x: c.x + dx, y: c.y + dy });
      Object.assign(t, pts[0]);
    } else if (pts.length === 1 && tool === 'erase' && erasing.current) eraseAt(pts[0]);
    else if (pts.length === 1 && tool !== 'select') setCursor(screenToWorld(c, pts[0]));
  };

  const onTouchEnd = (e: Konva.KonvaEventObject<TouchEvent>) => {
    touchedAt = Date.now();
    const pts = touchPts(e.evt);
    const t = touch.current;
    erasing.current = null;
    cancelLongPress();
    if (pts.length === 0) {
      if (t.mode === 'pan' && !t.moved && tool === 'text') {
        askText(screenToWorld(cam, { x: t.x, y: t.y }));
        // A caixa de texto segura a página; os eventos de mouse simulados chegam depois dela.
        touchedAt = Date.now();
      } else if (t.mode === 'pan' && !t.moved) useEditor.getState().select([]);
      t.mode = null;
      setPinching(false);
    } else if (pts.length === 1 && t.mode === 'pinch') Object.assign(t, { mode: 'pan', ...pts[0], moved: true });
  };

  const onMouseMove = (e: Konva.KonvaEventObject<MouseEvent>) => {
    if (pan.current) {
      setCamera({ ...cam, x: cam.x + e.evt.clientX - pan.current.x, y: cam.y + e.evt.clientY - pan.current.y });
      pan.current = { x: e.evt.clientX, y: e.evt.clientY };
      return;
    }
    if (erasing.current) {
      const pos = stageRef.current?.getPointerPosition();
      if (pos) eraseAt(pos);
    }
    const w = worldAt();
    setCursor(w);
    if (marquee) setMarquee({ a: marquee.a, b: w });
  };

  const onMouseUp = (e: Konva.KonvaEventObject<MouseEvent>) => {
    const rd = rightDown.current;
    rightDown.current = null;
    // Botão direito solto quase no mesmo lugar: menu. Arrastado: era só mover a planta.
    if (rd && e.evt.button === 2 && e.type === 'mouseup' && Math.hypot(e.evt.clientX - rd.x, e.evt.clientY - rd.y) < 4) openMenu({ x: e.evt.clientX, y: e.evt.clientY }, rd.id, false);
    pan.current = null;
    erasing.current = null;
    if (!marquee) return;
    const b = boundsOf([marquee.a, marquee.b]);
    const tiny = (b.maxX - b.minX) * cam.ppm < 4 && (b.maxY - b.minY) * cam.ppm < 4;
    const ids = tiny ? [] : ordered.filter((o) => !locked.has(o.layerId) && o.x >= b.minX && o.x <= b.maxX && o.y >= b.minY && o.y <= b.maxY).map((o) => o.id);
    useEditor.getState().select(withGroups(project, ids));
    setMarquee(null);
  };

  const onWheel = (e: Konva.KonvaEventObject<WheelEvent>) => {
    e.evt.preventDefault();
    const { deltaX, deltaY, ctrlKey, metaKey, shiftKey } = e.evt;
    // Navegação no padrão do Figma: Ctrl/Cmd + scroll (ou pinça no trackpad) dá zoom; scroll move a planta.
    if (ctrlKey || metaKey) {
      const pos = stageRef.current?.getPointerPosition();
      if (pos) setCamera(zoomAt(cam, pos, Math.exp(-Math.max(-60, Math.min(60, deltaY)) * 0.004)));
    } else if (shiftKey && deltaX === 0) setCamera({ ...cam, x: cam.x - deltaY });
    else setCamera({ ...cam, x: cam.x - deltaX, y: cam.y - deltaY });
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const id = e.dataTransfer.getData(DRAG_MIME);
    const rect = boxRef.current?.getBoundingClientRect();
    if (!id || !rect) return;
    dropItem(id, screenToWorld(cam, { x: e.clientX - rect.left, y: e.clientY - rect.top }));
  };

  const drawGrid = (ctx: unknown) => {
    const c = raw(ctx);
    const x0 = -cam.x / cam.ppm;
    const y0 = -cam.y / cam.ppm;
    const x1 = x0 + size.w / cam.ppm;
    const y1 = y0 + size.h / cam.ppm;
    c.fillStyle = '#f8fafc';
    c.fillRect(x0, y0, x1 - x0, y1 - y0);
    const step = cam.ppm < 6 ? 10 : cam.ppm < 14 ? 5 : 1;
    c.lineWidth = 1 / cam.ppm;
    for (let x = Math.floor(x0 / step) * step; x <= x1; x += step) {
      c.strokeStyle = Math.round(x / step) % 5 === 0 ? '#cbd5e1' : '#e8edf3';
      c.beginPath(); c.moveTo(x, y0); c.lineTo(x, y1); c.stroke();
    }
    for (let y = Math.floor(y0 / step) * step; y <= y1; y += step) {
      c.strokeStyle = Math.round(y / step) % 5 === 0 ? '#cbd5e1' : '#e8edf3';
      c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.stroke();
    }
  };

  const single = selection.length === 1 ? project.objects.find((o) => o.id === selection[0]) : undefined;
  const resizable = !!single && canResize(single);
  // Varas e painéis só mudam na largura; praticáveis também na profundidade.
  const anchors = !resizable ? [] : single && catalogItem(single.catalogId).resize === 'wh' ? ['middle-left', 'middle-right', 'top-center', 'bottom-center'] : ['middle-left', 'middle-right'];
  const end = measure ? (measure.b ?? cursor) : null;
  const interactiveTool = tool === 'select' && !space && !exportLayers && !pinching;
  const eraseTool = tool === 'erase' && !space && !exportLayers && !pinching;
  const barPx = [0.5, 1, 2, 5, 10, 20, 50].find((m) => m * cam.ppm >= 60) ?? 50;
  const hint = tool === 'pan' ? 'Mão: arraste para mover a planta.' : tool === 'measure' ? 'Régua: marque dois pontos.' : tool === 'calibrate' ? 'Calibrar planta: marque dois pontos de distância conhecida.' : tool === 'polygon' ? `Polígono: marque os vértices (${poly.length}).` : tool === 'erase' ? 'Borracha: toque ou arraste sobre os itens para remover.' : tool === 'text' ? 'Texto: toque onde a anotação deve ficar.' : COARSE ? 'Um dedo move · pinça dá zoom' : 'Scroll move · Ctrl + scroll dá zoom · Espaço + arrastar move';

  return (
    <div ref={boxRef} className="relative h-full w-full touch-none select-none overflow-hidden bg-slate-100" style={{ cursor: pan.current ? 'grabbing' : space || tool === 'pan' ? 'grab' : tool === 'select' ? 'default' : tool === 'erase' ? ERASER_CURSOR : tool === 'text' ? 'text' : 'crosshair' }} onDrop={onDrop} onDragOver={(e) => e.preventDefault()} onContextMenu={(e) => e.preventDefault()}>
      <Stage ref={stageRef} width={size.w} height={size.h} onMouseDown={onMouseDown} onMouseMove={onMouseMove} onMouseUp={onMouseUp} onMouseLeave={onMouseUp} onWheel={onWheel} onDblClick={() => tool === 'polygon' && finishPolygon()} onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd}>
        <Layer>
          <Group x={cam.x} y={cam.y} scaleX={cam.ppm} scaleY={cam.ppm}>
            <Shape sceneFunc={drawGrid} listening={false} />
            {visible.has('planta') && project.backgrounds.map((bg) => <BackgroundImage key={bg.id} bg={bg} />)}
            {visible.has('palco') && <StageShapes shapes={shapes} ppm={cam.ppm} />}
            {ordered.map((o) => (
              <ObjNode key={o.id} o={o} item={catalogItem(o.catalogId)} selected={selection.includes(o.id)} interactive={interactiveTool && !locked.has(o.layerId)} erasable={eraseTool && !locked.has(o.layerId)} ppm={cam.ppm} />
            ))}
            {ordered.map((o) => <Overlay key={o.id} o={o} item={catalogItem(o.catalogId)} badge={badgeOf(project, o)} ppm={cam.ppm} />)}
            {measure && end && (
              <Group listening={false}>
                <Line points={[measure.a.x, measure.a.y, end.x, end.y]} stroke="#dc2626" strokeWidth={2} strokeScaleEnabled={false} />
                <Circle x={measure.a.x} y={measure.a.y} radius={4 / cam.ppm} fill="#dc2626" />
                <Circle x={end.x} y={end.y} radius={4 / cam.ppm} fill="#dc2626" />
                <Text x={(measure.a.x + end.x) / 2 + 8 / cam.ppm} y={(measure.a.y + end.y) / 2 - 18 / cam.ppm} text={`${distance(measure.a, end).toFixed(2)} m`} fontSize={14 / cam.ppm} fontStyle="bold" fill="#dc2626" />
              </Group>
            )}
            {poly.length > 0 && <Line points={[...poly, snapPt(cursor)].flatMap((p) => [p.x, p.y])} stroke="#2563eb" strokeWidth={2} dash={[6, 4]} strokeScaleEnabled={false} listening={false} />}
            {marquee && <Rect x={Math.min(marquee.a.x, marquee.b.x)} y={Math.min(marquee.a.y, marquee.b.y)} width={Math.abs(marquee.b.x - marquee.a.x)} height={Math.abs(marquee.b.y - marquee.a.y)} fill="rgba(37,99,235,0.08)" stroke="#2563eb" strokeWidth={1} strokeScaleEnabled={false} listening={false} />}
          </Group>
          <Transformer
            ref={trRef}
            resizeEnabled={resizable}
            enabledAnchors={anchors}
            borderEnabled={selection.length > 1}
            borderStroke="#2563eb"
            borderDash={[4, 4]}
            rotationSnaps={[0, 45, 90, 135, 180, -45, -90, -135, -180]}
            rotationSnapTolerance={4}
            anchorSize={COARSE ? 20 : 9}
            rotateAnchorOffset={COARSE ? 36 : 24}
            anchorStroke="#2563eb"
            onTransformStart={() => useEditor.getState().checkpoint()}
            onTransform={(e) => {
              const node = e.target;
              if (selection.length > 1) { poseObject(node.id(), node.x(), node.y(), node.rotation()); return; }
              const sx = node.scaleX();
              const sy = node.scaleY();
              if (Math.abs(sx - 1) > 1e-6 || Math.abs(sy - 1) > 1e-6) {
                // Alça de tamanho: converte a escala em metros e zera a escala do nó.
                const o = useEditor.getState().project.objects.find((k) => k.id === node.id());
                node.scaleX(1);
                node.scaleY(1);
                if (o) { const size = sizeOf(o); resizeObject(o.id, size.w * Math.abs(sx), size.h * Math.abs(sy), node.x(), node.y()); }
              } else rotateObject(node.id(), node.rotation(), false);
            }}
            onTransformEnd={(e) => finishResize(e.target.id())}
          />
        </Layer>
      </Stage>
      {menu && <ContextMenu at={menu} touch={menu.touch} onFit={fitView} onClose={() => setMenu(null)} />}
      {!exportLayers && (
        <div className="pointer-events-none absolute bottom-2 left-2 right-2 flex flex-wrap items-end gap-2 text-[11px] text-slate-600">
          <div className="rounded bg-white/90 px-2 py-1 shadow-sm">
            <div className="mb-0.5 border-x border-b border-slate-700" style={{ width: barPx * cam.ppm, height: 5 }} />
            {barPx} m
          </div>
          <div className={`rounded bg-white/90 px-2 py-1 font-mono shadow-sm ${COARSE ? 'hidden' : ''}`}>
            x {cursor.x.toFixed(2)} m · fundo {(-cursor.y).toFixed(2)} m
          </div>
          <div className={`rounded px-2 py-1 shadow-sm ${tool === 'select' ? 'bg-white/90 text-slate-500' : 'bg-amber-100 text-amber-900'}`}>{hint}</div>
          {/* Botões para concluir ou sair da ferramenta sem teclado. */}
          {tool !== 'select' && (
            <div className="pointer-events-auto flex gap-1.5">
              {tool === 'polygon' && <button disabled={poly.length < 3} onClick={finishPolygon} className="rounded bg-slate-900 px-3 py-1.5 text-xs font-semibold text-amber-300 shadow disabled:opacity-40">Concluir</button>}
              <button onClick={() => { setMeasure(null); setPoly([]); useEditor.getState().setTool('select'); }} className="rounded bg-white px-3 py-1.5 text-xs text-slate-700 shadow">Sair</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
