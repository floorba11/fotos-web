// Was die Website über ein Album anzeigt: aus dem Ordnernamen gelesen, dann mit den Änderungen aus dem
// Admin-Bereich überschrieben (Titel, Ort, Badges, Resultat, Link). Rein rechnerisch, ohne Zugriffe.

import type { AlbumEdit } from "./admin";
import { isOtherAlbum, parseAlbumName } from "./format";
import { getMatchMeta } from "./matchMetadata";
import { type AlbumTag, parseAlbumTitle, type ParsedAlbumTitle } from "./parseAlbumTitle";

export type AlbumInfo = ParsedAlbumTitle & {
  season: string | null;
  /** Titel wie im Ordner (nach parseAlbumName) oder der eigene Titel */
  title: string;
  /** Off-Court-Album (ohne Wettbewerb, Badges und Resultat) */
  other: boolean;
  score: string | null;
  link: { href: string; label: string } | null;
};

/** Auswahl im Formular; eigener Text ist ebenfalls möglich ("CUP" im Text → Cup-Farbe) */
export const COMPETITIONS = [
  "MEISTERSCHAFT",
  "CUP",
  "CUP 1/64-FINAL",
  "CUP 1/32-FINAL",
  "CUP 1/16-FINAL",
  "CUP 1/8-FINAL",
  "CUP VIERTELFINAL",
  "CUP HALBFINAL",
  "CUP FINAL",
  "CUP GROSSFELD",
  "CUP KLEINFELD",
  "PLAYOFF",
  "TURNIER",
  "TESTSPIEL",
] as const;

export const isCupLabel = (label: string) => /\bcup\b/i.test(label);

export function albumInfo(name: string, id: string, edit?: AlbumEdit | null): AlbumInfo {
  const { season, title: folderTitle } = parseAlbumName(name);
  const other = isOtherAlbum(name);
  const title = edit?.title || folderTitle;
  const parsed = parseAlbumTitle(title);
  const link = edit?.link ? { href: edit.link, label: edit.linkLabel || "Matchbericht" } : null;
  if (other) return { ...parsed, tags: [], season, title, other, score: null, link, location: edit?.location ?? parsed.location };

  const competition = edit?.competition
    ? { label: edit.competition, kind: isCupLabel(edit.competition) ? ("cup" as const) : ("league" as const) }
    : parsed.competition;
  const isHeimrunde = edit?.home ?? parsed.isHeimrunde;
  const tags: AlbumTag[] = [competition, ...(isHeimrunde ? [{ label: "HEIMRUNDE", kind: "home" as const }] : []), ...(edit?.extra ? [{ label: edit.extra, kind: "league" as const }] : [])];
  const isCup = competition.kind === "cup";
  return {
    ...parsed,
    location: edit?.location ?? parsed.location,
    competition,
    tags,
    isCup,
    isHeimrunde,
    isHighlight: isCup,
    season,
    title,
    other,
    // eigenes Resultat vor dem im Code gepflegten (matchMetadata)
    score: edit?.score ?? getMatchMeta(id, folderTitle)?.score ?? null,
    link,
  };
}
