import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

// Ortsnamen ohne GPS (z.B. der Spielort aus dem Albumnamen) bekommen ihre Koordinaten einmalig nachgeschlagen:
// zuerst bei swisstopo (Gemeinden, dann Ortsnamen der Schweiz; frei, ohne Schlüssel), sonst bei OpenStreetMap
// (Nominatim, für Orte im Ausland). Gesendet wird nur der Ortsname. Das Ergebnis bleibt in einer Datei im Volume;
// "nicht gefunden" wird nach einer Woche nochmals versucht.
// Gibt es einen Namen mehrfach (Eschenbach LU/SG), gilt der Ort, der am nächsten bei den übrigen Fotos liegt.

export type Coords = { lat: number; lon: number };
/** v: Version der Suche (ältere Einträge werden neu gesucht); miss: Zeitpunkt des erfolglosen Versuchs; null = alte Datei */
type Cache = Record<string, (Coords & { v?: number }) | { miss: number } | null>;

const VERSION = 2;
const RETRY_MS = 7 * 86_400_000;
const isCoords = (v: Cache[string] | undefined): v is Coords & { v?: number } => !!v && "lat" in v;

/** grobe Distanz, reicht zum Vergleichen */
const dist = (a: Coords, b: Coords) => Math.hypot(a.lat - b.lat, (a.lon - b.lon) * Math.cos((a.lat * Math.PI) / 180));

/** "<b>Eschenbach (LU)</b>" → "eschenbach" */
const baseName = (label: string) =>
  label
    .replace(/<[^>]+>/g, "")
    .replace(/\s*\(.*$/, "")
    .trim()
    .toLowerCase();

/** unter mehreren Treffern: gleicher Name vor ähnlichem, dann der nächste bei near (sonst der erste) */
export function pick<T extends Coords & { label?: string }>(hits: T[], name: string, near?: Coords): T | undefined {
  const exact = hits.filter((h) => h.label !== undefined && baseName(h.label) === name.trim().toLowerCase());
  const pool = exact.length ? exact : hits.slice(0, 1);
  if (!near) return pool[0];
  return [...pool].sort((a, b) => dist(a, near) - dist(b, near))[0];
}
type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

const SWISSTOPO = "https://api3.geo.admin.ch/rest/services/api/SearchServer";
const NOMINATIM = "https://nominatim.openstreetmap.org/search";
const HEADERS = {
  "User-Agent": "fotos-web/1.0 (Statistik, Spielorte)",
  Accept: "application/json",
};

export function createGeocoder(file: string, { fetchFn = fetch as Fetch, pauseMs = 1100, maxPerCall = 30, now = () => Date.now() } = {}) {
  let cache: Promise<Cache> | null = null;
  let busy: Promise<unknown> = Promise.resolve();

  const load = () =>
    (cache ??= readFile(file, "utf8")
      .then((raw) => JSON.parse(raw) as Cache)
      .catch(() => ({}) as Cache));

  async function save(c: Cache) {
    await mkdir(dirname(file), { recursive: true });
    await writeFile(`${file}.tmp`, JSON.stringify(c));
    await rename(`${file}.tmp`, file);
  }

  /** undefined = Dienst nicht erreichbar (nichts merken), null = nicht gefunden */
  async function get<T>(url: string): Promise<T | undefined> {
    const res = await fetchFn(url, {
      headers: HEADERS,
      signal: AbortSignal.timeout(5000),
    }).catch(() => null);
    if (!res?.ok) return undefined;
    return (await res.json().catch(() => undefined)) as T | undefined;
  }

  async function swisstopo(name: string, near?: Coords): Promise<Coords | null | undefined> {
    type Hit = { attrs: { lat: number; lon: number; label?: string } };
    let reached = false;
    // gg25 = Gemeinden, gazetteer = übrige Ortsnamen (Dörfer, Weiler)
    for (const origins of ["gg25", "gazetteer"]) {
      const r = await get<{ results?: Hit[] }>(
        `${SWISSTOPO}?type=locations&sr=4326&limit=10&origins=${origins}&searchText=${encodeURIComponent(name)}`,
      );
      if (r === undefined) continue;
      reached = true;
      const hits = (r.results ?? []).map((h) => h.attrs).filter((a) => Number.isFinite(a?.lat) && Number.isFinite(a?.lon));
      const a = pick(hits, name, near);
      if (a) return { lat: a.lat, lon: a.lon };
    }
    return reached ? null : undefined;
  }

  async function nominatim(name: string, near?: Coords): Promise<Coords | null | undefined> {
    const raw = await get<{ lat: string; lon: string; name?: string }[]>(`${NOMINATIM}?format=json&limit=5&q=${encodeURIComponent(name)}`);
    if (raw === undefined) return undefined;
    const hit = pick(
      raw.map((h) => ({ lat: Number(h.lat), lon: Number(h.lon), label: h.name })),
      name.split(",")[0],
      near,
    );
    return hit ? { lat: hit.lat, lon: hit.lon } : null;
  }

  async function lookup(name: string, near?: Coords): Promise<Coords | null | undefined> {
    const ch = await swisstopo(name, near);
    if (ch) return ch;
    // Ausland (oder swisstopo nicht erreichbar): OpenStreetMap, höchstens eine Anfrage pro Sekunde
    await new Promise((r) => setTimeout(r, pauseMs));
    const world = await nominatim(name, near);
    if (world) return world;
    return ch === undefined && world === undefined ? undefined : null;
  }

  return {
    /**
     * Koordinaten für die Namen, soweit bekannt. Unbekannte werden nachgeschlagen, höchstens maxPerCall pro Aufruf;
     * die übrigen folgen beim nächsten Seitenaufruf. near: Mittelpunkt der Fotos mit GPS, für mehrdeutige Namen.
     */
    async locate(names: string[], near?: Coords): Promise<Map<string, Coords>> {
      const run = busy.then(async () => {
        const c = await load();
        const due = (v: Cache[string] | undefined) =>
          v === undefined || v === null || (isCoords(v) ? v.v !== VERSION : now() - v.miss > RETRY_MS);
        const todo = [...new Set(names)].filter((n) => due(c[n])).slice(0, maxPerCall);
        let changed = false;
        for (const name of todo) {
          const hit = await lookup(name, near);
          if (hit === undefined) break; // Dienste nicht erreichbar: später nochmals
          c[name] = hit ? { ...hit, v: VERSION } : { miss: now() };
          changed = true;
        }
        if (changed) await save(c).catch((err: Error) => console.error("Orte konnten nicht gespeichert werden:", err.message));
        return new Map(
          names.flatMap((n) => {
            const v = c[n];
            return isCoords(v) ? [[n, { lat: v.lat, lon: v.lon }] as const] : [];
          }),
        );
      });
      busy = run.catch(() => {});
      return run;
    },
  };
}

const GEO_FILE = process.env.GEO_FILE || "/data/orte.json";
const g = globalThis as typeof globalThis & {
  __fotosGeo?: ReturnType<typeof createGeocoder>;
};
export const geocoder = (g.__fotosGeo ??= createGeocoder(GEO_FILE));
