/** Fechas del tablero, siempre en la hora local de quien mira. */

export const DAY = 864e5;

/** Momento de una acción. No usar al dibujar: cambia en cada llamada. */
export const now = () => Date.now();

export const toIso = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

function fromIso(text: string) {
  const parts = /^(\d{4})-(\d\d)-(\d\d)$/.exec(text);
  return parts ? new Date(+parts[1], +parts[2] - 1, +parts[3]) : null;
}

/** Días hasta la fecha: negativo si ya pasó, `null` si no hay fecha. */
export function daysUntil(text: string) {
  const date = fromIso(text);
  return date ? Math.round((date.getTime() - fromIso(toIso())!.getTime()) / DAY) : null;
}

export function shortDate(value: number | string) {
  const date = typeof value === "number" ? new Date(value) : fromIso(value);
  if (!date) return "sin fecha";
  const near = Math.abs(date.getTime() - Date.now()) < 300 * DAY;
  return date.toLocaleDateString("es-AR", { day: "numeric", month: "short", ...(near ? {} : { year: "numeric" }) });
}

export function momentLabel(at: number) {
  const days = -(daysUntil(toIso(new Date(at))) ?? 0);
  const time = new Date(at).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", hour12: false });
  return `${days === 0 ? "hoy" : days === 1 ? "ayer" : shortDate(at)}, ${time}`;
}
