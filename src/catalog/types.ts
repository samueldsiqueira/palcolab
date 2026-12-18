import type { StageIconKey } from 'stagekit-icons';
import type { LayerId } from '../domain/schema';

export type SymbolId =
  | 'bar' | 'truss' | 'tower' | 'tripod' | 'hoist' | 'riser'
  | 'ellipsoidal' | 'fresnel' | 'pc' | 'par' | 'parled' | 'flood' | 'cyc' | 'footlight' | 'ledbar' | 'followspot'
  | 'movingspot' | 'movingwash' | 'movingbeam' | 'strobe' | 'blinder' | 'laser' | 'fog'
  | 'console' | 'rack' | 'box' | 'power'
  | 'linearray' | 'sub' | 'speaker' | 'wedge' | 'iem'
  | 'mic' | 'di' | 'drums' | 'amp' | 'keys' | 'percussion' | 'dj' | 'person'
  | 'screen' | 'pulpit' | 'chair' | 'podium' | 'text';

export interface Mode {
  name: string;
  channels: number;
}

export interface CatalogItem {
  id: string;
  name: string;
  layer: LayerId;
  category: string;
  symbol: SymbolId;
  // Ícone próprio do item; sem ele vale o ícone padrão do símbolo.
  icon?: StageIconKey;
  // Pegada desenhada na planta, em metros.
  w: number;
  h: number;
  powerW: number;
  weightKg: number;
  color?: string;
  // Tamanho variável: 'w' só largura, 'wh' largura e profundidade. `step` é o módulo de encaixe em metros.
  resize?: 'w' | 'wh';
  step?: number;
  // Painel vertical: altura padrão em metros; potência e peso passam a valer por m² de face (largura × altura).
  tall?: number;
  perM2?: { powerW: number; weightKg: number };
  // Luz
  modes?: Mode[];
  hang?: boolean;
  // Estrutura: vara/treliça que recebe aparelhos.
  bar?: { length: number; maxLoadKg: number };
  // Som: cria linha na input list ou mix de monitor ao ser colocado.
  audio?: 'input' | 'mix';
  mic?: string;
  stand?: string;
  phantom?: boolean;
  mixKind?: string;
}
