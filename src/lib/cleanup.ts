// Aufräumhilfe im Admin-Bereich: Fotos ohne Aufnahmedatum, Spiele ohne Resultat, Gesichter ohne Namen.
// Rein rechnerisch, ohne Zugriffe; die Daten liefert getAlbumChecks in immich.ts.

/** Was die Aufräumhilfe von einem Foto braucht */
export type PhotoCheck = {
  id: string;
  name: string;
  /** Datum, mit dem Immich das Foto einordnet */
  takenAt: string;
  date: DateState;
  /** erkannte Personen ohne Namen, in Immich nicht ausgeblendet */
  unnamed: string[];
  /** Immich hat auf dem Foto mindestens eine Person erkannt (mit oder ohne Namen) */
  hasPeople: boolean;
};

export type DateState = "ok" | "fehlt" | "pruefen";

export type DateInput = {
  dateTimeOriginal?: string | null;
  timeZone?: string | null;
  make?: string | null;
  model?: string | null;
};

/**
 * Hat das Foto ein eigenes Aufnahmedatum? Immich meldet ein fehlendes Datum nicht, sondern setzt das Dateidatum ein.
 * - "fehlt": gar kein Datum, oder es ist genau das Änderungsdatum der Datei
 * - "pruefen": weder Zeitzone noch Kamera in der Datei; das Datum stammt dann oft auch nicht von der Aufnahme
 * Mit Zeitzone gilt das Datum als echt (Kamera, oder in Immich von Hand gesetzt).
 */
export function dateState(exif: DateInput | null | undefined, fileModifiedAt: string | null | undefined): DateState {
  if (!exif?.dateTimeOriginal) return "fehlt";
  if (exif.timeZone) return "ok";
  const diff = Math.abs(Date.parse(exif.dateTimeOriginal) - Date.parse(fileModifiedAt ?? ""));
  if (diff < 1000) return "fehlt";
  return exif.make?.trim() || exif.model?.trim() ? "ok" : "pruefen";
}

export type AlbumChecks<A> = { album: A; photos: PhotoCheck[] };

/** Alben mit Fotos ohne sicheres Aufnahmedatum; ein Foto in mehreren Alben erscheint nur einmal */
export function photosWithoutDate<A>(checks: AlbumChecks<A>[]): AlbumChecks<A>[] {
  const seen = new Set<string>();
  return checks.flatMap(({ album, photos }) => {
    const hits = photos.filter((p) => p.date !== "ok" && !seen.has(p.id));
    for (const p of hits) seen.add(p.id);
    return hits.length ? [{ album, photos: hits }] : [];
  });
}

export type UnnamedFace<A> = { id: string; photos: number; albums: number; newest: { album: A; photoId: string } };

/** Personen ohne Namen, die mit den meisten Fotos zuerst. checks: neuestes Album zuerst */
export function unnamedFaces<A>(checks: AlbumChecks<A>[]): UnnamedFace<A>[] {
  const found = new Map<string, { photos: Set<string>; albums: number; newest: { album: A; photoId: string } }>();
  for (const { album, photos } of checks) {
    const inAlbum = new Set<string>();
    for (const p of photos) {
      for (const id of p.unnamed) {
        const e = found.get(id) ?? { photos: new Set<string>(), albums: 0, newest: { album, photoId: p.id } };
        e.photos.add(p.id);
        if (!inAlbum.has(id)) e.albums++;
        inAlbum.add(id);
        found.set(id, e);
      }
    }
  }
  return [...found].map(([id, e]) => ({ id, photos: e.photos.size, albums: e.albums, newest: e.newest })).sort((a, b) => b.photos - a.photos || a.id.localeCompare(b.id));
}

/** Adresse von Immich für Links aus dem Admin-Bereich (IMMICH_DOMAIN) oder null */
export function immichLink(path: string, domain = process.env.IMMICH_DOMAIN): string | null {
  const host = domain?.trim().replace(/^https?:\/\//, "").replace(/\/+$/, "");
  return host ? `https://${host}${path}` : null;
}
