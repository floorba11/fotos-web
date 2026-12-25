import type { Metadata } from "next";
import Link from "next/link";
import { Gallery } from "@/components/Gallery";
import { about } from "@/lib/about";
import { getHighlights } from "@/lib/immich";
import "@/styles/about.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Über mich" };

const PORTFOLIO_SIZE = 8;

export default async function About() {
  // Portfolio ist optional: ohne Favoriten oder ohne Immich bleiben Text und Kontakt trotzdem erreichbar
  const photos = (await getHighlights().catch(() => [])).slice(0, PORTFOLIO_SIZE).map((h) => h.photo);
  const contact = process.env.CONTACT_EMAIL;

  return (
    <>
      <section className="hero small">
        <p className="eyebrow">Über mich</p>
        <h1>Luc Maradan</h1>
        {about.intro.map((text) => (
          <p key={text} className="lead">
            {text}
          </p>
        ))}
      </section>

      <section aria-labelledby="angebot">
        <h2 id="angebot" className="section">
          Angebot
        </h2>
        <ul className="ab-offers">
          {about.offers.map((o) => (
            <li key={o.title}>
              <h3>{o.title}</h3>
              <p>{o.text}</p>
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

      <section aria-labelledby="kontakt">
        <h2 id="kontakt" className="section">
          Kontakt
        </h2>
        <p className="ab-contact-text">Fotos für ein Spiel oder einen Anlass gesucht? Schreib mir Datum, Ort und worum es geht.</p>
        <div className="ab-contact">
          {contact && (
            <a className="btn" href={`mailto:${contact}?subject=${encodeURIComponent("Anfrage Fotos")}`}>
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
