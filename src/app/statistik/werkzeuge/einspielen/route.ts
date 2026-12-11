import { admin, parseAdminData } from "@/lib/admin";
import { adminForm, backTo, forbidden, refresh } from "@/lib/adminRoutes";

export const dynamic = "force-dynamic";

const PAGE = "/statistik/werkzeuge";
const fail = (text: string) => backTo(`${PAGE}?fehler=${encodeURIComponent(text)}`);

/** Sicherung einspielen: ersetzt alle Admin-Einstellungen (nur Gültiges wird übernommen) */
export async function POST(request: Request) {
  const form = await adminForm(request);
  if (!form) return forbidden();
  const file = form.get("datei");
  if (!(file instanceof File) || !file.size) return fail("Keine Datei gewählt.");
  if (file.size > 2 * 1024 * 1024) return fail("Die Datei ist zu gross (höchstens 2 MB).");
  let raw: unknown;
  try {
    raw = JSON.parse(await file.text());
  } catch {
    return fail("Das ist keine gültige Sicherungsdatei (JSON).");
  }
  if (!raw || typeof raw !== "object" || !("albums" in raw || "hiddenPhotos" in raw || "site" in raw)) {
    return fail("Das ist keine Sicherung aus dem Admin-Bereich.");
  }
  const data = parseAdminData(raw);
  await admin.replace(data);
  refresh();
  return backTo(PAGE, `Sicherung eingespielt: ${Object.keys(data.albums).length} Alben, ${Object.keys(data.hiddenPhotos).length} ausgeblendete Fotos.`);
}
