import { useMemo, useState } from 'react';
import { CATALOG } from '../catalog/items';
import type { CatalogItem } from '../catalog/types';
import type { LayerId } from '../domain/schema';
import { screenToWorld } from '../domain/geometry';
import { dropItem, useEditor } from '../store/editor';
import { DRAG_MIME } from './Canvas';
import { iconSrc, symbolDataUrl } from './symbols';
import { Tabs, inputCls } from './ui';

const TABS: [LayerId, string][] = [['estrutura', 'Estrutura'], ['luz', 'Luz'], ['som', 'Som'], ['notas', 'Notas']];

const icons = new Map<string, string>();
const iconOf = (item: CatalogItem) => {
  if (!icons.has(item.id)) icons.set(item.id, iconSrc(item) ?? symbolDataUrl(item, 56));
  return icons.get(item.id)!;
};

const detail = (i: CatalogItem): string => {
  if (i.bar) return `${i.bar.length} m • até ${i.bar.maxLoadKg} kg`;
  const parts: string[] = [];
  if (i.modes?.length) parts.push(i.modes.map((m) => m.channels).join('/') + ' ch');
  if (i.powerW) parts.push(`${i.powerW} W`);
  if (i.weightKg) parts.push(`${i.weightKg} kg`);
  if (i.mic) parts.push(i.mic);
  return parts.join(' • ');
};

export default function Library({ onInserted }: { onInserted?: () => void }) {
  const [tab, setTab] = useState<LayerId>('luz');
  const [query, setQuery] = useState('');

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const items = CATALOG.filter((i) => (q ? i.name.toLowerCase().includes(q) : i.layer === tab));
    const map = new Map<string, CatalogItem[]>();
    for (const i of items) map.set(i.category, [...(map.get(i.category) ?? []), i]);
    return [...map];
  }, [tab, query]);

  // Clique insere no centro da área visível.
  const addAtCenter = (id: string) => {
    const el = document.querySelector('[data-canvas]') as HTMLElement | null;
    const cam = useEditor.getState().camera;
    dropItem(id, screenToWorld(cam, { x: (el?.clientWidth ?? 800) / 2, y: (el?.clientHeight ?? 600) / 2 }));
    onInserted?.();
  };

  return (
    <aside className="flex w-64 shrink-0 flex-col border-r border-slate-700 bg-slate-800">
      <Tabs tabs={TABS} value={tab} onChange={(t) => { setTab(t); setQuery(''); }} />
      <div className="p-2">
        <input className={inputCls} placeholder="Buscar equipamento…" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        {groups.length === 0 && <p className="p-2 text-xs text-slate-400">Nada encontrado.</p>}
        {groups.map(([category, items]) => (
          <section key={category} className="mb-2">
            <h3 className="px-1 py-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">{category}</h3>
            {items.map((i) => (
              <button
                key={i.id}
                draggable
                onDragStart={(e) => { e.dataTransfer.setData(DRAG_MIME, i.id); e.dataTransfer.effectAllowed = 'copy'; }}
                onClick={() => addAtCenter(i.id)}
                title="Arraste para a planta ou clique para inserir no centro"
                className="flex w-full cursor-grab items-center gap-2 rounded px-1.5 py-1 text-left hover:bg-slate-700 pointer-coarse:py-2"
              >
                <img src={iconOf(i)} alt="" className="h-7 w-7 shrink-0 rounded bg-slate-100" draggable={false} />
                <span className="min-w-0">
                  <span className="block truncate text-xs text-slate-100">{i.name}</span>
                  <span className="block truncate text-[10px] text-slate-400">{detail(i)}</span>
                </span>
              </button>
            ))}
          </section>
        ))}
      </div>
    </aside>
  );
}
