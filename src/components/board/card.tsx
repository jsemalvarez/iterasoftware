import type { CSSProperties, KeyboardEvent } from "react";
import { daysUntil, shortDate } from "@/lib/board/dates";
import { count, IDLE_LIMIT, idleDays, projectColor } from "@/lib/board/model";
import type { BoardRequest, Project, Stage } from "@/lib/board/types";

type CardProps = {
  request: BoardRequest;
  project?: Project;
  stage: Stage;
  /** `lifted`: la que se está arrastrando, sin ocupar lugar. `slot`: dónde va a caer. */
  look?: "lifted" | "slot";
  onOpen?: () => void;
  /** Mover a la columna de al lado con Shift + flecha. */
  onShift?: (step: 1 | -1) => void;
};

const looks = {
  lifted: "pointer-events-none absolute opacity-0",
  slot: "border-dashed border-foreground opacity-35",
};

export function Card({ request: r, project, stage, look, onOpen, onShift }: CardProps) {
  const slot = look === "slot";
  const steps = Object.values(r.steps);
  const notes = Object.values(r.log).filter((e) => e.kind === "note").length;

  function onKeyDown(e: KeyboardEvent) {
    if (!e.shiftKey || (e.key !== "ArrowRight" && e.key !== "ArrowLeft")) return;
    e.preventDefault();
    onShift?.(e.key === "ArrowRight" ? 1 : -1);
  }

  return (
    <button
      type="button"
      data-card={slot ? undefined : r.id}
      aria-hidden={slot || undefined}
      tabIndex={slot ? -1 : undefined}
      aria-keyshortcuts="Shift+ArrowRight Shift+ArrowLeft"
      onClick={onOpen}
      onKeyDown={onKeyDown}
      className={`flex w-full shrink-0 flex-col gap-1.5 rounded-[10px] border border-line bg-surface px-3 pt-2.5 pb-3 text-start select-none [-webkit-touch-callout:none] hover:border-muted ${look ? looks[look] : ""}`}
    >
      <span className="flex justify-between gap-2 text-sm text-muted tabular-nums">
        <span className="truncate font-medium text-(--project)" style={{ "--project": projectColor(project) } as CSSProperties}>
          {project?.name ?? "Sin proyecto"}
        </span>
        {r.number}
      </span>
      <span className="leading-snug font-medium wrap-anywhere">{r.title}</span>
      {r.waiting && stage.kind === "work" && (
        <span className="rounded-md bg-accent px-2 py-1 text-sm leading-snug wrap-anywhere text-[#0b0f14]">
          Espera al cliente{r.waitingFor && `: ${r.waitingFor}`}
        </span>
      )}
      <span className="flex flex-wrap gap-x-3 gap-y-0.5 text-sm text-muted empty:hidden">
        {stage.kind === "done" && <span>Entregada el {shortDate(r.closedAt || r.createdAt)}</span>}
        {stage.kind === "work" && <Pending request={r} />}
        {steps.length > 0 && (
          <span>
            {steps.filter((s) => s.done).length} de {count(steps.length, "paso", "pasos")}
          </span>
        )}
        {notes > 0 && <span>{count(notes, "nota", "notas")}</span>}
        {r.owner && <span className="ms-auto text-foreground">{r.owner}</span>}
      </span>
    </button>
  );
}

function Pending({ request: r }: { request: BoardRequest }) {
  const days = daysUntil(r.dueOn);
  const idle = idleDays(r);
  const strong = "font-medium text-foreground";
  return (
    <>
      {days !== null &&
        (days < 0 ? (
          <span className="font-bold text-danger">Atrasada {count(-days, "día", "días")}</span>
        ) : days < 2 ? (
          <span className={strong}>{days ? "Vence mañana" : "Vence hoy"}</span>
        ) : (
          <span>Entrega {shortDate(r.dueOn)}</span>
        ))}
      {r.priority === "Alta" && <span className={strong}>Prioridad alta</span>}
      {r.type === "Error" && <span className={strong}>Error</span>}
      {idle >= IDLE_LIMIT && <span>Sin novedades hace {idle} días</span>}
    </>
  );
}
