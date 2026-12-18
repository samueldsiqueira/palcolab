import { useEffect, useRef, useState } from 'react';
import { zoomAt } from '../domain/geometry';
import type { Project } from '../domain/schema';
import { exportJSON, exportPNG, readProjectFile } from '../export/files';
import { exportRiderPDF } from '../export/pdf';
import { minUnits, type AlignMode } from '../domain/align';
import { alignableCount, alignSelection, arrangeSelection, copySelection, deleteSelection, nudge, paste, rotateSelection, selectAll, useEditor, type Tool } from '../store/editor';
import { loadLast, saveProject, startAutosave } from '../store/persistence';
import BottomPanel from './BottomPanel';
import Canvas, { COARSE, fitView } from './Canvas';
import { OPEN_ITEM_PANEL } from './ContextMenu';
import { ICONS, type IconName } from './icons';
import Inspector from './Inspector';
import { InstallButton } from './install';
import Library from './Library';
import NewProjectDialog from './NewProjectDialog';
import { TextInput, btnCls, primaryCls, useMedia } from './ui';

const TOOLS: [Tool, string, string][] = [
  ['select', 'Selecionar', 'V'],
  ['pan', 'Mão', 'H'],
  ['erase', 'Borracha', 'E'],
  ['text', 'Texto', 'T'],
  ['measure', 'Régua', 'M'],
  ['calibrate', 'Calibrar planta', 'K'],
  ['polygon', 'Polígono do palco', 'P'],
];

// Y negativo é o fundo do palco, que fica em cima na planta.
const ALIGN: [AlignMode, string][] = [
  ['left', 'Alinhar à esquerda'],
  ['centerX', 'Centralizar na largura'],
  ['right', 'Alinhar à direita'],
  ['top', 'Alinhar ao fundo'],
  ['centerY', 'Centralizar na profundidade'],
  ['bottom', 'Alinhar à frente (plateia)'],
  ['spreadX', 'Distribuir na largura'],
  ['spreadY', 'Distribuir na profundidade'],
];

function IconButton({ icon, label, onClick, active, danger, disabled, badge }: { icon: IconName; label: string; onClick: () => void; active?: boolean; danger?: boolean; disabled?: boolean; badge?: number }) {
  const size = COARSE ? 'h-10 w-10' : 'h-8 w-8';
  const tone = active ? 'bg-slate-900 text-amber-300 shadow-inner' : danger ? 'text-rose-700 hover:bg-rose-50' : 'text-slate-700 hover:bg-slate-200';
  return (
    <button type="button" title={label} aria-label={label} aria-pressed={active} disabled={disabled} onClick={onClick} className={`relative flex ${size} shrink-0 items-center justify-center rounded ${tone} disabled:opacity-30`}>
      {ICONS[icon]}
      {badge !== undefined && badge > 1 && <span className="absolute -right-0.5 -top-0.5 min-w-[15px] rounded-full bg-rose-600 px-1 text-center text-[9px] font-bold leading-[15px] text-white">{badge}</span>}
    </button>
  );
}

function TopBar({ onNew, savedAt, wide }: { onNew: () => void; savedAt: number | null; wide: boolean }) {
  const name = useEditor((s) => s.project.meta.name);
  const canUndo = useEditor((s) => s.past.length > 0);
  const canRedo = useEditor((s) => s.future.length > 0);
  const file = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState('');
  const [menu, setMenu] = useState(false);
  const project = () => useEditor.getState().project;

  const run = async (label: string, fn: () => Promise<void> | void) => {
    setMenu(false);
    setBusy(label);
    try { await fn(); } catch (err) { window.alert(`${label} falhou: ${err instanceof Error ? err.message : err}`); } finally { setBusy(''); }
  };

  const onFile = (f: File | undefined) => f && run('Abrir arquivo', async () => {
    const p = await readProjectFile(f);
    useEditor.getState().load(p);
    await saveProject(p);
    if (file.current) file.current.value = '';
  });

  // Mesmas ações na barra (tela larga) ou dentro do menu (tela estreita).
  const item = wide ? btnCls : 'block w-full px-4 py-3 text-left text-sm text-slate-100 hover:bg-slate-700 disabled:opacity-40';
  const actions = (
    <>
      <button className={item} onClick={() => { setMenu(false); onNew(); }}>Novo / Abrir</button>
      <button className={item} onClick={() => { setMenu(false); file.current?.click(); }}>Importar JSON</button>
      <button className={item} onClick={() => { setMenu(false); exportJSON(project()); }}>Salvar JSON</button>
      <InstallButton className={item} onDone={() => setMenu(false)} />
      <button className={item} disabled={!!busy} onClick={() => run('Exportar PNG', () => exportPNG(project()))}>{wide ? 'PNG' : 'Exportar PNG'}</button>
      <button className={wide ? primaryCls : `${item} font-semibold text-amber-300`} disabled={!!busy} onClick={() => run('Gerar rider', () => exportRiderPDF(project()))}>{busy === 'Gerar rider' ? 'Gerando…' : 'Rider PDF'}</button>
    </>
  );

  return (
    <header className="relative z-20 flex h-11 shrink-0 items-center gap-2 border-b border-slate-700 bg-slate-900 px-3">
      <span className="text-sm font-bold tracking-tight text-amber-400">PalcoLab</span>
      <TextInput value={name} onCommit={(v) => useEditor.getState().commit((d) => { d.meta.name = v || 'Sem nome'; })} className="min-w-0 flex-1 rounded border border-transparent bg-transparent px-2 py-1 text-sm text-slate-100 outline-none hover:border-slate-600 focus:border-amber-400 lg:w-64 lg:flex-none" />
      {wide && <span className="text-[11px] text-slate-500">{savedAt ? `Salvo ${new Date(savedAt).toLocaleTimeString('pt-BR')}` : ''}</span>}
      {wide && <span className="flex-1" />}
      <button className={btnCls} disabled={!canUndo} onClick={() => useEditor.getState().undo()} title="Desfazer (Ctrl+Z)">{wide ? 'Desfazer' : '↶'}</button>
      <button className={btnCls} disabled={!canRedo} onClick={() => useEditor.getState().redo()} title="Refazer (Ctrl+Shift+Z)">{wide ? 'Refazer' : '↷'}</button>
      <input ref={file} type="file" accept=".json,application/json" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
      {wide ? (
        <><span className="mx-1 h-5 w-px bg-slate-700" />{actions}</>
      ) : (
        <>
          <button className={btnCls} onClick={() => setMenu(!menu)} aria-expanded={menu}>{busy ? '…' : 'Menu'}</button>
          {menu && (
            <>
              <div className="fixed inset-0 z-30" onClick={() => setMenu(false)} />
              <div className="absolute right-2 top-11 z-40 w-56 overflow-hidden rounded-md border border-slate-600 bg-slate-800 shadow-2xl">
                {actions}
                <p className="border-t border-slate-700 px-4 py-2 text-[11px] text-slate-500">{savedAt ? `Salvo ${new Date(savedAt).toLocaleTimeString('pt-BR')}` : 'Salvamento automático'}</p>
              </div>
            </>
          )}
        </>
      )}
    </header>
  );
}

function ToolBar({ wide }: { wide: boolean }) {
  const tool = useEditor((s) => s.tool);
  const grid = useEditor((s) => s.gridSnap);
  const ppm = useEditor((s) => s.camera.ppm);
  const multi = useEditor((s) => s.multi);
  const count = useEditor((s) => s.selection.length);
  const units = useEditor((s) => (s.selection.length < 2 ? s.selection.length : alignableCount(s.project, s.selection)));
  const [alignOpen, setAlignOpen] = useState(false);
  const sep = <span className="mx-0.5 h-6 w-px shrink-0 bg-slate-300" />;
  return (
    <div className="absolute left-2 top-2 z-10 max-w-[calc(100%-1rem)]">
      <div role="toolbar" aria-label="Ferramentas da planta" className="flex items-center gap-0.5 overflow-x-auto rounded-md border border-slate-300 bg-white/95 p-1 shadow">
        {TOOLS.map(([id, label, key]) => (
          <IconButton key={id} icon={id} label={`${label} (${key})`} active={tool === id} onClick={() => useEditor.getState().setTool(id)} />
        ))}
        {sep}
        <IconButton icon="multi" label="Vários: cada toque em um item entra ou sai da seleção (equivale ao Shift)" active={multi} onClick={() => useEditor.getState().setMulti(!multi)} />
        {count > 0 && (
          <>
            <IconButton icon="duplicate" label="Duplicar (Ctrl+D)" onClick={() => { copySelection(); paste(); }} />
            <IconButton icon="rotate" label="Girar 15° (R; Shift+R gira para o outro lado)" onClick={() => rotateSelection(15)} />
            {units >= 2 && <IconButton icon="left" label="Alinhar e distribuir" active={alignOpen} onClick={() => setAlignOpen(!alignOpen)} />}
            <IconButton icon="remove" label={count > 1 ? `Remover ${count} itens (Delete)` : 'Remover (Delete)'} danger badge={count} onClick={deleteSelection} />
          </>
        )}
        {sep}
        <IconButton icon="fit" label="Enquadrar tudo (F)" onClick={fitView} />
        <label className="flex shrink-0 items-center gap-0.5 pl-1 pr-0.5 text-slate-600" title="Encaixe na grade">
          {ICONS.snap}
          <span className="sr-only">Encaixe na grade</span>
          <select className="rounded border border-slate-300 bg-white px-1 py-0.5 text-xs" value={grid} onChange={(e) => useEditor.getState().setGridSnap(Number(e.target.value))}>
            <option value={0}>livre</option><option value={0.05}>5 cm</option><option value={0.1}>10 cm</option><option value={0.25}>25 cm</option><option value={0.5}>50 cm</option><option value={1}>1 m</option>
          </select>
        </label>
        {wide && <span className="shrink-0 px-1 font-mono text-[11px] text-slate-500">{ppm.toFixed(0)} px/m</span>}
      </div>
      {/* Fora da faixa rolável, para não ser cortado por ela. */}
      {alignOpen && count > 0 && units >= 2 && (
        <div role="group" aria-label="Alinhar e distribuir" className="mt-1 flex w-max flex-wrap items-center gap-0.5 rounded-md border border-slate-300 bg-white/95 p-1 shadow">
          {ALIGN.map(([mode, label], i) => (
            <span key={mode} className="contents">
              {(i === 3 || i === 6) && sep}
              <IconButton icon={mode} label={units < minUnits(mode) ? `${label} (precisa de 3 itens ou mais)` : label} disabled={units < minUnits(mode)} onClick={() => alignSelection(mode)} />
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

type Panel = 'lib' | 'item' | 'tables' | null;

export default function App() {
  const [ready, setReady] = useState(false);
  const [dialog, setDialog] = useState(false);
  const [hasProject, setHasProject] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  // Tela larga: três colunas fixas. Estreita (tablet em pé, celular): painéis viram gavetas abertas pela barra inferior.
  const wide = useMedia('(min-width: 1024px)');
  const [panel, setPanel] = useState<Panel>(null);
  const selected = useEditor((s) => s.selection.length);

  // Menu de contexto pede o painel do item: em tela estreita ele é uma gaveta fechada.
  useEffect(() => {
    const open = () => { if (!wide) setPanel('item'); };
    window.addEventListener(OPEN_ITEM_PANEL, open);
    return () => window.removeEventListener(OPEN_ITEM_PANEL, open);
  }, [wide]);

  useEffect(() => {
    let stop = () => {};
    loadLast().then((p) => p, () => null).then((p) => {
      if (p) { useEditor.getState().load(p); setHasProject(true); } else setDialog(true);
      setReady(true);
      stop = startAutosave(setSavedAt);
    });
    return () => stop();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement).tagName)) return;
      const s = useEditor.getState();
      const mod = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();
      if (mod && k === 'z') { e.preventDefault(); if (e.shiftKey) s.redo(); else s.undo(); }
      else if (mod && k === 'y') { e.preventDefault(); s.redo(); }
      else if (mod && k === 'c') copySelection();
      else if (mod && k === 'x') { copySelection(); deleteSelection(); }
      else if (mod && k === 'v') paste();
      else if (mod && (e.code === 'BracketRight' || e.code === 'BracketLeft')) {
        e.preventDefault();
        const up = e.code === 'BracketRight';
        arrangeSelection(e.shiftKey ? (up ? 'front' : 'back') : up ? 'up' : 'down');
      }
      else if (mod && k === 'd') { e.preventDefault(); copySelection(); paste(); }
      else if (mod && k === 'a') { e.preventDefault(); selectAll(); }
      else if (e.key === 'Delete' || e.key === 'Backspace') deleteSelection();
      else if (e.key.startsWith('Arrow')) {
        e.preventDefault();
        const step = e.shiftKey ? 1 : Math.max(s.gridSnap, 0.05);
        nudge(k === 'arrowleft' ? -step : k === 'arrowright' ? step : 0, k === 'arrowup' ? -step : k === 'arrowdown' ? step : 0);
      } else if (!mod && k === 'r') rotateSelection(e.shiftKey ? -15 : 15);
      else if (!mod && k === 'v') s.setTool('select');
      else if (!mod && k === 'h') s.setTool('pan');
      else if (!mod && k === 'm') s.setTool('measure');
      else if (!mod && k === 'k') s.setTool('calibrate');
      else if (!mod && k === 'p') s.setTool('polygon');
      else if (!mod && k === 'e') s.setTool('erase');
      else if (!mod && k === 't') s.setTool('text');
      else if (!mod && k === 'f') fitView();
      else if (mod && k === '0') { e.preventDefault(); fitView(); }
      else if (k === '+' || k === '=' || k === '-') {
        e.preventDefault();
        const el = document.querySelector('[data-canvas]');
        s.setCamera(zoomAt(s.camera, { x: (el?.clientWidth ?? 800) / 2, y: (el?.clientHeight ?? 600) / 2 }, k === '-' ? 1 / 1.25 : 1.25));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const open = (p: Project) => {
    useEditor.getState().load(p);
    saveProject(p).then(() => setSavedAt(Date.now()), () => undefined);
    setHasProject(true);
    setDialog(false);
    setPanel(null);
  };

  if (!ready) return <div className="flex h-full items-center justify-center bg-slate-900 text-sm text-slate-400">Carregando…</div>;

  const toggle = (p: Panel) => setPanel(panel === p ? null : p);
  const navBtn = (p: Exclude<Panel, null>, label: string) => (
    <button onClick={() => toggle(p)} className={`flex-1 text-xs font-medium ${panel === p ? 'bg-slate-800 text-amber-300' : 'text-slate-300'}`}>{label}</button>
  );

  return (
    <div className="flex h-full flex-col bg-slate-900 text-slate-100">
      <TopBar onNew={() => setDialog(true)} savedAt={savedAt} wide={wide} />
      <div className="flex min-h-0 flex-1">
        {wide && <Library />}
        <main className="flex min-w-0 flex-1 flex-col">
          <div className="relative min-h-0 flex-1" data-canvas>
            <ToolBar wide={wide} />
            <Canvas />
          </div>
          {wide && <BottomPanel />}
        </main>
        {wide && <Inspector />}
      </div>
      {!wide && (
        <>
          {panel && <div className="fixed inset-x-0 bottom-12 top-0 z-30 bg-slate-950/50" onClick={() => setPanel(null)} />}
          {panel === 'lib' && <div className="fixed bottom-12 left-0 top-0 z-40 flex w-72 max-w-[85vw] shadow-2xl [&>aside]:w-full"><Library onInserted={() => setPanel(null)} /></div>}
          {panel === 'item' && <div className="fixed bottom-12 right-0 top-0 z-40 flex w-80 max-w-[90vw] shadow-2xl [&>aside]:w-full"><Inspector /></div>}
          {panel === 'tables' && <div className="fixed inset-x-0 bottom-12 z-40 h-[60dvh] shadow-2xl"><BottomPanel sheet /></div>}
          <nav className="relative z-40 flex h-12 shrink-0 divide-x divide-slate-700 border-t border-slate-700 bg-slate-900 pb-[env(safe-area-inset-bottom)]">
            {navBtn('lib', 'Biblioteca')}
            {navBtn('item', selected ? `Item (${selected})` : 'Item / Palco')}
            {navBtn('tables', 'Tabelas')}
          </nav>
        </>
      )}
      {dialog && <NewProjectDialog onOpen={open} onClose={() => setDialog(false)} canClose={hasProject} />}
    </div>
  );
}
