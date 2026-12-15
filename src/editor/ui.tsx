import { useEffect, useState, type ReactNode } from 'react';

export const inputCls = 'w-full rounded border border-slate-600 bg-slate-900 px-2 py-1 text-xs text-slate-100 outline-none focus:border-amber-400';
export const btnCls = 'rounded border border-slate-600 bg-slate-800 px-2.5 py-1 text-xs text-slate-100 hover:border-amber-400 hover:text-amber-300 disabled:opacity-40 disabled:hover:border-slate-600 disabled:hover:text-slate-100';
export const primaryCls = 'rounded bg-amber-400 px-3 py-1.5 text-xs font-semibold text-slate-900 hover:bg-amber-300 disabled:opacity-40';

// Acompanha uma media query (ex.: largura mínima para o layout de três colunas).
export function useMedia(query: string): boolean {
  const [match, setMatch] = useState(() => typeof matchMedia !== 'undefined' && matchMedia(query).matches);
  useEffect(() => {
    const m = matchMedia(query);
    const on = () => setMatch(m.matches);
    on();
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, [query]);
  return match;
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-0.5 block text-[10px] uppercase tracking-wide text-slate-400">{label}</span>
      {children}
    </label>
  );
}

// Campo de texto que só grava ao sair ou apertar Enter: evita uma entrada de histórico por tecla.
export function TextInput({ value, onCommit, placeholder, className }: { value: string; onCommit: (v: string) => void; placeholder?: string; className?: string }) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  const commit = () => { if (draft !== value) onCommit(draft); };
  return <input className={className ?? inputCls} value={draft} placeholder={placeholder} onChange={(e) => setDraft(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} />;
}

export function NumInput({ value, onCommit, step = 0.1, min, max, className }: { value: number; onCommit: (v: number) => void; step?: number; min?: number; max?: number; className?: string }) {
  const show = (v: number) => String(Math.round(v * 1000) / 1000);
  const [draft, setDraft] = useState(show(value));
  useEffect(() => setDraft(show(value)), [value]);
  const commit = () => {
    let v = parseFloat(draft.replace(',', '.'));
    if (!Number.isFinite(v)) { setDraft(show(value)); return; }
    if (min !== undefined) v = Math.max(min, v);
    if (max !== undefined) v = Math.min(max, v);
    setDraft(show(v));
    if (v !== value) onCommit(v);
  };
  return <input type="number" className={className ?? inputCls} value={draft} step={step} min={min} max={max} onChange={(e) => setDraft(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} />;
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: [T, string][]; value: T; onChange: (t: T) => void }) {
  return (
    <div className="flex shrink-0 overflow-x-auto border-b border-slate-700">
      {tabs.map(([id, label]) => (
        <button key={id} onClick={() => onChange(id)} className={`shrink-0 whitespace-nowrap px-3 py-2 text-xs ${value === id ? 'border-b-2 border-amber-400 text-amber-300' : 'text-slate-400 hover:text-slate-100'}`}>
          {label}
        </button>
      ))}
    </div>
  );
}
