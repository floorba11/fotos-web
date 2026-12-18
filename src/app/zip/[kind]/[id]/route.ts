import { admin } from "@/lib/admin";
import { albumInfo } from "@/lib/albumInfo";
import { getAlbum, getAlbumPhotos, getPairPhotos, getPerson, getPersonPhotos, isUuid, type Photo } from "@/lib/immich";
import { count, countWeek } from "@/lib/stats";
import { zipResponse } from "@/lib/zip";

export const dynamic = "force-dynamic";

export async function GET(request: Request, ctx: { params: Promise<{ kind: string; id: string }> }) {
  const { kind, id } = await ctx.params;
  if (!isUuid(id) || (kind !== "album" && kind !== "spieler")) return new Response("Nicht gefunden", { status: 404 });

  let title: string;
  let photos: Photo[];
  if (kind === "album") {
    const album = await getAlbum(id);
    if (!album) return new Response("Nicht gefunden", { status: 404 });
    const info = albumInfo(album.name, album.id, (await admin.read()).albums[album.id]);
    title = info.cleanTitle || info.title;
    photos = await getAlbumPhotos(id);
  } else {
    const person = await getPerson(id);
    if (!person) return new Response("Nicht gefunden", { status: 404 });
    // ?mit=<id>: nur die Fotos, auf denen beide sind
    const mit = new URL(request.url).searchParams.get("mit");
    const partner = mit && mit !== id ? await getPerson(mit) : null;
    if (mit && !partner) return new Response("Nicht gefunden", { status: 404 });
    title = partner ? `${person.name} und ${partner.name}` : person.name;
    photos = partner ? await getPairPhotos(id, partner.id) : await getPersonPhotos(id);
  }

  return zipResponse(
    photos.map((p) => p.id),
    title,
    () => {
      // Album-ZIPs zählen fürs Album, Athleten-ZIPs extra, alle ZIPs für den Wochenverlauf
      if (kind === "album") count(id, "zips", request);
      else countWeek("athleteZips", request);
      countWeek("zips", request);
    },
  );
}
