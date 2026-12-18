import { getVisiblePhotoIds, isUuid } from "@/lib/immich";
import { countWeek } from "@/lib/stats";

export const dynamic = "force-dynamic";

// Der Browser meldet, dass ein Foto in der Grossansicht angeschaut wurde (pro Foto und Tab einmal).
// Gespeichert wird nur die Zahl pro Woche, nicht welches Foto.
export async function POST(request: Request) {
  const id = (await request.text().catch(() => "")).trim();
  if (!isUuid(id)) return new Response(null, { status: 400 });
  const visible = await getVisiblePhotoIds().catch(() => null);
  if (!visible?.has(id)) return new Response(null, { status: 404 });
  countWeek("photoViews", request);
  return new Response(null, { status: 204 });
}
