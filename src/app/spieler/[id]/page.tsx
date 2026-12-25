import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DownloadLink } from "@/components/DownloadLink";
import { PlayerGallery } from "@/components/PlayerGallery";
import { TogetherPicker } from "@/components/TogetherPicker";
import { ViewBeacon } from "@/components/ViewBeacon";
import { admin } from "@/lib/admin";
import { albumInfo } from "@/lib/albumInfo";
import { formatDateRange } from "@/lib/format";
import { getGamePhotoAlbums, getPairPhotos, getPeople, getPerson, getPersonPhotos, isUuid } from "@/lib/immich";
import { splitName } from "@/lib/name";
import { type Game, NO_SEASON } from "@/lib/playerFilter";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ mit?: string | string[] }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const person = await getPerson((await params).id).catch(() => null);
  return { title: person?.name ?? "Athlet" };
}

export default async function PlayerPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { mit } = await searchParams;
  const person = await getPerson(id);
  if (!person) notFound();
  // ?mit=<id>: «Zusammen auf dem Foto», nur Fotos, auf denen beide erkannt sind
  const partner = typeof mit === "string" && isUuid(mit) && mit !== id ? await getPerson(mit) : null;
  const [photos, albums, people, settings] = await Promise.all([
    partner ? getPairPhotos(id, partner.id) : getPersonPhotos(id),
    getGamePhotoAlbums(),
    getPeople(),
    admin.read(),
  ]);
  const { first, last } = splitName(person.name);

  // Spiel jedes Fotos, für den Filter nach Saison und Spiel
  const games = new Map<string, Game>();
  const tagged = photos.map((p) => {
    const album = albums.get(p.id);
    if (album && !games.has(album.id)) {
      const info = albumInfo(album.name, album.id, settings.albums[album.id]);
      games.set(album.id, { id: album.id, season: info.season ?? NO_SEASON, title: info.cleanTitle || info.title, date: formatDateRange(album.start, album.end) });
    }
    return { id: p.id, name: p.name, width: p.width, height: p.height, albumId: album?.id ?? null };
  });
  const label = partner ? `${person.name} & ${partner.name}` : person.name;

  return (
    <>
      <nav className="crumbs" aria-label="Zurück">
        <Link href="/spieler">← Alle Athleten</Link>
      </nav>
      <header className="profile">
        {/* grosses Wasserzeichen mit dem Nachnamen, rein dekorativ */}
        <p className="profile-mark" aria-hidden>
          {last || "Player"}
        </p>
        <div className="profile-in">
          <div className="who">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/face/${id}`} alt={`Porträt von ${person.name}`} />
            <div>
              {first && <span className="who-first">{first}</span>}
              <h1>{last}</h1>
              <span className="stat-badge">
                {photos.length} {partner ? `gemeinsame Fotos mit ${partner.name}` : photos.length === 1 ? "Foto" : "Fotos"}
              </span>
            </div>
          </div>
          {photos.length > 0 && (
            <DownloadLink className="btn" href={`/zip/spieler/${id}${partner ? `?mit=${partner.id}` : ""}`}>
              Alle herunterladen (ZIP)
            </DownloadLink>
          )}
        </div>
      </header>
      {people.length > 1 && (
        <div className="together-row">
          <TogetherPicker personId={id} people={people} partnerId={partner?.id ?? null} />
          {partner && (
            <Link href={`/spieler/${id}`} className="more" scroll={false}>
              × Alle Fotos von {first || person.name}
            </Link>
          )}
        </div>
      )}
      {photos.length ? (
        // neu aufbauen, wenn die zweite Person wechselt, damit der Filter zurückgesetzt wird
        <PlayerGallery key={partner?.id ?? "alle"} photos={tagged} games={[...games.values()]} label={label} />
      ) : (
        <p className="empty">{partner ? `Noch kein gemeinsames Foto von ${person.name} und ${partner.name}.` : `Für ${person.name} gibt es noch keine Fotos.`}</p>
      )}
      <ViewBeacon athleteId={id} />
    </>
  );
}
