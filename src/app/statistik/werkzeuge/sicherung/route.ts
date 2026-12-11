import { admin } from "@/lib/admin";

export const dynamic = "force-dynamic";

/** Alle Admin-Einstellungen als JSON-Datei herunterladen */
export async function GET() {
  const date = new Date().toISOString().slice(0, 10);
  return new Response(JSON.stringify(await admin.read(), null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="fotos-admin-${date}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
