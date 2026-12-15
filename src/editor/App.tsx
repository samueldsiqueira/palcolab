import { useEffect, useRef, useState } from 'react';
import { zoomAt } from '../domain/geometry';
import type { Project } from '../domain/schema';
import { exportJSON, exportPNG, readProjectFile } from '../export/files';
import { exportRiderPDF } from '../export/pdf';
import { copySelection, deleteSelection, nudge, paste, useEditor, type Tool } from '../store/editor';
import { loadLast, saveProject, startAutosave } from '../store/persistence';
import BottomPanel from './BottomPanel';
import Canvas, { fitView } from './Canvas';
import Inspector from './Inspector';
import Library from './Library';
import NewProjectDialog from './NewProjectDialog';
import { TextInput, btnCls, primaryCls } from './ui';

const TOOLS: [Tool, string, string][] = [
  ['select', 'Selecionar', 'V'],
  ['measure', 'Régua', 'M'],
  ['calibrate', 'Calibrar planta', 'K'],
  ['polygon', 'Polígono do palco', 'P'],
];

function TopBar({ onNew, savedAt }: { onNew: () => void; savedAt: number | null }) {
  const name = useEditor((s) => s.project.meta.name);
  const canUndo = useEditor((s) => s.past.length > 0);
  const canRedo = useEditor((s) => s.future.length > 0);
  const file = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState('');
  const project = () => useEditor.getState().project;

  const run = async (label: string, fn: () => Promise<void> | void) => {
    setBusy(label);
    try { await fn(); } catch (err) { window.alert(`${label} falhou: ${err instanceof Error ? err.message : err}`); } finally { setBusy(''); }
  };

  const onFile = (f: File | undefined) => f && run('Abrir arquivo', async () => {
    const p = await readProjectFile(f);
    useEditor.getState().load(p);
    await saveProject(p);
    if (file.current) file.current.value = '';
  });

  return (
    <header className="flex h-11 shrink-0 items-center gap-2 border-b border-slate-700 bg-slate-900 px-3">
      <span className="text-sm font-bold tracking-tight text-amber-400">PalcoLab</span>
      <TextInput value={name} onCommit={(v) => useEditor.getState().commit((d) => { d.meta.name = v || 'Sem nome'; })} className="w-64 rounded border border-transparent bg-transparent px-2 py-1 text-sm text-slate-100 outline-none hover:border-slate-600 focus:border-amber-400" />
      <span className="text-[11px] text-slate-500">{savedAt ? `Salvo ${new Date(savedAt).toLocaleTimeString('pt-BR')}` : ''}</span>
      <span className="flex-1" />
      <button className={btnCls} disabled={!canUndo} onClick={() => useEditor.getState().undo()} title="Ctrl+Z">Desfazer</button>
      <button className={btnCls} disabled={!canRedo} onClick={() => useEditor.getState().redo()} title="Ctrl+Shift+Z">Refazer</button>
      <span className="mx-1 h-5 w-px bg-slate-700" />
      <button className={btnCls} onClick={onNew}>Novo / Abrir</button>
      <input ref={file} type="file" accept=".json,application/json" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
      <button className={btnCls} onClick={() => file.current?.click()}>Importar JSON</button>
      <button className={btnCls} onClick={() => exportJSON(project())}>Salvar JSON</button>
      <button className={btnCls} disabled={!!busy} onClick={() => run('Exportar PNG', () => exportPNG(project()))}>PNG</button>
      <button className={primaryCls} disabled={!!busy} onClick={() => run('Gerar rider', () => exportRiderPDF(project()))}>{busy === 'Gerar rider' ? 'Gerando…' : 'Rider PDF'}</button>
    </header>
  );
}

function ToolBar() {
  const tool = useEditor((s) => s.tool);
  const grid = useEditor((s) => s.gridSnap);
  const ppm = useEditor((s) => s.camera.ppm);
  return (
    <div className="absolute left-2 top-2 z-10 flex items-center gap-1 rounded-md border border-slate-300 bg-white/95 p-1 shadow">
      {TOOLS.map(([id, label, key]) => (
        <button key={id} title={`${label} (${key})`} onClick={() => useEditor.getState().setTool(id)} className={`rounded px-2 py-1 text-xs ${tool === id ? 'bg-slate-900 text-amber-300' : 'text-slate-700 hover:bg-slate-200'}`}>{label}</button>
      ))}
      <span className="mx-1 h-5 w-px bg-slate-300" />
      <button className="rounded px-2 py-1 text-xs text-slate-700 hover:bg-slate-200" onClick={fitView} title="Enquadrar tudo (F)">Enquadrar</button>
      <label className="flex items-center gap-1 px-1 text-xs text-slate-600">
        Encaixe
        <select className="rounded border border-slate-300 bg-white px-1 py-0.5 text-xs" value={grid} onChange={(e) => useEditor.getState().setGridSnap(Number(e.target.value))}>
          <option value={0}>livre</option><option value={0.05}>5 cm</option><option value={0.1}>10 cm</option><option value={0.25}>25 cm</option><option value={0.5}>50 cm</option><option value={1}>1 m</option>
        </select>
      </label>
      <span className="px-1 font-mono text-[11px] text-slate-500">{ppm.toFixed(0)} px/m</span>
    </div>
  );
}

export default function App() {
  const [ready, setReady] = useState(false);
  const [dialog, setDialog] = useState(false);
  const [hasProject, setHasProject] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);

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
      else if (mod && k === 'd') { e.preventDefault(); copySelection(); paste(); }
      else if (mod && k === 'a') { e.preventDefault(); const locked = new Set(s.project.layers.filter((l) => l.locked || !l.visible).map((l) => l.id)); s.select(s.project.objects.filter((o) => !locked.has(o.layerId)).map((o) => o.id)); }
      else if (e.key === 'Delete' || e.key === 'Backspace') deleteSelection();
      else if (e.key.startsWith('Arrow')) {
        e.preventDefault();
        const step = e.shiftKey ? 1 : Math.max(s.gridSnap, 0.05);
        nudge(k === 'arrowleft' ? -step : k === 'arrowright' ? step : 0, k === 'arrowup' ? -step : k === 'arrowdown' ? step : 0);
      } else if (!mod && k === 'v') s.setTool('select');
      else if (!mod && k === 'm') s.setTool('measure');
      else if (!mod && k === 'k') s.setTool('calibrate');
      else if (!mod && k === 'p') s.setTool('polygon');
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
  };

  if (!ready) return <div className="flex h-full items-center justify-center bg-slate-900 text-sm text-slate-400">Carregando…</div>;

  return (
    <div className="flex h-full flex-col bg-slate-900 text-slate-100">
      <TopBar onNew={() => setDialog(true)} savedAt={savedAt} />
      <div className="flex min-h-0 flex-1">
        <Library />
        <main className="flex min-w-0 flex-1 flex-col">
          <div className="relative min-h-0 flex-1" data-canvas>
            <ToolBar />
            <Canvas />
          </div>
          <BottomPanel />
        </main>
        <Inspector />
      </div>
      {dialog && <NewProjectDialog onOpen={open} onClose={() => setDialog(false)} canClose={hasProject} />}
    </div>
  );
}
