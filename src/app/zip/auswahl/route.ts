import { admin } from "@/lib/admin";
import { albumInfo } from "@/lib/albumInfo";
import { getAlbum, getAlbumPhotos, getVisiblePhotoIds, isUuid } from "@/lib/immich";
import { count, countWeek } from "@/lib/stats";
import { parseSelection, zipResponse } from "@/lib/zip";

export const dynamic = "force-dynamic";

// Auswahl-Download aus der Galerie: die Galerie schickt die IDs per Formular (POST), die Antwort ist das ZIP.
export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  const ids = parseSelection(String(form?.get("ids") ?? ""));
  if (!ids) return new Response("Ungültige Auswahl", { status: 400 });

  // nur Fotos aus sichtbaren Alben, nie aus "_"-Alben
  const visible = await getVisiblePhotoIds().catch(() => null);
  if (!visible) return new Response("Galerie nicht erreichbar", { status: 502 });
  if (!ids.every((id) => visible.has(id))) return new Response("Nicht gefunden", { status: 404 });

  // Statistik: zählt als ZIP-Download des Albums, wenn alle Fotos aus diesem Album stammen
  const albumId = String(form?.get("album") ?? "");
  const album = isUuid(albumId) ? await getAlbum(albumId).catch(() => null) : null;
  const inAlbum = album ? new Set((await getAlbumPhotos(album.id).catch(() => [])).map((p) => p.id)) : null;
  const countAlbum = album && inAlbum && ids.every((id) => inAlbum.has(id)) ? album.id : null;

  const info = album ? albumInfo(album.name, album.id, (await admin.read()).albums[album.id]) : null;
  const label = info ? info.cleanTitle || info.title : String(form?.get("name") ?? "").slice(0, 80) || "Fotos";
  return zipResponse(ids, `${label}_Auswahl`, () => {
    if (countAlbum) count(countAlbum, "zips", request);
    countWeek("zips", request);
  });
}
