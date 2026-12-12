import { getAlbum, getAlbumPhotos, isUuid } from "./immich";
import { count } from "./stats";

/** Dateiname aus dem Header von Immich, sonst Ersatzname (nur harmlose Zeichen) */
export function fileName(upstream: Response, id: string): string {
  const raw = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(upstream.headers.get("content-disposition") ?? "")?.[1];
  let name = `foto-${id.slice(0, 8)}.jpg`;
  if (raw) {
    try {
      name = decodeURIComponent(raw);
    } catch {
      name = raw; // z.B. "100%.jpg": kein gültiges %-Zeichen, dann den Namen so nehmen, wie er kommt
    }
  }
  return name.replace(/[^\w.\- ()]/g, "_");
}

/** Zählt den Download eines einzelnen Fotos fürs Album, aber nur, wenn das Foto wirklich in diesem Album liegt */
export async function countPhotoDownload(album: string | null, photoId: string, request: Request): Promise<void> {
  if (!album || !isUuid(album)) return;
  const inAlbum = await getAlbum(album)
    .then(async (a) => !!a && (await getAlbumPhotos(album)).some((p) => p.id === photoId))
    .catch(() => false);
  if (inAlbum) count(album, "photos", request);
}
