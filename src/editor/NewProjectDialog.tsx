import { useEffect, useMemo, useState } from 'react';
import { STAGE_TEMPLATES, buildStage, defaultParams, stageBounds, type StageTemplate } from '../catalog/stages';
import { newProject } from '../domain/project';
import { addDefaultRig } from '../domain/rig';
import type { Project } from '../domain/schema';
import { deleteProject, listProjects, loadProject } from '../store/persistence';
import { TEMPLATES } from '../templates';
import { Field, NumInput, Tabs, btnCls, inputCls, primaryCls } from './ui';

type Tab = 'blank' | 'templates' | 'saved';

// Miniatura do contorno do palco em SVG.
function Preview({ t, params, size = 72 }: { t: StageTemplate; params: Record<string, number>; size?: number }) {
  const shapes = useMemo(() => buildStage({ templateId: t.id, params }), [t, params]);
  const b = stageBounds(shapes);
  const pad = 0.5;
  const view = `${b.minX - pad} ${b.minY - pad} ${b.maxX - b.minX + pad * 2} ${b.maxY - b.minY + pad * 2}`;
  const sw = Math.max(b.maxX - b.minX, b.maxY - b.minY) / size;
  return (
    <svg viewBox={view} width={size} height={size} className="shrink-0 rounded bg-slate-100">
      {shapes.map((s, i) => {
        if (s.kind !== 'poly' || s.style === 'zone' || s.style === 'guide') return null;
        const d = s.points.map((p, j) => `${j ? 'L' : 'M'}${p.x} ${p.y}`).join(' ') + (s.closed ? 'Z' : '');
        const fill = !s.closed ? 'none' : s.style === 'stage' ? '#fbbf24' : s.style === 'audience' ? '#cbd5e1' : 'none';
        return <path key={i} d={d} fill={fill} stroke={s.style === 'audience' ? 'none' : '#0f172a'} strokeWidth={sw * (s.style === 'wall' ? 2.5 : 1)} />;
      })}
    </svg>
  );
}

export default function NewProjectDialog({ onOpen, onClose, canClose }: { onOpen: (p: Project) => void; onClose: () => void; canClose: boolean }) {
  const [tab, setTab] = useState<Tab>('blank');
  const [tid, setTid] = useState('italiano');
  const t = STAGE_TEMPLATES.find((x) => x.id === tid)!;
  const [params, setParams] = useState(defaultParams(t));
  const [name, setName] = useState('Novo projeto');
  const [rig, setRig] = useState(true);
  const [saved, setSaved] = useState<{ id: string; name: string; updatedAt: number }[]>([]);

  const refresh = () => listProjects().then(setSaved, () => setSaved([]));
  useEffect(() => { refresh(); }, []);

  const pick = (id: string) => { setTid(id); setParams(defaultParams(STAGE_TEMPLATES.find((x) => x.id === id)!)); };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-2 sm:p-6">
      <div className="flex max-h-full w-full max-w-4xl flex-col rounded-lg border border-slate-600 bg-slate-800 shadow-2xl">
        <div className="flex items-center justify-between px-4 pt-3">
          <h2 className="text-sm font-semibold text-slate-100">Abrir ou criar projeto</h2>
          {canClose && <button className="text-slate-400 hover:text-slate-100" onClick={onClose}>Fechar ✕</button>}
        </div>
        <Tabs tabs={[['blank', 'Escolher palco'], ['templates', 'Modelos prontos'], ['saved', `Projetos salvos (${saved.length})`]]} value={tab} onChange={setTab} />

        {tab === 'blank' && (
          <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto md:grid-cols-[1fr_260px] md:overflow-visible">
            <div className="p-3 md:min-h-0 md:overflow-y-auto">
              {(['Teatro', 'Shows e eventos'] as const).map((g) => (
                <section key={g} className="mb-3">
                  <h3 className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">{g}</h3>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {STAGE_TEMPLATES.filter((x) => x.group === g).map((x) => (
                      <button key={x.id} onClick={() => pick(x.id)} className={`flex items-center gap-2 rounded border p-2 text-left ${tid === x.id ? 'border-amber-400 bg-amber-400/10' : 'border-slate-600 hover:border-slate-400'}`}>
                        <Preview t={x} params={defaultParams(x)} size={52} />
                        <span className="min-w-0"><span className="block text-xs font-medium text-slate-100">{x.name}</span><span className="line-clamp-2 block text-[10px] leading-snug text-slate-400">{x.description}</span></span>
                      </button>
                    ))}
                  </div>
                </section>
              ))}
            </div>
            {/* Em tela estreita os parâmetros vêm antes da lista, para o botão Criar ficar à vista. */}
            <div className="order-first space-y-2 border-b border-slate-700 p-3 md:order-none md:min-h-0 md:overflow-y-auto md:border-b-0 md:border-l">
              <div className="flex justify-center"><Preview t={t} params={params} size={150} /></div>
              <Field label="Nome do projeto"><input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} /></Field>
              {t.params.map((d) => (
                <Field key={d.key} label={d.label}>
                  {d.options ? (
                    <select className={inputCls} value={params[d.key]} onChange={(e) => setParams({ ...params, [d.key]: Number(e.target.value) })}>{Object.entries(d.options).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
                  ) : (
                    <NumInput value={params[d.key]} min={d.min} max={d.max} step={d.step} onCommit={(v) => setParams({ ...params, [d.key]: v })} />
                  )}
                </Field>
              ))}
              {t.id === 'livre' && <p className="text-[11px] text-slate-400">Depois de criar, use Palco → Desenhar contorno.</p>}
              <label className="flex items-start gap-2 text-xs text-slate-200">
                <input type="checkbox" className="mt-0.5" checked={rig} onChange={(e) => setRig(e.target.checked)} />
                <span>Incluir varas padrão<span className="block text-[10px] text-slate-400">Varas ou treliças de partida para este formato, nas medidas acima. Editáveis depois.</span></span>
              </label>
              <button className={`${primaryCls} w-full`} onClick={() => { const p = newProject(t.id, params, name.trim() || 'Novo projeto'); if (rig) addDefaultRig(p); onOpen(p); }}>Criar projeto</button>
            </div>
          </div>
        )}

        {tab === 'templates' && (
          <div className="grid grid-cols-1 gap-3 overflow-y-auto p-4 sm:grid-cols-2">
            {TEMPLATES.map((x) => (
              <button key={x.id} onClick={() => onOpen(x.build())} className="rounded border border-slate-600 p-3 text-left hover:border-amber-400">
                <span className="block text-sm font-medium text-slate-100">{x.name}</span>
                <span className="block text-xs text-slate-400">{x.description}</span>
              </button>
            ))}
          </div>
        )}

        {tab === 'saved' && (
          <div className="min-h-40 overflow-y-auto p-4">
            {saved.length === 0 && <p className="text-xs text-slate-400">Nenhum projeto salvo neste navegador. Projetos são salvos automaticamente enquanto você edita.</p>}
            <ul className="space-y-1.5">
              {saved.map((s) => (
                <li key={s.id} className="flex items-center gap-2 rounded bg-slate-900/60 px-3 py-2">
                  <span className="flex-1 text-xs text-slate-100">{s.name}</span>
                  <span className="text-[11px] text-slate-400">{new Date(s.updatedAt).toLocaleString('pt-BR')}</span>
                  <button className={btnCls} onClick={async () => { const p = await loadProject(s.id); if (p) onOpen(p); else window.alert('Projeto salvo em formato incompatível.'); }}>Abrir</button>
                  <button className={btnCls} onClick={async () => { if (window.confirm(`Excluir "${s.name}" deste navegador? Não dá para desfazer.`)) { await deleteProject(s.id); refresh(); } }}>Excluir</button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
