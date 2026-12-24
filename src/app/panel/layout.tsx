import type { Metadata } from "next";
import { PanelGate } from "@/components/panel/panel-gate";
import { SessionProvider } from "@/components/panel/session";

export const metadata: Metadata = {
  title: "Panel — Itera Software",
  // Uso interno: fuera de los buscadores.
  robots: { index: false, follow: false },
};

export default function PanelLayout({ children }: LayoutProps<"/panel">) {
  return (
    <SessionProvider>
      <PanelGate>{children}</PanelGate>
    </SessionProvider>
  );
}
