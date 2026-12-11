import { admin, cleanAlbumEdit } from "@/lib/admin";
import { adminForm, backTo, field, forbidden, refresh } from "@/lib/adminRoutes";
import { getAllAlbums, isUuid } from "@/lib/immich";

export const dynamic = "force-dynamic";

/** Formular «Album bearbeiten»: Titel, Badges, Resultat, Link, ausblenden; oder alles zurücksetzen */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const form = await adminForm(request);
  if (!form) return forbidden();
  if (!isUuid(id) || !(await getAllAlbums()).some((a) => a.id === id)) return new Response("Nicht gefunden", { status: 404 });
  const page = `/statistik/alben/${id}`;

  if (field(form, "reset")) {
    // Titelbild bleibt: es wird bei den Fotos gewählt
    await admin.update((d) => {
      const cover = d.albums[id]?.cover;
      if (cover) d.albums[id] = { cover };
      else delete d.albums[id];
    });
    refresh();
    return backTo(page, "Änderungen zurückgesetzt.");
  }

  const competition = field(form, "competition");
  const home = field(form, "home");
  await admin.update((d) => {
    const edit = cleanAlbumEdit({
      title: field(form, "title"),
      location: field(form, "location"),
      competition: competition === "eigen" ? field(form, "competitionCustom") : competition,
      home: home === "ja" ? true : home === "nein" ? false : undefined,
      extra: field(form, "extra"),
      score: field(form, "score"),
      link: field(form, "link"),
      linkLabel: field(form, "linkLabel"),
      hidden: field(form, "hidden") === "1",
      cover: d.albums[id]?.cover,
    });
    if (edit) d.albums[id] = edit;
    else delete d.albums[id];
  });
  refresh();
  return backTo(page, "Gespeichert.");
}
