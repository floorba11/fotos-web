import { admin, LIMITS } from "@/lib/admin";
import { adminForm, backTo, field, forbidden, refresh } from "@/lib/adminRoutes";
import { getHeroPhotoIds } from "@/lib/immich";

export const dynamic = "force-dynamic";

const PAGE = "/statistik/startseite";

/** Startseite: Hinweis-Banner, festes Titelbild aus den Favoriten oder wieder zufällig */
export async function POST(request: Request) {
  const form = await adminForm(request);
  if (!form) return forbidden();
  const action = field(form, "action");
  const hero = field(form, "hero");

  if (action === "banner") {
    const text = field(form, "banner").replace(/\s+/g, " ").trim().slice(0, LIMITS.banner);
    const on = field(form, "bannerOn") === "1" && !!text;
    await admin.update((d) => {
      if (text) d.site.banner = text;
      else delete d.site.banner;
      if (on) d.site.bannerOn = true;
      else delete d.site.bannerOn;
    });
    return backTo(PAGE, on ? "Banner gespeichert und sichtbar." : "Banner gespeichert (nicht sichtbar).");
  }
  if (action === "heroReset") {
    await admin.update((d) => delete d.site.heroId);
    return backTo(PAGE, "Titelbild wieder zufällig.");
  }
  if (hero) {
    if (!(await getHeroPhotoIds()).includes(hero)) return new Response("Nicht gefunden", { status: 404 });
    await admin.update((d) => (d.site.heroId = hero));
    refresh();
    return backTo(PAGE, "Titelbild gesetzt.");
  }
  return backTo(PAGE);
}
