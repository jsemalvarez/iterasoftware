import { useEffect, useRef, useState, type PointerEvent, type RefObject } from "react";

export type DropTarget = { stageId: string; index: number };
export type Drag = { id: string; target: DropTarget | null };

/** Espera antes de levantar una tarjeta con el dedo: menos que esto es un deslizamiento. */
const HOLD_MS = 280;
const EDGE = 44;

/**
 * Arrastre de tarjetas con mouse o dedo. Busca en el tablero `data-stage` (columna),
 * `data-list` (su lista) y `data-card` (tarjeta). El índice no cuenta la tarjeta levantada.
 */
export function useCardDrag(board: RefObject<HTMLElement | null>, onDrop: (id: string, target: DropTarget) => void) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const drop = useRef(onDrop);
  const cancel = useRef<(() => void) | null>(null);
  const droppedAt = useRef(0);

  useEffect(() => {
    drop.current = onDrop;
  });
  useEffect(() => () => cancel.current?.(), []);

  function onPointerDown(e: PointerEvent) {
    const card = (e.target as Element).closest<HTMLElement>("[data-card]");
    const root = board.current;
    if (!card || !root || e.button || cancel.current) return;

    const id = card.dataset.card!;
    const touch = e.pointerType !== "mouse";
    const from = { x: e.clientX, y: e.clientY };
    const listening = new AbortController();
    const { signal } = listening;
    let at = from;
    let ghost: HTMLElement | null = null;
    let list: HTMLElement | null = null;
    let target: DropTarget | null = null;
    let offset = from;

    const end = (save: boolean) => {
      clearTimeout(hold);
      listening.abort();
      cancel.current = null;
      if (!ghost) return;
      ghost.remove();
      ghost = null;
      droppedAt.current = Date.now();
      setDrag(null);
      if (save && target) drop.current(id, target);
    };

    const follow = () => {
      if (!ghost) return;
      ghost.style.left = `${at.x - offset.x}px`;
      ghost.style.top = `${at.y - offset.y}px`;
      const column = document.elementFromPoint(at.x, at.y)?.closest<HTMLElement>("[data-stage]");
      list = column?.querySelector<HTMLElement>("[data-list]") ?? null;
      if (!column || !list) return;
      const cards = [...list.querySelectorAll<HTMLElement>("[data-card]")].filter((c) => c.dataset.card !== id);
      const before = cards.findIndex((c) => {
        const box = c.getBoundingClientRect();
        return at.y < box.top + box.height / 2;
      });
      const next = { stageId: column.dataset.stage!, index: before < 0 ? cards.length : before };
      if (target?.stageId === next.stageId && target.index === next.index) return;
      target = next;
      setDrag({ id, target });
    };

    // Cerca de un borde, el tablero o la columna se desplazan solos
    const scroll = () => {
      if (!ghost) return;
      const box = root.getBoundingClientRect();
      if (at.x < box.left + EDGE) root.scrollLeft -= 12;
      else if (at.x > box.right - EDGE) root.scrollLeft += 12;
      if (list) {
        const { top, bottom } = list.getBoundingClientRect();
        if (at.y < top + EDGE) list.scrollTop -= 9;
        else if (at.y > bottom - EDGE) list.scrollTop += 9;
      }
      follow();
      requestAnimationFrame(scroll);
    };

    const start = () => {
      const box = card.getBoundingClientRect();
      offset = { x: from.x - box.left, y: from.y - box.top };
      ghost = card.cloneNode(true) as HTMLElement;
      ghost.removeAttribute("data-card");
      ghost.setAttribute("aria-hidden", "true");
      ghost.style.cssText = `position:fixed;z-index:50;pointer-events:none;rotate:2deg;width:${box.width}px;border-color:var(--accent);box-shadow:0 14px 30px #0006`;
      // Dentro del panel, para que herede sus colores
      root.append(ghost);
      navigator.vibrate?.(12);
      setDrag({ id, target: null });
      follow();
      requestAnimationFrame(scroll);
    };

    const hold = touch ? window.setTimeout(start, HOLD_MS) : 0;
    cancel.current = () => end(false);

    window.addEventListener(
      "pointermove",
      (move) => {
        at = { x: move.clientX, y: move.clientY };
        if (ghost || Math.hypot(at.x - from.x, at.y - from.y) <= 6) return;
        if (touch) end(false);
        else start();
      },
      { signal },
    );
    window.addEventListener("pointerup", () => end(true), { signal });
    window.addEventListener("pointercancel", () => end(false), { signal });
    window.addEventListener("keydown", (key) => key.key === "Escape" && end(false), { signal });
    root.addEventListener("touchmove", (move) => ghost && move.preventDefault(), { signal, passive: false });
    root.addEventListener("contextmenu", (menu) => touch && menu.preventDefault(), { signal });
  }

  /** El clic que llega al soltar no tiene que abrir la tarjeta. */
  const justDropped = () => Date.now() - droppedAt.current < 300;

  return { drag, onPointerDown, justDropped };
}
