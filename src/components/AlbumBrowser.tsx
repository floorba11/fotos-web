"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { groupBySeason } from "@/lib/format";
import { isNewSince, rememberVisit } from "@/lib/lastVisit";
import type { AlbumTag } from "@/lib/parseAlbumTitle";
import "@/styles/search.css";
import { matchesName, matchesText, searchWords } from "@/lib/search";
import type { PlayerCard } from "./PlayerRoster";

/** So viele Athleten zeigt die Suche höchstens, damit die Spiele darunter sichtbar bleiben */
const MAX_PLAYERS = 8;

export type AlbumCard = {
  id: string;
  season: string | null;
  title: string;
  date: string;
  count: number;
  coverId: string | null;
  /** wann das Album angelegt wurde, für «Neu» */
  created?: string | null;
  /** Spiel: Badges, Teams, Resultat (schon mit den Änderungen aus dem Admin-Bereich); null bei Off-Court */
  match?: { tags: AlbumTag[]; homeTeam: string; awayTeam: string | null; score: string | null } | null;
};

/** Worin die Suche bei einem Album sucht: Titel (Teams, Ort), Saison, Datum und Badges */
const searchText = (c: AlbumCard) => [c.title, c.season, c.date, ...(c.match?.tags.map((t) => t.label) ?? [])].join(" ");

/**
 * Albenliste als Match-Poster mit Suche; für "Off-Court" ohne Wettbewerbe, mit eigenem Link (base).
 * Mit players findet die Suche auch Athleten (Startseite).
 */
export function AlbumBrowser({ cards, players = [], base = "/album" }: { cards: AlbumCard[]; players?: PlayerCard[]; base?: string }) {
  const [q, setQ] = useState("");
  // Zeitpunkt des letzten Besuchs, nur im Browser gespeichert; erst nach dem Laden bekannt
  const [since, setSince] = useState<string | null>(null);
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage gibt es erst im Browser
      setSince(rememberVisit({ local: localStorage, session: sessionStorage }));
    } catch {
      // ohne Speicher (z.B. gesperrt) gibt es einfach keine «Neu»-Markierung
    }
  }, []);
  const sport = base === "/album";
  const search = searchWords(q);
  const shown = search.length ? cards.filter((c) => matchesText(searchText(c), search)) : cards;
  const people = search.length ? players.filter((p) => matchesName(p.name, search)) : [];
  const box = useRef<HTMLDivElement>(null);
  const searching = search.length > 0;
  useEffect(() => {
    if (searching) box.current?.scrollIntoView({ block: "start" });
  }, [searching]);

  return (
    <>
      <div className="search" ref={box}>
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={sport ? "Name, Team oder Spiel suchen …" : "Album suchen …"}
          aria-label={sport ? "Athleten und Spiele durchsuchen" : "Alben durchsuchen"}
        />
      </div>

      {people.length > 0 && (
        <section aria-labelledby="treffer-athleten">
          <h2 id="treffer-athleten" className="section">
            Athleten
          </h2>
          <div className="hits">
            {people.slice(0, MAX_PLAYERS).map((p) => (
              <Link key={p.id} href={`/spieler/${p.id}`} className="hit">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/face/${p.id}`} alt="" width={40} height={40} />
                {p.name}
              </Link>
            ))}
            {people.length > MAX_PLAYERS && (
              <Link href="/spieler" className="more">
                Alle Athleten →
              </Link>
            )}
          </div>
        </section>
      )}

      <div id="spiele" />
      {groupBySeason(shown).map((g) => (
        <section key={g.season} aria-labelledby={`s-${g.season}`}>
          <h2 id={`s-${g.season}`} className="section">
            {g.season}
          </h2>
          <div className="cards">
            {g.items.map((c, i) => {
              const m = sport ? c.match : null;
              // gross: nur das neueste Spiel jeder Saison (Liste ist neueste zuerst)
              const hl = !!m && i === 0;
              const score = m?.score;
              const cleanTitle = c.title;
              const isNew = isNewSince(c.created, since);
              return (
                <Link key={c.id} href={`${base}/${c.id}`} className={hl ? "poster poster-hl" : "poster"}>
                  <div className="poster-img">
                    {c.coverId ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={`/img/${c.coverId}/preview`} alt={`Spielfoto ${cleanTitle}`} loading="lazy" />
                    ) : null}
                  </div>
                  <div className="poster-top">
                    {isNew && <span className="badge badge-new">Neu</span>}
                    {/* Meisterschaft ist der Normalfall und steht nur auf der Albumseite */}
                    {m?.tags.filter((t) => t.label !== "MEISTERSCHAFT").map((t) => (
                      <span key={t.label} className={`badge badge-${t.kind === "cup" ? "cup" : t.kind === "home" ? "home" : "glass"}`}>
                        {t.label}
                      </span>
                    ))}
                    {score ? <span className="badge badge-score">{score}</span> : <span className="badge badge-count">{c.count} {c.count === 1 ? "Foto" : "Fotos"}</span>}
                  </div>
                  <div className="poster-body">
                    <h3 className="poster-teams">
                      {m?.awayTeam ? (
                        <>
                          {m.homeTeam} <span className="vs">vs</span> {m.awayTeam}
                        </>
                      ) : (
                        cleanTitle
                      )}
                    </h3>
                    {c.date && <p className="poster-date">{c.date}</p>}
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      ))}
      {!shown.length && !people.length && <p className="empty">Nichts gefunden.</p>}
    </>
  );
}
