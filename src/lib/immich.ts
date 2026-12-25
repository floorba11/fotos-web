import { admin } from "./admin";
import { type AlbumChecks, dateState, type DateInput, type PhotoCheck, unnamedFaces, type UnnamedFace } from "./cleanup";
import { isOtherAlbum } from "./format";
import { compareByLastName } from "./name";

// Zugriff auf die Immich-Schnittstelle (nur auf dem Server; der API-Schlüssel gelangt nie in den Browser).
// Benötigte Berechtigungen des Schlüssels: album.read, asset.read, asset.view, asset.download, person.read

export type Album = {
  id: string;
  name: string;
  coverId: string | null;
  count: number;
  start: string | null;
  end: string | null;
  /** wann das Album in Immich angelegt wurde (für die «Neu»-Markierung) */
  created: string | null;
};
export type Photo = { id: string; name: string; width: number; height: number; takenAt: string };
export type Person = { id: string; name: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (s: string) => UUID.test(s);

/**
 * Alben, deren Name mit "_" beginnt, sind intern oder private Aufträge und werden nicht angezeigt.
 * Ihre Fotos erscheinen auch nicht auf Spielerseiten (siehe getVisiblePhotoIds).
 */
export const isHiddenAlbum = (name: string) => name.startsWith("_");

export class ImmichError extends Error {
  constructor(
    readonly status: number,
    readonly path: string,
  ) {
    super(`Immich ${status} bei ${path}`);
  }
}

export function immich(path: string, init: RequestInit = {}): Promise<Response> {
  const base = (process.env.IMMICH_URL ?? "http://immich-server:2283").replace(/\/$/, "");
  const key = process.env.IMMICH_API_KEY;
  if (!key) throw new Error("IMMICH_API_KEY fehlt");
  return fetch(`${base}/api${path}`, {
    cache: "no-store",
    ...init,
    headers: {
      "x-api-key": key,
      Accept: "application/json",
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...init.headers,
    },
  });
}

async function json<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await immich(path, init);
  if (!res.ok) throw new ImmichError(res.status, path);
  return (await res.json()) as T;
}

// Kleiner Zwischenspeicher, damit nicht jeder Seitenaufruf Immich abfragt
const store = new Map<string, { exp: number; value: Promise<unknown> }>();

export function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const now = Date.now();
  const hit = store.get(key);
  if (hit && hit.exp > now) return hit.value as Promise<T>;
  const value = load().catch((e) => {
    store.delete(key);
    throw e;
  });
  store.set(key, { exp: now + ttlMs, value });
  return value;
}

/** Leert den Zwischenspeicher (für Tests) */
export const clearCache = () => store.clear();

const TTL = 2 * 60 * 1000;

type RawAlbum = {
  id: string;
  albumName: string;
  albumThumbnailAssetId: string | null;
  assetCount: number;
  startDate?: string;
  endDate?: string;
  createdAt?: string;
};

const toAlbum = (a: RawAlbum): Album => ({
  id: a.id,
  name: a.albumName,
  coverId: a.albumThumbnailAssetId,
  count: a.assetCount,
  start: a.startDate ?? null,
  end: a.endDate ?? null,
  created: a.createdAt ?? null,
});

/** Alle Alben ausser "_"-Alben und leeren, neueste zuerst, auch die im Admin-Bereich ausgeblendeten (für den Admin-Bereich) */
export function getAllAlbums(): Promise<Album[]> {
  return cached("albums", TTL, async () => {
    const raw = await json<RawAlbum[]>("/albums");
    return raw
      .map(toAlbum)
      .filter((a) => a.count > 0 && !isHiddenAlbum(a.name))
      .sort((a, b) => (b.start ?? "").localeCompare(a.start ?? ""));
  });
}

/**
 * Alle sichtbaren Alben, neueste zuerst. Berücksichtigt den Admin-Bereich: ausgeblendete Alben fehlen, eigenes
 * Titelbild, ausgeblendete Fotos zählen nicht mit. Gilt sofort, ohne auf den Zwischenspeicher zu warten.
 */
export async function getAlbums(): Promise<Album[]> {
  const [albums, settings] = await Promise.all([getAllAlbums(), admin.read()]);
  const hiddenPerAlbum = new Map<string, number>();
  for (const h of Object.values(settings.hiddenPhotos)) if (h.album) hiddenPerAlbum.set(h.album, (hiddenPerAlbum.get(h.album) ?? 0) + 1);
  return albums
    .filter((a) => !settings.albums[a.id]?.hidden)
    .map((a) => {
      const cover = settings.albums[a.id]?.cover;
      const coverId = cover && !settings.hiddenPhotos[cover] ? cover : a.coverId && !settings.hiddenPhotos[a.coverId] ? a.coverId : null;
      return { ...a, coverId, count: Math.max(0, a.count - (hiddenPerAlbum.get(a.id) ?? 0)) };
    })
    .filter((a) => a.count > 0);
}

export async function getAlbum(id: string): Promise<Album | null> {
  if (!isUuid(id)) return null;
  const album = (await getAlbums()).find((a) => a.id === id);
  return album ?? null;
}

type RawAsset = {
  id: string;
  type: string;
  originalFileName: string;
  width: number | null;
  height: number | null;
  fileCreatedAt: string;
  localDateTime?: string;
};

type SearchResponse = { assets: { items: RawAsset[]; nextPage: string | null } };

const toPhoto = (a: RawAsset): Photo => ({
  id: a.id,
  name: a.originalFileName,
  width: a.width || 3,
  height: a.height || 2,
  takenAt: a.localDateTime ?? a.fileCreatedAt,
});

// Hinweis: albumIds/personIds/page sind ab Immich v3.2 als "deprecated" markiert, funktionieren aber weiter (Stand v3.3.5).
async function searchPhotos(filter: Record<string, unknown>): Promise<Photo[]> {
  const out: Photo[] = [];
  for (let page = 1; page <= 100; page++) {
    const res = await json<SearchResponse>("/search/metadata", {
      method: "POST",
      body: JSON.stringify({ ...filter, page, size: 1000 }),
    });
    for (const a of res.assets.items) if (a.type === "IMAGE") out.push(toPhoto(a));
    if (!res.assets.nextPage) break;
  }
  return out.sort((a, b) => a.takenAt.localeCompare(b.takenAt) || a.name.localeCompare(b.name));
}

/** Alle Fotos eines Albums, auch die im Admin-Bereich ausgeblendeten (für den Admin-Bereich) */
export function getAlbumPhotosRaw(id: string): Promise<Photo[]> {
  return cached(`album:${id}`, TTL, () => searchPhotos({ albumIds: [id] }));
}

/** Fotos eines Albums ohne die im Admin-Bereich ausgeblendeten, älteste zuerst */
export async function getAlbumPhotos(id: string): Promise<Photo[]> {
  const [photos, settings] = await Promise.all([getAlbumPhotosRaw(id), admin.read()]);
  return photos.filter((p) => !settings.hiddenPhotos[p.id]);
}

/**
 * IDs aller Fotos in sichtbaren Alben. Nur diese zeigt die Website ausserhalb der Alben (Spielerseiten, Gesichter, Bilder).
 * Fotos aus "_"-Alben oder ohne Album bleiben so verborgen, auch wenn Immich darauf eine Spielerin erkennt.
 */
export function getVisiblePhotoIds(): Promise<Set<string>> {
  return cached("visible", TTL, async () => photoIds(await getAlbums()));
}

/** IDs aller Fotos ausser denen aus "_"-Alben, auch ausgeblendete: nur für die Vorschaubilder im Admin-Bereich */
export function getAllPhotoIds(): Promise<Set<string>> {
  return cached("visible:alle", TTL, async () => {
    const albums = await getAllAlbums();
    const ids = new Set<string>();
    for (let i = 0; i < albums.length; i += 4) {
      const batch = await Promise.all(albums.slice(i, i + 4).map((a) => getAlbumPhotosRaw(a.id)));
      for (const photos of batch) for (const p of photos) ids.add(p.id);
    }
    return ids;
  });
}

/**
 * Spielalbum jedes Fotos aus Spielalben, ohne "Weitere Fotos": nur diese Fotos erscheinen auf Spielerseiten.
 * Liegt ein Foto in mehreren Alben, gilt das neueste.
 */
export function getGamePhotoAlbums(): Promise<Map<string, Album>> {
  return cached("visible:spiele", TTL, async () => {
    const albums = (await getAlbums()).filter((a) => !isOtherAlbum(a.name));
    const out = new Map<string, Album>();
    // höchstens 4 Alben gleichzeitig, um Immich auf dem kleinen Server nicht zu überlasten
    for (let i = 0; i < albums.length; i += 4) {
      const batch = albums.slice(i, i + 4);
      const photos = await Promise.all(batch.map((a) => getAlbumPhotos(a.id)));
      batch.forEach((a, j) => {
        for (const p of photos[j]) if (!out.has(p.id)) out.set(p.id, a);
      });
    }
    return out;
  });
}

async function photoIds(albums: Album[]): Promise<Set<string>> {
  const ids = new Set<string>();
  // höchstens 4 Alben gleichzeitig, um Immich auf dem kleinen Server nicht zu überlasten
  for (let i = 0; i < albums.length; i += 4) {
    const batch = await Promise.all(albums.slice(i, i + 4).map((a) => getAlbumPhotos(a.id)));
    for (const photos of batch) for (const p of photos) ids.add(p.id);
  }
  return ids;
}

/** Alle Favoriten (Herz in Immich), auch aus "_"-Alben: vor dem Anzeigen immer mit sichtbaren Fotos abgleichen */
function getFavorites(): Promise<Photo[]> {
  return cached("favorites", TTL, () => searchPhotos({ isFavorite: true, type: "IMAGE" }));
}

/** IDs der Favoriten, die in einem sichtbaren Album liegen */
export function getFavoriteIds(): Promise<Set<string>> {
  return cached("favorites:visible", TTL, async () => {
    const [favorites, visible] = await Promise.all([getFavorites(), getVisiblePhotoIds()]);
    return new Set(favorites.filter((p) => visible.has(p.id)).map((p) => p.id));
  });
}

/** Favoriten aus Spielalben mit ihrem Album, neueste zuerst: die Highlights für «Best of» */
export function getHighlights(): Promise<{ photo: Photo; album: Album }[]> {
  return cached("highlights", TTL, async () => {
    const [favorites, albums] = await Promise.all([getFavorites(), getGamePhotoAlbums()]);
    return favorites
      .flatMap((photo) => {
        const album = albums.get(photo.id);
        return album ? [{ photo, album }] : [];
      })
      .reverse();
  });
}

/**
 * Favoriten im Querformat aus Spielalben: Kandidaten für das Titelbild der Startseite.
 * Fotos aus "_"-Alben oder "Weitere Fotos" kommen nie vor.
 */
export function getHeroPhotoIds(): Promise<string[]> {
  return cached("hero", TTL, async () => {
    const [favorites, visible] = await Promise.all([getFavorites(), getGamePhotoAlbums()]);
    return favorites.filter((p) => visible.has(p.id) && p.width > p.height).map((p) => p.id);
  });
}

/** Zufälliges Titelbild aus den Favoriten oder null */
export async function pickHeroPhotoId(): Promise<string | null> {
  const ids = await getHeroPhotoIds();
  return ids.length ? ids[Math.floor(Math.random() * ids.length)] : null;
}

/** Fotos einer Person aus sichtbaren Spielalben, neueste zuerst */
export function getPersonPhotos(id: string): Promise<Photo[]> {
  return cached(`person:${id}`, TTL, async () => {
    const [photos, visible] = await Promise.all([searchPhotos({ personIds: [id] }), getGamePhotoAlbums()]);
    return photos.filter((p) => visible.has(p.id)).reverse();
  });
}

/** Fotos, auf denen beide Personen erkannt sind ("Zusammen auf dem Foto"), neueste zuerst */
export async function getPairPhotos(id: string, otherId: string): Promise<Photo[]> {
  const [mine, theirs] = await Promise.all([getPersonPhotos(id), getPersonPhotos(otherId)]);
  const shared = new Set(theirs.map((p) => p.id));
  return mine.filter((p) => shared.has(p.id));
}

/** Gesichtsrahmen in Pixeln des Bildes, auf dem Immich das Gesicht erkannt hat (imageWidth × imageHeight) */
export type FaceBox = { x1: number; y1: number; x2: number; y2: number; imageWidth: number; imageHeight: number };

type RawFace = { boundingBoxX1: number; boundingBoxY1: number; boundingBoxX2: number; boundingBoxY2: number; imageWidth: number; imageHeight: number };
type AssetDetail = { people?: { id: string; faces?: RawFace[] }[] };

/** Grösstes Gesicht einer Person auf einem Foto oder null */
export async function getFaceBox(assetId: string, personId: string): Promise<FaceBox | null> {
  const asset = await json<AssetDetail>(`/assets/${assetId}`);
  const faces = asset.people?.find((p) => p.id === personId)?.faces ?? [];
  const area = (f: RawFace) => (f.boundingBoxX2 - f.boundingBoxX1) * (f.boundingBoxY2 - f.boundingBoxY1);
  const f = faces.filter((f) => f.imageWidth > 0 && f.imageHeight > 0 && area(f) > 0).sort((a, b) => area(b) - area(a))[0];
  return f ? { x1: f.boundingBoxX1, y1: f.boundingBoxY1, x2: f.boundingBoxX2, y2: f.boundingBoxY2, imageWidth: f.imageWidth, imageHeight: f.imageHeight } : null;
}

type PeopleResponse = { people: { id: string; name: string; isHidden?: boolean }[]; hasNextPage?: boolean };

/** Benannte, nicht ausgeblendete Personen. Wer nicht erscheinen soll, wird in Immich auf "ausgeblendet" gestellt. */
export function getPeople(): Promise<Person[]> {
  return cached("people", TTL, async () => {
    const out: Person[] = [];
    for (let page = 1; page <= 20; page++) {
      const res = await json<PeopleResponse>(`/people?withHidden=false&size=500&page=${page}`);
      for (const p of res.people) if (p.name.trim() && !p.isHidden) out.push({ id: p.id, name: p.name.trim() });
      if (!res.hasNextPage) break;
    }
    return out.sort((a, b) => compareByLastName(a.name, b.name));
  });
}

export async function getPerson(id: string): Promise<Person | null> {
  if (!isUuid(id)) return null;
  return (await getPeople()).find((p) => p.id === id) ?? null;
}

export type AlbumPerson = { id: string; name: string; photoIds: string[] };

/**
 * Benannte Personen, die in einem Album vorkommen, samt Foto-IDs dieses Albums (meiste Fotos zuerst).
 * Pro Person eine Suche (album + person); höchstens 4 gleichzeitig, um Immich nicht zu überlasten.
 */
export function getAlbumPeople(albumId: string): Promise<AlbumPerson[]> {
  if (!isUuid(albumId)) return Promise.resolve([]);
  return cached(`albumPeople:${albumId}`, TTL, async () => {
    const people = await getPeople();
    const out: AlbumPerson[] = [];
    for (let i = 0; i < people.length; i += 4) {
      const batch = await Promise.all(
        people.slice(i, i + 4).map(async (p) => {
          try {
            const photos = await searchPhotos({ albumIds: [albumId], personIds: [p.id] });
            return photos.length ? { id: p.id, name: p.name, photoIds: photos.map((x) => x.id) } : null;
          } catch {
            return null; // eine fehlgeschlagene Person soll nicht alle kippen
          }
        }),
      );
      for (const r of batch) if (r) out.push(r);
    }
    return out.sort((a, b) => b.photoIds.length - a.photoIds.length || a.name.localeCompare(b.name, "de"));
  });
}

/** Kamera-, Objektiv- und Ortsangaben eines Fotos aus den EXIF-Daten (für die Statistik) */
export type PhotoExif = {
  id: string;
  make: string | null;
  model: string | null;
  lens: string | null;
  city: string | null;
  country: string | null;
  /** GPS aus den EXIF-Daten, falls vorhanden */
  lat?: number | null;
  lon?: number | null;
};

type RawExifAsset = RawAsset & {
  exifInfo?: { make?: string | null; model?: string | null; lensModel?: string | null; city?: string | null; country?: string | null; latitude?: number | null; longitude?: number | null } | null;
};

/** EXIF der Fotos eines Albums; 10 Minuten zwischengespeichert, weil das bei vielen Fotos etwas dauert */
export function getAlbumExif(id: string): Promise<PhotoExif[]> {
  return cached(`exif:${id}`, 10 * 60 * 1000, async () => {
    const out: PhotoExif[] = [];
    for (let page = 1; page <= 100; page++) {
      const res = await json<{ assets: { items: RawExifAsset[]; nextPage: string | null } }>("/search/metadata", {
        method: "POST",
        body: JSON.stringify({ albumIds: [id], withExif: true, page, size: 1000 }),
      });
      for (const a of res.assets.items) {
        if (a.type !== "IMAGE") continue;
        const e = a.exifInfo ?? {};
        out.push({ id: a.id, make: e.make ?? null, model: e.model ?? null, lens: e.lensModel ?? null, city: e.city ?? null, country: e.country ?? null, lat: e.latitude ?? null, lon: e.longitude ?? null });
      }
      if (!res.assets.nextPage) break;
    }
    return out;
  });
}

type RawCheckAsset = RawAsset & {
  fileModifiedAt?: string;
  exifInfo?: DateInput | null;
  people?: { id: string; name: string | null; isHidden?: boolean }[];
};

/** Datum und erkannte Personen der Fotos eines Albums; wie getAlbumExif 10 Minuten zwischengespeichert */
function getAlbumCheck(id: string): Promise<PhotoCheck[]> {
  return cached(`check:${id}`, 10 * 60 * 1000, async () => {
    const out: PhotoCheck[] = [];
    for (let page = 1; page <= 100; page++) {
      const res = await json<{ assets: { items: RawCheckAsset[]; nextPage: string | null } }>("/search/metadata", {
        method: "POST",
        body: JSON.stringify({ albumIds: [id], withExif: true, withPeople: true, page, size: 1000 }),
      });
      for (const a of res.assets.items) {
        if (a.type !== "IMAGE") continue;
        const people = a.people ?? [];
        out.push({
          id: a.id,
          name: a.originalFileName,
          takenAt: a.localDateTime ?? a.fileCreatedAt,
          date: dateState(a.exifInfo, a.fileModifiedAt),
          unnamed: people.filter((p) => !p.name?.trim() && !p.isHidden).map((p) => p.id),
          hasPeople: people.length > 0,
        });
      }
      if (!res.assets.nextPage) break;
    }
    return out;
  });
}

/** Alle auf der Website sichtbaren Fotos für die Aufräumhilfe, neuestes Album zuerst */
export async function getAlbumChecks(): Promise<AlbumChecks<Album>[]> {
  const [albums, settings] = await Promise.all([getAlbums(), admin.read()]);
  const out: AlbumChecks<Album>[] = [];
  // höchstens 4 Alben gleichzeitig, um Immich auf dem kleinen Server nicht zu überlasten
  for (let i = 0; i < albums.length; i += 4) {
    const batch = albums.slice(i, i + 4);
    const photos = await Promise.all(batch.map((a) => getAlbumCheck(a.id)));
    batch.forEach((album, j) => out.push({ album, photos: photos[j].filter((p) => !settings.hiddenPhotos[p.id]) }));
  }
  return out;
}

/** Gesichter ohne Namen aus sichtbaren Spielalben (nur diese Fotos erscheinen auf Athletenseiten) */
export const unnamedInGames = (checks: AlbumChecks<Album>[]): UnnamedFace<Album>[] => unnamedFaces(checks.filter((c) => !isOtherAlbum(c.album.name)));
