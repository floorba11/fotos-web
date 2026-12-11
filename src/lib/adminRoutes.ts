// Gemeinsames für die Formular-Routen des Admin-Bereichs (POST unter /statistik/…, Passwortschutz in src/proxy.ts)

import { sameOrigin } from "./admin";
import { clearCache } from "./immich";

/** Zurück zur Seite, mit kurzer Rückmeldung (?ok=…). Relativer Location-Header: funktioniert auch hinter Caddy/Cloudflare. */
export function backTo(path: string, ok?: string): Response {
  const url = ok ? `${path}${path.includes("?") ? "&" : "?"}ok=${encodeURIComponent(ok)}` : path;
  return new Response(null, { status: 303, headers: { Location: url, "Cache-Control": "no-store" } });
}

/** Formular lesen; null, wenn es nicht von der eigenen Seite kommt */
export async function adminForm(request: Request): Promise<FormData | null> {
  if (!sameOrigin(request)) return null;
  return request.formData().catch(() => null);
}

export const forbidden = () => new Response("Nicht erlaubt", { status: 403 });

/** Nach einer Änderung: Zwischenspeicher leeren, damit die Website sofort den neuen Stand zeigt */
export const refresh = () => clearCache();

/** Formularwert als Text (leer, wenn er fehlt) */
export const field = (form: FormData, name: string): string => {
  const v = form.get(name);
  return typeof v === "string" ? v : "";
};
