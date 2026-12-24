"use client";

import { useEffect, useEffectEvent, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useMember, type Member } from "@/components/panel/session";
import { button, field, primaryButton } from "@/components/panel/ui";
import { now, toIso } from "@/lib/board/dates";
import { createFirestoreStore } from "@/lib/board/firestore-store";
import { createMemoryStore } from "@/lib/board/memory-store";
import {
  count,
  emptyDraft,
  emptyRequest,
  entryStage,
  focuses,
  inStage,
  isActive,
  isWork,
  matches,
  newId,
  NEW_PROJECT,
  nextOrder,
  projectColor,
  projectColors,
  projectOf,
  sortedProjects,
  stageOf,
  type FocusId,
} from "@/lib/board/model";
import type { BoardData, BoardRequest, BoardStore, LogEntry, Project, RequestDraft, RequestPatch, Stage } from "@/lib/board/types";
import { Card } from "./card";
import { NewRequest, RequestSheet } from "./request-sheet";
import { ArchiveDialog, ProjectDialog, StagesDialog, SummaryDialog } from "./side-dialogs";
import { useCardDrag, type DropTarget } from "./use-card-drag";

export function Board() {
  const { member, preview } = useMember();
  const [store] = useState<BoardStore>(() => (preview ? createMemoryStore() : createFirestoreStore()));
  const [data, setData] = useState<BoardData | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(
    () =>
      store.subscribe(setData, (error) => {
        console.error("[tablero] No se pudieron leer los datos:", error);
        setFailed(true);
      }),
    [store],
  );

  if (failed) return <Message>No pudimos leer las tareas. Revisá la conexión y volvé a cargar la página.</Message>;
  if (!data) return <Message>Cargando las tareas…</Message>;
  return <BoardView data={data} store={store} member={member} />;
}

const Message = ({ children }: { children: ReactNode }) => (
  <p role="status" className="p-4 text-muted">
    {children}
  </p>
);

type Open = { view: "new" | "stages" | "archive" | "summary" } | { view: "request"; id: string } | { view: "project"; id?: string } | null;
type Notice = { text: string; undo?: () => void };

const DONE_SHOWN = 15;
const PROJECT_KEY = "panel-tablero-proyecto";

function rememberedProject() {
  try {
    return localStorage.getItem(PROJECT_KEY) ?? "";
  } catch {
    return "";
  }
}

/** Tarea nombrada en la dirección, como `#tarea-12`. */
function requestInUrl(data: BoardData) {
  const number = /^#tarea-(\d+)$/.exec(location.hash)?.[1];
  return data.requests.find((r) => r.number === Number(number));
}

function BoardView({ data, store, member }: { data: BoardData; store: BoardStore; member: Member }) {
  const [chosen, setChosen] = useState(rememberedProject);
  const [query, setQuery] = useState("");
  const [focus, setFocus] = useState<FocusId | "">("");
  const [composing, setComposing] = useState("");
  const [showAll, setShowAll] = useState<string[]>([]);
  const [draft, setDraft] = useState<RequestDraft | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<Notice | null>(null);
  const [open, setOpen] = useState<Open>(() => {
    const request = requestInUrl(data);
    return request ? { view: "request", id: request.id } : null;
  });
  const board = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const refocus = useRef("");

  const projects = sortedProjects(data);
  const project = projects.find((p) => p.id === chosen);
  const projectId = project?.id ?? "";
  const filter = { projectId, query, focus };
  const visible = (stage: Stage) => inStage(data, stage).filter((r) => matches(data, r, filter));
  const opened = open?.view === "request" ? data.requests.find((r) => r.id === open.id) : undefined;
  const isEmpty = !data.requests.length && !data.projects.length;

  /* ── Avisos ── */
  const notify = (text: string, undo?: () => void) => setNotice({ text, undo });
  useEffect(() => {
    if (!notice) return;
    const wait = setTimeout(() => setNotice(null), notice.undo ? 9000 : 6000);
    return () => clearTimeout(wait);
  }, [notice]);

  const save = (work: Promise<unknown>) =>
    work.then(
      () => true,
      (error) => {
        console.error("[tablero] No se guardó:", error);
        notify(error?.code === "permission-denied" ? "No se guardó: tu cuenta no tiene permiso." : "No se guardó. Revisá la conexión y probá de nuevo.");
        return false;
      },
    );

  /* ── Cambios ── */
  const entry = (kind: LogEntry["kind"], text: string): Record<string, LogEntry> => ({
    [newId()]: { at: now(), kind, text, by: { uid: member.uid, name: member.name } },
  });
  const update = (id: string, patch: RequestPatch) => void save(store.updateRequest(id, patch));

  function move(r: BoardRequest, to: Stage, order?: number) {
    const from = stageOf(data, r);
    if (from.id === to.id) return order === undefined ? undefined : update(r.id, { order });
    const log = entry("move", `Pasó de ${from.name} a ${to.name}`);
    const done = to.kind === "done";
    update(r.id, {
      stageId: to.id,
      order: order ?? nextOrder(data, to),
      closedAt: done ? now() : 0,
      ...(done ? { waiting: false, waitingFor: "" } : {}),
      log,
    });
    notify(`La tarea ${r.number} pasó a ${to.name}.`, () =>
      update(r.id, {
        stageId: from.id,
        order: r.order,
        closedAt: r.closedAt,
        waiting: r.waiting,
        waitingFor: r.waitingFor,
        log: { [Object.keys(log)[0]]: null },
      }),
    );
  }

  async function create(fields: Partial<RequestDraft>) {
    const stage = data.stages.find((s) => s.id === fields.stageId) ?? entryStage(data.stages);
    const createdAt = now();
    const work = store.createRequest({
      ...emptyRequest,
      requestedOn: toIso(),
      ...fields,
      stageId: stage.id,
      order: nextOrder(data, stage),
      createdAt,
      closedAt: stage.kind === "done" ? createdAt : 0,
      log: entry("created", `Entró en ${stage.name}`),
    });
    return (await save(work)) ? work : null;
  }

  function createProject(fields: Pick<Project, "name" | "client" | "color">) {
    const id = newId();
    void save(store.createProject(id, { ...fields, createdAt: now(), archived: false }));
    return id;
  }

  async function submitDraft(values: RequestDraft, projectName: string) {
    const isNew = values.projectId === NEW_PROJECT;
    const id = isNew ? createProject({ name: projectName, client: "", color: data.projects.length % projectColors.length }) : values.projectId;
    setDraft(null);
    setOpen(null);
    if (projectId && projectId !== id) choose("");
    setQuery("");
    setFocus("");
    const number = await create({ ...values, title: values.title.trim(), details: values.details.trim(), owner: values.owner.trim(), requestedBy: values.requestedBy.trim(), projectId: id });
    if (number) notify(`Tarea ${number} guardada.`);
    // No se guardó: lo escrito vuelve al formulario
    else setDraft({ ...values, projectId: id });
  }

  function choose(id: string) {
    setChosen(id);
    try {
      localStorage.setItem(PROJECT_KEY, id);
    } catch {}
  }

  function archiveProject(p: Project) {
    void save(store.updateProject(p.id, { archived: true }));
    notify(`${p.name} quedó archivado con sus tareas.`, () => void save(store.updateProject(p.id, { archived: false })));
    setOpen(null);
  }

  function archive(r: BoardRequest) {
    update(r.id, { archived: true });
    notify(`La tarea ${r.number} quedó archivada.`, () => update(r.id, { archived: false }));
    setOpen(null);
  }

  /* ── Arrastre ── */
  const { drag, onPointerDown, justDropped } = useCardDrag(board, (id: string, { stageId, index }: DropTarget) => {
    const r = data.requests.find((x) => x.id === id);
    const stage = data.stages.find((s) => s.id === stageId);
    if (!r || !stage) return;
    const all = visible(stage);
    if (all.findIndex((x) => x.id === id) === index) return;
    const rest = all.filter((x) => x.id !== id);
    const before = rest[index - 1]?.order;
    const after = rest[index]?.order;
    move(r, stage, before !== undefined && after !== undefined ? (before + after) / 2 : before !== undefined ? before + 1 : after !== undefined ? after - 1 : 1);
  });

  /* ── Teclado, foco y dirección ── */
  // La tarjeta movida o editada se redibuja en otra columna: se le devuelve el foco
  useEffect(() => {
    if (!refocus.current || open || document.activeElement !== document.body) return;
    document.querySelector<HTMLElement>(`[data-card="${refocus.current}"]`)?.focus();
  });

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || open || (e.target as Element).matches?.("input, textarea, select")) return;
    if (e.key === "n") {
      e.preventDefault();
      setOpen({ view: "new" });
    }
    if (e.key === "/") {
      e.preventDefault();
      search.current?.focus();
    }
  });
  const onHash = useEffectEvent(() => {
    const request = requestInUrl(data);
    if (request) setOpen({ view: "request", id: request.id });
  });
  useEffect(() => {
    const forget = () => (refocus.current = "");
    const key = (e: KeyboardEvent) => onKey(e);
    const hash = () => onHash();
    window.addEventListener("keydown", key);
    window.addEventListener("hashchange", hash);
    window.addEventListener("pointerdown", forget, true);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("hashchange", hash);
      window.removeEventListener("pointerdown", forget, true);
    };
  }, []);

  const openNumber = opened?.number;
  useEffect(() => {
    const url = location.pathname + location.search + (openNumber ? `#tarea-${openNumber}` : "");
    if (url !== location.pathname + location.search + location.hash) window.history.replaceState(null, "", url);
  }, [openNumber]);

  const close = () => {
    if (open?.view === "request") refocus.current = open.id;
    setOpen(null);
  };

  const toast = notice && (
    <div role="status" className="fixed bottom-4 left-1/2 z-50 flex min-h-12 w-max max-w-[calc(100vw-24px)] -translate-x-1/2 items-center gap-4 rounded-[10px] bg-foreground px-4 py-2 text-background shadow-xl">
      {notice.text}
      {notice.undo && (
        <button
          type="button"
          className="min-h-9 shrink-0 font-bold underline underline-offset-4"
          onClick={() => {
            notice.undo?.();
            setNotice(null);
          }}
        >
          Deshacer
        </button>
      )}
    </div>
  );
  const common = { data, onClose: close, toast };
  const edited = open?.view === "project" ? data.projects.find((p) => p.id === open.id) : undefined;

  return (
    <div className="flex h-full min-h-[30rem] flex-col">
      <h1 className="sr-only">Tablero de tareas</h1>

      {!isEmpty && (
        <nav aria-label="Proyectos" className="panel panel-dark flex shrink-0 gap-2 overflow-x-auto px-4 py-3">
          <ProjectTab name="Todos" requests={data.requests.filter((r) => isWork(data, r))} data={data} pressed={!projectId} onClick={() => choose("")} />
          {projects.map((p) => (
            <ProjectTab
              key={p.id}
              name={p.name}
              client={p.client}
              color={projectColor(p)}
              requests={data.requests.filter((r) => isWork(data, r) && r.projectId === p.id)}
              data={data}
              pressed={p.id === projectId}
              onClick={() => choose(p.id === projectId ? "" : p.id)}
            />
          ))}
          <button type="button" onClick={() => setOpen({ view: "project" })} className="shrink-0 rounded-lg border border-dashed border-[#4a5a6b] px-4 font-medium hover:border-foreground">
            Agregar proyecto
          </button>
        </nav>
      )}

      {!isEmpty && (
        <div className="flex shrink-0 items-center gap-2 overflow-x-auto px-4 pt-3 pb-1 *:shrink-0">
          <button type="button" onClick={() => setOpen({ view: "new" })} className={primaryButton}>
            Nueva tarea
          </button>
          <input ref={search} type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar tareas" aria-label="Buscar tareas" className={`${field} max-w-52`} />
          {focuses.map((f) => {
            const n = data.requests.filter((r) => f.test(data, r) && (!projectId || r.projectId === projectId)).length;
            return (
              <button
                key={f.id}
                type="button"
                title={f.hint}
                aria-pressed={focus === f.id}
                onClick={() => setFocus(focus === f.id ? "" : f.id)}
                className={`${button} gap-1.5 aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background ${n ? "" : "font-normal text-muted"}`}
              >
                {f.label} <b>{n}</b>
              </button>
            );
          })}
          <span className="flex-1" />
          {project && (
            <>
              <button type="button" onClick={() => setOpen({ view: "summary" })} className={button}>
                Resumen para el cliente
              </button>
              <button type="button" onClick={() => setOpen({ view: "project", id: project.id })} className={button}>
                Editar proyecto
              </button>
            </>
          )}
          <button type="button" onClick={() => setOpen({ view: "stages" })} className={button}>
            Etapas
          </button>
          <button type="button" onClick={() => setOpen({ view: "archive" })} className={button}>
            Archivados
          </button>
        </div>
      )}

      {isEmpty && (
        <section className="max-w-3xl shrink-0 px-4 pt-10 pb-5">
          <h2 className="text-4xl font-bold tracking-tight">Cargá la primera tarea</h2>
          <p className="mt-3 mb-5 max-w-[60ch] text-muted">
            Cada tarea es una tarjeta que avanza por las etapas de abajo. Las mejoras que pueden esperar van en Ideas. El tablero anota solo cuándo cambió de etapa, y vos sumás las
            notas de lo que se habló con el cliente.
          </p>
          <button type="button" onClick={() => setOpen({ view: "new" })} className={primaryButton}>
            Cargar una tarea
          </button>
        </section>
      )}

      <div
        ref={board}
        onPointerDown={onPointerDown}
        className={`flex min-h-72 flex-1 items-stretch gap-3 overflow-x-auto px-4 pt-2 pb-4 ${drag ? "cursor-grabbing **:cursor-grabbing" : "max-sm:snap-x max-sm:snap-mandatory max-sm:scroll-px-4"}`}
      >
        {data.stages.map((stage, position) => {
          const all = visible(stage);
          const cut = stage.kind === "done" && !showAll.includes(stage.id) && all.length > DONE_SHOWN;
          const idea = stage.kind === "idea";
          return (
            <section
              key={stage.id}
              data-stage={stage.id}
              aria-label={stage.name}
              className={`flex max-w-[380px] min-w-0 flex-[1_0_196px] flex-col rounded-xl max-sm:flex-[0_0_82vw] max-sm:snap-start ${idea ? "ring-1 ring-line ring-inset" : "bg-column"}`}
            >
              <h2 className="flex justify-between gap-2 px-3.5 pt-3 pb-2 font-bold">
                {stage.name}
                <span className="font-medium text-muted tabular-nums">{all.length}</span>
              </h2>
              <div data-list className="relative flex min-h-16 flex-[1_1_0] flex-col gap-2 overflow-y-auto px-2 py-0.5">
                <Cards
                  requests={cut ? all.slice(0, DONE_SHOWN) : all}
                  dragged={drag ? data.requests.find((r) => r.id === drag.id) : undefined}
                  slot={drag?.target?.stageId === stage.id ? drag.target.index : -1}
                  render={(r, look) => (
                    <Card
                      key={look === "slot" ? "slot" : r.id}
                      request={r}
                      project={projectOf(data, r)}
                      stage={stage}
                      look={look}
                      onOpen={() => {
                        if (!justDropped()) setOpen({ view: "request", id: r.id });
                      }}
                      onShift={(step) => {
                        const next = data.stages[position + step];
                        if (!next) return;
                        refocus.current = r.id;
                        move(r, next);
                      }}
                    />
                  )}
                />
                {cut && (
                  <button type="button" onClick={() => setShowAll([...showAll, stage.id])} className={`${button} shrink-0`}>
                    Ver {all.length - DONE_SHOWN} más
                  </button>
                )}
                {!all.length && !isEmpty && !drag && (
                  <p className="px-1.5 py-2 text-[15px] text-muted">{query.trim() || focus ? "Nada con este filtro" : idea ? "Sin ideas" : "Sin tareas"}</p>
                )}
              </div>
              {!isEmpty && (
                <div className="p-2">
                  {composing === stage.id ? (
                    <Composer
                      idea={idea}
                      projects={projects}
                      projectId={projectId}
                      onAdd={(fields) => create({ ...fields, stageId: stage.id, ...(idea ? { type: "Mejora", priority: "Baja" } : {}) })}
                      onDone={() => setComposing("")}
                    />
                  ) : (
                    <button type="button" onClick={() => setComposing(stage.id)} className="min-h-11 w-full rounded-lg px-2 text-start font-medium text-muted hover:bg-surface hover:text-foreground">
                      {idea ? "Agregar idea" : "Agregar tarea"}
                    </button>
                  )}
                </div>
              )}
            </section>
          );
        })}
      </div>

      {opened && (
        <RequestSheet
          key={opened.id}
          {...common}
          request={opened}
          uid={member.uid}
          note={notes[opened.id] ?? ""}
          onNote={(text) => setNotes({ ...notes, [opened.id]: text })}
          update={(patch) => update(opened.id, patch)}
          entry={entry}
          onMove={(stage) => move(opened, stage)}
          onArchive={() => archive(opened)}
          notify={notify}
        />
      )}
      {open?.view === "new" && <NewRequest {...common} draft={draft ?? emptyDraft(data, projectId)} onDraft={setDraft} onCreate={submitDraft} />}
      {open?.view === "project" && (
        <ProjectDialog
          {...common}
          project={edited}
          onArchive={() => edited && archiveProject(edited)}
          onSave={(fields) => {
            if (edited) void save(store.updateProject(edited.id, fields));
            else choose(createProject(fields));
            setOpen(null);
          }}
        />
      )}
      {open?.view === "stages" && (
        <StagesDialog
          {...common}
          onSave={(stages) => {
            void save(store.saveStages(stages));
            setOpen(null);
          }}
        />
      )}
      {open?.view === "archive" && (
        <ArchiveDialog
          {...common}
          onRestoreProject={(id) => void save(store.updateProject(id, { archived: false }))}
          onRestore={(id) => update(id, { archived: false })}
          onDelete={(id) => void save(store.deleteRequest(id))}
        />
      )}
      {open?.view === "summary" && project && <SummaryDialog {...common} project={project} />}
      {(!open || (open.view === "request" && !opened)) && toast}
    </div>
  );
}

/** Tarjetas de una columna. Durante el arrastre, la levantada sigue montada sin ocupar lugar y un hueco marca dónde cae. */
function Cards({ requests, dragged, slot, render }: { requests: BoardRequest[]; dragged?: BoardRequest; slot: number; render: (r: BoardRequest, look?: "lifted" | "slot") => ReactNode }) {
  const nodes: ReactNode[] = [];
  let index = 0;
  for (const r of requests) {
    if (r.id === dragged?.id) {
      nodes.push(render(r, "lifted"));
      continue;
    }
    if (index === slot && dragged) nodes.push(render(dragged, "slot"));
    nodes.push(render(r));
    index++;
  }
  if (dragged && slot >= index) nodes.push(render(dragged, "slot"));
  return nodes;
}

function ProjectTab({ name, client, color, requests, data, pressed, onClick }: { name: string; client?: string; color?: string; requests: BoardRequest[]; data: BoardData; pressed: boolean; onClick: () => void }) {
  const done = requests.filter((r) => isActive(data, r) && stageOf(data, r).kind === "done").length;
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      title={`${count(done, "tarea entregada", "tareas entregadas")} de ${requests.length}`}
      className={`w-[204px] shrink-0 rounded-lg border border-transparent px-3 pt-2.5 pb-3 text-start hover:border-[#4a5a6b] max-sm:w-[172px] ${pressed ? "panel panel-light" : "bg-[#1a232e]"}`}
    >
      <b className="block truncate">{name}</b>
      <span className="flex justify-between gap-2.5 text-[13px] whitespace-nowrap text-muted tabular-nums">
        {client && <span className="truncate">{client}</span>}
        <span className="shrink-0">{requests.length ? `${done} de ${requests.length}${client ? "" : " entregadas"}` : "sin tareas"}</span>
      </span>
      <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-line">
        <span className="block h-full bg-(--project)" style={{ "--project": color ?? "var(--accent)", width: `${requests.length ? (done / requests.length) * 100 : 0}%` } as CSSProperties} />
      </span>
    </button>
  );
}

type ComposerProps = {
  idea: boolean;
  projects: Project[];
  projectId: string;
  onAdd: (fields: { title: string; projectId: string }) => Promise<number | null>;
  onDone: () => void;
};

/** Carga rápida al pie de una columna: Enter agrega y queda listo para la siguiente. */
function Composer({ idea, projects, projectId, onAdd, onDone }: ComposerProps) {
  const [title, setTitle] = useState("");
  const [picked, setPicked] = useState(projects[0]?.id ?? "");
  const prompt = idea ? "Qué se podría mejorar" : "Qué hay que hacer";

  async function add() {
    const text = title.trim();
    if (!text) return;
    setTitle("");
    const saved = await onAdd({ title: text, projectId: projectId || picked });
    if (!saved) setTitle((current) => current || text);
  }

  return (
    <form
      className="grid gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        void add();
      }}
    >
      <textarea
        autoFocus
        rows={2}
        maxLength={200}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") onDone();
          if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
          e.preventDefault();
          void add();
        }}
        placeholder={prompt}
        aria-label={prompt}
        className={`${field} field-sizing-content resize-none`}
      />
      {!projectId && (
        <select value={picked} onChange={(e) => setPicked(e.target.value)} aria-label="Proyecto" className={field}>
          <option value="">Sin proyecto</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      )}
      <div className="flex gap-2">
        <button type="submit" className={primaryButton}>
          Agregar
        </button>
        <button type="button" onClick={onDone} className={button}>
          Listo
        </button>
      </div>
    </form>
  );
}
