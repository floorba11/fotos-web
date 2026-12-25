import type { AlbumInfo } from "@/lib/albumInfo";

/** Teamnamen mit "vs" klein in der Akzentfarbe dazwischen, ohne Paarung der ganze Titel */
export function MatchTitle({ info }: { info: Pick<AlbumInfo, "homeTeam" | "awayTeam" | "cleanTitle" | "title"> }) {
  if (!info.awayTeam) return <>{info.cleanTitle || info.title}</>;
  return (
    <>
      {info.homeTeam} <span className="vs">vs</span> {info.awayTeam}
    </>
  );
}
