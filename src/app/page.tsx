import Link from "next/link";
import { AlbumBrowser } from "@/components/AlbumBrowser";
import { albumCards } from "@/lib/cards";
import { isOtherAlbum } from "@/lib/format";
import { admin } from "@/lib/admin";
import { getAlbums, getGamePhotoAlbums, getPeople, pickHeroPhotoId } from "@/lib/immich";

export const dynamic = "force-dynamic";

export default async function Home() {
  // Titelbild ist optional: ohne Favoriten bleibt die Startseite trotzdem nutzbar
  const [all, random, settings, players] = await Promise.all([
    getAlbums(),
    pickHeroPhotoId().catch(() => null),
    admin.read(),
    // für die Suche; fällt das aus, findet sie einfach nur Spiele
    getPeople().catch(() => []),
  ]);
  // im Admin-Bereich fest gewähltes Titelbild, solange es in einem sichtbaren Spielalbum liegt
  const fixed = settings.site.heroId;
  const hero = fixed && (await getGamePhotoAlbums().catch(() => null))?.has(fixed) ? fixed : random;
  const albums = all.filter((a) => !isOtherAlbum(a.name));
  const cards = await albumCards(albums);
  // Titelbild: zufälliger Favorit, sonst das Cover des neuesten Spiels
  const heroId = hero ?? cards.find((c) => c.coverId)?.coverId ?? null;

  return (
    <>
      <section className={heroId ? "hero hero-photo" : "hero"}>
        {heroId && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="hero-bg" src={`/img/${heroId}/preview`} alt="" fetchPriority="high" />
            <div className="hero-shade" />
          </>
        )}
        <div className="hero-in wrap">
          {/* das Titelbild ist ein Favorit: dann gibt es auch eine Best-of-Seite */}
          {hero && (
            <Link href="/best-of" className="eyebrow hero-chip">
              Best of ansehen →
            </Link>
          )}
          <h1>
            Vollgas auf dem Feld. <em>Für immer im Kasten.</em>
          </h1>
        </div>
      </section>
      {albums.length ? <AlbumBrowser cards={cards} players={players} /> : <p className="empty">Noch keine Alben. Sobald die ersten Spiele hochgeladen sind, erscheinen sie hier.</p>}
    </>
  );
}
