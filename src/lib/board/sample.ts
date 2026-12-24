/** Tareas inventadas para el modo de prueba. */

import { DAY, toIso } from "./dates";
import { defaultStages, emptyRequest } from "./model";
import type { BoardData, BoardRequest } from "./types";

type Sample = {
  project: string;
  stage: string;
  title: string;
  /** Entrega, en días desde hoy. */
  due?: number;
  owner?: string;
  priority?: string;
  type?: string;
  /** Días desde la última novedad. */
  idle: number;
  waitingFor?: string;
  /** Pasos hechos y totales. */
  steps?: [number, number];
  notes?: string[];
};

const samples: Sample[] = [
  { project: "a", stage: "todo", title: "Buscar repuestos por código de barras", idle: 0 },
  { project: "b", stage: "todo", title: "Que el bot avise cuando un precio está vencido", type: "Mejora", idle: 1 },
  { project: "a", stage: "analysis", title: "Importar la lista de precios del proveedor", due: 9, owner: "Ana", priority: "Alta", idle: 2, waitingFor: "una planilla de ejemplo", notes: ["Pidieron que se actualice sola los lunes."] },
  { project: "c", stage: "analysis", title: "Armar el temario para supervisores", due: 14, owner: "Martín", type: "Consulta", idle: 9 },
  { project: "a", stage: "development", title: "Exportar los pedidos a Excel", due: 3, owner: "Ana", idle: 1, steps: [2, 4], notes: ["Alcanza con las columnas de la vista actual."] },
  { project: "b", stage: "development", title: "Responder presupuestos fuera de horario", due: -2, owner: "Martín", priority: "Alta", type: "Mejora", idle: 3, steps: [3, 5], notes: ["Se corrió porque cambiaron los horarios.", "Quieren que de noche solo tome los datos y conteste a la mañana."] },
  { project: "a", stage: "development", title: "El total no suma el IVA en pedidos con descuento", due: 0, owner: "Ana", priority: "Alta", type: "Error", idle: 0, steps: [1, 2] },
  { project: "b", stage: "testing", title: "Derivar a una persona cuando el cliente lo pide", due: 1, owner: "Martín", idle: 2, waitingFor: "que confirmen a qué número derivar", steps: [4, 4], notes: ["Probado con tres conversaciones reales."] },
  { project: "a", stage: "delivered", title: "Ingreso con usuario y contraseña", due: -12, owner: "Ana", priority: "Alta", idle: 11, steps: [3, 3] },
  { project: "b", stage: "delivered", title: "Conectar el bot con WhatsApp", due: -20, owner: "Martín", priority: "Alta", idle: 18, steps: [5, 5] },
  { project: "c", stage: "delivered", title: "Charla inicial con el equipo de planta", due: -6, owner: "Martín", type: "Consulta", idle: 6 },
  { project: "b", stage: "ideas", title: "Que el bot mande una foto del producto", priority: "Baja", type: "Mejora", idle: 12 },
  { project: "a", stage: "ideas", title: "Guardar las búsquedas más usadas", priority: "Baja", type: "Mejora", idle: 20, notes: ["Surgió en una charla. No es urgente."] },
];

const stepNames = ["Definir el alcance", "Preparar los datos", "Armar la primera versión", "Probar con casos reales", "Ajustar los textos"];
const by = { uid: "ejemplo", name: "" };

function build(sample: Sample, index: number): BoardRequest {
  const last = Date.now() - sample.idle * DAY - 36e5;
  const createdAt = last - 5 * DAY;
  const path = sample.stage === "ideas" ? defaultStages.slice(0, 1) : defaultStages.slice(1, defaultStages.findIndex((s) => s.id === sample.stage) + 1);
  const log: BoardRequest["log"] = { created: { at: createdAt, kind: "created", text: `Entró en ${path[0].name}`, by } };
  path.slice(1).forEach((stage, i) => {
    log[`move${i}`] = { at: last - (path.length - 2 - i) * DAY, kind: "move", text: `Pasó de ${path[i].name} a ${stage.name}`, by };
  });
  sample.notes?.forEach((text, i) => (log[`note${i}`] = { at: last - i * 2 * DAY + 6e5, kind: "note", text, by }));
  if (sample.waitingFor) log.waiting = { at: last + 9e5, kind: "waiting", text: "Quedó esperando al cliente", by };
  const [done, total] = sample.steps ?? [0, 0];
  return {
    ...emptyRequest,
    id: `ejemplo${index}`,
    number: index + 1,
    title: sample.title,
    projectId: sample.project,
    stageId: sample.stage,
    type: sample.type ?? emptyRequest.type,
    priority: sample.priority ?? emptyRequest.priority,
    owner: sample.owner ?? "",
    requestedOn: toIso(new Date(createdAt)),
    dueOn: sample.due === undefined ? "" : toIso(new Date(Date.now() + sample.due * DAY)),
    order: index,
    createdAt,
    closedAt: sample.stage === "delivered" ? last : 0,
    waiting: Boolean(sample.waitingFor),
    waitingFor: sample.waitingFor ?? "",
    steps: Object.fromEntries(stepNames.slice(0, total).map((text, order) => [`paso${order}`, { text, done: order < done, order }])),
    log,
  };
}

export const sampleBoard = (): BoardData => ({
  stages: defaultStages,
  projects: [
    { id: "a", name: "Portal de repuestos", client: "Taller metalúrgico", color: 0, createdAt: 1, archived: false },
    { id: "b", name: "Bot de presupuestos", client: "Distribuidora", color: 4, createdAt: 2, archived: false },
    { id: "c", name: "Capacitación en IA", client: "Planta textil", color: 3, createdAt: 3, archived: false },
  ],
  requests: samples.map(build),
});
