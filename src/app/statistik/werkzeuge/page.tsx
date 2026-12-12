import type { Metadata } from "next";
import Link from "next/link";
import { AdminNav, AdminNotice } from "@/components/AdminNav";
import { admin } from "@/lib/admin";
import { albumInfo } from "@/lib/albumInfo";
import { getAllAlbums } from "@/lib/immich";
import "@/styles/statistik.css";

// Nur für Luc (Passwortschutz in src/proxy.ts)
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Werkzeuge" };

export default async function AdminTools({ searchParams }: { searchParams: Promise<{ ok?: string; fehler?: string }> }) {
  const { ok, fehler } = await searchParams;
  const [settings, albums] = await Promise.all([admin.read(), getAllAlbums().catch(() => [])]);
  const byId = new Map(albums.map((a) => [a.id, a]));
  const hidden = Object.entries(settings.hiddenPhotos).sort((a, b) => b[1].at.localeCompare(a[1].at));
  const edited = Object.keys(settings.albums).length;

  return (
    <>
      <AdminNav active="/statistik/werkzeuge" />
      <header className="page-head">
        <div>
          <p className="eyebrow">Nur für dich</p>
          <h1 className="h-album">Werkzeuge</h1>
        </div>
      </header>
      <AdminNotice text={ok} />
      {fehler && (
        <p className="adm-notice adm-error" role="alert">
          {fehler}
        </p>
      )}

      <h2 className="st-h2 st-section">Neu laden</h2>
      <form className="adm-form" method="post" action="/statistik/werkzeuge/neu-laden">
        <p className="adm-hint">
          Die Website merkt sich Alben, Fotos und Personen aus Immich für 2 Minuten. Nach Änderungen in Immich (neues Album, Herz gesetzt, Person benannt)
          hiermit sofort neu laden.
        </p>
        <div className="adm-actions">
          <button type="submit" className="btn">
            Jetzt neu laden
          </button>
        </div>
      </form>

      <h2 className="st-h2 st-section">Ausgeblendete Fotos ({hidden.length})</h2>
      {hidden.length ? (
        <form method="post" action="/statistik/werkzeuge/einblenden" className="adm-photos">
          {hidden.map(([id, h]) => {
            const album = h.album ? byId.get(h.album) : undefined;
            const info = album && albumInfo(album.name, album.id, settings.albums[album.id]);
            return (
              <div key={id} className="adm-photo is-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/statistik/vorschau/${id}`} alt="" loading="lazy" />
                <span className="adm-photo-btns">
                  {album && info ? <Link href={`/statistik/alben/${album.id}`}>{info.cleanTitle || info.title}</Link> : <span>Album unbekannt</span>}
                  <button type="submit" name="show" value={id} className="adm-link-btn">
                    Einblenden
                  </button>
                </span>
              </div>
            );
          })}
        </form>
      ) : (
        <p className="st-empty">Keine. Fotos blendest du bei «Alben» → Album → Fotos aus.</p>
      )}

      <h2 className="st-h2 st-section">Sicherung</h2>
      <div className="adm-form">
        <p className="adm-hint">
          Alle Einstellungen aus dem Admin-Bereich ({edited} bearbeitete Alben, {hidden.length} ausgeblendete Fotos, Startseite) als Datei. Sie liegen
          auf dem Server im Docker-Volume; die Datei hier ist für den Notfall oder einen Umzug.
        </p>
        <div className="adm-actions">
          <a className="btn" href="/statistik/werkzeuge/sicherung" download>
            Einstellungen herunterladen
          </a>
          <a className="btn-ghost" href="/statistik/werkzeuge/statistik-datei" download>
            Statistik herunterladen
          </a>
        </div>
        <form method="post" action="/statistik/werkzeuge/einspielen" encType="multipart/form-data" className="adm-actions">
          <label className="adm-field">
            Sicherung einspielen (ersetzt alle Einstellungen)
            <input type="file" name="datei" accept="application/json,.json" required />
          </label>
          <button type="submit" className="btn-ghost">
            Einspielen
          </button>
        </form>
      </div>
    </>
  );
}
