import Dexie, { type Table } from 'dexie';
import { parseProject, type Project } from '../domain/schema';
import { useEditor } from './editor';

interface Row {
  id: string;
  name: string;
  updatedAt: number;
  data: Project;
}

class Db extends Dexie {
  projects!: Table<Row, string>;
  constructor() {
    super('palcolab');
    this.version(1).stores({ projects: 'id, updatedAt' });
  }
}

const db = new Db();
const LAST_KEY = 'palcolab:last';

export async function saveProject(p: Project): Promise<void> {
  await db.projects.put({ id: p.id, name: p.meta.name, updatedAt: Date.now(), data: p });
  localStorage.setItem(LAST_KEY, p.id);
}

export async function listProjects(): Promise<{ id: string; name: string; updatedAt: number }[]> {
  const rows = await db.projects.orderBy('updatedAt').reverse().toArray();
  return rows.map(({ id, name, updatedAt }) => ({ id, name, updatedAt }));
}

export async function loadProject(id: string): Promise<Project | null> {
  const row = await db.projects.get(id);
  if (!row) return null;
  try {
    return parseProject(row.data);
  } catch {
    return null;
  }
}

export const deleteProject = (id: string) => db.projects.delete(id);

export async function loadLast(): Promise<Project | null> {
  const id = localStorage.getItem(LAST_KEY);
  return id ? loadProject(id) : null;
}

// Salva no IndexedDB pouco depois de cada alteração do projeto.
export function startAutosave(onSaved: (at: number) => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return useEditor.subscribe((state, prev) => {
    if (state.project === prev.project) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      saveProject(useEditor.getState().project).then(() => onSaved(Date.now()), () => undefined);
    }, 600);
  });
}
