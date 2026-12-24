/**
 * Qué guarda el tablero. Los nombres son los de los documentos de Firestore: cambiarlos deja afuera lo ya cargado.
 * Lo que en pantalla es una tarea, acá y en Firestore es un `request`.
 */

/** `idea`: no es trabajo comprometido, no cuenta como pendiente. `done`: la tarea queda entregada. */
export type StageKind = "work" | "idea" | "done";
export type Stage = { id: string; name: string; kind: StageKind };

export const priorities = ["Alta", "Media", "Baja"];
export const requestTypes = ["Función nueva", "Mejora", "Error", "Consulta"];

export type Step = { text: string; done: boolean; order: number };

export type LogEntry = {
  at: number;
  kind: "created" | "move" | "due" | "owner" | "waiting" | "note";
  text: string;
  by: { uid: string; name: string };
};

export type BoardRequest = {
  id: string;
  number: number;
  title: string;
  details: string;
  projectId: string;
  type: string;
  priority: string;
  owner: string;
  requestedBy: string;
  /** Fechas como AAAA-MM-DD, o vacío. */
  requestedOn: string;
  dueOn: string;
  stageId: string;
  order: number;
  createdAt: number;
  /** Cuándo se entregó; 0 si sigue abierta. */
  closedAt: number;
  waiting: boolean;
  waitingFor: string;
  archived: boolean;
  steps: Record<string, Step>;
  log: Record<string, LogEntry>;
};

export type Project = { id: string; name: string; client: string; color: number; createdAt: number; archived: boolean };

export type BoardData = { requests: BoardRequest[]; projects: Project[]; stages: Stage[] };

/** Lo que se completa al cargar una tarea. */
export type RequestDraft = Pick<
  BoardRequest,
  "title" | "details" | "projectId" | "type" | "priority" | "owner" | "requestedBy" | "requestedOn" | "dueOn" | "stageId"
>;

/** Cambios sobre una tarea. En `steps` y `log`, `null` quita esa entrada. */
export type RequestPatch = Partial<Omit<BoardRequest, "id" | "number" | "steps" | "log">> & {
  steps?: Record<string, Partial<Step> | null>;
  log?: Record<string, LogEntry | null>;
};

export interface BoardStore {
  subscribe(onData: (data: BoardData) => void, onError: (error: unknown) => void): () => void;
  /** Devuelve el número que le tocó. */
  createRequest(request: Omit<BoardRequest, "id" | "number">): Promise<number>;
  updateRequest(id: string, patch: RequestPatch): Promise<void>;
  deleteRequest(id: string): Promise<void>;
  createProject(id: string, project: Omit<Project, "id">): Promise<void>;
  updateProject(id: string, patch: Partial<Omit<Project, "id">>): Promise<void>;
  saveStages(stages: Stage[]): Promise<void>;
}
