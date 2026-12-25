import type { Metadata } from "next";
import Link from "next/link";
import { AdminNav, AdminNotice } from "@/components/AdminNav";
import { admin, LIMITS } from "@/lib/admin";
import { albumInfo } from "@/lib/albumInfo";
import { immichLink, photosWithoutDate, type UnnamedFace } from "@/lib/cleanup";
import { formatDate } from "@/lib/format";
import { type Album, getAlbumChecks, getAlbums, unnamedInGames } from "@/lib/immich";
import { PHOTO_PARAM } from "@/lib/photoLinks";
import "@/styles/statistik.css";

// Nur für Luc (Passwortschutz in src/proxy.ts)
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Aufräumen" };

const n = (v: number) => v.toLocaleString("de-CH");
const count = (v: number, one: string, many: string) => `${n(v)} ${v === 1 ? one : many}`;

/** So viele Gesichter bzw. Fotos pro Album sind sofort sichtbar, der Rest ist aufklappbar */
const FACES = 24;
const PHOTOS = 12;

export default async function AdminCleanup({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const { ok } = await searchParams;
  const [albums, settings, checks] = await Promise.all([
    getAlbums(),
    admin.read(),
    getAlbumChecks().catch(() => null), // die Resultate sollen trotzdem erscheinen
  ]);
  const info = (a: Album) => albumInfo(a.name, a.id, settings.albums[a.id]);
  const title = (a: Album) => info(a).cleanTitle || info(a).title;

  const noScore = albums.filter((a) => !info(a).other && !info(a).score);
  const noDate = checks && photosWithoutDate(checks);
  const noDateCount = noDate?.reduce((t, c) => t + c.photos.length, 0) ?? 0;
  // Auf keinem Foto eine Person: dann stimmt etwas mit der Abfrage oder der Gesichtserkennung nicht, statt «alles erledigt»
  const facesWork = !!checks?.some((c) => c.photos.some((p) => p.hasPeople));
  const faces = checks && facesWork ? unnamedInGames(checks) : null;

  const cards = [
    { href: "#resultate", num: n(noScore.length), label: "Spiele ohne Resultat" },
    { href: "#gesichter", num: faces ? n(faces.length) : "?", label: "Gesichter ohne Namen" },
    { href: "#datum", num: noDate ? n(noDateCount) : "?", label: "Fotos ohne sicheres Aufnahmedatum" },
  ];

  const face = (f: UnnamedFace<Album>) => {
    const href = immichLink(`/people/${f.id}`);
    return (
      <div key={f.id} className="adm-photo adm-face">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/statistik/aufraeumen/gesicht/${f.id}`} alt="Gesicht ohne Namen" loading="lazy" />
        <strong>{count(f.photos, "Foto", "Fotos")}</strong>
        <span className="adm-photo-btns">
          <Link href={`/album/${f.newest.album.id}?${PHOTO_PARAM}=${f.newest.photoId}`}>{title(f.newest.album)}</Link>
          {f.albums > 1 && <span>und {count(f.albums - 1, "weiteres Spiel", "weitere Spiele")}</span>}
          {href && (
            <a href={href} target="_blank" rel="noreferrer">
              In Immich benennen ↗
            </a>
          )}
        </span>
      </div>
    );
  };

  return (
    <>
      <AdminNav active="/statistik/aufraeumen" />
      <header className="page-head">
        <div>
          <p className="eyebrow">Nur für dich</p>
          <h1 className="h-album">Aufräumen</h1>
          <p className="meta">Was auf der Website noch fehlt. Ausgeblendete Alben und Fotos sind nicht dabei.</p>
        </div>
        <form method="post" action="/statistik/werkzeuge/neu-laden">
          <input type="hidden" name="von" value="aufraeumen" />
          <button type="submit" className="btn-ghost">
            Neu prüfen
          </button>
        </form>
      </header>
      <AdminNotice text={ok} />

      <div className="st-cards">
        {cards.map((c) => (
          <a key={c.href} href={c.href} className="st-card adm-card-link">
            <span className="st-num">{c.num}</span>
            <span className="st-label">{c.label}</span>
          </a>
        ))}
      </div>
      {!checks && (
        <p className="adm-notice adm-error" role="alert">
          Fotos und Gesichter liessen sich gerade nicht prüfen, weil Immich nicht geantwortet hat. Versuch es später mit «Neu prüfen».
        </p>
      )}

      <h2 className="st-h2 st-section" id="resultate">
        Spiele ohne Resultat ({n(noScore.length)})
      </h2>
      {noScore.length ? (
        <div className="st-scroll">
          <table className="st-table adm-noscore">
            <thead>
              <tr>
                <th scope="col">Spiel</th>
                <th scope="col">Datum</th>
                <th scope="col">Resultat</th>
              </tr>
            </thead>
            <tbody>
              {noScore.map((a) => (
                <tr key={a.id}>
                  <td>
                    <Link href={`/statistik/alben/${a.id}`}>{title(a)}</Link>
                    {info(a).season && <span className="st-season">{info(a).season}</span>}
                  </td>
                  <td className="st-date">{a.start ? formatDate(a.start) : "–"}</td>
                  <td>
                    <form method="post" action="/statistik/aufraeumen/resultat" className="adm-score-form">
                      <input type="hidden" name="album" value={a.id} />
                      <input type="text" name="score" required maxLength={LIMITS.score} placeholder="z.B. 5:4" aria-label={`Resultat ${title(a)}`} />
                      <button type="submit" className="btn-ghost">
                        Speichern
                      </button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="st-empty">Alles eingetragen.</p>
      )}

      <h2 className="st-h2 st-section" id="gesichter">
        Gesichter ohne Namen {faces && `(${n(faces.length)})`}
      </h2>
      {faces?.length ? (
        <>
          <p className="adm-hint">
            Personen aus Spielalben, die Immich erkannt hat, die aber noch keinen Namen haben. Benenne sie in Immich unter «Personen», dann erscheinen
            sie bei den Athleten. Wen du nicht brauchst (Gegnerinnen, Publikum), blendest du dort aus, dann verschwindet die Person auch hier.
          </p>
          <div className="adm-photos">{faces.slice(0, FACES).map(face)}</div>
          {faces.length > FACES && (
            <details className="st-more">
              <summary>{n(faces.length - FACES)} weitere mit weniger Fotos</summary>
              <div className="adm-photos">{faces.slice(FACES).map(face)}</div>
            </details>
          )}
        </>
      ) : (
        <p className="st-empty">
          {faces ? "Alle erkannten Personen haben einen Namen." : checks ? "Immich hat auf keinem Foto eine Person gemeldet. Läuft die Gesichtserkennung?" : "Nicht geprüft."}
        </p>
      )}

      <h2 className="st-h2 st-section" id="datum">
        Fotos ohne sicheres Aufnahmedatum {noDate && `(${n(noDateCount)})`}
      </h2>
      {noDate?.length ? (
        <>
          <p className="adm-hint">
            Fehlt das Datum in der Datei, nimmt Immich das Dateidatum, und das Foto steht im Album an der falschen Stelle. «PRÜFEN» heisst: In der Datei
            fehlen Kamera und Zeitzone, das Datum kann trotzdem stimmen. Das Datum lässt sich in Immich beim Foto ändern.
          </p>
          {noDate.map(({ album, photos }) => {
            const tile = (p: (typeof photos)[number]) => {
              const href = immichLink(`/photos/${p.id}`);
              return (
                <div key={p.id} className="adm-photo">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/statistik/vorschau/${p.id}`} alt={p.name} loading="lazy" />
                  <span className="adm-photo-tags">
                    <span>{p.date === "fehlt" ? "DATUM FEHLT" : "PRÜFEN"}</span>
                  </span>
                  <span className="adm-photo-btns">
                    <span className="adm-file">{p.name}</span>
                    <span>gilt als {formatDate(p.takenAt)}</span>
                    {href && (
                      <a href={href} target="_blank" rel="noreferrer">
                        In Immich öffnen ↗
                      </a>
                    )}
                  </span>
                </div>
              );
            };
            return (
              <section key={album.id}>
                <h3 className="adm-h3">
                  <Link href={`/statistik/alben/${album.id}`}>{title(album)}</Link> <small>{count(photos.length, "Foto", "Fotos")}</small>
                </h3>
                <div className="adm-photos">{photos.slice(0, PHOTOS).map(tile)}</div>
                {photos.length > PHOTOS && (
                  <details className="st-more">
                    <summary>{n(photos.length - PHOTOS)} weitere</summary>
                    <div className="adm-photos">{photos.slice(PHOTOS).map(tile)}</div>
                  </details>
                )}
              </section>
            );
          })}
        </>
      ) : (
        <p className="st-empty">{noDate ? "Alle Fotos haben ein Aufnahmedatum." : "Nicht geprüft."}</p>
      )}
    </>
  );
}
