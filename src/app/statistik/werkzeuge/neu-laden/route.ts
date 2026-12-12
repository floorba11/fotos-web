import { adminForm, backTo, forbidden, refresh } from "@/lib/adminRoutes";

export const dynamic = "force-dynamic";

/** Zwischenspeicher leeren: Änderungen aus Immich erscheinen sofort */
export async function POST(request: Request) {
  if (!(await adminForm(request))) return forbidden();
  refresh();
  return backTo("/statistik/werkzeuge", "Neu geladen. Die Website holt alles frisch aus Immich.");
}
