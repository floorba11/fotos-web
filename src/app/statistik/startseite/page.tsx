import type { Metadata } from "next";
import { AdminNav, AdminNotice } from "@/components/AdminNav";
import { admin, LIMITS } from "@/lib/admin";
import { getHeroPhotoIds } from "@/lib/immich";
import "@/styles/statistik.css";

// Nur für Luc (Passwortschutz in src/proxy.ts)
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Startseite" };

export default async function AdminHome({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const { ok } = await searchParams;
  const [settings, favorites] = await Promise.all([admin.read(), getHeroPhotoIds().catch(() => [] as string[])]);
  const { heroId, banner, bannerOn } = settings.site;

  return (
    <>
      <AdminNav active="/statistik/startseite" />
      <header className="page-head">
        <div>
          <p className="eyebrow">Nur für dich</p>
          <h1 className="h-album">Startseite</h1>
          <p className="meta">Titelbild und Hinweis-Banner.</p>
        </div>
      </header>
      <AdminNotice text={ok} />

      <h2 className="st-h2 st-section">Hinweis-Banner</h2>
      <form className="adm-form" method="post" action="/statistik/startseite/speichern">
        <label className="adm-field">
          Text
          <textarea name="banner" rows={2} maxLength={LIMITS.banner} defaultValue={banner ?? ""} placeholder="z.B. Die Fotos vom Cupspiel folgen am Sonntag." />
          <small>Erscheint oben auf allen Seiten, solange «Anzeigen» angekreuzt ist.</small>
        </label>
        <label className="adm-check">
          <input type="checkbox" name="bannerOn" value="1" defaultChecked={!!bannerOn} /> Anzeigen
        </label>
        <div className="adm-actions">
          <button type="submit" name="action" value="banner" className="btn">
            Speichern
          </button>
        </div>
      </form>

      <h2 className="st-h2 st-section">Titelbild</h2>
      <p className="adm-hint">
        {heroId
          ? "Fest gewählt (unten markiert). Ohne feste Wahl zeigt die Startseite bei jedem Besuch einen zufälligen Favoriten im Querformat."
          : "Zurzeit: bei jedem Besuch ein zufälliger Favorit (Herz in Immich) im Querformat. Hier oder bei den Fotos eines Albums kannst du eines fest wählen."}
      </p>
      <form method="post" action="/statistik/startseite/speichern">
        {heroId && (
          <p className="adm-actions">
            <button type="submit" name="action" value="heroReset" className="adm-link-btn">
              Wieder zufällig
            </button>
          </p>
        )}
        {favorites.length ? (
          <div className="adm-photos">
            {favorites.map((id, i) => (
              <div key={id} className={id === heroId ? "adm-photo is-cover" : "adm-photo"}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/statistik/vorschau/${id}`} alt={`Favorit ${i + 1}`} loading="lazy" />
                <span className="adm-photo-tags">{id === heroId && <span>STARTSEITE</span>}</span>
                <span className="adm-photo-btns">
                  {id !== heroId && (
                    <button type="submit" name="hero" value={id} className="adm-link-btn">
                      Als Titelbild
                    </button>
                  )}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="st-empty">Noch keine Favoriten im Querformat. Setze in Immich ein Herz auf deine besten Fotos.</p>
        )}
        {heroId && !favorites.includes(heroId) && (
          <div className="adm-photos">
            <div className="adm-photo is-cover">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/statistik/vorschau/${heroId}`} alt="Gewähltes Titelbild" />
              <span className="adm-photo-tags">
                <span>STARTSEITE</span>
              </span>
            </div>
          </div>
        )}
      </form>
    </>
  );
}
