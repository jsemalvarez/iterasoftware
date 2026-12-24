import { useEffect, useState } from "react";
import { field } from "@/components/panel/ui";

type AutosaveProps = {
  value: string;
  onSave: (value: string) => void;
  /** Si no acepta lo escrito, vuelve a lo guardado. */
  accepts?: (value: string) => boolean;
  multiline?: boolean;
  type?: "text" | "date";
  /** Enter guarda en vez de hacer un renglón nuevo. */
  oneLine?: boolean;
  className?: string;
  rows?: number;
  maxLength?: number;
  placeholder?: string;
  list?: string;
  "aria-label"?: string;
};

/** Campo que se guarda solo al salir. Si otra persona lo cambia, se actualiza salvo que lo estés escribiendo. */
export function AutosaveField({ value, onSave, accepts, multiline, oneLine, type = "text", className = "", ...rest }: AutosaveProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const [seen, setSeen] = useState(value);

  if (seen !== value) {
    setSeen(value);
    if (!focused) setDraft(null);
  }

  const commit = () => {
    if (draft === null) return;
    const next = draft.trim();
    if (next === value || (accepts && !accepts(next))) setDraft(null);
    else onSave(next);
  };

  // En el celular, cambiar de aplicación puede cerrar la página sin aviso
  useEffect(() => {
    const onHide = () => document.hidden && commit();
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  });

  const props = {
    ...rest,
    value: draft ?? value,
    className: `${field} ${className}`,
    onChange: (e: { target: { value: string } }) => setDraft(e.target.value),
    onFocus: () => setFocused(true),
    onBlur: () => {
      setFocused(false);
      commit();
    },
    onKeyDown: (e: { key: string; preventDefault: () => void; currentTarget: HTMLElement }) => {
      if (e.key !== "Enter" || (multiline && !oneLine)) return;
      e.preventDefault();
      e.currentTarget.blur();
    },
  };
  return multiline ? <textarea {...props} /> : <input type={type} autoComplete="off" {...props} />;
}
