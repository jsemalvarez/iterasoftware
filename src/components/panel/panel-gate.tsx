"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/logo";
import { panelSections } from "@/lib/panel-sections";
import { Login } from "./login";
import { useSession } from "./session";
import { linkButton } from "./ui";

const online = {
  subscribe(onChange: () => void) {
    window.addEventListener("online", onChange);
    window.addEventListener("offline", onChange);
    return () => {
      window.removeEventListener("online", onChange);
      window.removeEventListener("offline", onChange);
    };
  },
  now: () => navigator.onLine,
  onServer: () => true,
};

/** Muestra el panel solo a quien entró y tiene permiso; al resto, el ingreso. */
export function PanelGate({ children }: { children: ReactNode }) {
  const { session, leave } = useSession();
  const pathname = usePathname();
  const connected = useSyncExternalStore(online.subscribe, online.now, online.onServer);

  if (session.status === "loading") {
    return (
      <main className="panel panel-dark grid min-h-dvh place-items-center">
        <p role="status" className="text-muted">
          Abriendo el panel…
        </p>
      </main>
    );
  }
  if (session.status !== "in") return <Login />;

  return (
    <div className="panel flex h-dvh flex-col">
      <header className="panel panel-dark flex shrink-0 items-center gap-3 px-4 pt-2 sm:gap-6">
        <Link href="/panel" aria-label="Inicio del panel" className="shrink-0">
          <Logo />
        </Link>
        <nav aria-label="Secciones" className="flex flex-1 gap-1 overflow-x-auto">
          {panelSections.map((section) => (
            <Link
              key={section.href}
              href={section.href}
              aria-current={pathname === section.href ? "page" : undefined}
              className="flex min-h-11 items-center rounded-lg px-3 font-medium text-muted transition-colors hover:text-foreground aria-[current=page]:text-accent"
            >
              {section.label}
            </Link>
          ))}
        </nav>
        <span className="hidden max-w-48 truncate text-sm text-muted sm:block">{session.member.name}</span>
        <button type="button" onClick={leave} className={linkButton}>
          Salir
        </button>
      </header>
      {session.preview && (
        <p className="shrink-0 bg-accent px-4 py-1.5 text-[15px] text-[#0b0f14]">Modo de prueba: son datos de ejemplo y lo que hagas no se guarda.</p>
      )}
      {!connected && (
        <p role="status" className="shrink-0 bg-danger px-4 py-1.5 text-[15px] text-background">
          Sin conexión. No cierres la página: los cambios se guardan cuando vuelva.
        </p>
      )}
      <main className="min-h-0 flex-1 overflow-y-auto">{children}</main>
    </div>
  );
}
