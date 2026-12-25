import { admin, cleanAlbumEdit } from "@/lib/admin";
import { adminForm, backTo, field, forbidden } from "@/lib/adminRoutes";
import { getAllAlbums, isUuid } from "@/lib/immich";

export const dynamic = "force-dynamic";

/** Resultat direkt in der Aufräumhilfe eintragen; alle anderen Änderungen am Album bleiben */
export async function POST(request: Request) {
  const form = await adminForm(request);
  if (!form) return forbidden();
  const id = field(form, "album");
  if (!isUuid(id) || !(await getAllAlbums()).some((a) => a.id === id)) return new Response("Nicht gefunden", { status: 404 });
  const score = field(form, "score");
  if (!score.trim()) return backTo("/statistik/aufraeumen");
  await admin.update((d) => {
    const edit = cleanAlbumEdit({ ...d.albums[id], score });
    if (edit) d.albums[id] = edit;
  });
  // kein refresh(): das Resultat kommt nicht aus dem Zwischenspeicher, und die Prüfung aller Fotos müsste sonst neu laufen
  return backTo("/statistik/aufraeumen", "Resultat gespeichert.");
}
