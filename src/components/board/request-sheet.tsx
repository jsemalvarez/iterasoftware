import { useEffect, useState, type KeyboardEvent, type ReactNode } from "react";
import { button, field, label, linkButton, primaryButton } from "@/components/panel/ui";
import { momentLabel, now, shortDate } from "@/lib/board/dates";
import { logOf, newId, sortedProjects, stageOf, stepsOf } from "@/lib/board/model";
import { priorities, requestTypes, type BoardData, type BoardRequest, type LogEntry, type RequestDraft, type RequestPatch, type Stage } from "@/lib/board/types";
import { AutosaveField } from "./autosave";
import { Dialog } from "./dialog";

export const NEW_PROJECT = "+";
const area = `${field} field-sizing-content resize-y leading-normal`;
const titleArea = "field-sizing-content resize-none text-[22px] leading-tight font-bold";
const pair = "grid gap-3.5 sm:grid-cols-2";

const Options = ({ values }: { values: string[] }) => values.map((v) => <option key={v}>{v}</option>);

function ProjectOptions({ data, current }: { data: BoardData; current?: string }) {
  const listed = data.projects.filter((p) => !p.archived || p.id === current).sort((a, b) => a.name.localeCompare(b.name, "es"));
  return listed.map((p) => (
    <option key={p.id} value={p.id}>
      {p.name}
    </option>
  ));
}

function People({ data }: { data: BoardData }) {
  const names = (key: "owner" | "requestedBy") => [...new Set(data.requests.map((r) => r[key]).filter(Boolean))];
  return (
    <>
      <datalist id="tablero-responsables">
        <Options values={names("owner")} />
      </datalist>
      <datalist id="tablero-clientes">
        <Options values={names("requestedBy")} />
      </datalist>
    </>
  );
}

type RequestSheetProps = {
  data: BoardData;
  request: BoardRequest;
  uid: string;
  note: string;
  onNote: (text: string) => void;
  update: (patch: RequestPatch) => void;
  entry: (kind: LogEntry["kind"], text: string) => Record<string, LogEntry>;
  onMove: (stage: Stage) => void;
  onArchive: () => void;
  notify: (text: string, undo?: () => void) => void;
  onClose: () => void;
  toast: ReactNode;
};

/** Ficha de una tarea: cada campo se guarda solo. */
export function RequestSheet({ data, request: r, uid, note, onNote, update, entry, onMove, onArchive, notify, onClose, toast }: RequestSheetProps) {
  const [step, setStep] = useState("");
  const stage = stageOf(data, r);
  const reached = data.stages.indexOf(stage);

  const addStep = () => {
    const text = step.trim();
    if (!text) return;
    update({ steps: { [newId()]: { text, done: false, order: now() } } });
    setStep("");
  };
  const addNote = () => {
    if (!note.trim()) return;
    update({ log: entry("note", note.trim()) });
    onNote("");
  };
  const onEnter = (action: () => void, wanted: (e: KeyboardEvent) => boolean) => (e: KeyboardEvent) => {
    if (e.key !== "Enter" || e.nativeEvent.isComposing || !wanted(e)) return;
    e.preventDefault();
    action();
  };

  return (
    <Dialog
      side
      title={`Tarea ${r.number}`}
      onClose={onClose}
      actions={
        <button type="button" onClick={onArchive} className={button}>
          Archivar
        </button>
      }
    >
      <label className={label}>
        Qué hay que hacer
        <AutosaveField multiline oneLine rows={1} maxLength={200} value={r.title} accepts={Boolean} onSave={(title) => update({ title })} className={titleArea} />
      </label>

      <div className={label}>
        Etapa
        <div className="flex flex-wrap gap-1.5">
          {data.stages.map((s, i) => (
            <button
              key={s.id}
              type="button"
              aria-current={s === stage ? "step" : undefined}
              onClick={() => onMove(s)}
              className={`min-h-11 rounded-lg px-3.5 font-medium hover:outline hover:outline-muted aria-[current=step]:bg-accent aria-[current=step]:font-bold aria-[current=step]:text-[#0b0f14] ${
                i < reached && s.kind !== "idea" ? "bg-[light-dark(#fbe0b1,#4a3817)]" : "bg-column"
              }`}
            >
              {s.name}
            </button>
          ))}
        </div>
      </div>

      {stage.kind !== "idea" && (
        <div className="grid gap-2.5 rounded-[10px] bg-column p-3">
          <label className="flex items-center gap-2.5 font-medium">
            <input
              type="checkbox"
              className="size-5 accent-accent"
              checked={r.waiting}
              onChange={({ target }) =>
                update({
                  waiting: target.checked,
                  ...(target.checked ? {} : { waitingFor: "" }),
                  log: entry("waiting", target.checked ? "Quedó esperando al cliente" : "El cliente respondió"),
                })
              }
            />
            Esperando al cliente
          </label>
          {r.waiting && (
            <AutosaveField maxLength={200} value={r.waitingFor} onSave={(waitingFor) => update({ waitingFor })} placeholder="Qué falta que mande o defina" aria-label="Qué falta del cliente" />
          )}
        </div>
      )}

      <div className={pair}>
        <label className={label}>
          Proyecto
          <select value={r.projectId} onChange={(e) => update({ projectId: e.target.value })} className={field}>
            <option value="">Sin proyecto</option>
            <ProjectOptions data={data} current={r.projectId} />
          </select>
        </label>
        <label className={label}>
          Entrega prometida
          <AutosaveField
            type="date"
            value={r.dueOn}
            accepts={(v) => !v || +v.slice(0, 4) >= 2000}
            onSave={(dueOn) => update({ dueOn, log: entry("due", r.dueOn && dueOn ? `La entrega pasó del ${shortDate(r.dueOn)} al ${shortDate(dueOn)}` : dueOn ? `Entrega prometida para el ${shortDate(dueOn)}` : "Se quitó la fecha de entrega") })}
          />
        </label>
        <label className={label}>
          Responsable
          <AutosaveField maxLength={60} list="tablero-responsables" value={r.owner} onSave={(owner) => update({ owner, log: entry("owner", owner ? `La toma ${owner}` : "Quedó sin responsable") })} />
        </label>
        <label className={label}>
          Prioridad
          <select value={r.priority} onChange={(e) => update({ priority: e.target.value })} className={field}>
            <Options values={priorities} />
          </select>
        </label>
        <label className={label}>
          Tipo
          <select value={r.type} onChange={(e) => update({ type: e.target.value })} className={field}>
            <Options values={requestTypes} />
          </select>
        </label>
        <label className={label}>
          La pidió
          <AutosaveField maxLength={80} list="tablero-clientes" value={r.requestedBy} onSave={(requestedBy) => update({ requestedBy })} />
        </label>
        <label className={label}>
          Pedida el
          <AutosaveField type="date" value={r.requestedOn} accepts={(v) => !v || +v.slice(0, 4) >= 2000} onSave={(requestedOn) => update({ requestedOn })} />
        </label>
      </div>
      <People data={data} />

      <label className={label}>
        Detalle
        <AutosaveField multiline rows={3} maxLength={8000} value={r.details} onSave={(details) => update({ details })} placeholder="Lo que haga falta para entenderla dentro de un mes" className="field-sizing-content resize-y leading-normal" />
      </label>

      <section className="grid gap-1.5">
        <h3 className="mt-1.5 text-lg font-bold">Pasos</h3>
        {stepsOf(r).map((s) => (
          <div key={s.id} className="flex min-h-11 items-center gap-2.5">
            <label className={`flex flex-1 items-center gap-2.5 wrap-anywhere ${s.done ? "text-muted line-through" : ""}`}>
              <input type="checkbox" className="size-5 shrink-0 accent-accent" checked={s.done} onChange={(e) => update({ steps: { [s.id]: { done: e.target.checked } } })} />
              {s.text}
            </label>
            <button
              type="button"
              className={linkButton}
              onClick={() => {
                const { id, ...kept } = s;
                update({ steps: { [id]: null } });
                notify("Paso quitado.", () => update({ steps: { [id]: kept } }));
              }}
            >
              Quitar
            </button>
          </div>
        ))}
        <div className="flex gap-2.5">
          <input value={step} onChange={(e) => setStep(e.target.value)} onKeyDown={onEnter(addStep, () => true)} maxLength={200} placeholder="Agregar un paso" aria-label="Agregar un paso" className={field} />
          <button type="button" onClick={addStep} className={button}>
            Agregar
          </button>
        </div>
      </section>

      <section className="grid gap-3">
        <h3 className="mt-1.5 text-lg font-bold">Seguimiento</h3>
        <textarea
          value={note}
          onChange={(e) => onNote(e.target.value)}
          onKeyDown={onEnter(addNote, (e) => e.ctrlKey || e.metaKey)}
          rows={2}
          maxLength={4000}
          placeholder="Qué se habló, qué se decidió"
          aria-label="Nota de seguimiento"
          className={area}
        />
        <button type="button" onClick={addNote} className={`${button} justify-self-start`}>
          Agregar nota
        </button>
        <ul className="grid gap-3">
          {logOf(r).map((e) => {
            const author = e.by?.uid !== uid ? e.by?.name : "";
            return (
              <li key={e.id} className="grid items-start gap-x-3 gap-y-0.5 sm:grid-cols-[104px_1fr]">
                <time className="pt-px text-sm text-muted tabular-nums">{momentLabel(e.at)}</time>
                {e.kind === "note" ? (
                  <div>
                    <p className="rounded-lg bg-column px-3 py-2 wrap-anywhere whitespace-pre-wrap">{e.text}</p>
                    <div className="flex items-center justify-between text-sm text-muted">
                      <span>{author}</span>
                      <button
                        type="button"
                        className={linkButton}
                        onClick={() => {
                          const { id, ...kept } = e;
                          update({ log: { [id]: null } });
                          notify("Nota quitada.", () => update({ log: { [id]: kept } }));
                        }}
                      >
                        Quitar
                      </button>
                    </div>
                  </div>
                ) : (
                  <span>
                    {e.text}
                    {author && `, por ${author}`}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </section>
      {toast}
    </Dialog>
  );
}

type NewRequestProps = {
  data: BoardData;
  draft: RequestDraft;
  onDraft: (draft: RequestDraft) => void;
  /** `projectName`: el nombre, si hay que crear el proyecto. */
  onCreate: (draft: RequestDraft, projectName: string) => void;
  onClose: () => void;
  toast: ReactNode;
};

export function NewRequest({ data, draft, onDraft, onCreate, onClose, toast }: NewRequestProps) {
  const [projectName, setProjectName] = useState("");
  const [error, setError] = useState("");
  const projectId = draft.projectId || (sortedProjects(data).length ? "" : NEW_PROJECT);
  const isNewProject = projectId === NEW_PROJECT;
  const set = (key: keyof RequestDraft) => (e: { target: { value: string } }) => onDraft({ ...draft, [key]: e.target.value });

  useEffect(() => {
    document.getElementById("tarea-titulo")?.focus();
  }, []);

  const submit = () => {
    const problem = !draft.title.trim() ? "Escribí qué hay que hacer." : isNewProject && !projectName.trim() ? "Poné el nombre del proyecto nuevo." : "";
    setError(problem);
    if (problem) return document.getElementById(draft.title.trim() ? "tarea-proyecto" : "tarea-titulo")?.focus();
    onCreate({ ...draft, projectId }, projectName.trim());
  };

  return (
    <Dialog side title="Tarea nueva" onClose={onClose}>
      <form
        noValidate
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <label className={label}>
          Qué hay que hacer
          <textarea
            id="tarea-titulo"
            rows={1}
            maxLength={200}
            value={draft.title}
            onChange={set("title")}
            onKeyDown={(e) => {
              if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
              e.preventDefault();
              submit();
            }}
            placeholder="Por ejemplo: exportar el listado a Excel"
            className={`${field} ${titleArea}`}
          />
        </label>
        <div className={pair}>
          <label className={label}>
            Proyecto
            <select value={projectId} onChange={set("projectId")} className={field}>
              <option value="">Sin proyecto</option>
              <ProjectOptions data={data} />
              <option value={NEW_PROJECT}>Proyecto nuevo…</option>
            </select>
          </label>
          {isNewProject && (
            <label className={label}>
              Nombre del proyecto nuevo
              <input id="tarea-proyecto" maxLength={80} value={projectName} onChange={(e) => setProjectName(e.target.value)} className={field} />
            </label>
          )}
          <label className={label}>
            Columna
            <select value={draft.stageId} onChange={set("stageId")} className={field}>
              {data.stages.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label className={label}>
            Entrega prometida
            <input type="date" value={draft.dueOn} onChange={set("dueOn")} className={field} />
          </label>
          <label className={label}>
            Responsable
            <input list="tablero-responsables" autoComplete="off" maxLength={60} value={draft.owner} onChange={set("owner")} className={field} />
          </label>
          <label className={label}>
            Prioridad
            <select value={draft.priority} onChange={set("priority")} className={field}>
              <Options values={priorities} />
            </select>
          </label>
          <label className={label}>
            Tipo
            <select value={draft.type} onChange={set("type")} className={field}>
              <Options values={requestTypes} />
            </select>
          </label>
          <label className={label}>
            La pidió
            <input list="tablero-clientes" autoComplete="off" maxLength={80} value={draft.requestedBy} onChange={set("requestedBy")} className={field} />
          </label>
          <label className={label}>
            Pedida el
            <input type="date" value={draft.requestedOn} onChange={set("requestedOn")} className={field} />
          </label>
        </div>
        <People data={data} />
        <label className={label}>
          Detalle
          <textarea rows={3} maxLength={8000} value={draft.details} onChange={set("details")} placeholder="Lo que haga falta para entenderla dentro de un mes" className={area} />
        </label>
        {error && (
          <p role="alert" className="text-[15px] text-danger">
            {error}
          </p>
        )}
        <button type="submit" className={`${primaryButton} justify-self-start`}>
          Guardar tarea
        </button>
      </form>
      {toast}
    </Dialog>
  );
}
