// Filter auf der Athletenseite: nach Saison und nach Spiel, mit Anzahl Fotos.

export type Game = { id: string; season: string; title: string; date: string };
export type TaggedPhoto = { id: string; albumId: string | null };
export type Count<T> = { value: T; count: number };

/** Ohne Saison im Albumnamen (z.B. alte Ordner) landen die Spiele unter "Weitere" */
export const NO_SEASON = "Weitere";

/** Zählt pro Schlüssel, Reihenfolge wie das erste Vorkommen (Fotos sind neueste zuerst → neueste Saison zuerst) */
function countBy<T>(items: T[]): Count<T>[] {
  const out = new Map<T, number>();
  for (const item of items) out.set(item, (out.get(item) ?? 0) + 1);
  return [...out].map(([value, count]) => ({ value, count }));
}

export function seasonCounts(photos: TaggedPhoto[], games: Map<string, Game>): Count<string>[] {
  return countBy(photos.flatMap((p) => (p.albumId && games.has(p.albumId) ? [games.get(p.albumId)!.season] : [])));
}

/** Spiele (optional nur einer Saison) mit Anzahl Fotos */
export function gameCounts(photos: TaggedPhoto[], games: Map<string, Game>, season: string | null): Count<Game>[] {
  return countBy(
    photos.flatMap((p) => {
      const g = p.albumId ? games.get(p.albumId) : undefined;
      return g && (!season || g.season === season) ? [g] : [];
    }),
  );
}

export function filterPhotos<T extends TaggedPhoto>(photos: T[], games: Map<string, Game>, season: string | null, gameId: string | null): T[] {
  return photos.filter((p) => {
    if (gameId) return p.albumId === gameId;
    if (season) return !!p.albumId && games.get(p.albumId)?.season === season;
    return true;
  });
}
