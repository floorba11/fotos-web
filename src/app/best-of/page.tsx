import type { Metadata } from "next";
import Link from "next/link";
import { Gallery } from "@/components/Gallery";
import { groupBySeason, parseAlbumName } from "@/lib/format";
import { getHighlights } from "@/lib/immich";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Best of" };

/** Die Highlights jeder Saison: alle Favoriten (Herz in Immich) aus Spielalben, neueste zuerst */
export default async function BestOf() {
  const highlights = await getHighlights();
  const groups = groupBySeason(highlights.map(({ photo, album }) => ({ ...photo, season: parseAlbumName(album.name).season })));

  return (
    <>
      <nav className="crumbs" aria-label="Zurück">
        <Link href="/">← Alle Spiele</Link>
      </nav>
      <section className="hero small">
        <p className="eyebrow">Best of</p>
        <h1>Die besten Momente.</h1>
        <p className="lead">Die stärksten Fotos jeder Saison, ausgewählt vom Fotografen.</p>
      </section>
      {groups.length ? (
        groups.map((g) => (
          <section key={g.season} aria-labelledby={`bo-${g.season}`}>
            <h2 id={`bo-${g.season}`} className="section">
              {g.season}
            </h2>
            <Gallery photos={g.items} label={`Best of ${g.season}`} />
          </section>
        ))
      ) : (
        <p className="empty">Noch keine Highlights ausgewählt.</p>
      )}
    </>
  );
}
