import { admin } from "@/lib/admin";
import { adminForm, backTo, field, forbidden, refresh } from "@/lib/adminRoutes";

export const dynamic = "force-dynamic";

/** Ausgeblendetes Foto wieder einblenden (Liste unter Werkzeuge) */
export async function POST(request: Request) {
  const form = await adminForm(request);
  if (!form) return forbidden();
  const id = field(form, "show");
  if (!(id in (await admin.read()).hiddenPhotos)) return backTo("/statistik/werkzeuge");
  await admin.update((d) => delete d.hiddenPhotos[id]);
  refresh();
  return backTo("/statistik/werkzeuge", "Foto wieder eingeblendet.");
}
