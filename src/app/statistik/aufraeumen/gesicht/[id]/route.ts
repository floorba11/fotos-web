import { getAlbumChecks, immich, isUuid, unnamedInGames } from "@/lib/immich";

export const dynamic = "force-dynamic";

/**
 * Gesicht einer Person ohne Namen, nur für die Aufräumhilfe (Passwortschutz in src/proxy.ts) und nur für Personen, die
 * dort aufgelistet sind. Den Ausschnitt wählt Immich; er kann aus jedem Foto der Person stammen.
 */
export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!isUuid(id)) return new Response("Nicht gefunden", { status: 404 });
  const checks = await getAlbumChecks().catch(() => null);
  if (!checks) return new Response("Galerie nicht erreichbar", { status: 502 });
  if (!unnamedInGames(checks).some((f) => f.id === id)) return new Response("Nicht gefunden", { status: 404 });
  const upstream = await immich(`/people/${id}/thumbnail`, { headers: { Accept: "*/*" } }).catch(() => null);
  if (!upstream?.ok || !upstream.body) return new Response("Nicht gefunden", { status: 404 });
  return new Response(upstream.body, {
    headers: { "Content-Type": upstream.headers.get("content-type") ?? "image/jpeg", "Cache-Control": "private, max-age=3600" },
  });
}
