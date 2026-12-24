import type { Metadata } from "next";
import { Board } from "@/components/board/board";

export const metadata: Metadata = { title: "Tablero — Itera Software" };

// Hasta que se sabe quién entra, `PanelGate` no dibuja la sección: no hay nada que adelantar.
export const instant = false;

export default function BoardPage() {
  return <Board />;
}
