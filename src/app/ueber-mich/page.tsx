import type { Metadata } from "next";
import Link from "next/link";
import { Gallery } from "@/components/Gallery";
import { about, inquiryMailto } from "@/lib/about";
import { APERTURE } from "@/lib/aperture";
import { isOtherAlbum, parseAlbumName } from "@/lib/format";
import { getAlbums, getHighlights, getPeople } from "@/lib/immich";
import "@/styles/about.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Über mich" };

const PORTFOLIO_SIZE = 8;

/** Zahlen aus den sichtbaren Spielalben, damit sie ohne Pflege aktuell bleiben */
async function getFacts() {
  const [albums, people] = await Promise.all([getAlbums(), getPeople()]);
  const games = albums.filter((a) => !isOtherAlbum(a.name));
  return [
    { label: "Spiele", value: games.length },
    { label: "Fotos", value: games.reduce((sum, a) => sum + a.count, 0) },
    { label: "Athletinnen und Athleten", value: people.length },
    { label: "Saisons", value: new Set(games.map((a) => parseAlbumName(a.name).season)).size },
  ].filter((f) => f.value > 1);
}

export default async function About() {
  // Zahlen und Portfolio sind optional: ohne Immich bleiben Text und Kontakt trotzdem erreichbar
  const [facts, highlights] = await Promise.all([getFacts().catch(() => []), getHighlights().catch(() => [])]);
  const photos = highlights.slice(0, PORTFOLIO_SIZE).map((h) => h.photo);
  const contact = process.env.CONTACT_EMAIL;

  return (
    <>
      <section className="ab-intro">
        {about.photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="ab-photo" src={about.photo} alt="Luc Maradan" />
        ) : (
          <div className="ab-photo ab-photo-empty">
            <svg viewBox="0 0 32 32" aria-hidden>
              <circle cx="16" cy="16" r="13" fill="none" stroke="currentColor" strokeWidth="1.6" />
              <path d={APERTURE} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
            <span>Foto folgt</span>
          </div>
        )}
        <div className="ab-intro-text">
          <p className="eyebrow">Über mich</p>
          <h1>Luc Maradan</h1>
          {about.intro.map((text) => (
            <p key={text} className="lead">
              {text}
            </p>
          ))}
          <div className="ab-actions">
            <a className="btn" href="#kontakt">
              Fotos anfragen
            </a>
            <Link className="btn-ghost" href="/">
              Spiele ansehen
            </Link>
          </div>
        </div>
      </section>

      {facts.length > 0 && (
        <dl className="ab-facts" aria-label="Diese Seite in Zahlen">
          {facts.map((f) => (
            <div key={f.label}>
              <dt>{f.label}</dt>
              <dd>{f.value.toLocaleString("de-CH")}</dd>
            </div>
          ))}
        </dl>
      )}

      <section aria-labelledby="angebot">
        <h2 id="angebot" className="section">
          Angebot
        </h2>
        <ul className="ab-offers">
          {about.offers.map((o) => (
            <li key={o.title}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {o.image && <img src={o.image} alt="" loading="lazy" />}
              <div>
                <h3>{o.title}</h3>
                <p>{o.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {photos.length > 0 && (
        <section aria-labelledby="portfolio">
          <div className="section-row">
            <h2 id="portfolio" className="section">
              Portfolio
            </h2>
            <Link href="/best-of" className="more">
              Best of ansehen →
            </Link>
          </div>
          <Gallery photos={photos} label="Portfolio" selectable={false} />
        </section>
      )}

      <section aria-labelledby="fragen">
        <h2 id="fragen" className="section">
          Fragen zu den Spielfotos
        </h2>
        <div className="ab-faq">
          <div>
            <h3>Was kosten die Fotos?</h3>
            <p>Nichts. Du kannst alle Fotos auf dieser Seite gratis in voller Auflösung herunterladen.</p>
          </div>
          <div>
            <h3>Darf ich sie posten?</h3>
            <p>Ja. Markiere dabei @floorba11 oder schreib «Foto: Luc Maradan» dazu.</p>
          </div>
          <div>
            <h3>Wie finde ich Fotos von mir?</h3>
            <p>
              Such unter <Link href="/spieler">Athleten</Link> deinen Namen. Dort sind deine Fotos aus allen Spielen gesammelt.
            </p>
          </div>
          <div>
            <h3>Kann ein Foto von mir weg?</h3>
            <p>Ja. {contact ? "Öffne das Foto und tippe auf «Melden», oder schreib mir direkt." : "Schreib mir direkt."}</p>
          </div>
        </div>
      </section>

      <section className="ab-contact" aria-labelledby="kontakt">
        <h2 id="kontakt">Kontakt</h2>
        <p>Interesse an Spielerporträts oder einem Mannschaftsbild? Schreib mir kurz, für welches Team, wann und wo.</p>
        <div className="ab-actions">
          {contact && (
            <a className="btn" href={inquiryMailto(contact)}>
              {contact}
            </a>
          )}
          <a className="btn-ghost" href="https://www.instagram.com/floorba11/" target="_blank" rel="noopener noreferrer">
            @floorba11 auf Instagram
          </a>
        </div>
      </section>
    </>
  );
}
