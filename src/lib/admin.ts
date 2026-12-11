import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

// Einstellungen aus dem Admin-Bereich (/statistik/…, nur für Luc): Änderungen an Alben, ausgeblendete Fotos,
// Startseite. Liegt als JSON im Docker-Volume (ADMIN_FILE, Standard /data/admin.json) und wird sofort gespeichert.
// Die Fotos selbst und Immich bleiben unverändert; der Schlüssel der Website darf in Immich nur lesen.

/** Änderungen an einem Album; leere Felder = automatisch aus dem Ordnernamen */
export type AlbumEdit = {
  /** eigener Titel, z.B. "URE D1 vs Wizards" */
  title?: string;
  /** Spielort */
  location?: string;
  /** Wettbewerb-Badge, z.B. "MEISTERSCHAFT" oder "CUP HALBFINAL" (mit "CUP" → Cup-Farbe) */
  competition?: string;
  /** Heimrunde-Badge: true/false erzwingt, fehlt = automatisch ("Heimrunde" im Namen) */
  home?: boolean;
  /** zusätzliches Badge, z.B. "DERBY" */
  extra?: string;
  /** Resultat, z.B. "5:4 n.V." */
  score?: string;
  /** Link zum Spiel (Matchbericht, Video …), nur http(s) */
  link?: string;
  /** Beschriftung des Links, Standard "Matchbericht" */
  linkLabel?: string;
  /** eigenes Titelbild (Foto-ID aus dem Album) */
  cover?: string;
  /** Album auf der Website ausblenden */
  hidden?: boolean;
};

export type HiddenPhoto = { album: string | null; at: string };

export type SiteSettings = {
  /** festes Titelbild der Startseite, sonst zufälliger Favorit */
  heroId?: string;
  /** Hinweis oben auf allen Seiten */
  banner?: string;
  bannerOn?: boolean;
};

export type AdminData = {
  albums: Record<string, AlbumEdit>;
  hiddenPhotos: Record<string, HiddenPhoto>;
  site: SiteSettings;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const LIMITS = { title: 120, location: 60, competition: 40, extra: 30, score: 20, link: 300, linkLabel: 30, banner: 240 } as const;

const text = (v: unknown, max: number): string | undefined => {
  if (typeof v !== "string") return undefined;
  const s = v.replace(/\s+/g, " ").trim().slice(0, max);
  return s || undefined;
};

/** nur http(s)-Adressen, alles andere (javascript: usw.) fällt weg */
export function safeLink(v: unknown): string | undefined {
  const s = text(v, LIMITS.link);
  if (!s) return undefined;
  try {
    const url = new URL(s);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

/** Bereinigt eine Album-Änderung (aus dem Formular oder aus einer Sicherung); null, wenn nichts übrig bleibt */
export function cleanAlbumEdit(raw: Record<string, unknown>): AlbumEdit | null {
  const edit: AlbumEdit = {
    title: text(raw.title, LIMITS.title),
    location: text(raw.location, LIMITS.location),
    competition: text(raw.competition, LIMITS.competition)?.toUpperCase(),
    home: typeof raw.home === "boolean" ? raw.home : undefined,
    extra: text(raw.extra, LIMITS.extra)?.toUpperCase(),
    score: text(raw.score, LIMITS.score),
    link: safeLink(raw.link),
    linkLabel: text(raw.linkLabel, LIMITS.linkLabel),
    cover: typeof raw.cover === "string" && UUID.test(raw.cover) ? raw.cover : undefined,
    hidden: raw.hidden === true ? true : undefined,
  };
  if (!edit.link) delete edit.linkLabel;
  for (const k of Object.keys(edit) as (keyof AlbumEdit)[]) if (edit[k] === undefined) delete edit[k];
  return Object.keys(edit).length ? edit : null;
}

export const emptyAdminData = (): AdminData => ({ albums: {}, hiddenPhotos: {}, site: {} });

/** Liest Admin-Daten tolerant ein (Datei oder hochgeladene Sicherung): Unbekanntes und Kaputtes fällt weg */
export function parseAdminData(raw: unknown): AdminData {
  const out = emptyAdminData();
  if (!raw || typeof raw !== "object") return out;
  const r = raw as Record<string, unknown>;
  if (r.albums && typeof r.albums === "object") {
    for (const [id, e] of Object.entries(r.albums as Record<string, unknown>)) {
      if (!UUID.test(id) || !e || typeof e !== "object") continue;
      const edit = cleanAlbumEdit(e as Record<string, unknown>);
      if (edit) out.albums[id] = edit;
    }
  }
  if (r.hiddenPhotos && typeof r.hiddenPhotos === "object") {
    for (const [id, h] of Object.entries(r.hiddenPhotos as Record<string, unknown>)) {
      if (!UUID.test(id)) continue;
      const album = h && typeof h === "object" ? (h as Record<string, unknown>).album : null;
      const at = h && typeof h === "object" ? (h as Record<string, unknown>).at : null;
      out.hiddenPhotos[id] = { album: typeof album === "string" && UUID.test(album) ? album : null, at: typeof at === "string" ? at : new Date().toISOString() };
    }
  }
  if (r.site && typeof r.site === "object") {
    const s = r.site as Record<string, unknown>;
    if (typeof s.heroId === "string" && UUID.test(s.heroId)) out.site.heroId = s.heroId;
    const banner = text(s.banner, LIMITS.banner);
    if (banner) out.site.banner = banner;
    if (s.bannerOn === true && banner) out.site.bannerOn = true;
  }
  return out;
}

export function createAdminStore(file: string) {
  let data: AdminData | null = null;
  let loading: Promise<AdminData> | null = null;
  let writing: Promise<void> = Promise.resolve();

  function load(): Promise<AdminData> {
    if (data) return Promise.resolve(data);
    loading ??= readFile(file, "utf8")
      .then((raw) => parseAdminData(JSON.parse(raw)))
      .catch((err: NodeJS.ErrnoException) => {
        // Datei fehlt beim ersten Start: leer beginnen. Kaputte Datei: nicht überschreiben, sondern beiseitelegen.
        if (err.code !== "ENOENT") {
          console.error("Admin-Datei unlesbar, beginne leer:", err.message);
          rename(file, `${file}.kaputt-${Date.now()}`).catch(() => {});
        }
        return emptyAdminData();
      })
      .then((d) => (data = d));
    return loading;
  }

  function save(d: AdminData): Promise<void> {
    const snapshot = JSON.stringify(d, null, 2);
    // atomar schreiben: erst in eine Hilfsdatei, dann umbenennen
    writing = writing
      .catch(() => {})
      .then(async () => {
        await mkdir(dirname(file), { recursive: true });
        await writeFile(`${file}.tmp`, snapshot);
        await rename(`${file}.tmp`, file);
      });
    return writing;
  }

  return {
    /** aktueller Stand (nicht verändern, nur lesen) */
    read: load,
    /** ändert die Daten und speichert sofort */
    async update(change: (d: AdminData) => void): Promise<void> {
      const d = await load();
      change(d);
      await save(d);
    },
    /** ersetzt alles (Sicherung einspielen) */
    async replace(next: AdminData): Promise<void> {
      await load();
      data = next;
      await save(next);
    },
  };
}

const ADMIN_FILE = process.env.ADMIN_FILE || "/data/admin.json";

// eine Instanz pro Prozess, auch wenn Next.js das Modul mehrfach lädt
const g = globalThis as typeof globalThis & { __fotosAdmin?: ReturnType<typeof createAdminStore> };
export const admin = (g.__fotosAdmin ??= createAdminStore(ADMIN_FILE));

/** Nur gleiche Website darf Admin-Formulare abschicken (Schutz gegen fremde Seiten, die im Hintergrund posten) */
export function sameOrigin(request: Request): boolean {
  const site = request.headers.get("sec-fetch-site");
  if (site) return site === "same-origin" || site === "none";
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === (request.headers.get("x-forwarded-host") ?? request.headers.get("host"));
  } catch {
    return false;
  }
}
