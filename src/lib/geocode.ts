import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

// Ortsnamen ohne GPS (z.B. der Spielort aus dem Albumnamen) bekommen ihre Koordinaten einmalig von OpenStreetMap
// (Nominatim). Gesendet wird nur der Ortsname. Das Ergebnis bleibt in einer Datei im Volume, auch "nicht gefunden",
// damit jeder Name höchstens einmal nachgeschlagen wird.

export type Coords = { lat: number; lon: number };
type Cache = Record<string, Coords | null>;
type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

const NOMINATIM = "https://nominatim.openstreetmap.org/search";

export function createGeocoder(file: string, { fetchFn = fetch as Fetch, pauseMs = 1100, maxPerCall = 5 } = {}) {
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

  async function lookup(name: string): Promise<Coords | null | undefined> {
    // zuerst in der Schweiz suchen (Spielorte), sonst weltweit
    for (const extra of ["&countrycodes=ch", ""]) {
      const res = await fetchFn(`${NOMINATIM}?format=json&limit=1&q=${encodeURIComponent(name)}${extra}`, {
        headers: { "User-Agent": "fotos-web Statistik", Accept: "application/json" },
        signal: AbortSignal.timeout(5000),
      }).catch(() => null);
      if (!res?.ok) return undefined; // Netz- oder Dienstfehler: später nochmals versuchen
      const hits = (await res.json().catch(() => [])) as { lat: string; lon: string }[];
      if (hits[0]) return { lat: Number(hits[0].lat), lon: Number(hits[0].lon) };
      if (extra) await new Promise((r) => setTimeout(r, pauseMs));
    }
    return null;
  }

  return {
    /**
     * Koordinaten für die Namen, soweit bekannt. Unbekannte werden nachgeschlagen, höchstens maxPerCall pro Aufruf
     * und eins pro Sekunde (Regel von Nominatim); die übrigen folgen beim nächsten Seitenaufruf.
     */
    async locate(names: string[]): Promise<Map<string, Coords>> {
      const run = busy.then(async () => {
        const c = await load();
        const todo = [...new Set(names)].filter((n) => !(n in c)).slice(0, maxPerCall);
        let changed = false;
        for (const [i, name] of todo.entries()) {
          if (i) await new Promise((r) => setTimeout(r, pauseMs));
          const hit = await lookup(name);
          if (hit === undefined) break;
          c[name] = hit;
          changed = true;
        }
        if (changed) await save(c).catch((err: Error) => console.error("Orte konnten nicht gespeichert werden:", err.message));
        return new Map(names.flatMap((n) => (c[n] ? [[n, c[n]] as const] : [])));
      });
      busy = run.catch(() => {});
      return run;
    },
  };
}

const GEO_FILE = process.env.GEO_FILE || "/data/orte.json";
const g = globalThis as typeof globalThis & { __fotosGeo?: ReturnType<typeof createGeocoder> };
export const geocoder = (g.__fotosGeo ??= createGeocoder(GEO_FILE));
