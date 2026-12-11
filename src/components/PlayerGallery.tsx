"use client";

import { useMemo, useState } from "react";
import { filterPhotos, type Game, gameCounts, seasonCounts } from "@/lib/playerFilter";
import { Gallery, type GalleryPhoto } from "./Gallery";
import "@/styles/player-filter.css";

export type PlayerPhoto = GalleryPhoto & { albumId: string | null };

/** Fotos einer Athletin mit Filter nach Saison und Spiel */
export function PlayerGallery({ photos, games, label }: { photos: PlayerPhoto[]; games: Game[]; label: string }) {
  const byId = useMemo(() => new Map(games.map((g) => [g.id, g])), [games]);
  const [season, setSeason] = useState<string | null>(null);
  const [gameId, setGameId] = useState<string | null>(null);

  const seasons = useMemo(() => seasonCounts(photos, byId), [photos, byId]);
  const gamesHere = useMemo(() => gameCounts(photos, byId, season), [photos, byId, season]);
  const shown = useMemo(() => filterPhotos(photos, byId, season, gameId), [photos, byId, season, gameId]);
  const game = gameId ? byId.get(gameId) : undefined;

  return (
    <>
      {(seasons.length > 1 || gamesHere.length > 1) && (
        <div className="pf" role="group" aria-label="Fotos filtern">
          {seasons.length > 1 && (
            <div className="chips">
              <button
                type="button"
                className="chip"
                aria-pressed={!season}
                onClick={() => {
                  setSeason(null);
                  setGameId(null);
                }}
              >
                Alle <span className="chip-n">{photos.length}</span>
              </button>
              {seasons.map((s) => (
                <button
                  key={s.value}
                  type="button"
                  className="chip"
                  aria-pressed={season === s.value}
                  onClick={() => {
                    setSeason(s.value);
                    setGameId(null);
                  }}
                >
                  {s.value} <span className="chip-n">{s.count}</span>
                </button>
              ))}
            </div>
          )}
          {gamesHere.length > 1 && (
            <label className="pf-game">
              <span>Spiel</span>
              <select value={gameId ?? ""} onChange={(e) => setGameId(e.target.value || null)}>
                <option value="">Alle Spiele ({gamesHere.reduce((n, g) => n + g.count, 0)})</option>
                {gamesHere.map(({ value: g, count }) => (
                  <option key={g.id} value={g.id}>
                    {g.title}
                    {g.date ? ` · ${g.date}` : ""} ({count})
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}
      <Gallery
        key={`${season ?? "alle"}:${gameId ?? "alle"}`}
        photos={shown}
        label={label}
        zipName={game ? `${label} ${game.title}` : season ? `${label} ${season}` : label}
      />
    </>
  );
}
