import { stats } from "@/lib/stats";

export const dynamic = "force-dynamic";

/** Statistik (nur Zahlen) als JSON-Datei herunterladen */
export async function GET() {
  const date = new Date().toISOString().slice(0, 10);
  return new Response(JSON.stringify(await stats.all(), null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="fotos-statistik-${date}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
