import { useEffect, useRef, useState } from 'react';
import { catalogItem } from '../catalog/items';
import { STAGE_TEMPLATES, defaultParams, stageTemplate } from '../catalog/stages';
import { barName } from '../domain/loads';
import { faceAreaOf, powerOf, sizeOf, weightOf } from '../domain/project';
import { addDefaultRig } from '../domain/rig';
import type { Meta, Project, StageObject } from '../domain/schema';
import { readBackground } from '../export/files';
import { REPEAT_MAX, slotCount, type RepeatSpec } from '../domain/repeat';
import { zOf, type Arrange } from '../domain/order';
import { arrangeSelection, canRepeat, deleteSelection, groupIdsOf, groupSelection, repeatSelection, rotateObject, rotateSelection, setLayer, ungroupSelection, updateLight, updateObject, useEditor } from '../store/editor';
import { OPEN_ITEM_PANEL, takeRepeatRequest } from './ContextMenu';
import { Field, NumInput, Tabs, TextInput, btnCls, inputCls } from './ui';

type Tab = 'props' | 'layers' | 'stage' | 'project';

const commit = (fn: (d: Project) => void) => useEditor.getState().commit(fn);

function LightFields({ ids, o }: { ids: string[]; o: StageObject }) {
  const light = o.light!;
  const item = catalogItem(o.catalogId);
  const single = ids.length === 1;
  return (
    <div className="grid grid-cols-2 gap-2">
      {single && <Field label="Canal"><NumInput value={light.channel ?? 0} step={1} min={0} onCommit={(v) => updateLight(ids, { channel: v > 0 ? Math.round(v) : null })} /></Field>}
      <Field label="Circuito / dimmer"><TextInput value={light.circuit} onCommit={(v) => updateLight(ids, { circuit: v })} /></Field>
      <div className="col-span-2"><Field label="Propósito / foco"><TextInput value={light.purpose} onCommit={(v) => updateLight(ids, { purpose: v })} placeholder="ex.: geral frontal" /></Field></div>
      <Field label="Cor (gel)"><TextInput value={light.color} onCommit={(v) => updateLight(ids, { color: v })} placeholder="ex.: L201" /></Field>
      <Field label="Gobo"><TextInput value={light.gobo} onCommit={(v) => updateLight(ids, { gobo: v })} /></Field>
      {single && (item.modes?.length ?? 0) > 0 && (
        <>
          <div className="col-span-2">
            <Field label="Modo DMX">
              <select className={inputCls} value={light.mode} onChange={(e) => updateLight(ids, { mode: Number(e.target.value) })}>
                {item.modes!.map((m, i) => <option key={m.name} value={i}>{m.name} — {m.channels} ch</option>)}
              </select>
            </Field>
          </div>
          <Field label="Universo"><NumInput value={light.universe} step={1} min={1} onCommit={(v) => updateLight(ids, { universe: Math.round(v) })} /></Field>
          <Field label="Endereço"><NumInput value={light.address} step={1} min={1} max={512} onCommit={(v) => updateLight(ids, { address: Math.round(v) })} /></Field>
        </>
      )}
    </div>
  );
}

// Giro do conjunto em volta do centro da seleção.
function RotateGroup() {
  const [deg, setDeg] = useState(30);
  return (
    <div className="space-y-1">
      <p className="text-[10px] uppercase tracking-wide text-slate-400">Girar o conjunto</p>
      <div className="flex flex-wrap items-center gap-1.5">
        {[-90, -15, 15, 90].map((d) => (
          <button key={d} className={btnCls} title={d < 0 ? 'Anti-horário' : 'Horário'} onClick={() => rotateSelection(d)}>{d < 0 ? '↺' : '↻'} {Math.abs(d)}°</button>
        ))}
      </div>
      <div className="flex items-center gap-1.5">
        <NumInput className={`${inputCls} w-20`} value={deg} step={5} min={-360} max={360} onCommit={setDeg} />
        <button className={btnCls} onClick={() => rotateSelection(deg)}>Girar {deg}°</button>
      </div>
      <p className="text-[11px] leading-snug text-slate-500">Atalho: R gira 15° no horário, Shift + R no anti-horário.</p>
    </div>
  );
}

// Ordem na planta: o que fica por cima quando dois itens se sobrepõem.
function OrderRow({ objs }: { objs: StageObject[] }) {
  const zs = objs.map(zOf);
  const same = zs.every((v) => v === zs[0]);
  const ids = objs.map((o) => o.id);
  const setZ = (v: number) => commit((d) => { for (const o of d.objects) if (ids.includes(o.id)) { if (v === 0) delete o.z; else o.z = v; } });
  const b = (mode: Arrange, label: string, title: string) => <button className={btnCls} title={title} onClick={() => arrangeSelection(mode)}>{label}</button>;
  return (
    <div className="space-y-1">
      <p className="text-[10px] uppercase tracking-wide text-slate-400">Ordem na planta</p>
      <div className="flex flex-wrap items-center gap-1.5">
        {b('back', '⤓ Trás', 'Enviar para trás de tudo (Ctrl + Shift + [)')}
        {b('down', '↓ Descer', 'Descer um nível (Ctrl + [)')}
        {b('up', '↑ Subir', 'Subir um nível (Ctrl + ])')}
        {b('front', '⤒ Frente', 'Trazer para a frente de tudo (Ctrl + Shift + ])')}
      </div>
      <div className="flex items-center gap-2">
        <span className="text-[11px] text-slate-400">Nível</span>
        <NumInput className={`${inputCls} w-20`} value={same ? zs[0] : 0} step={1} onCommit={(v) => setZ(Math.round(v))} />
        {!same && <span className="text-[11px] text-slate-500">níveis diferentes</span>}
      </div>
      <p className="text-[11px] leading-snug text-slate-500">Nível maior fica por cima. Varas e treliças ficam sempre acima do chão, com o que está pendurado nelas junto; o nível vale dentro de cada altura.</p>
    </div>
  );
}

function RepeatPanel({ objs }: { objs: StageObject[] }) {
  const [spec, setSpec] = useState<RepeatSpec>({ perRow: 8, rows: 1, shape: 'arco', spacing: 1, rowGap: 1.2, radius: 3, dir: 1 });
  const [prefix, setPrefix] = useState('');
  const set = (patch: Partial<RepeatSpec>) => setSpec((s) => ({ ...s, ...patch }));
  // "Repetir…" do menu de contexto abre este bloco e rola até ele.
  const box = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    // Espera a gaveta ou a aba aparecer.
    const show = () => window.setTimeout(() => { if (box.current) { box.current.open = true; box.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } }, 80);
    if (takeRepeatRequest()) show();
    const open = () => { if (takeRepeatRequest()) show(); };
    window.addEventListener(OPEN_ITEM_PANEL, open);
    return () => window.removeEventListener(OPEN_ITEM_PANEL, open);
  }, []);
  if (!canRepeat(objs)) return null;
  const n = slotCount(spec);
  const total = n * objs.length;
  const tooMany = total > REPEAT_MAX;
  return (
    <details ref={box} className="rounded bg-slate-900/60 p-2">
      <summary className="cursor-pointer text-xs font-semibold text-slate-100">Repetir em fileira ou arco</summary>
      <div className="mt-2 space-y-2">
        <p className="text-[11px] leading-snug text-slate-400">
          {objs.length > 1 ? `Repete o conjunto de ${objs.length} itens.` : 'Repete o item.'} O original fica na primeira vaga; as fileiras seguintes vão para o fundo.
        </p>
        <Field label="Formato">
          <select className={inputCls} value={spec.shape} onChange={(e) => set({ shape: e.target.value as RepeatSpec['shape'] })}>
            <option value="arco">Arco em volta do regente</option>
            <option value="linha">Fileira reta</option>
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Por fileira"><NumInput value={spec.perRow} step={1} min={1} max={100} onCommit={(v) => set({ perRow: Math.round(v) })} /></Field>
          <Field label="Fileiras"><NumInput value={spec.rows} step={1} min={1} max={20} onCommit={(v) => set({ rows: Math.round(v) })} /></Field>
          <Field label="Espaçamento (m)"><NumInput value={spec.spacing} step={0.1} min={0.1} onCommit={(v) => set({ spacing: v })} /></Field>
          <Field label="Entre fileiras (m)"><NumInput value={spec.rowGap} step={0.1} min={0.1} onCommit={(v) => set({ rowGap: v })} /></Field>
          {spec.shape === 'arco' && <Field label="Raio até o regente (m)"><NumInput value={spec.radius} step={0.5} min={0.5} onCommit={(v) => set({ radius: v })} /></Field>}
          <Field label="Sentido">
            <select className={inputCls} value={spec.dir} onChange={(e) => set({ dir: Number(e.target.value) as 1 | -1 })}>
              <option value={1}>Para a direita</option>
              <option value={-1}>Para a esquerda</option>
            </select>
          </Field>
        </div>
        <Field label="Numerar como (opcional)"><TextInput value={prefix} placeholder="ex.: Vl I" onCommit={setPrefix} /></Field>
        <p className="text-[11px] text-slate-400">
          {n} vagas, {total - objs.length} itens novos.{prefix.trim() ? ` Rótulos ${prefix.trim()} 1 a ${prefix.trim()} ${n}.` : ''}
        </p>
        {tooMany && <p className="text-[11px] text-rose-300">Limite de {REPEAT_MAX} itens por repetição.</p>}
        <button className={btnCls} disabled={n < 2 || tooMany} onClick={() => repeatSelection(spec, prefix)}>Repetir</button>
      </div>
    </details>
  );
}

function Props() {
  const project = useEditor((s) => s.project);
  const selection = useEditor((s) => s.selection);
  const objs = project.objects.filter((o) => selection.includes(o.id));
  if (objs.length === 0) return <p className="p-3 text-xs text-slate-400">Selecione um item na planta. Arraste da biblioteca para adicionar. Shift + clique ou arraste no vazio para selecionar vários.</p>;

  if (objs.length > 1) {
    const lights = objs.filter((o) => o.light);
    const groups = groupIdsOf(project, selection);
    const oneGroup = groups.size === 1 && objs.every((o) => o.groupId);
    return (
      <div className="space-y-3 p-3">
        <p className="text-xs text-slate-200">{oneGroup ? `Composição com ${objs.length} itens` : `${objs.length} itens selecionados`}</p>
        <div className="flex flex-wrap gap-2">
          {!oneGroup && <button className={btnCls} onClick={groupSelection}>Agrupar em composição</button>}
          {groups.size > 0 && <button className={btnCls} onClick={ungroupSelection}>Desagrupar</button>}
        </div>
        <p className="text-[11px] leading-snug text-slate-500">Clique em qualquer peça de uma composição para pegar todas e arrastar juntas. Alt + clique pega só a peça.</p>
        <RotateGroup />
        <OrderRow objs={objs} />
        {lights.length > 0 && <><p className="text-[10px] uppercase text-slate-400">Aplicar a {lights.length} aparelho(s) de luz</p><LightFields ids={lights.map((o) => o.id)} o={lights[0]} /></>}
        <RepeatPanel objs={objs} />
        <button className={btnCls} onClick={deleteSelection}>Remover selecionados</button>
      </div>
    );
  }

  const o = objs[0];
  const item = catalogItem(o.catalogId);
  const parent = o.parentId ? project.objects.find((x) => x.id === o.parentId) : undefined;
  const input = project.inputs.find((i) => i.objectId === o.id);
  const mix = project.mixes.find((m) => m.objectId === o.id);
  const size = sizeOf(o);
  const step = item.step ?? 0.1;
  return (
    <div className="space-y-3 p-3">
      <div>
        <p className="text-sm font-semibold text-slate-100">{item.name}</p>
        <p className="text-[11px] text-slate-400">{item.category}{parent ? ` • em ${barName(project, parent)}` : ''}</p>
      </div>
      {o.groupId && (
        <div className="flex items-center gap-2 text-[11px] text-slate-400">
          <span className="flex-1">Faz parte de uma composição.</span>
          <button className={btnCls} onClick={ungroupSelection}>Tirar dela</button>
        </div>
      )}
      <Field label={item.symbol === 'text' ? 'Texto' : 'Rótulo'}><TextInput value={o.label} onCommit={(v) => updateObject(o.id, { label: v })} /></Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="X (m)"><NumInput value={o.x} onCommit={(v) => updateObject(o.id, { x: v })} /></Field>
        <Field label="Fundo (m)"><NumInput value={-o.y} onCommit={(v) => updateObject(o.id, { y: -v })} /></Field>
        <Field label="Rotação (°)"><NumInput value={o.rotation} step={5} onCommit={(v) => rotateObject(o.id, v)} /></Field>
        <Field label="Altura (m)"><NumInput value={o.heightZ} min={0} onCommit={(v) => updateObject(o.id, { heightZ: v })} /></Field>
        {o.length !== undefined && (
          <>
            <Field label="Comprimento (m)"><NumInput value={o.length} min={0.5} step={0.5} onCommit={(v) => updateObject(o.id, { length: v })} /></Field>
            <Field label="Carga máx. (kg)"><NumInput value={o.maxLoadKg ?? 0} min={0} step={10} onCommit={(v) => updateObject(o.id, { maxLoadKg: v })} /></Field>
          </>
        )}
        {item.resize && (
          <>
            <Field label="Largura (m)"><NumInput value={size.w} min={step} step={step} onCommit={(v) => updateObject(o.id, { w: v })} /></Field>
            {item.resize === 'wh' && <Field label="Profundidade (m)"><NumInput value={size.h} min={step} step={step} onCommit={(v) => updateObject(o.id, { h: v })} /></Field>}
            {item.tall !== undefined && <Field label="Altura do painel (m)"><NumInput value={o.tall ?? item.tall} min={step} step={step} onCommit={(v) => updateObject(o.id, { tall: v })} /></Field>}
          </>
        )}
        {item.symbol !== 'text' && o.length === undefined && (
          <>
            <Field label="Potência (W)"><NumInput value={powerOf(o)} min={0} step={10} onCommit={(v) => updateObject(o.id, { powerW: v })} /></Field>
            <Field label="Peso (kg)"><NumInput value={weightOf(o)} min={0} step={0.5} onCommit={(v) => updateObject(o.id, { weightKg: v })} /></Field>
          </>
        )}
      </div>
      {item.tall !== undefined && (
        <div className="rounded bg-slate-900/60 p-2 text-[11px] leading-snug text-slate-300">
          <p>Face: {size.w.toFixed(2)} × {(o.tall ?? item.tall).toFixed(2)} m = {faceAreaOf(o).toFixed(2)} m²</p>
          {item.perM2 && (
            <>
              <p>Gabinetes de 0,5 m: {Math.round(size.w / 0.5)} × {Math.round((o.tall ?? item.tall) / 0.5)} = {Math.round(size.w / 0.5) * Math.round((o.tall ?? item.tall) / 0.5)}</p>
              <p className="text-slate-400">Estimativa: {item.perM2.powerW} W/m² e {item.perM2.weightKg} kg/m². Conferir com o fornecedor.</p>
              {(o.powerW !== undefined || o.weightKg !== undefined) && <button className={`${btnCls} mt-1`} onClick={() => updateObject(o.id, { powerW: undefined, weightKg: undefined })}>Recalcular pela área</button>}
            </>
          )}
        </div>
      )}
      <OrderRow objs={objs} />
      {o.light && <><hr className="border-slate-700" /><LightFields ids={[o.id]} o={o} /></>}
      {input && (
        <>
          <hr className="border-slate-700" />
          <p className="text-[10px] uppercase text-slate-400">Input list — canal {input.ch}</p>
          <Field label="Fonte"><TextInput value={input.source} onCommit={(v) => commit((d) => { d.inputs.find((i) => i.id === input.id)!.source = v; })} /></Field>
          <Field label="Microfone / DI"><TextInput value={input.mic} onCommit={(v) => commit((d) => { d.inputs.find((i) => i.id === input.id)!.mic = v; })} /></Field>
        </>
      )}
      {mix && (
        <>
          <hr className="border-slate-700" />
          <p className="text-[10px] uppercase text-slate-400">Mix {mix.n} — {mix.kind}</p>
          <Field label="Destino"><TextInput value={mix.name} placeholder="ex.: voz principal" onCommit={(v) => commit((d) => { d.mixes.find((m) => m.id === mix.id)!.name = v; })} /></Field>
        </>
      )}
      {item.symbol !== 'text' && <RepeatPanel objs={objs} />}
      <button className={btnCls} onClick={deleteSelection}>Remover</button>
    </div>
  );
}

function Layers() {
  const project = useEditor((s) => s.project);
  const file = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const onFile = async (f: File | undefined) => {
    if (!f) return;
    setBusy(true);
    try {
      const bg = await readBackground(f);
      commit((d) => { d.backgrounds.push(bg); });
    } catch (err) {
      window.alert(`Não foi possível ler a planta: ${err instanceof Error ? err.message : err}`);
    } finally {
      setBusy(false);
      if (file.current) file.current.value = '';
    }
  };
  return (
    <div className="space-y-3 p-3">
      <ul className="space-y-1">
        {[...project.layers].reverse().map((l) => (
          <li key={l.id} className="flex items-center gap-2 rounded bg-slate-900/60 px-2 py-1.5 text-xs text-slate-100">
            <span className="flex-1">{l.name}</span>
            <button className={`rounded px-1.5 py-0.5 ${l.visible ? 'text-amber-300' : 'text-slate-500'}`} onClick={() => setLayer(l.id, { visible: !l.visible })}>{l.visible ? 'Visível' : 'Oculta'}</button>
            <button className={`rounded px-1.5 py-0.5 ${l.locked ? 'text-rose-300' : 'text-slate-400'}`} onClick={() => setLayer(l.id, { locked: !l.locked })}>{l.locked ? 'Travada' : 'Livre'}</button>
          </li>
        ))}
      </ul>
      <hr className="border-slate-700" />
      <p className="text-[10px] uppercase text-slate-400">Planta de fundo (cenário / local)</p>
      <input ref={file} type="file" accept="image/*,.svg,.pdf,application/pdf" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
      <div className="flex flex-wrap gap-2">
        <button className={btnCls} disabled={busy} onClick={() => file.current?.click()}>{busy ? 'Lendo…' : 'Importar imagem / PDF / SVG'}</button>
        <button className={btnCls} disabled={project.backgrounds.length === 0} onClick={() => useEditor.getState().setTool('calibrate')}>Calibrar escala</button>
      </div>
      {project.backgrounds.map((bg) => {
        const set = (patch: Partial<typeof bg>) => commit((d) => { Object.assign(d.backgrounds.find((b) => b.id === bg.id)!, patch); });
        return (
          <div key={bg.id} className="space-y-2 rounded bg-slate-900/60 p-2">
            <p className="truncate text-xs text-slate-100">{bg.name}</p>
            <div className="grid grid-cols-3 gap-2">
              <Field label="Largura (m)"><NumInput value={bg.widthM} min={0.1} step={0.5} onCommit={(v) => set({ widthM: v })} /></Field>
              <Field label="X (m)"><NumInput value={bg.x} step={0.5} onCommit={(v) => set({ x: v })} /></Field>
              <Field label="Y (m)"><NumInput value={bg.y} step={0.5} onCommit={(v) => set({ y: v })} /></Field>
            </div>
            <Field label={`Opacidade ${Math.round(bg.opacity * 100)}%`}>
              <input type="range" min={0.1} max={1} step={0.05} value={bg.opacity} className="w-full" onChange={(e) => useEditor.getState().apply((d) => { d.backgrounds.find((b) => b.id === bg.id)!.opacity = Number(e.target.value); })} />
            </Field>
            <button className={btnCls} onClick={() => commit((d) => { d.backgrounds = d.backgrounds.filter((b) => b.id !== bg.id); })}>Remover planta</button>
          </div>
        );
      })}
    </div>
  );
}

function StagePanel() {
  const stage = useEditor((s) => s.project.stage);
  const t = stageTemplate(stage.templateId);
  const groups = ['Teatro', 'Shows e eventos'] as const;
  return (
    <div className="space-y-3 p-3">
      <Field label="Tipo de palco">
        <select className={inputCls} value={t.id} onChange={(e) => commit((d) => { const nt = stageTemplate(e.target.value); d.stage = { templateId: nt.id, params: defaultParams(nt) }; })}>
          {groups.map((g) => <optgroup key={g} label={g}>{STAGE_TEMPLATES.filter((x) => x.group === g).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</optgroup>)}
        </select>
      </Field>
      <p className="text-[11px] leading-snug text-slate-400">{t.description}</p>
      {t.params.map((d) => (
        <Field key={d.key} label={d.label}>
          {d.options ? (
            <select className={inputCls} value={stage.params[d.key] ?? d.def} onChange={(e) => commit((p) => { p.stage.params[d.key] = Number(e.target.value); })}>
              {Object.entries(d.options).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          ) : (
            <NumInput value={stage.params[d.key] ?? d.def} min={d.min} max={d.max} step={d.step} onCommit={(v) => commit((p) => { p.stage.params[d.key] = v; })} />
          )}
        </Field>
      ))}
      {t.id === 'livre' && <button className={btnCls} onClick={() => useEditor.getState().setTool('polygon')}>Desenhar contorno</button>}
      <div>
        <button className={btnCls} onClick={() => commit((d) => { addDefaultRig(d); })}>Adicionar varas padrão</button>
        <p className="mt-1 text-[11px] leading-snug text-slate-500">Cria as varas ou treliças usuais deste formato nas medidas atuais. Não remove as que já existem.</p>
      </div>
      <p className="text-[11px] leading-snug text-slate-500">Origem das medidas: linha de centro × boca de cena. Trocar o palco não move os equipamentos.</p>
    </div>
  );
}

function ProjectPanel() {
  const meta = useEditor((s) => s.project.meta);
  const set = (patch: Partial<Meta>) => commit((d) => { Object.assign(d.meta, patch); });
  return (
    <div className="space-y-2 p-3">
      <Field label="Nome do projeto"><TextInput value={meta.name} onCommit={(v) => set({ name: v })} /></Field>
      <Field label="Evento"><TextInput value={meta.event} onCommit={(v) => set({ event: v })} /></Field>
      <Field label="Local"><TextInput value={meta.venue} onCommit={(v) => set({ venue: v })} /></Field>
      <Field label="Data"><input type="date" className={inputCls} value={meta.date} onChange={(e) => set({ date: e.target.value })} /></Field>
      <Field label="Responsável técnico"><TextInput value={meta.author} onCommit={(v) => set({ author: v })} /></Field>
      <Field label="Tensão da rede">
        <select className={inputCls} value={meta.voltage} onChange={(e) => set({ voltage: Number(e.target.value) })}>
          <option value={127}>127 V</option><option value={220}>220 V</option><option value={380}>380 V</option>
        </select>
      </Field>
    </div>
  );
}

export default function Inspector() {
  const [tab, setTab] = useState<Tab>('props');
  useEffect(() => {
    const open = () => setTab('props');
    window.addEventListener(OPEN_ITEM_PANEL, open);
    return () => window.removeEventListener(OPEN_ITEM_PANEL, open);
  }, []);
  return (
    <aside className="flex w-72 shrink-0 flex-col border-l border-slate-700 bg-slate-800">
      <Tabs tabs={[['props', 'Item'], ['layers', 'Camadas'], ['stage', 'Palco'], ['project', 'Projeto']]} value={tab} onChange={setTab} />
      <div className="min-h-0 flex-1 overflow-y-auto">
        {tab === 'props' && <Props />}
        {tab === 'layers' && <Layers />}
        {tab === 'stage' && <StagePanel />}
        {tab === 'project' && <ProjectPanel />}
      </div>
    </aside>
  );
}
