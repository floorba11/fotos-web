import { parseAlbumName } from "@/lib/format";
import { getAlbum, getAlbumPhotos, getPairPhotos, getPerson, getPersonPhotos, isUuid, type Photo } from "@/lib/immich";
import { count } from "@/lib/stats";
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
    title = parseAlbumName(album.name).title;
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
    () => kind === "album" && count(id, "zips", request),
  );
}
