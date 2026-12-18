import { mkdirSync, renameSync, writeFileSync } from "node:fs";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

// Zählt pro Album Aufrufe und Downloads. Datenschutzfreundlich: gespeichert werden nur Zahlen pro Album,
// keine IP-Adressen, keine Cookies, keine Browserkennungen. Die Datei liegt im Docker-Volume (STATS_FILE).

export type AlbumStats = {
  /** Aufrufe der Albumseite (pro Browser-Tab einmal, siehe ViewBeacon) */
  views: number;
  /** "Alle herunterladen (ZIP)" */
  zips: number;
  /** Einzelne Fotos in Originalgrösse heruntergeladen */
  photos: number;
};

/** Zahlen pro Kalenderwoche (Schlüssel "2026-W50"), über alle Alben und Seiten */
export type WeekStats = {
  /** Albumaufrufe */
  views: number;
  /** ZIP-Downloads aller Art (Album, Athlet, Auswahl) */
  zips: number;
  /** Einzelfotos aller Art (Original), auch von Athletenseiten */
  photos: number;
  /** Aufrufe von Athletenseiten */
  athletes: number;
  /** Fotos in der Grossansicht angeschaut (pro Foto und Browser-Tab einmal), seit Dez. 2026 (PR 23) */
  photoViews: number;
  /** davon ZIPs, die einem Album zählen (wie die Albumliste: ganzes Album oder Auswahl nur aus diesem Album), seit Dez. 2026 (PR 23) */
  albumZips: number;
  /** davon ZIPs von Athletenseiten (Athlet oder Athlet + Partner), seit Dez. 2026 (PR 23) */
  athleteZips: number;
};

export type WeekKind = keyof WeekStats;

export type StatsData = {
  since: string;
  albums: Record<string, AlbumStats>;
  /** Downloads pro Foto (Original), seit Dez. 2026 */
  photoDownloads: Record<string, number>;
  /** Aufrufe pro Athletenseite (Immich-Personen-ID), seit Dez. 2026 */
  athleteViews: Record<string, number>;
  weeks: Record<string, WeekStats>;
};

export type StatKind = keyof AlbumStats;

const empty = (): AlbumStats => ({ views: 0, zips: 0, photos: 0 });
export const emptyWeek = (): WeekStats => ({ views: 0, zips: 0, photos: 0, athletes: 0, photoViews: 0, albumZips: 0, athleteZips: 0 });

/** ISO-Kalenderwoche, z.B. "2026-W50" (Woche beginnt am Montag; die Woche gehört zum Jahr ihres Donnerstags) */
export function isoWeek(date: Date): string {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const year = d.getUTCFullYear();
  const week = Math.ceil(((d.getTime() - Date.UTC(year, 0, 1)) / 86_400_000 + 1) / 7);
  return `${year}-W${String(week).padStart(2, "0")}`;
}

/** Bekannte Bots, Crawler und Link-Vorschauen zählen nicht mit */
const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|discord|curl|wget|python|headless|lighthouse|monitor/i;

export function isBot(userAgent: string | null): boolean {
  return !userAgent || BOT.test(userAgent);
}

export function createStatsStore(file: string, { flushMs = 10_000 } = {}) {
  let data: StatsData | null = null;
  let loading: Promise<StatsData> | null = null;
  let dirty = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let writing: Promise<void> = Promise.resolve();

  async function load(): Promise<StatsData> {
    if (data) return data;
    loading ??= readFile(file, "utf8")
      .then((raw) => {
        // ältere Dateien kennen nur "albums": die neuen Zähler beginnen dann leer
        const parsed = JSON.parse(raw) as Partial<StatsData>;
        return {
          since: parsed.since ?? new Date().toISOString(),
          albums: parsed.albums ?? {},
          photoDownloads: parsed.photoDownloads ?? {},
          athleteViews: parsed.athleteViews ?? {},
          // ältere Wochen kennen die neueren Zähler nicht: dort mit 0 beginnen
          weeks: Object.fromEntries(Object.entries(parsed.weeks ?? {}).map(([k, w]) => [k, { ...emptyWeek(), ...w }])),
        };
      })
      .catch((err: NodeJS.ErrnoException) => {
        // Datei fehlt beim ersten Start: neu beginnen. Kaputte Datei: nicht überschreiben, sondern beiseitelegen.
        if (err.code !== "ENOENT") {
          console.error("Statistik-Datei unlesbar, beginne neu:", err.message);
          rename(file, `${file}.kaputt-${Date.now()}`).catch(() => {});
        }
        return { since: new Date().toISOString(), albums: {}, photoDownloads: {}, athleteViews: {}, weeks: {} };
      })
      .then((d) => (data = d));
    return loading;
  }

  function flush(): Promise<void> {
    if (timer) clearTimeout(timer);
    timer = null;
    if (!dirty || !data) return writing;
    dirty = false;
    const snapshot = JSON.stringify(data);
    // atomar schreiben: erst in eine Hilfsdatei, dann umbenennen, damit ein Absturz nie eine halbe Datei hinterlässt
    writing = writing
      .then(async () => {
        await mkdir(dirname(file), { recursive: true });
        await writeFile(`${file}.tmp`, snapshot);
        await rename(`${file}.tmp`, file);
      })
      .catch((err: Error) => {
        dirty = true;
        console.error("Statistik konnte nicht gespeichert werden:", err.message);
      });
    return writing;
  }

  function changed() {
    dirty = true;
    timer ??= setTimeout(() => void flush(), flushMs);
  }

  return {
    async add(albumId: string, kind: StatKind): Promise<void> {
      const d = await load();
      (d.albums[albumId] ??= empty())[kind]++;
      changed();
    },
    /** Wochenzahl erhöhen (now nur für Tests) */
    async week(kind: WeekKind, now = new Date()): Promise<void> {
      const d = await load();
      (d.weeks[isoWeek(now)] ??= emptyWeek())[kind]++;
      changed();
    },
    async photo(photoId: string): Promise<void> {
      const d = await load();
      d.photoDownloads[photoId] = (d.photoDownloads[photoId] ?? 0) + 1;
      changed();
    },
    async athlete(personId: string): Promise<void> {
      const d = await load();
      d.athleteViews[personId] = (d.athleteViews[personId] ?? 0) + 1;
      changed();
    },
    async get(albumId: string): Promise<AlbumStats> {
      return { ...((await load()).albums[albumId] ?? empty()) };
    },
    async all(): Promise<StatsData> {
      const d = await load();
      return structuredClone(d);
    },
    flush,
    /** Nur für das Prozessende: schreibt sofort und blockierend */
    flushSync(): void {
      if (!dirty || !data) return;
      try {
        mkdirSync(dirname(file), { recursive: true });
        writeFileSync(`${file}.tmp`, JSON.stringify(data));
        renameSync(`${file}.tmp`, file);
        dirty = false;
      } catch (err) {
        console.error("Statistik konnte beim Beenden nicht gespeichert werden:", (err as Error).message);
      }
    },
  };
}

const STATS_FILE = process.env.STATS_FILE || "/data/stats.json";

// eine Instanz pro Prozess, auch wenn Next.js das Modul mehrfach lädt
const g = globalThis as typeof globalThis & { __fotosStats?: ReturnType<typeof createStatsStore>; __fotosStatsExit?: boolean };
export const stats = (g.__fotosStats ??= createStatsStore(STATS_FILE));

if (!g.__fotosStatsExit) {
  g.__fotosStatsExit = true;
  // beim Neustart (Deploy) die letzten Zählungen noch sichern; "exit" erlaubt nur synchrones Schreiben
  process.once("exit", () => stats.flushSync());
}

/** Zählen darf die Antwort nie verzögern oder kaputt machen */
export function count(albumId: string, kind: StatKind, request: Request): void {
  if (isBot(request.headers.get("user-agent"))) return;
  stats.add(albumId, kind).catch(() => {});
  // damit "ZIPs Album" im Wochenverlauf genau dasselbe zählt wie die Albumliste
  if (kind === "zips") stats.week("albumZips").catch(() => {});
}

/** Wochenverlauf: Albumaufruf, ZIP (jede Art), ZIP einer Athletenseite, Foto in der Grossansicht */
export function countWeek(kind: WeekKind, request: Request): void {
  if (isBot(request.headers.get("user-agent"))) return;
  stats.week(kind).catch(() => {});
}

/** Download eines einzelnen Fotos (Original), egal von welcher Seite; zählt auch für die Woche */
export function countPhoto(photoId: string, request: Request): void {
  if (isBot(request.headers.get("user-agent"))) return;
  stats.photo(photoId).catch(() => {});
  stats.week("photos").catch(() => {});
}

/** Aufruf einer Athletenseite; zählt auch für die Woche */
export function countAthlete(personId: string, request: Request): void {
  if (isBot(request.headers.get("user-agent"))) return;
  stats.athlete(personId).catch(() => {});
  stats.week("athletes").catch(() => {});
}
