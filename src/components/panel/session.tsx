"use client";

import { createContext, use, useEffect, useState, type ReactNode } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { auth, db, firebaseReady, previewAllowed } from "@/lib/firebase";

export type Member = { uid: string; email: string; name: string };

export type Session =
  | { status: "loading" }
  | { status: "out" }
  /** La cuenta existe, pero nadie le dio acceso al panel. */
  | { status: "denied"; uid: string; email: string }
  | { status: "failed" }
  | { status: "in"; member: Member; preview: boolean };

type SessionControl = { session: Session; enterPreview: () => void; leave: () => void };

const SessionContext = createContext<SessionControl | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session>({ status: firebaseReady ? "loading" : "out" });

  useEffect(() => {
    if (!firebaseReady) return;
    let stopMember = () => {};
    const stopAuth = onAuthStateChanged(
      auth(),
      (user) => {
        stopMember();
        stopMember = () => {};
        if (!user) return setSession({ status: "out" });
        setSession({ status: "loading" });
        const email = user.email ?? "";
        // Queda escuchando: si le quitan el acceso, el panel se cierra en el momento
        stopMember = onSnapshot(
          doc(db(), "members", user.uid),
          { includeMetadataChanges: true },
          (member) => {
            if (member.exists()) setSession({ status: "in", preview: false, member: { uid: user.uid, email, name: String(member.data().name || email) } });
            // Sin conexión Firestore contesta de memoria: que no lo encuentre no quiere decir que falte el permiso
            else setSession(member.metadata.fromCache ? { status: "failed" } : { status: "denied", uid: user.uid, email });
          },
          (error) => {
            console.error("[panel] No se pudo leer el permiso:", error);
            setSession({ status: "failed" });
          },
        );
      },
      () => setSession({ status: "failed" }),
    );
    return () => {
      stopAuth();
      stopMember();
    };
  }, []);

  const control: SessionControl = {
    session,
    enterPreview: () => {
      if (previewAllowed) setSession({ status: "in", preview: true, member: { uid: "prueba", email: "", name: "Vos" } });
    },
    leave: () => {
      if (firebaseReady) void signOut(auth());
      else setSession({ status: "out" });
    },
  };

  return <SessionContext value={control}>{children}</SessionContext>;
}

export function useSession() {
  const control = use(SessionContext);
  if (!control) throw new Error("useSession necesita un SessionProvider");
  return control;
}

/** Quién está usando el panel. Solo dentro de `PanelGate`. */
export function useMember() {
  const { session } = useSession();
  if (session.status !== "in") throw new Error("useMember necesita una sesión abierta");
  return session;
}
