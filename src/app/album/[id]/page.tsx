import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlbumGallery } from "@/components/AlbumGallery";
import { DownloadLink } from "@/components/DownloadLink";
import { Gallery } from "@/components/Gallery";
import { MatchTitle } from "@/components/MatchTitle";
import { ViewBeacon } from "@/components/ViewBeacon";
import { admin } from "@/lib/admin";
import { albumInfo } from "@/lib/albumInfo";
import { formatDateRange } from "@/lib/format";
import { type Album, getAlbum, getAlbumPeople, getAlbumPhotos, getFavoriteIds } from "@/lib/immich";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

/** Titel, Badges usw. mit den Änderungen aus dem Admin-Bereich */
async function infoOf(album: Album) {
  return albumInfo(album.name, album.id, (await admin.read()).albums[album.id]);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const album = await getAlbum((await params).id).catch(() => null);
  const info = album && (await infoOf(album));
  return { title: info ? info.cleanTitle || info.title : "Album" };
}

export default async function AlbumPage({ params }: Props) {
  const { id } = await params;
  const album = await getAlbum(id);
  if (!album) notFound();
  const info = await infoOf(album);
  const { other, season, tags, score, link } = info;
  // markierte Spieler und Highlights sind optional: fällt Immich dabei aus, bleibt die Galerie trotzdem nutzbar
  const [photos, people, favorites] = await Promise.all([
    getAlbumPhotos(id),
    other ? Promise.resolve([]) : getAlbumPeople(id).catch(() => []),
    getFavoriteIds().catch(() => new Set<string>()),
  ]);
  // Highlights = deine Favoriten (Herz in Immich) aus diesem Album; nur wenn es nicht ohnehin alle sind
  const highlights = photos.filter((p) => favorites.has(p.id));
  const showHighlights = highlights.length > 0 && highlights.length < photos.length;
  const label = info.cleanTitle || info.title;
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
              tags.map((t) => (
                <span key={t.label} className={`badge badge-${t.kind === "cup" ? "cup" : t.kind === "home" ? "home" : "glass"}`}>
                  {t.label}
                </span>
              ))}
          </div>
          <h1 className="h-album">
            <MatchTitle title={info.title} />
          </h1>
          <p className="meta">
            {score && (
              <>
                <strong className="meta-score">Endstand {score}</strong>
                {" · "}
              </>
            )}
            {date}
            {date && " · "}
            {photos.length} Fotos
            {info.location && ` · ${info.location}`}
          </p>
        </div>
        <div className="head-actions">
          {link && (
            <a className="btn-ghost" href={link.href} target="_blank" rel="noopener noreferrer">
              {link.label} ↗
            </a>
          )}
          <DownloadLink className="btn" href={`/zip/album/${id}`}>
            Alle herunterladen (ZIP)
          </DownloadLink>
        </div>
      </header>
      {showHighlights && (
        <section aria-labelledby="highlights" className="highlights">
          <h2 id="highlights" className="section">
            Highlights
          </h2>
          {/* dieselben Fotos stehen unten nochmals: Direktlinks öffnet die grosse Galerie */}
          <Gallery photos={highlights} label={label} albumId={id} deepLink={false} selectable={false} />
        </section>
      )}
      {showHighlights && <h2 className="section">Alle Fotos</h2>}
      <AlbumGallery photos={photos} people={people} label={label} albumId={id} />
      <ViewBeacon albumId={id} />
    </>
  );
}
