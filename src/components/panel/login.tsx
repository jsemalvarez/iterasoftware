"use client";

import { useState, type SubmitEvent } from "react";
import { sendPasswordResetEmail, signInWithEmailAndPassword } from "firebase/auth";
import { Logo } from "@/components/logo";
import { auth, firebaseReady, previewAllowed } from "@/lib/firebase";
import { useSession } from "./session";
import { button, field, label, linkButton, primaryButton } from "./ui";

const messages: Record<string, string> = {
  "auth/invalid-credential": "El correo o la contraseña no coinciden.",
  "auth/wrong-password": "El correo o la contraseña no coinciden.",
  "auth/user-not-found": "El correo o la contraseña no coinciden.",
  "auth/invalid-email": "Revisá el correo: parece incompleto.",
  "auth/user-disabled": "Esta cuenta está desactivada.",
  "auth/too-many-requests": "Hubo muchos intentos seguidos. Esperá unos minutos y probá de nuevo.",
  "auth/network-request-failed": "No hay conexión. Revisá internet y probá de nuevo.",
};

const explain = (error: unknown, fallback: string) => messages[(error as { code?: string }).code ?? ""] ?? fallback;

export function Login() {
  const { session, enterPreview, leave } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(task: () => Promise<unknown>, fallback: string) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await task();
      return true;
    } catch (problem) {
      setError(explain(problem, fallback));
      return false;
    } finally {
      setBusy(false);
    }
  }

  function enter(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (previewAllowed) return enterPreview();
    if (!email.trim() || !password) return setError("Completá el correo y la contraseña.");
    void run(() => signInWithEmailAndPassword(auth(), email.trim(), password), "No pudimos entrar. Probá de nuevo.");
  }

  async function reset() {
    if (!email.trim()) return setError("Escribí tu correo y volvé a tocar acá.");
    const sent = await run(() => sendPasswordResetEmail(auth(), email.trim()), "No pudimos enviar el correo. Probá de nuevo.");
    if (sent) setNotice("Si esa cuenta existe, en unos minutos te llega un correo para cambiar la contraseña.");
  }

  return (
    <main className="panel panel-dark relative grid min-h-dvh place-items-center overflow-hidden px-4 py-10">
      <div aria-hidden className="blueprint absolute inset-0 opacity-60" />
      <div className="relative w-full max-w-sm">
        <Logo />
        {session.status === "denied" ? (
          <>
            <h1 className="mt-8 text-3xl font-bold tracking-tight">Falta darte acceso</h1>
            <p className="mt-3 text-muted">
              La cuenta <span className="wrap-anywhere text-foreground">{session.email}</span> existe, pero todavía no tiene permiso para el panel.
              Pasale este identificador a quien lo administra:
            </p>
            <p className="mt-3 rounded-lg border border-line bg-surface px-3 py-2 font-mono text-sm wrap-anywhere select-all">{session.uid}</p>
            <button type="button" onClick={leave} className={`${button} mt-6`}>
              Entrar con otra cuenta
            </button>
          </>
        ) : session.status === "failed" ? (
          <>
            <h1 className="mt-8 text-3xl font-bold tracking-tight">No pudimos abrir el panel</h1>
            <p className="mt-3 text-muted">Revisá la conexión y volvé a cargar la página.</p>
            <button type="button" onClick={() => location.reload()} className={`${primaryButton} mt-6`}>
              Volver a cargar
            </button>
          </>
        ) : (
          <>
            <h1 className="mt-8 text-3xl font-bold tracking-tight">Entrar al panel</h1>
            {!firebaseReady && (
              <p className="mt-4 rounded-lg border border-accent/40 bg-accent/10 px-4 py-3 text-[15px] text-accent">
                {previewAllowed
                  ? "Modo de prueba: falta configurar Firebase. Podés entrar sin cuenta y ver el panel con datos de ejemplo."
                  : "El panel todavía no está configurado."}
              </p>
            )}
            <form onSubmit={enter} noValidate className="mt-6 grid gap-4">
              <label className={label}>
                Correo
                <input
                  type="email"
                  name="email"
                  autoComplete="username"
                  inputMode="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={!firebaseReady}
                  className={field}
                />
              </label>
              <label className={label}>
                Contraseña
                <input
                  type="password"
                  name="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={!firebaseReady}
                  className={field}
                />
              </label>
              <div aria-live="polite" className="text-[15px] empty:hidden">
                {error && <p className="text-danger">{error}</p>}
                {notice && <p>{notice}</p>}
              </div>
              <button type="submit" disabled={busy || (!firebaseReady && !previewAllowed)} className={primaryButton}>
                {previewAllowed ? "Entrar en modo de prueba" : busy ? "Un momento…" : "Entrar"}
              </button>
            </form>
            {firebaseReady && (
              <button type="button" onClick={reset} disabled={busy} className={`${linkButton} mt-4`}>
                Olvidé mi contraseña
              </button>
            )}
          </>
        )}
      </div>
    </main>
  );
}
