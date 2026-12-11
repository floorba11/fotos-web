import { getPerson, isUuid } from "@/lib/immich";
import { countAthlete } from "@/lib/stats";

export const dynamic = "force-dynamic";

// Der Browser meldet den Aufruf einer Athletenseite (ViewBeacon), einmal pro Tab. Gespeichert wird nur die Zahl.
export async function POST(request: Request) {
  const id = (await request.text().catch(() => "")).trim();
  if (!isUuid(id)) return new Response(null, { status: 400 });
  const person = await getPerson(id).catch(() => null);
  if (!person) return new Response(null, { status: 404 });
  countAthlete(id, request);
  return new Response(null, { status: 204 });
}
