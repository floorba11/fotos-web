import { admin } from "@/lib/admin";
import { adminForm, backTo, field, forbidden, refresh } from "@/lib/adminRoutes";
import { getAlbumPhotosRaw, getAllAlbums, isUuid } from "@/lib/immich";

export const dynamic = "force-dynamic";

/** Fotos eines Albums: Titelbild wählen, aufs Titelbild der Startseite, aus- und einblenden */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const form = await adminForm(request);
  if (!form) return forbidden();
  if (!isUuid(id) || !(await getAllAlbums()).some((a) => a.id === id)) return new Response("Nicht gefunden", { status: 404 });
  const page = `/statistik/alben/${id}`;
  const inAlbum = new Set((await getAlbumPhotosRaw(id)).map((p) => p.id));
  const photo = (name: string) => {
    const v = field(form, name);
    return v && inAlbum.has(v) ? v : null;
  };

  let ok = "";
  if (field(form, "coverReset")) {
    await admin.update((d) => {
      const { cover, ...rest } = d.albums[id] ?? {};
      void cover;
      if (Object.keys(rest).length) d.albums[id] = rest;
      else delete d.albums[id];
    });
    ok = "Titelbild wieder automatisch.";
  } else if (photo("cover")) {
    const p = photo("cover")!;
    await admin.update((d) => (d.albums[id] = { ...d.albums[id], cover: p }));
    ok = "Titelbild gesetzt.";
  } else if (photo("hero")) {
    const p = photo("hero")!;
    await admin.update((d) => (d.site.heroId = p));
    ok = "Titelbild der Startseite gesetzt.";
  } else if (photo("hide")) {
    const p = photo("hide")!;
    await admin.update((d) => {
      d.hiddenPhotos[p] = { album: id, at: new Date().toISOString() };
      if (d.site.heroId === p) delete d.site.heroId;
    });
    ok = "Foto ausgeblendet.";
  } else if (photo("show")) {
    const p = photo("show")!;
    await admin.update((d) => delete d.hiddenPhotos[p]);
    ok = "Foto wieder eingeblendet.";
  } else {
    return backTo(page);
  }
  refresh();
  return backTo(page, ok);
}
