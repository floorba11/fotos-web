// «Neu»-Markierung: merkt sich im Browser (localStorage), wann jemand zuletzt da war.
// Kein Cookie, nichts geht an den Server. Während eines Besuchs (Tab) bleibt der Vergleichszeitpunkt gleich,
// sonst wären die Markierungen nach dem ersten Neuladen schon wieder weg.

const LAST = "fotos:letzterBesuch";
const BASE = "fotos:besuchBasis";

type Stores = { local: Pick<Storage, "getItem" | "setItem">; session: Pick<Storage, "getItem" | "setItem"> };

/** Zeitpunkt des vorherigen Besuchs (ISO) oder null beim allerersten Besuch; merkt sich den jetzigen Besuch */
export function rememberVisit(stores: Stores, now = new Date()): string | null {
  let base = stores.session.getItem(BASE);
  if (base === null) {
    base = stores.local.getItem(LAST) ?? "";
    stores.session.setItem(BASE, base);
  }
  stores.local.setItem(LAST, now.toISOString());
  return base || null;
}

/** Album gilt als neu, wenn es nach dem letzten Besuch angelegt wurde (beim ersten Besuch ist nichts neu) */
export function isNewSince(created: string | null | undefined, since: string | null): boolean {
  if (!created || !since) return false;
  const c = Date.parse(created);
  const s = Date.parse(since);
  return !Number.isNaN(c) && !Number.isNaN(s) && c > s;
}
