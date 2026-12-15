import { patchRows } from '../domain/loads';
import { parseProject, uid, type Background, type Project } from '../domain/schema';
import { snapshot } from '../editor/Canvas';
import { LAYER_IDS } from '../domain/schema';

export function download(data: Blob | string, filename: string): void {
  const a = document.createElement('a');
  const url = typeof data === 'string' ? data : URL.createObjectURL(data);
  a.href = url;
  a.download = filename;
  a.click();
  if (typeof data !== 'string') setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export const slug = (name: string): string =>
  name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'projeto';

export function exportJSON(p: Project): void {
  download(new Blob([JSON.stringify(p, null, 2)], { type: 'application/json' }), `${slug(p.meta.name)}.palcolab.json`);
}

export async function readProjectFile(file: File): Promise<Project> {
  const p = parseProject(JSON.parse(await file.text()));
  // Novo id: importar não sobrescreve um projeto salvo com o mesmo arquivo de origem.
  return { ...p, id: uid() };
}

const csv = (rows: (string | number | null)[][]): Blob => {
  const esc = (v: string | number | null) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  return new Blob(['﻿' + rows.map((r) => r.map(esc).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
};

export function exportPatchCSV(p: Project): void {
  const rows = patchRows(p).map((r) => [r.channel, r.name, r.position, r.unit, r.purpose, r.color, r.gobo, r.mode, r.channels, r.universe, r.address, r.circuit, r.powerW]);
  download(csv([['Canal', 'Aparelho', 'Posição', 'Unidade', 'Propósito', 'Cor', 'Gobo', 'Modo', 'Canais DMX', 'Universo', 'Endereço', 'Circuito', 'Potência (W)'], ...rows]), `${slug(p.meta.name)}-patch-dmx.csv`);
}

export function exportInputCSV(p: Project): void {
  const inputs = [...p.inputs].sort((a, b) => a.ch - b.ch).map((i) => [i.ch, i.source, i.mic, i.stand, i.phantom ? 'Sim' : '', i.notes]);
  const mixes = [...p.mixes].sort((a, b) => a.n - b.n).map((m) => [`Mix ${m.n}`, m.name, m.kind, '', '', m.notes]);
  download(csv([['Canal', 'Fonte', 'Microfone / DI', 'Pedestal', '48 V', 'Observações'], ...inputs, [], ['Mix', 'Destino', 'Tipo', '', '', 'Observações'], ...mixes]), `${slug(p.meta.name)}-input-list.csv`);
}

export async function exportPNG(p: Project): Promise<void> {
  download(await snapshot([...LAYER_IDS]), `${slug(p.meta.name)}-mapa.png`);
}

const readDataUrl = (file: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });

const imageSize = (url: string): Promise<{ w: number; h: number }> =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ w: img.naturalWidth || 1000, h: img.naturalHeight || 1000 });
    img.onerror = () => reject(new Error('Imagem inválida'));
    img.src = url;
  });

async function pdfFirstPage(file: File): Promise<string> {
  const pdfjs = await import('pdfjs-dist');
  const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  const page = await doc.getPage(1);
  const base = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: Math.min(3, 2400 / Math.max(base.width, base.height)) });
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  await page.render({ canvas, canvasContext: canvas.getContext('2d')!, viewport }).promise;
  return canvas.toDataURL('image/png');
}

// Planta de fundo a partir de imagem, SVG ou primeira página de PDF. Entra com 20 m de largura, centrada no palco.
export async function readBackground(file: File): Promise<Background> {
  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  const dataUrl = isPdf ? await pdfFirstPage(file) : await readDataUrl(file);
  const { w, h } = await imageSize(dataUrl);
  const widthM = 20;
  const aspect = h / w;
  return { id: uid(), name: file.name, dataUrl, x: -widthM / 2, y: (-widthM * aspect) / 2, widthM, aspect, opacity: 0.6 };
}
