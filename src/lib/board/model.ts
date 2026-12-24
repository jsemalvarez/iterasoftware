/** Reglas del tablero: qué cuenta como pendiente, qué está trabado, cómo se ordena. */

import { DAY, daysUntil, shortDate, toIso } from "./dates";
import type { BoardData, BoardRequest, LogEntry, Project, RequestDraft, Stage, Step } from "./types";

export const defaultStages: Stage[] = [
  { id: "ideas", name: "Ideas", kind: "idea" },
  { id: "todo", name: "Por hacer", kind: "work" },
  { id: "analysis", name: "En análisis", kind: "work" },
  { id: "development", name: "En desarrollo", kind: "work" },
  { id: "testing", name: "En prueba", kind: "work" },
  { id: "delivered", name: "Entregadas", kind: "done" },
];

export const emptyRequest: Omit<BoardRequest, "id" | "number"> = {
  title: "",
  details: "",
  projectId: "",
  type: "Función nueva",
  priority: "Media",
  owner: "",
  requestedBy: "",
  requestedOn: "",
  dueOn: "",
  stageId: "",
  order: 0,
  createdAt: 0,
  closedAt: 0,
  waiting: false,
  waitingFor: "",
  archived: false,
  steps: {},
  log: {},
};

export const emptyProject: Omit<Project, "id"> = { name: "", client: "", color: 0, createdAt: 0, archived: false };

export const projectColors = [
  "light-dark(#0b62c4, #7cb8ff)",
  "light-dark(#a8330f, #ff9d76)",
  "light-dark(#7a2fb0, #cf9dff)",
  "light-dark(#0b6e6e, #5fd3d0)",
  "light-dark(#a91e63, #ff92bd)",
  "light-dark(#6b5a00, #e6cf4e)",
  "light-dark(#3d4a9e, #a5b1ff)",
  "light-dark(#4b5560, #c3ced9)",
];

export const projectColor = (project?: Project) => (project ? projectColors[project.color % projectColors.length] : "var(--muted)");

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Donde entra una tarea si no se elige otra columna. */
export const entryStage = (stages: Stage[]) => stages.find((s) => s.kind === "work") ?? stages[0];
export const stageOf = (data: BoardData, r: BoardRequest) => data.stages.find((s) => s.id === r.stageId) ?? entryStage(data.stages);
export const projectOf = (data: BoardData, r: BoardRequest) => data.projects.find((p) => p.id === r.projectId);

export const isActive = (data: BoardData, r: BoardRequest) => !r.archived && !projectOf(data, r)?.archived;
/** Trabajo del proyecto: las ideas no suman a su avance. */
export const isWork = (data: BoardData, r: BoardRequest) => isActive(data, r) && stageOf(data, r).kind !== "idea";
export const isOpen = (data: BoardData, r: BoardRequest) => isActive(data, r) && stageOf(data, r).kind === "work";

export const logOf = (r: BoardRequest) => entries<LogEntry>(r.log).sort((a, b) => b.at - a.at);
export const stepsOf = (r: BoardRequest) => entries<Step>(r.steps).sort((a, b) => a.order - b.order);
const entries = <T>(all: Record<string, T>) => Object.entries(all).map(([id, value]) => ({ id, ...value }));

/** Días sin movimientos ni notas. */
export function idleDays(r: BoardRequest) {
  const last = Math.max(r.createdAt, ...Object.values(r.log).map((e) => e.at));
  return Math.floor((Date.now() - last) / DAY);
}
export const IDLE_LIMIT = 7;

export type FocusId = "late" | "waiting" | "idle";
export const focuses: { id: FocusId; label: string; hint?: string; test: (data: BoardData, r: BoardRequest) => boolean }[] = [
  { id: "late", label: "Atrasadas", test: (data, r) => isOpen(data, r) && (daysUntil(r.dueOn) ?? 0) < 0 },
  { id: "waiting", label: "Esperan al cliente", test: (data, r) => isOpen(data, r) && r.waiting },
  {
    id: "idle",
    label: "Sin novedades",
    hint: `Tareas abiertas sin movimientos ni notas en ${IDLE_LIMIT} días o más`,
    test: (data, r) => isOpen(data, r) && idleDays(r) >= IDLE_LIMIT,
  },
];

const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

export type Filter = { projectId: string; query: string; focus: FocusId | "" };

export function matches(data: BoardData, r: BoardRequest, { projectId, query, focus }: Filter) {
  if (projectId && r.projectId !== projectId) return false;
  if (focus && !focuses.find((f) => f.id === focus)!.test(data, r)) return false;
  if (!query.trim()) return true;
  const project = projectOf(data, r);
  const text = plain([r.number, r.title, r.details, r.requestedBy, r.owner, r.type, project?.name, project?.client].join(" "));
  return plain(query)
    .trim()
    .split(/\s+/)
    .every((word) => text.includes(word));
}

/** Tareas de una columna en orden: las entregadas, de la más nueva a la más vieja. */
export const inStage = (data: BoardData, stage: Stage) =>
  data.requests
    .filter((r) => isActive(data, r) && stageOf(data, r).id === stage.id)
    .sort((a, b) => (stage.kind === "done" ? b.closedAt - a.closedAt : a.order - b.order || a.createdAt - b.createdAt));

export const nextOrder = (data: BoardData, stage: Stage) => Math.max(0, ...inStage(data, stage).map((r) => r.order)) + 1;

export const sortedProjects = (data: BoardData) => data.projects.filter((p) => !p.archived).sort((a, b) => a.createdAt - b.createdAt);

/** En el formulario, en vez del id: crear un proyecto junto con la tarea. */
export const NEW_PROJECT = "+";

export const emptyDraft = (data: BoardData, projectId: string): RequestDraft => ({
  title: "",
  details: "",
  projectId: projectId || (sortedProjects(data)[0]?.id ?? NEW_PROJECT),
  type: emptyRequest.type,
  priority: emptyRequest.priority,
  owner: "",
  requestedBy: "",
  requestedOn: toIso(),
  dueOn: "",
  stageId: entryStage(data.stages).id,
});

/** Estado del proyecto listo para mandarle al cliente. Las ideas son internas: no salen. */
export function clientSummary(data: BoardData, project: Project) {
  const lines = [`${project.name}: estado al ${new Date().toLocaleDateString("es-AR")}`];
  const block = (title: string, items: string[]) => {
    if (items.length) lines.push("", title, ...items);
  };
  const own = data.requests.filter((r) => r.projectId === project.id);
  block(
    "Necesitamos de ustedes",
    own.filter((r) => isOpen(data, r) && r.waiting).map((r) => `- ${r.title} (tarea ${r.number})${r.waitingFor ? `: ${r.waitingFor}` : ""}`),
  );
  for (const stage of data.stages) {
    if (stage.kind === "idea") continue;
    const done = stage.kind === "done";
    block(
      done ? `${stage.name} en los últimos 30 días` : stage.name,
      inStage(data, stage)
        .filter((r) => r.projectId === project.id && (!done || Date.now() - r.closedAt < 30 * DAY))
        .map((r) => `- ${r.title} (tarea ${r.number})${done ? `, ${shortDate(r.closedAt)}` : r.dueOn ? `, entrega ${shortDate(r.dueOn)}` : ""}`),
    );
  }
  if (lines.length === 1) lines.push("", "Sin tareas abiertas.");
  return lines.join("\n");
}
