export const UNIVERSE_SIZE = 512;

export interface Patchable {
  id: string;
  channels: number;
  universe: number;
}

export interface PatchResult {
  id: string;
  universe: number;
  address: number;
}

// Endereça em sequência dentro do universo de cada aparelho; ao estourar 512, passa para o próximo universo.
export function autoPatch(items: Patchable[]): PatchResult[] {
  const next = new Map<number, number>();
  return items.map((item) => {
    const need = Math.max(1, Math.min(UNIVERSE_SIZE, item.channels));
    let universe = Math.max(1, item.universe);
    let address = next.get(universe) ?? 1;
    while (address + need - 1 > UNIVERSE_SIZE) {
      universe += 1;
      address = next.get(universe) ?? 1;
    }
    next.set(universe, address + need);
    return { id: item.id, universe, address };
  });
}

export interface Addressed extends PatchResult {
  channels: number;
}

// Pares de aparelhos cujas faixas de endereço se sobrepõem no mesmo universo.
export function findOverlaps(items: Addressed[]): [string, string][] {
  const out: [string, string][] = [];
  const sorted = [...items].sort((a, b) => a.universe - b.universe || a.address - b.address);
  for (let i = 0; i < sorted.length; i++) {
    for (let j = i + 1; j < sorted.length; j++) {
      const a = sorted[i];
      const b = sorted[j];
      if (b.universe !== a.universe) break;
      if (b.address <= a.address + Math.max(1, a.channels) - 1) out.push([a.id, b.id]);
      else break;
    }
  }
  return out;
}
