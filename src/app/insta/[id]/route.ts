import { countPhotoDownload, fileName } from "@/lib/download";
import { getVisiblePhotoIds, immich, isUuid } from "@/lib/immich";
import { isInstaFormat, renderInsta } from "@/lib/insta";
import { createLimiter } from "@/lib/limit";
import { countPhoto } from "@/lib/stats";

export const dynamic = "force-dynamic";

// Bildberechnung braucht Speicher und CPU: höchstens zwei gleichzeitig
const limiter = createLimiter(2);

/** Foto als Instagram-Beitrag (?format=post, 4:5) oder Story (?format=story, 9:16) herunterladen */
export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const params = new URL(request.url).searchParams;
  const format = params.get("format");
  if (!isUuid(id) || !isInstaFormat(format)) return new Response("Nicht gefunden", { status: 404 });
  // nur Fotos aus sichtbaren Alben, nie aus "_"-Alben
  const visible = await getVisiblePhotoIds().catch(() => null);
  if (!visible) return new Response("Galerie nicht erreichbar", { status: 502 });
  if (!visible.has(id)) return new Response("Nicht gefunden", { status: 404 });

  const release = limiter.acquire();
  if (!release) {
    return new Response("Gerade ist viel los, bitte gleich noch einmal versuchen.", { status: 503, headers: { "Retry-After": "10" } });
  }
  try {
    const upstream = await immich(`/assets/${id}/original`, { headers: { Accept: "*/*" } });
    if (!upstream.ok) return new Response("Nicht gefunden", { status: upstream.status === 404 ? 404 : 502 });
    const jpeg = await renderInsta(Buffer.from(await upstream.arrayBuffer()), format);
    countPhoto(id, request);
    await countPhotoDownload(params.get("album"), id, request);
    const name = fileName(upstream, id).replace(/\.[^.]+$/, "");
    return new Response(new Uint8Array(jpeg), {
      headers: {
        "Content-Type": "image/jpeg",
        "Content-Disposition": `attachment; filename="${name}_${format === "post" ? "insta-4x5" : "story-9x16"}.jpg"`,
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch {
    return new Response("Bild konnte nicht erstellt werden", { status: 502 });
  } finally {
    release();
  }
}
