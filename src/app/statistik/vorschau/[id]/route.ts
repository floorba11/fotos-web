import { getAllPhotoIds, immich, isUuid } from "@/lib/immich";

export const dynamic = "force-dynamic";

/** Vorschaubild für den Admin-Bereich: auch ausgeblendete Fotos, nie aus "_"-Alben (Passwortschutz in src/proxy.ts) */
export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!isUuid(id)) return new Response("Nicht gefunden", { status: 404 });
  const all = await getAllPhotoIds().catch(() => null);
  if (!all) return new Response("Galerie nicht erreichbar", { status: 502 });
  if (!all.has(id)) return new Response("Nicht gefunden", { status: 404 });
  const upstream = await immich(`/assets/${id}/thumbnail?size=thumbnail`, { headers: { Accept: "*/*" } }).catch(() => null);
  if (!upstream?.ok || !upstream.body) return new Response("Nicht gefunden", { status: 404 });
  return new Response(upstream.body, {
    headers: { "Content-Type": upstream.headers.get("content-type") ?? "image/jpeg", "Cache-Control": "private, max-age=3600" },
  });
}
