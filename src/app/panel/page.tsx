import { redirect } from "next/navigation";
import { panelSections } from "@/lib/panel-sections";

// Hasta que se sabe quién entra, `PanelGate` no dibuja la sección: no hay nada que adelantar.
export const instant = false;

// Mientras haya una sola sección, el inicio del panel lleva directo a ella.
export default function PanelHome() {
  redirect(panelSections[0].href);
}
