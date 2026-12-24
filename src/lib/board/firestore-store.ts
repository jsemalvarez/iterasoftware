import { collection, deleteDoc, deleteField, doc, onSnapshot, runTransaction, setDoc, updateDoc, type DocumentData, type QuerySnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { defaultStages, emptyProject, emptyRequest, newId } from "./model";
import type { BoardStore, BoardRequest, Project, RequestPatch, Stage } from "./types";

/** Pasa los cambios a rutas (`steps.abc.done`), para no pisar lo que otra persona tocó en la misma tarea. */
export function toPaths({ steps, log, ...fields }: RequestPatch): DocumentData {
  const paths: DocumentData = { ...fields };
  for (const [group, all] of [["steps", steps], ["log", log]] as const) {
    for (const [id, value] of Object.entries(all ?? {})) {
      if (value === null) paths[`${group}.${id}`] = deleteField();
      else for (const [key, part] of Object.entries(value)) paths[`${group}.${id}.${key}`] = part;
    }
  }
  return paths;
}

/** Completa lo que falte, por si alguien tocó un documento a mano desde la consola. */
const read = <T extends { id: string }>(snapshot: QuerySnapshot, empty: Omit<T, "id">) =>
  snapshot.docs.map((d) => ({ ...empty, ...d.data(), id: d.id }) as T);

export function createFirestoreStore(): BoardStore {
  const base = db();
  const request = (id: string) => doc(base, "requests", id);
  const project = (id: string) => doc(base, "projects", id);
  const settings = doc(base, "settings", "board");
  const counter = doc(base, "settings", "counter");
  let lastCreate: Promise<unknown> = Promise.resolve();

  return {
    subscribe(onData, onError) {
      let requests: BoardRequest[] | undefined;
      let projects: Project[] | undefined;
      let stages: Stage[] | undefined;
      const push = () => {
        if (requests && projects && stages) onData({ requests, projects, stages });
      };
      const stops = [
        onSnapshot(collection(base, "requests"), (all) => { requests = read<BoardRequest>(all, { ...emptyRequest, number: 0 }); push(); }, onError),
        onSnapshot(collection(base, "projects"), (all) => { projects = read<Project>(all, emptyProject); push(); }, onError),
        onSnapshot(settings, (saved) => { stages = saved.data()?.stages?.length ? saved.data()!.stages : defaultStages; push(); }, onError),
      ];
      return () => stops.forEach((stop) => stop());
    },

    createRequest(data) {
      // El número sale de un contador compartido: dos personas cargando a la vez no repiten.
      const create = () =>
        runTransaction(base, async (transaction) => {
          const saved = await transaction.get(counter);
          const number = Number(saved.data()?.requests ?? 0) + 1;
          transaction.set(counter, { requests: number });
          transaction.set(request(newId()), { ...data, number });
          return number;
        });
      const created = lastCreate.then(create, create);
      lastCreate = created;
      return created;
    },

    updateRequest: (id, patch) => updateDoc(request(id), toPaths(patch)),
    deleteRequest: (id) => deleteDoc(request(id)),
    createProject: (id, data) => setDoc(project(id), data),
    updateProject: (id, patch) => updateDoc(project(id), patch),
    saveStages: (stages) => setDoc(settings, { stages }),
  };
}
