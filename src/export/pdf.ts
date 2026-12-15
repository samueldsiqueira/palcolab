import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage, type PDFPage } from 'pdf-lib';
import { catalogItem } from '../catalog/items';
import { stageTemplate } from '../catalog/stages';
import { barLoads, equipmentSummary, patchRows, powerSummary, warnings } from '../domain/loads';
import type { Project } from '../domain/schema';
import { snapshot } from '../editor/Canvas';
import { symbolDataUrl } from '../editor/symbols';
import { download, slug } from './files';

const W = 841.89; // A4 paisagem
const H = 595.28;
const M = 32;
const INK = rgb(0.06, 0.09, 0.16);
const MUTED = rgb(0.39, 0.45, 0.55);
const LINE = rgb(0.8, 0.84, 0.88);
const HEAD = rgb(0.95, 0.96, 0.98);

const CP1252_EXTRA = '€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ';
// As fontes padrão do PDF só cobrem WinAnsi; troca o resto por "?".
const safe = (s: string): string => [...s].map((ch) => (ch.charCodeAt(0) < 256 || CP1252_EXTRA.includes(ch) ? ch : '?')).join('').replace(/[\r\n\t]+/g, ' ');

type Cell = string | number | null | { image: PDFImage };

class Rider {
  doc!: PDFDocument;
  font!: PDFFont;
  bold!: PDFFont;
  page!: PDFPage;
  y = 0;
  n = 0;
  constructor(private p: Project) {}

  async init(): Promise<void> {
    this.doc = await PDFDocument.create();
    this.font = await this.doc.embedFont(StandardFonts.Helvetica);
    this.bold = await this.doc.embedFont(StandardFonts.HelveticaBold);
    this.doc.setTitle(safe(`Rider técnico — ${this.p.meta.name}`));
  }

  text(t: string, x: number, y: number, size = 9, bold = false, color = INK): void {
    this.page.drawText(safe(t), { x, y, size, font: bold ? this.bold : this.font, color });
  }

  fit(t: string, width: number, size: number, bold = false): string {
    const f = bold ? this.bold : this.font;
    let s = safe(t);
    if (f.widthOfTextAtSize(s, size) <= width) return s;
    while (s.length > 1 && f.widthOfTextAtSize(`${s}…`, size) > width) s = s.slice(0, -1);
    return `${s}…`;
  }

  // Nova página com cabeçalho e carimbo.
  newPage(title: string): void {
    const m = this.p.meta;
    this.page = this.doc.addPage([W, H]);
    this.n += 1;
    this.text(title, M, H - M - 8, 16, true);
    this.text(this.fit(m.name, 300, 10), W - M - 300, H - M - 4, 10, true);
    this.text(this.fit([m.event, m.venue, m.date].filter(Boolean).join(' • '), 300, 8), W - M - 300, H - M - 16, 8, false, MUTED);
    this.page.drawLine({ start: { x: M, y: H - M - 22 }, end: { x: W - M, y: H - M - 22 }, thickness: 1, color: INK });
    const foot = [m.author && `Responsável: ${m.author}`, `Gerado em ${new Date().toLocaleDateString('pt-BR')}`, 'PalcoLab'].filter(Boolean).join(' • ');
    this.text(foot, M, 18, 7, false, MUTED);
    this.text(`${this.n}`, W - M - 10, 18, 8, false, MUTED);
    this.y = H - M - 40;
  }

  async image(dataUrl: string): Promise<void> {
    if (!dataUrl) return;
    const img = await this.doc.embedPng(dataUrl);
    const maxW = W - M * 2;
    const maxH = this.y - 64; // sobra espaço para a nota abaixo do mapa
    const s = Math.min(maxW / img.width, maxH / img.height);
    const w = img.width * s;
    const h = img.height * s;
    this.page.drawRectangle({ x: M + (maxW - w) / 2, y: this.y - h, width: w, height: h, borderColor: LINE, borderWidth: 0.5 });
    this.page.drawImage(img, { x: M + (maxW - w) / 2, y: this.y - h, width: w, height: h });
    this.y -= h + 10;
  }

  heading(t: string): void {
    if (this.y < 90) this.newPage('Continuação');
    this.text(t, M, this.y - 10, 11, true);
    this.y -= 20;
  }

  note(t: string, color = MUTED): void {
    if (this.y < 50) this.newPage('Continuação');
    this.text(this.fit(t, W - M * 2, 9), M, this.y - 9, 9, false, color);
    this.y -= 14;
  }

  table(pageTitle: string, headers: string[], widths: number[], rows: Cell[][], x0 = M): void {
    const total = widths.reduce((a, b) => a + b, 0);
    const rowH = 15;
    const head = () => {
      this.page.drawRectangle({ x: x0, y: this.y - rowH, width: total, height: rowH, color: HEAD });
      let x = x0;
      headers.forEach((h, i) => { this.text(this.fit(h, widths[i] - 6, 7.5, true), x + 3, this.y - 10.5, 7.5, true); x += widths[i]; });
      this.y -= rowH;
    };
    if (this.y < 70) this.newPage(pageTitle);
    head();
    for (const row of rows) {
      if (this.y - rowH < 34) { this.newPage(`${pageTitle} (cont.)`); head(); }
      let x = x0;
      row.forEach((cell, i) => {
        if (cell && typeof cell === 'object') this.page.drawImage(cell.image, { x: x + 3, y: this.y - rowH + 1.5, width: 12, height: 12 });
        else this.text(this.fit(String(cell ?? ''), widths[i] - 6, 8), x + 3, this.y - 10.5, 8);
        x += widths[i];
      });
      this.page.drawLine({ start: { x: x0, y: this.y - rowH }, end: { x: x0 + total, y: this.y - rowH }, thickness: 0.4, color: LINE });
      this.y -= rowH;
    }
    this.y -= 12;
  }
}

const kw = (w: number) => `${(w / 1000).toFixed(2)} kW`;

export async function exportRiderPDF(p: Project): Promise<void> {
  const r = new Rider(p);
  await r.init();

  const lightMap = await snapshot(['planta', 'palco', 'estrutura', 'luz', 'notas']);
  const soundMap = await snapshot(['planta', 'palco', 'estrutura', 'som', 'notas']);
  const equipment = equipmentSummary(p);
  const power = powerSummary(p);
  const patch = patchRows(p);
  const bars = barLoads(p);
  const warn = warnings(p);
  const t = stageTemplate(p.stage.templateId);

  r.newPage('Rider técnico');
  r.text(r.fit(p.meta.name, W - M * 2, 30, true), M, r.y - 60, 30, true);
  const facts: [string, string][] = [
    ['Evento', p.meta.event], ['Local', p.meta.venue], ['Data', p.meta.date], ['Responsável técnico', p.meta.author],
    ['Palco', t.name],
    ['Medidas', t.params.map((d) => `${d.label}: ${d.options ? d.options[p.stage.params[d.key]] : p.stage.params[d.key]}`).join(' • ')],
    ['Potência total', `${kw(power.totalW)} (${power.totalAmps.toFixed(1)} A em ${p.meta.voltage} V) — luz ${kw(power.lightW)}, som ${kw(power.soundW)}`],
    ['Luz', `${patch.length} aparelhos • ${new Set(patch.filter((x) => x.channels > 0).map((x) => x.universe)).size} universo(s) DMX`],
    ['Som', `${p.inputs.length} canais de input • ${p.mixes.length} mixes de monitor`],
  ];
  let y = r.y - 110;
  for (const [k, v] of facts) {
    if (!v) continue;
    r.text(k, M, y, 10, true, MUTED);
    r.text(r.fit(v, W - M * 2 - 150, 10), M + 150, y, 10);
    y -= 20;
  }
  y -= 14;
  r.text('Conteúdo: mapa de luz, mapa de palco (som), legenda e equipamentos, patch DMX, input list, mixes de monitor, cargas.', M, y, 9, false, MUTED);

  r.newPage('Mapa de luz');
  await r.image(lightMap);
  r.note('Número no selo = canal de luz. Medidas em metros a partir da linha de centro e da boca de cena.');

  if (p.objects.some((o) => o.layerId === 'som')) {
    r.newPage('Mapa de palco — som');
    await r.image(soundMap);
    r.note('Número no selo = canal da input list. M + número = mix de monitor.');
  }

  r.newPage('Legenda e equipamentos');
  const icons = new Map<string, PDFImage>();
  for (const e of equipment) icons.set(e.catalogId, await r.doc.embedPng(symbolDataUrl(catalogItem(e.catalogId), 48)));
  const LAYER_NAME: Record<string, string> = { estrutura: 'Estrutura', luz: 'Iluminação', som: 'Som' };
  r.table('Legenda e equipamentos', ['', 'Equipamento', 'Setor', 'Qtd.', 'Potência', 'Peso'], [22, 300, 110, 50, 90, 80],
    equipment.map((e) => [{ image: icons.get(e.catalogId)! }, e.name, LAYER_NAME[e.layer] ?? e.layer, e.qty, e.powerW ? `${e.powerW} W` : '—', e.weightKg ? `${e.weightKg.toFixed(0)} kg` : '—']));

  if (patch.length > 0) {
    r.newPage('Patch DMX');
    r.table('Patch DMX', ['Canal', 'Aparelho', 'Posição', 'Un.', 'Propósito', 'Cor', 'Gobo', 'Modo', 'Univ.', 'Endereço', 'Circuito', 'W'], [38, 140, 120, 28, 110, 50, 50, 80, 34, 50, 48, 30],
      patch.map((x) => [x.channel, x.name, x.position, x.unit, x.purpose, x.color, x.gobo, x.mode, x.channels ? x.universe : '', x.channels ? `${x.address}–${x.address + x.channels - 1}` : '', x.circuit, x.powerW || '']));
  }

  if (p.inputs.length + p.mixes.length > 0) {
    r.newPage('Input list');
    r.table('Input list', ['Canal', 'Fonte', 'Microfone / DI', 'Pedestal', '48 V', 'Observações'], [45, 190, 190, 90, 40, 222],
      [...p.inputs].sort((a, b) => a.ch - b.ch).map((i) => [i.ch, i.source, i.mic, i.stand, i.phantom ? 'Sim' : '', i.notes]));
    if (p.mixes.length > 0) {
      r.heading('Mixes de monitor');
      r.table('Mixes de monitor', ['Mix', 'Destino', 'Tipo', 'Observações'], [45, 240, 180, 312],
        [...p.mixes].sort((a, b) => a.n - b.n).map((m) => [m.n, m.name, m.kind, m.notes]));
    }
  }

  r.newPage('Cargas');
  r.heading('Elétrica');
  r.table('Cargas', ['Setor', 'Potência', `Corrente (${p.meta.voltage} V)`], [200, 120, 140], [
    ['Iluminação', kw(power.lightW), `${(power.lightW / p.meta.voltage).toFixed(1)} A`],
    ['Som', kw(power.soundW), `${(power.soundW / p.meta.voltage).toFixed(1)} A`],
    ['Estrutura / outros', kw(power.otherW), `${(power.otherW / p.meta.voltage).toFixed(1)} A`],
    ['Total', kw(power.totalW), `${power.totalAmps.toFixed(1)} A`],
  ]);
  if (power.circuits.length > 0) {
    r.heading('Circuitos de luz');
    r.table('Cargas', ['Circuito', 'Aparelhos', 'Potência', 'Corrente'], [200, 80, 120, 100], power.circuits.map((c) => [c.circuit, c.count, `${c.powerW} W`, `${c.amps.toFixed(1)} A`]));
  }
  if (bars.length > 0) {
    r.heading('Peso por vara / treliça');
    r.table('Cargas', ['Posição', 'Aparelhos', 'Peso', 'Limite', 'Situação'], [220, 80, 90, 90, 120], bars.map((b) => [b.name, b.count, `${b.weightKg.toFixed(0)} kg`, `${b.maxLoadKg} kg`, b.over ? 'ACIMA DO LIMITE' : 'OK']));
  }
  if (warn.length > 0) {
    r.heading('Avisos');
    for (const w of warn) r.note(`• ${w}`, rgb(0.72, 0.11, 0.11));
  }
  r.note('Valores estimados a partir do catálogo. Conferir carga elétrica e de estrutura com o responsável técnico e o fornecedor.');

  const bytes = await r.doc.save();
  download(new Blob([bytes as BlobPart], { type: 'application/pdf' }), `${slug(p.meta.name)}-rider.pdf`);
}
