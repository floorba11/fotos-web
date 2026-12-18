import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

// Ortsnamen ohne GPS (z.B. der Spielort aus dem Albumnamen) bekommen ihre Koordinaten einmalig nachgeschlagen:
// zuerst bei swisstopo (Gemeinden, dann Ortsnamen der Schweiz; frei, ohne Schlüssel), sonst bei OpenStreetMap
// (Nominatim, für Orte im Ausland). Gesendet wird nur der Ortsname. Das Ergebnis bleibt in einer Datei im Volume;
// "nicht gefunden" wird nach einer Woche nochmals versucht.

export type Coords = { lat: number; lon: number };
/** miss: Zeitpunkt des erfolglosen Versuchs; null = alte Datei, sofort nochmals versuchen */
type Cache = Record<string, Coords | { miss: number } | null>;

const RETRY_MS = 7 * 86_400_000;
const isCoords = (v: Cache[string] | undefined): v is Coords => !!v && "lat" in v;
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

  async function swisstopo(name: string): Promise<Coords | null | undefined> {
    type Hit = { attrs: { lat: number; lon: number; label?: string } };
    let reached = false;
    // gg25 = Gemeinden, gazetteer = übrige Ortsnamen (Dörfer, Weiler)
    for (const origins of ["gg25", "gazetteer"]) {
      const r = await get<{ results?: Hit[] }>(
        `${SWISSTOPO}?type=locations&sr=4326&limit=1&origins=${origins}&searchText=${encodeURIComponent(name)}`,
      );
      if (r === undefined) continue;
      reached = true;
      const a = r.results?.[0]?.attrs;
      if (a && Number.isFinite(a.lat) && Number.isFinite(a.lon)) return { lat: a.lat, lon: a.lon };
    }
    return reached ? null : undefined;
  }

  async function nominatim(name: string): Promise<Coords | null | undefined> {
    const hits = await get<{ lat: string; lon: string }[]>(`${NOMINATIM}?format=json&limit=1&q=${encodeURIComponent(name)}`);
    if (hits === undefined) return undefined;
    return hits[0] ? { lat: Number(hits[0].lat), lon: Number(hits[0].lon) } : null;
  }

  async function lookup(name: string): Promise<Coords | null | undefined> {
    const ch = await swisstopo(name);
    if (ch) return ch;
    // Ausland (oder swisstopo nicht erreichbar): OpenStreetMap, höchstens eine Anfrage pro Sekunde
    await new Promise((r) => setTimeout(r, pauseMs));
    const world = await nominatim(name);
    if (world) return world;
    return ch === undefined && world === undefined ? undefined : null;
  }

  return {
    /**
     * Koordinaten für die Namen, soweit bekannt. Unbekannte werden nachgeschlagen, höchstens maxPerCall pro Aufruf;
     * die übrigen folgen beim nächsten Seitenaufruf.
     */
    async locate(names: string[]): Promise<Map<string, Coords>> {
      const run = busy.then(async () => {
        const c = await load();
        const due = (v: Cache[string] | undefined) => v === undefined || v === null || (!isCoords(v) && now() - v.miss > RETRY_MS);
        const todo = [...new Set(names)].filter((n) => due(c[n])).slice(0, maxPerCall);
        let changed = false;
        for (const name of todo) {
          const hit = await lookup(name);
          if (hit === undefined) break; // Dienste nicht erreichbar: später nochmals
          c[name] = hit ?? { miss: now() };
          changed = true;
        }
        if (changed) await save(c).catch((err: Error) => console.error("Orte konnten nicht gespeichert werden:", err.message));
        return new Map(
          names.flatMap((n) => {
            const v = c[n];
            return isCoords(v) ? [[n, v] as const] : [];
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
