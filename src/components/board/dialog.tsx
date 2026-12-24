import { useEffect, useRef, type PointerEvent, type ReactNode } from "react";
import { button } from "@/components/panel/ui";

/** Ventana sobre el tablero. `side`: ficha a lo alto, contra el borde derecho. */
export function Dialog({ title, side, actions, children, onClose }: { title: string; side?: boolean; actions?: ReactNode; children: ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);

  // Al salir de un campo se guarda: antes de cerrar hay que soltarlo
  const release = () => {
    if (document.activeElement instanceof HTMLElement && ref.current?.contains(document.activeElement)) document.activeElement.blur();
  };
  const close = () => {
    release();
    ref.current?.close();
  };

  function onPointerDown(e: PointerEvent) {
    if (e.target !== ref.current) return;
    const box = ref.current.getBoundingClientRect();
    if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) close();
  }

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={release}
      onClose={(e) => e.target === ref.current && onClose()}
      onPointerDown={onPointerDown}
      className={`overflow-y-auto overscroll-contain bg-background text-foreground backdrop:bg-[#0b0f14a6] ${
        side ? "ms-auto me-0 my-0 h-dvh max-h-none w-full max-w-[620px]" : "m-auto max-h-[calc(100dvh-24px)] w-[min(540px,calc(100vw-24px))] rounded-[14px]"
      }`}
    >
      <div className="sticky top-0 z-10 flex items-center gap-2 border-b border-line bg-background px-4 py-3">
        <h2 className="me-auto text-xl font-bold">{title}</h2>
        {actions}
        <button type="button" onClick={close} className={button}>
          Cerrar
        </button>
      </div>
      <div className="grid gap-4 p-4">{children}</div>
    </dialog>
  );
}
