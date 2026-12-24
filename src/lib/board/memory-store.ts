import { newId } from "./model";
import { sampleBoard } from "./sample";
import type { BoardData, BoardStore, RequestPatch } from "./types";

type Group = Record<string, object | null> | undefined;

function mergeGroup<T extends object>(current: Record<string, T>, changes: Group) {
  const next: Record<string, T> = { ...current };
  for (const [id, value] of Object.entries(changes ?? {})) {
    if (value === null) delete next[id];
    else next[id] = { ...next[id], ...value };
  }
  return next;
}

/** Tablero de ejemplo: funciona igual que el real, pero vive en memoria y se pierde al recargar. */
export function createMemoryStore(): BoardStore {
  let data: BoardData = sampleBoard();
  const listeners = new Set<(data: BoardData) => void>();
  const save = async (next: Partial<BoardData>) => {
    data = { ...data, ...next };
    listeners.forEach((listener) => listener(data));
  };
  const patched = ({ steps, log, ...fields }: RequestPatch) => (r: BoardData["requests"][number]) => ({
    ...r,
    ...fields,
    steps: mergeGroup(r.steps, steps),
    log: mergeGroup(r.log, log),
  });

  return {
    subscribe(onData) {
      listeners.add(onData);
      onData(data);
      return () => listeners.delete(onData);
    },
    async createRequest(request) {
      const number = Math.max(0, ...data.requests.map((r) => r.number)) + 1;
      await save({ requests: [...data.requests, { ...request, id: newId(), number }] });
      return number;
    },
    updateRequest: (id, patch) => save({ requests: data.requests.map((r) => (r.id === id ? patched(patch)(r) : r)) }),
    deleteRequest: (id) => save({ requests: data.requests.filter((r) => r.id !== id) }),
    createProject: (id, project) => save({ projects: [...data.projects, { ...project, id }] }),
    updateProject: (id, patch) => save({ projects: data.projects.map((p) => (p.id === id ? { ...p, ...patch } : p)) }),
    saveStages: (stages) => save({ stages }),
  };
}
