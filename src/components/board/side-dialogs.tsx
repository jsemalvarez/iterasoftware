import { useEffect, useState, type ReactNode } from "react";
import { button, dangerButton, field, label, primaryButton } from "@/components/panel/ui";
import { clientSummary, count, emptyProject, newId, projectColors, projectOf, stageOf } from "@/lib/board/model";
import type { BoardData, Project, Stage, StageKind } from "@/lib/board/types";
import { Dialog } from "./dialog";

type Common = { data: BoardData; onClose: () => void; toast: ReactNode };

const Problem = ({ text }: { text: string }) =>
  text && (
    <p role="alert" className="text-[15px] text-danger">
      {text}
    </p>
  );

export function ProjectDialog({ data, project, onSave, onArchive, onClose, toast }: Common & { project?: Project; onSave: (fields: Pick<Project, "name" | "client" | "color">) => void; onArchive: () => void }) {
  const [values, setValues] = useState(() => {
    const { name, client, color } = project ?? { ...emptyProject, color: data.projects.length % projectColors.length };
    return { name, client, color };
  });
  const [error, setError] = useState("");

  return (
    <Dialog title={project ? "Editar proyecto" : "Proyecto nuevo"} onClose={onClose}>
      <form
        noValidate
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          const name = values.name.trim();
          if (!name) return setError("Poné el nombre del proyecto.");
          onSave({ ...values, name, client: values.client.trim() });
        }}
      >
        <label className={label}>
          Nombre
          <input maxLength={80} value={values.name} onChange={(e) => setValues({ ...values, name: e.target.value })} className={field} />
        </label>
        <label className={label}>
          Cliente
          <input maxLength={80} value={values.client} onChange={(e) => setValues({ ...values, client: e.target.value })} className={field} />
        </label>
        <fieldset>
          <legend className="mb-1.5 text-[15px] font-medium">Color</legend>
          <div className="flex flex-wrap gap-2">
            {projectColors.map((color, i) => (
              <label
                key={color}
                style={{ background: color }}
                className="size-11 cursor-pointer rounded-lg outline-offset-2 has-checked:outline-3 has-checked:outline-foreground has-focus-visible:outline-3 has-focus-visible:outline-(--focus)"
              >
                <input type="radio" name="color" aria-label={`Color ${i + 1}`} checked={values.color === i} onChange={() => setValues({ ...values, color: i })} className="sr-only" />
              </label>
            ))}
          </div>
        </fieldset>
        <Problem text={error} />
        <div className="flex flex-wrap gap-2.5">
          <button type="submit" className={primaryButton}>
            Guardar proyecto
          </button>
          {project && (
            <button type="button" onClick={onArchive} className={button}>
              Archivar proyecto
            </button>
          )}
        </div>
      </form>
      {toast}
    </Dialog>
  );
}

const kinds: Record<StageKind, string> = {
  work: "Trabajo pendiente",
  idea: "Ideas: no cuentan como pendiente",
  done: "Entregada: la tarea se cierra acá",
};

export function StagesDialog({ data, onSave, onClose, toast }: Common & { onSave: (stages: Stage[]) => void }) {
  const [stages, setStages] = useState(data.stages);
  const [error, setError] = useState("");
  const change = (i: number, part: Partial<Stage>) => setStages(stages.map((s, n) => (n === i ? { ...s, ...part } : s)));
  const swap = (i: number, j: number) => setStages(stages.map((s, n) => (n === i ? stages[j] : n === j ? stages[i] : s)));

  return (
    <Dialog title="Etapas del tablero" onClose={onClose}>
      <form
        noValidate
        className="grid gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          const named = stages.map((s) => ({ ...s, name: s.name.trim() }));
          if (named.some((s) => !s.name)) return setError("Todas las etapas necesitan un nombre.");
          onSave(named);
        }}
      >
        {stages.map((stage, i) => {
          const used = data.requests.filter((r) => stageOf(data, r).id === stage.id).length;
          return (
            <div key={stage.id} className="grid grid-cols-[1fr_auto_auto_auto] gap-1.5 border-b border-line pb-3">
              <input maxLength={40} value={stage.name} onChange={(e) => change(i, { name: e.target.value })} aria-label={`Nombre de la etapa ${i + 1}`} className={field} />
              <button type="button" disabled={!i} onClick={() => swap(i, i - 1)} aria-label="Mover antes" className={`${button} px-3`}>
                ↑
              </button>
              <button type="button" disabled={i === stages.length - 1} onClick={() => swap(i, i + 1)} aria-label="Mover después" className={`${button} px-3`}>
                ↓
              </button>
              <button type="button" disabled={used > 0 || stages.length < 2} onClick={() => setStages(stages.filter((s) => s !== stage))} className={`${dangerButton} px-3`}>
                Quitar
              </button>
              <select value={stage.kind} onChange={(e) => change(i, { kind: e.target.value as StageKind })} aria-label={`Qué hay en la etapa ${i + 1}`} className={`${field} col-span-full`}>
                {Object.entries(kinds).map(([kind, text]) => (
                  <option key={kind} value={kind}>
                    {text}
                  </option>
                ))}
              </select>
              {used > 0 && <small className="col-span-full text-sm text-muted">Tiene {count(used, "tarjeta", "tarjetas")}</small>}
            </div>
          );
        })}
        <Problem text={error} />
        <div className="flex flex-wrap gap-2.5">
          <button type="submit" className={primaryButton}>
            Guardar etapas
          </button>
          <button type="button" onClick={() => setStages([...stages, { id: newId(), name: "", kind: "work" }])} className={button}>
            Agregar etapa
          </button>
        </div>
      </form>
      {toast}
    </Dialog>
  );
}

function DeleteButton({ onDelete }: { onDelete: () => void }) {
  const [sure, setSure] = useState(false);
  useEffect(() => {
    if (!sure) return;
    const wait = setTimeout(() => setSure(false), 5000);
    return () => clearTimeout(wait);
  }, [sure]);
  return (
    <button type="button" onClick={() => (sure ? onDelete() : setSure(true))} className={dangerButton}>
      {sure ? "Eliminar para siempre" : "Eliminar"}
    </button>
  );
}

export function ArchiveDialog({ data, onRestoreProject, onRestore, onDelete, onClose, toast }: Common & { onRestoreProject: (id: string) => void; onRestore: (id: string) => void; onDelete: (id: string) => void }) {
  const projects = data.projects.filter((p) => p.archived);
  const requests = data.requests.filter((r) => r.archived).sort((a, b) => b.number - a.number);
  const row = "flex flex-wrap items-center gap-2.5 border-b border-line pb-3";
  return (
    <Dialog title="Archivados" onClose={onClose}>
      {!projects.length && !requests.length && <p>No hay nada archivado. Archivá una tarea desde su ficha para sacarla del tablero sin perderla.</p>}
      {projects.map((p) => (
        <div key={p.id} className={row}>
          <span className="flex-[1_1_200px] wrap-anywhere">
            <b>{p.name}</b>
            <small className="block text-sm text-muted">Proyecto con {count(data.requests.filter((r) => r.projectId === p.id).length, "tarea", "tareas")}</small>
          </span>
          <button type="button" onClick={() => onRestoreProject(p.id)} className={button}>
            Restaurar
          </button>
        </div>
      ))}
      {requests.map((r) => (
        <div key={r.id} className={row}>
          <span className="flex-[1_1_200px] wrap-anywhere">
            <b>{r.title}</b>
            <small className="block text-sm text-muted">
              Tarea {r.number}, {projectOf(data, r)?.name ?? "sin proyecto"}
            </small>
          </span>
          <button type="button" onClick={() => onRestore(r.id)} className={button}>
            Restaurar
          </button>
          <DeleteButton onDelete={() => onDelete(r.id)} />
        </div>
      ))}
      {toast}
    </Dialog>
  );
}

export function SummaryDialog({ data, project, onClose, toast }: Common & { project: Project }) {
  const [text, setText] = useState(() => clientSummary(data, project));
  const [copied, setCopied] = useState("");
  return (
    <Dialog title="Resumen para el cliente" onClose={onClose}>
      <textarea id="tablero-resumen" value={text} onChange={(e) => setText(e.target.value)} aria-label="Texto del resumen" className={`${field} min-h-[300px] field-sizing-content leading-normal`} />
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          className={primaryButton}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(text);
              setCopied("Copiado.");
            } catch {
              (document.getElementById("tablero-resumen") as HTMLTextAreaElement).select();
              setCopied("Quedó seleccionado: copialo con Ctrl+C.");
            }
          }}
        >
          Copiar
        </button>
        <span role="status">{copied}</span>
      </div>
      {toast}
    </Dialog>
  );
}
