import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlbumGallery } from "@/components/AlbumGallery";
import { DownloadLink } from "@/components/DownloadLink";
import { Gallery } from "@/components/Gallery";
import { MatchTitle } from "@/components/MatchTitle";
import { ViewBeacon } from "@/components/ViewBeacon";
import { formatDateRange, isOtherAlbum, parseAlbumName } from "@/lib/format";
import { getAlbum, getAlbumPeople, getAlbumPhotos, getFavoriteIds } from "@/lib/immich";
import { parseAlbumTitle } from "@/lib/parseAlbumTitle";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const album = await getAlbum((await params).id).catch(() => null);
  return { title: album ? parseAlbumTitle(parseAlbumName(album.name).title).cleanTitle : "Album" };
}

export default async function AlbumPage({ params }: Props) {
  const { id } = await params;
  const album = await getAlbum(id);
  if (!album) notFound();
  const other = isOtherAlbum(album.name);
  // markierte Spieler und Highlights sind optional: fällt Immich dabei aus, bleibt die Galerie trotzdem nutzbar
  const [photos, people, favorites] = await Promise.all([
    getAlbumPhotos(id),
    other ? Promise.resolve([]) : getAlbumPeople(id).catch(() => []),
    getFavoriteIds().catch(() => new Set<string>()),
  ]);
  // Highlights = deine Favoriten (Herz in Immich) aus diesem Album; nur wenn es nicht ohnehin alle sind
  const highlights = photos.filter((p) => favorites.has(p.id));
  const showHighlights = highlights.length > 0 && highlights.length < photos.length;
  const { season, title } = parseAlbumName(album.name);
  const parsed = parseAlbumTitle(title);
  const date = formatDateRange(album.start, album.end);

  return (
    <>
      <nav className="crumbs" aria-label="Zurück">
        {other ? <Link href="/weitere">← Off-Court</Link> : <Link href="/">← Alle Spiele</Link>}
      </nav>
      <header className="page-head">
        <div>
          <div className="head-badges">
            {season && <p className="eyebrow">{season}</p>}
            {!other &&
              parsed.tags.map((t) => (
                <span key={t.label} className={`badge badge-${t.kind === "cup" ? "cup" : t.kind === "home" ? "home" : "glass"}`}>
                  {t.label}
                </span>
              ))}
          </div>
          <h1 className="h-album">
            <MatchTitle title={title} />
          </h1>
          <p className="meta">
            {date}
            {date && " · "}
            {photos.length} Fotos
            {parsed.location && ` · ${parsed.location}`}
          </p>
        </div>
        <DownloadLink className="btn" href={`/zip/album/${id}`}>
          Alle herunterladen (ZIP)
        </DownloadLink>
      </header>
      {showHighlights && (
        <section aria-labelledby="highlights" className="highlights">
          <h2 id="highlights" className="section">
            Highlights
          </h2>
          {/* dieselben Fotos stehen unten nochmals: Direktlinks öffnet die grosse Galerie */}
          <Gallery photos={highlights} label={parsed.cleanTitle || title} albumId={id} deepLink={false} selectable={false} />
        </section>
      )}
      {showHighlights && <h2 className="section">Alle Fotos</h2>}
      <AlbumGallery photos={photos} people={people} label={parsed.cleanTitle || title} albumId={id} />
      <ViewBeacon albumId={id} />
    </>
  );
}
