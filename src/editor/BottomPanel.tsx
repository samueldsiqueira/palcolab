import { useMemo, useState, type ReactNode } from 'react';
import { barLoads, patchRows, powerSummary, warnings } from '../domain/loads';
import type { AudioInput, MonitorMix, Project } from '../domain/schema';
import { exportInputCSV, exportPatchCSV } from '../export/files';
import { addInput, addMix, removeInput, removeMix, renumberChannels, runAutoPatch, useEditor } from '../store/editor';
import { NumInput, TextInput, btnCls } from './ui';

type Tab = 'patch' | 'inputs' | 'mixes' | 'loads' | 'warn';

const cell = 'w-full bg-transparent px-1.5 py-1 text-xs text-slate-100 outline-none focus:bg-slate-900';
const th = 'sticky top-0 bg-slate-800 px-1.5 py-1.5 text-left text-[10px] font-semibold uppercase tracking-wide text-slate-400';
const td = 'border-t border-slate-700/70 px-1.5 py-1 text-xs text-slate-200';

const commit = (fn: (d: Project) => void) => useEditor.getState().commit(fn);
const select = (id: string | null) => id && useEditor.getState().select([id]);

function Table({ head, children }: { head: string[]; children: ReactNode }) {
  return (
    <table className="w-full min-w-[640px] border-collapse lg:min-w-0">
      <thead><tr>{head.map((h, i) => <th key={i} className={th}>{h}</th>)}</tr></thead>
      <tbody>{children}</tbody>
    </table>
  );
}

function Patch({ project }: { project: Project }) {
  const rows = useMemo(() => patchRows(project), [project]);
  const selection = useEditor((s) => s.selection);
  if (rows.length === 0) return <Empty>Nenhum aparelho de luz na planta.</Empty>;
  return (
    <Table head={['Canal', 'Aparelho', 'Posição', 'Un.', 'Propósito', 'Cor', 'Gobo', 'Modo', 'Univ.', 'Endereço', 'Circuito', 'W']}>
      {rows.map((r) => (
        <tr key={r.id} onClick={() => select(r.id)} className={`cursor-pointer hover:bg-slate-700/50 ${selection.includes(r.id) ? 'bg-amber-400/10' : ''}`}>
          <td className={`${td} font-semibold`}>{r.channel ?? '—'}</td>
          <td className={td}>{r.name}</td><td className={td}>{r.position}</td><td className={td}>{r.unit ?? ''}</td>
          <td className={td}>{r.purpose}</td><td className={td}>{r.color}</td><td className={td}>{r.gobo}</td><td className={td}>{r.mode}</td>
          <td className={td}>{r.channels ? r.universe : ''}</td>
          <td className={`${td} font-mono`}>{r.channels ? `${r.address}–${r.address + r.channels - 1}` : ''}</td>
          <td className={td}>{r.circuit}</td><td className={td}>{r.powerW || ''}</td>
        </tr>
      ))}
    </Table>
  );
}

function Inputs({ project }: { project: Project }) {
  const rows = [...project.inputs].sort((a, b) => a.ch - b.ch);
  const set = (id: string, patch: Partial<AudioInput>) => commit((d) => { Object.assign(d.inputs.find((i) => i.id === id)!, patch); });
  if (rows.length === 0) return <Empty>Input list vazia. Arraste microfones e DIs para a planta ou adicione uma linha.</Empty>;
  return (
    <Table head={['Canal', 'Fonte', 'Microfone / DI', 'Pedestal', '48 V', 'Observações', 'Mapa', '']}>
      {rows.map((i) => (
        <tr key={i.id} className="hover:bg-slate-700/40">
          <td className={`${td} w-16`}><NumInput className={cell} value={i.ch} step={1} min={1} onCommit={(v) => set(i.id, { ch: Math.round(v) })} /></td>
          <td className={td}><TextInput className={cell} value={i.source} onCommit={(v) => set(i.id, { source: v })} /></td>
          <td className={td}><TextInput className={cell} value={i.mic} onCommit={(v) => set(i.id, { mic: v })} /></td>
          <td className={`${td} w-28`}><TextInput className={cell} value={i.stand} onCommit={(v) => set(i.id, { stand: v })} /></td>
          <td className={`${td} w-12 text-center`}><input type="checkbox" checked={i.phantom} onChange={(e) => set(i.id, { phantom: e.target.checked })} /></td>
          <td className={td}><TextInput className={cell} value={i.notes} onCommit={(v) => set(i.id, { notes: v })} /></td>
          <td className={`${td} w-16`}>{i.objectId ? <button className="text-amber-300 hover:underline" onClick={() => select(i.objectId)}>ver</button> : <span className="text-rose-300">fora</span>}</td>
          <td className={`${td} w-8`}><button className="text-slate-400 hover:text-rose-300" title="Remover linha" onClick={() => removeInput(i.id)}>✕</button></td>
        </tr>
      ))}
    </Table>
  );
}

function Mixes({ project }: { project: Project }) {
  const rows = [...project.mixes].sort((a, b) => a.n - b.n);
  const set = (id: string, patch: Partial<MonitorMix>) => commit((d) => { Object.assign(d.mixes.find((i) => i.id === id)!, patch); });
  if (rows.length === 0) return <Empty>Nenhum mix. Arraste monitores, side fills ou in-ears para a planta.</Empty>;
  return (
    <Table head={['Mix', 'Destino', 'Tipo', 'Observações', 'Mapa', '']}>
      {rows.map((m) => (
        <tr key={m.id} className="hover:bg-slate-700/40">
          <td className={`${td} w-16`}><NumInput className={cell} value={m.n} step={1} min={1} onCommit={(v) => set(m.id, { n: Math.round(v) })} /></td>
          <td className={td}><TextInput className={cell} value={m.name} onCommit={(v) => set(m.id, { name: v })} /></td>
          <td className={td}><TextInput className={cell} value={m.kind} onCommit={(v) => set(m.id, { kind: v })} /></td>
          <td className={td}><TextInput className={cell} value={m.notes} onCommit={(v) => set(m.id, { notes: v })} /></td>
          <td className={`${td} w-16`}>{m.objectId ? <button className="text-amber-300 hover:underline" onClick={() => select(m.objectId)}>ver</button> : <span className="text-rose-300">fora</span>}</td>
          <td className={`${td} w-8`}><button className="text-slate-400 hover:text-rose-300" title="Remover mix" onClick={() => removeMix(m.id)}>✕</button></td>
        </tr>
      ))}
    </Table>
  );
}

function Loads({ project }: { project: Project }) {
  const power = useMemo(() => powerSummary(project), [project]);
  const bars = useMemo(() => barLoads(project), [project]);
  const v = project.meta.voltage;
  const stat = (label: string, w: number) => (
    <div className="rounded bg-slate-900/60 px-3 py-2">
      <p className="text-[10px] uppercase text-slate-400">{label}</p>
      <p className="text-sm font-semibold text-slate-100">{(w / 1000).toFixed(2)} kW</p>
      <p className="text-[11px] text-slate-400">{(w / v).toFixed(1)} A em {v} V</p>
    </div>
  );
  return (
    <div className="grid grid-cols-1 gap-4 p-3 lg:grid-cols-[auto_1fr_1fr]">
      <div className="grid grid-cols-2 content-start gap-2 lg:w-64">
        {stat('Total', power.totalW)}{stat('Iluminação', power.lightW)}{stat('Som', power.soundW)}{stat('Outros', power.otherW)}
      </div>
      <div>
        <Table head={['Circuito de luz', 'Aparelhos', 'Potência', 'Corrente']}>
          {power.circuits.map((c) => <tr key={c.circuit}><td className={td}>{c.circuit}</td><td className={td}>{c.count}</td><td className={td}>{c.powerW} W</td><td className={td}>{c.amps.toFixed(1)} A</td></tr>)}
        </Table>
      </div>
      <div>
        <Table head={['Vara / treliça', 'Aparelhos', 'Peso', 'Limite', '']}>
          {bars.map((b) => (
            <tr key={b.id} className="cursor-pointer hover:bg-slate-700/40" onClick={() => select(b.id)}>
              <td className={td}>{b.name}</td><td className={td}>{b.count}</td><td className={td}>{b.weightKg.toFixed(0)} kg</td><td className={td}>{b.maxLoadKg} kg</td>
              <td className={`${td} font-semibold ${b.over ? 'text-rose-300' : 'text-emerald-300'}`}>{b.over ? 'Acima do limite' : 'OK'}</td>
            </tr>
          ))}
        </Table>
      </div>
    </div>
  );
}

const Empty = ({ children }: { children: ReactNode }) => <p className="p-4 text-xs text-slate-400">{children}</p>;

// `sheet`: usado como folha em telas estreitas — ocupa o contêiner inteiro e não recolhe.
export default function BottomPanel({ sheet = false }: { sheet?: boolean }) {
  const project = useEditor((s) => s.project);
  const [tab, setTab] = useState<Tab>('patch');
  const [expanded, setOpen] = useState(true);
  const open = sheet || expanded;
  const warn = useMemo(() => warnings(project), [project]);
  const tabs: [Tab, string][] = [['patch', 'Patch DMX'], ['inputs', `Input list (${project.inputs.length})`], ['mixes', `Monitores (${project.mixes.length})`], ['loads', 'Cargas'], ['warn', `Avisos (${warn.length})`]];
  return (
    <section className="flex shrink-0 flex-col border-t border-slate-700 bg-slate-800" style={{ height: sheet ? '100%' : open ? 230 : 34 }}>
      <div className="flex h-[34px] shrink-0 items-center gap-1 overflow-x-auto border-b border-slate-700 pr-2 [&>*]:shrink-0 [&_button]:whitespace-nowrap">
        {tabs.map(([id, label]) => (
          <button key={id} onClick={() => { setTab(id); setOpen(true); }} className={`h-full px-3 text-xs ${tab === id && open ? 'border-b-2 border-amber-400 text-amber-300' : id === 'warn' && warn.length ? 'text-rose-300' : 'text-slate-400 hover:text-slate-100'}`}>{label}</button>
        ))}
        <span className="flex-1" />
        {open && tab === 'patch' && <div className="flex gap-1.5"><button className={btnCls} onClick={renumberChannels}>Renumerar canais</button><button className={btnCls} onClick={runAutoPatch}>Auto-patch DMX</button><button className={btnCls} onClick={() => exportPatchCSV(project)}>CSV</button></div>}
        {open && tab === 'inputs' && <div className="flex gap-1.5"><button className={btnCls} onClick={addInput}>+ Linha</button><button className={btnCls} onClick={() => exportInputCSV(project)}>CSV</button></div>}
        {open && tab === 'mixes' && <button className={btnCls} onClick={addMix}>+ Mix</button>}
        {!sheet && <button className="ml-2 px-1 text-xs text-slate-400 hover:text-slate-100" onClick={() => setOpen(!open)}>{open ? 'Recolher ▾' : 'Abrir ▴'}</button>}
      </div>
      {open && (
        <div className="min-h-0 flex-1 overflow-auto">
          {tab === 'patch' && <Patch project={project} />}
          {tab === 'inputs' && <Inputs project={project} />}
          {tab === 'mixes' && <Mixes project={project} />}
          {tab === 'loads' && <Loads project={project} />}
          {tab === 'warn' && (warn.length === 0 ? <Empty>Nenhum aviso. Patch, input list e cargas coerentes.</Empty> : <ul className="space-y-1 p-3">{warn.map((w) => <li key={w} className="rounded bg-rose-500/10 px-2 py-1.5 text-xs text-rose-200">{w}</li>)}</ul>)}
        </div>
      )}
    </section>
  );
}
