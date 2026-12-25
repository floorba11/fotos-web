import type { AlbumCard } from "@/components/AlbumBrowser";
import { admin } from "./admin";
import { albumInfo } from "./albumInfo";
import { formatDateRange } from "./format";
import type { Album } from "./immich";
import { withoutDoubleHome } from "./parseAlbumTitle";

/** Match-Poster für die Albenliste: Titel, Badges und Resultat schon mit den Änderungen aus dem Admin-Bereich */
export async function albumCards(albums: Album[]): Promise<AlbumCard[]> {
  const settings = await admin.read();
  return albums.map((a) => {
    const info = albumInfo(a.name, a.id, settings.albums[a.id]);
    return {
      id: a.id,
      season: info.season,
      title: info.cleanTitle || info.title,
      date: formatDateRange(a.start, a.end),
      count: a.count,
      coverId: a.coverId,
      created: a.created,
      match: info.other
        ? null
        : withoutDoubleHome({ tags: info.tags, homeTeam: info.homeTeam, awayTeam: info.awayTeam, score: info.score }),
    };
  });
}
