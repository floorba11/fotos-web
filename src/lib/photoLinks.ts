// Links rund um ein einzelnes Foto: Direktlink zum Teilen und Mail für «Foto melden».

/** So viele Fotos passen höchstens in ein Auswahl-ZIP */
export const MAX_SELECTION = 500;

/** Name des Such-Parameters, mit dem eine Seite direkt die Grossansicht eines Fotos öffnet */
export const PHOTO_PARAM = "foto";

/** Direktlink auf ein Foto: dieselbe Seite, die Grossansicht öffnet sich gleich (andere Parameter bleiben) */
export function photoLink(href: string, photoId: string | null): string {
  const url = new URL(href);
  if (photoId) url.searchParams.set(PHOTO_PARAM, photoId);
  else url.searchParams.delete(PHOTO_PARAM);
  return url.toString();
}

/** Mail an die Kontaktadresse mit dem Link zum Foto schon drin */
export function reportMailto(contact: string, label: string, link: string): string {
  const subject = `Foto melden: ${label}`;
  const body = [
    `Foto: ${link}`,
    "",
    "Was soll passieren? (z.B. Foto bitte entfernen, ich wurde nicht erkannt, falscher Name)",
    "",
  ].join("\n");
  return `mailto:${contact}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/** Dateiname ohne heikle Zeichen, z.B. für geteilte Bilder und ZIPs */
export const fileSlug = (s: string) => s.replace(/[^\w\-]+/g, "_").replace(/^_+|_+$/g, "") || "foto";
