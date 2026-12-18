import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { Point } from '../domain/schema';
import {
  arrangeSelection, canRepeat, copySelection, deleteSelection, groupIdsOf, groupSelection, hasClipboard, paste, pasteAt,
  rotateSelection, selectAll, ungroupSelection, unhangSelection, useEditor,
} from '../store/editor';

// Pedido para a tela abrir o painel do item (gaveta em tela estreita) e, opcionalmente, o bloco Repetir.
export const OPEN_ITEM_PANEL = 'palcolab:open-item';
let repeatAsked = false;
export function openItemPanel(repeat = false): void {
  repeatAsked = repeat;
  window.dispatchEvent(new CustomEvent(OPEN_ITEM_PANEL, { detail: { repeat } }));
}
// O bloco Repetir pode nascer depois do pedido (gaveta fechada): ele consulta ao montar.
export function takeRepeatRequest(): boolean {
  const r = repeatAsked;
  repeatAsked = false;
  return r;
}

export interface MenuAt {
  // Posição na janela (clientX/Y) e na planta (metros).
  client: Point;
  world: Point;
  // true: clique num item (a seleção já é o alvo); false: espaço vazio.
  onItem: boolean;
}

interface Props { at: MenuAt; touch: boolean; onFit: () => void; onClose: () => void }

export default function ContextMenu({ at, touch, onFit, onClose }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState(at.client);
  const project = useEditor((s) => s.project);
  const selection = useEditor((s) => s.selection);

  // Mantém o menu dentro da janela.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setPos({
      x: Math.max(4, Math.min(at.client.x, window.innerWidth - r.width - 4)),
      y: Math.max(4, Math.min(at.client.y, window.innerHeight - r.height - 4)),
    });
  }, [at]);

  // Toque longo: o dedo ainda está na tela quando o menu abre. O clique que o navegador gera ao soltar
  // não pode acionar a opção que estiver embaixo dele.
  const armed = useRef(!touch);
  const openedAt = useRef(Date.now());
  useEffect(() => {
    if (armed.current) return;
    let t = 0;
    const arm = () => { t = window.setTimeout(() => { armed.current = true; }, 350); };
    window.addEventListener('touchend', arm, { once: true });
    return () => { window.removeEventListener('touchend', arm); window.clearTimeout(t); };
  }, []);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);

  const run = (fn: () => void) => () => { if (!armed.current) return; onClose(); fn(); };
  const objs = project.objects.filter((o) => selection.includes(o.id));
  const groups = groupIdsOf(project, selection);
  const oneGroup = groups.size === 1 && objs.every((o) => o.groupId);
  const hung = objs.some((o) => o.parentId);
  const wide = window.matchMedia('(min-width: 1024px)').matches;
  const key = (k: string) => (touch ? undefined : k);

  return (
    <>
      {/* Toque ou clique fora fecha o menu sem chegar à planta. */}
      {/* No Windows o evento contextmenu chega logo depois do mouseup que abriu o menu: esse não fecha. */}
      <div className="fixed inset-0 z-40" onPointerDown={onClose} onContextMenu={(e) => { e.preventDefault(); if (Date.now() - openedAt.current > 300) onClose(); }} onWheel={onClose} />
      <div
        ref={ref}
        role="menu"
        className={`fixed z-50 max-h-[90vh] min-w-52 overflow-y-auto rounded-md border border-slate-600 bg-slate-800 py-1 text-xs text-slate-100 shadow-xl ${touch ? 'text-sm [&_button]:py-2.5' : ''}`}
        style={{ left: pos.x, top: pos.y }}
        onContextMenu={(e) => e.preventDefault()}
      >
        {at.onItem && objs.length > 0 ? (
          <>
            <Head>{oneGroup ? `Composição (${objs.length})` : objs.length > 1 ? `${objs.length} itens` : 'Item'}</Head>
            <Item onClick={run(copySelection)} hint={key('Ctrl+C')}>Copiar</Item>
            <Item onClick={run(() => { copySelection(); deleteSelection(); })} hint={key('Ctrl+X')}>Recortar</Item>
            <Item onClick={run(() => { copySelection(); paste(); })} hint={key('Ctrl+D')}>Duplicar</Item>
            <Item onClick={run(() => paste())} disabled={!hasClipboard()} hint={key('Ctrl+V')}>Colar</Item>
            <Sep />
            <Item onClick={run(() => rotateSelection(15))} hint={key('R')}>Girar 15° ↻</Item>
            <Item onClick={run(() => rotateSelection(-15))} hint={key('Shift+R')}>Girar 15° ↺</Item>
            <Item onClick={run(() => rotateSelection(90))}>Girar 90° ↻</Item>
            <Sep />
            <Item onClick={run(() => arrangeSelection('front'))} hint={key('Ctrl+Shift+]')}>Trazer para a frente</Item>
            <Item onClick={run(() => arrangeSelection('up'))} hint={key('Ctrl+]')}>Subir um nível</Item>
            <Item onClick={run(() => arrangeSelection('down'))} hint={key('Ctrl+[')}>Descer um nível</Item>
            <Item onClick={run(() => arrangeSelection('back'))} hint={key('Ctrl+Shift+[')}>Enviar para trás</Item>
            {(objs.length > 1 && !oneGroup) || groups.size > 0 || hung || canRepeat(objs) ? <Sep /> : null}
            {objs.length > 1 && !oneGroup && <Item onClick={run(groupSelection)}>Agrupar em composição</Item>}
            {groups.size > 0 && <Item onClick={run(ungroupSelection)}>{objs.length > 1 ? 'Desagrupar' : 'Tirar da composição'}</Item>}
            {hung && <Item onClick={run(unhangSelection)}>Soltar da vara</Item>}
            {canRepeat(objs) && <Item onClick={run(() => openItemPanel(true))}>Repetir em fileira ou arco…</Item>}
            {!wide && <Item onClick={run(() => openItemPanel())}>Propriedades…</Item>}
            <Sep />
            <Item onClick={run(deleteSelection)} hint={key('Del')} danger>Remover</Item>
          </>
        ) : (
          <>
            <Item onClick={run(() => pasteAt(at.world))} disabled={!hasClipboard()} hint={key('Ctrl+V')}>Colar aqui</Item>
            <Item onClick={run(selectAll)} hint={key('Ctrl+A')}>Selecionar tudo</Item>
            <Item onClick={run(onFit)} hint={key('F')}>Enquadrar tudo</Item>
          </>
        )}
      </div>
    </>
  );
}

const Head = ({ children }: { children: ReactNode }) => <p className="px-3 pb-1 pt-0.5 text-[10px] uppercase tracking-wide text-slate-400">{children}</p>;
const Sep = () => <hr className="my-1 border-slate-700" />;

function Item({ children, onClick, hint, disabled, danger }: { children: ReactNode; onClick: () => void; hint?: string; disabled?: boolean; danger?: boolean }) {
  return (
    <button
      role="menuitem"
      disabled={disabled}
      onClick={onClick}
      className={`flex w-full items-center gap-6 px-3 py-1.5 text-left hover:bg-slate-700 disabled:opacity-40 disabled:hover:bg-transparent ${danger ? 'text-rose-300' : ''}`}
    >
      <span className="flex-1">{children}</span>
      {hint && <span className="text-[10px] text-slate-500">{hint}</span>}
    </button>
  );
}
