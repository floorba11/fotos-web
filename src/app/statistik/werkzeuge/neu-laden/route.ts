import { adminForm, backTo, field, forbidden, refresh } from "@/lib/adminRoutes";

export const dynamic = "force-dynamic";

/** Zwischenspeicher leeren: Änderungen aus Immich erscheinen sofort */
export async function POST(request: Request) {
  const form = await adminForm(request);
  if (!form) return forbidden();
  refresh();
  return backTo(field(form, "von") === "aufraeumen" ? "/statistik/aufraeumen" : "/statistik/werkzeuge", "Neu geladen. Die Website holt alles frisch aus Immich.");
}
