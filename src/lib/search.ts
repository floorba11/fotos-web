// Suche auf der Startseite: Spiele und Athleten. Gross/Klein, Akzente und Reihenfolge der Wörter sind egal,
// Umlaute gehen in jeder Schreibweise ("Lötscher", "Loetscher", "Lotscher").

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");

const expand = (s: string) => plain(s.normalize("NFC").replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue"));

const words = (s: string) => s.split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/** Suchwörter aus der Eingabe; leer, wenn nichts Brauchbares eingegeben ist */
export const searchWords = (query: string) => words(expand(query.toLowerCase()));

/** Beide Schreibweisen des Texts, ohne Satzzeichen */
function variants(text: string): string[] {
  const lower = text.toLowerCase();
  return [...words(expand(lower)), ...words(plain(lower))];
}

/** Jedes Suchwort kommt irgendwo im Text vor (Spiele: Teams, Ort, Saison …) */
export function matchesText(text: string, search: string[]): boolean {
  const parts = variants(text);
  return search.every((w) => parts.some((p) => p.includes(w)));
}

/** Jedes Suchwort steht am Anfang eines Namensteils: "an mu" findet "Anna Muster", aber "an" nicht "Jana Muster" */
export function matchesName(name: string, search: string[]): boolean {
  const parts = variants(name);
  return search.every((w) => parts.some((p) => p.startsWith(w)));
}
