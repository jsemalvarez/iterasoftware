/**
 * Envío del formulario de contacto con FormSubmit (https://formsubmit.co): no
 * usa claves y se llama desde el navegador. En lugar del correo va el alias que
 * FormSubmit dio al activar la casilla `CONTACT_EMAIL`.
 */

import { readContact, TRAP_FIELD, validateContact, type ContactState } from "./contact";

const ENDPOINT = "https://formsubmit.co/ajax/81e5c9986dd5913f27e3d683c0ad441e";

export async function sendContact(_previous: ContactState, data: FormData): Promise<ContactState> {
  const values = readContact(data);

  // A un bot se le responde como si hubiera salido bien
  if (data.get(TRAP_FIELD)) return { status: "sent", values };

  const errors = validateContact(values);
  if (Object.keys(errors).length) return { status: "invalid", errors, values };

  if (process.env.NODE_ENV === "development") return { status: "preview", values };

  try {
    const response = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        Nombre: values.name,
        Empresa: values.company || "—",
        Correo: values.email,
        Tema: values.topic || "—",
        Mensaje: values.message,
        _replyto: values.email,
        _subject: `Consulta de ${values.name}${values.company ? ` (${values.company})` : ""}`,
        _template: "table",
      }),
      // Hay días en que FormSubmit tarda más de un minuto en contestar
      signal: AbortSignal.timeout(90_000),
    });
    // Aunque no lo haya enviado puede responder 200: lo que vale es `success`, que llega como texto
    const result = await response.json();
    if (!response.ok || String(result?.success) !== "true") throw new Error(result?.message ?? `FormSubmit respondió ${response.status}`);
    return { status: "sent", values };
  } catch (error) {
    console.error("[contacto] No se pudo enviar:", error instanceof Error ? error.message : error);
    return { status: "error", values };
  }
}
