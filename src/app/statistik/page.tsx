import type { Metadata } from "next";
import Link from "next/link";
import { AdminNav } from "@/components/AdminNav";
import { PhotoMap } from "@/components/PhotoMap";
import { admin } from "@/lib/admin";
import { albumInfo } from "@/lib/albumInfo";
import { formatDate } from "@/lib/format";
import { geocoder } from "@/lib/geocode";
import { getAlbumExif, getAlbumPhotosRaw, getAllAlbums, getPeople, type Album } from "@/lib/immich";
import { buildOverview, type PhotoOverview, type Place, type Tally } from "@/lib/photoStats";
import { isoWeek, stats } from "@/lib/stats";
import { weekTable } from "@/lib/weekTable";
import "@/styles/statistik.css";

// Nur für Luc (Passwortschutz in src/proxy.ts)
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Statistik" };

const SORTS = {
  datum: "Datum",
  aufrufe: "Aufrufe",
  downloads: "Downloads",
} as const;
type Sort = keyof typeof SORTS;

const n = (v: number) => v.toLocaleString("de-CH");
/** vor dem Zählbeginn gibt es keine Zahl, nicht 0 */
const dash = (v: number) => (v ? n(v) : "–");

/** EXIF aller sichtbaren Alben, höchstens 4 gleichzeitig (Immich läuft auf einem kleinen Server) */
async function loadOverview(albums: Album[], locations: Map<string, string | null>): Promise<PhotoOverview | null> {
  try {
    const out: { name: string; location: string | null; photos: Awaited<ReturnType<typeof getAlbumExif>> }[] = [];
    for (let i = 0; i < albums.length; i += 4) {
      const batch = albums.slice(i, i + 4);
      const exif = await Promise.all(batch.map((a) => getAlbumExif(a.id)));
      batch.forEach((a, j) => out.push({ name: a.name, location: locations.get(a.id) ?? null, photos: exif[j] }));
    }
    return buildOverview(out);
  } catch {
    return null; // die Zählerstände sollen trotzdem erscheinen
  }
}

const TOP = 8;

/** Foto → Album (für Links), über alle Alben ausser "_"-Alben */
async function photoAlbums(albums: Album[]): Promise<Map<string, Album>> {
  const out = new Map<string, Album>();
  for (let i = 0; i < albums.length; i += 4) {
    const batch = albums.slice(i, i + 4);
    const photos = await Promise.all(batch.map((a) => getAlbumPhotosRaw(a.id).catch(() => [])));
    batch.forEach((a, j) => photos[j].forEach((p) => out.has(p.id) || out.set(p.id, a)));
  }
  return out;
}

function BarList({ title, items, total }: { title: string; items: Tally[]; total: number }) {
  const max = Math.max(1, ...items.map((i) => i.count));
  const row = (i: Tally) => (
    <li key={i.label} className="st-bar">
      <span className="st-bar-label" title={i.label}>
        {i.label}
      </span>
      <span className="st-bar-num">
        {n(i.count)} <small>{Math.round((i.count / Math.max(1, total)) * 100)}%</small>
      </span>
      <span className="st-bar-track" aria-hidden="true">
        <span className="st-bar-fill" style={{ width: `${(i.count / max) * 100}%` }} />
      </span>
    </li>
  );
  return (
    <section className="st-panel">
      <h2 className="st-h2">{title}</h2>
      {items.length ? (
        <>
          <ul className="st-bars">{items.slice(0, TOP).map(row)}</ul>
          {items.length > TOP && (
            <details className="st-more">
              <summary>{items.length - TOP} weitere</summary>
              <ul className="st-bars">{items.slice(TOP).map(row)}</ul>
            </details>
          )}
        </>
      ) : (
        <p className="st-empty">Keine Angaben</p>
      )}
    </section>
  );
}

export default async function StatsPage({ searchParams }: { searchParams: Promise<{ sort?: string }> }) {
  const sortParam = (await searchParams).sort;
  const sort: Sort = sortParam && sortParam in SORTS ? (sortParam as Sort) : "datum";
  // auch im Admin-Bereich ausgeblendete Alben: ihre Zahlen bleiben interessant
  const [albums, data, settings] = await Promise.all([getAllAlbums(), stats.all(), admin.read()]);
  const infos = new Map(albums.map((a) => [a.id, albumInfo(a.name, a.id, settings.albums[a.id])]));
  const overview = await loadOverview(albums, new Map([...infos].map(([id, i]) => [id, i.location])));
  // Orte ohne GPS (Spielort aus Albumname/Admin-Bereich) auf der Karte: Koordinaten einmalig nachschlagen
  let mapPlaces: Place[] = overview?.placePoints ?? [];
  const missing = mapPlaces.filter((p) => p.lat === null).map((p) => p.label);
  if (missing.length) {
    // Mittelpunkt der Fotos mit GPS in der Schweiz: bei gleichen Namen (Eschenbach LU/SG) gilt der nähere Ort
    const gps = mapPlaces.filter((p) => p.lat !== null && p.lon !== null && p.lat > 45.7 && p.lat < 47.9 && p.lon > 5.9 && p.lon < 10.6);
    const gpsCount = gps.reduce((t, p) => t + p.count, 0);
    // ohne GPS-Fotos: Kanton Luzern, wo die meisten Spiele stattfinden
    const near = gpsCount
      ? { lat: gps.reduce((t, p) => t + p.lat! * p.count, 0) / gpsCount, lon: gps.reduce((t, p) => t + p.lon! * p.count, 0) / gpsCount }
      : { lat: 47.05, lon: 8.3 };
    const found = await geocoder.locate(missing, near).catch(() => new Map<string, { lat: number; lon: number }>());
    mapPlaces = mapPlaces.map((p) => (p.lat === null && found.has(p.label) ? { ...p, ...found.get(p.label)! } : p));
  }
  const mapDots = mapPlaces.flatMap((p) => (p.lat !== null && p.lon !== null ? [{ label: p.label, count: p.count, lat: p.lat, lon: p.lon }] : []));
  const unknown = mapPlaces.filter((p) => p.lat === null || p.lon === null);
  const mapNotes = unknown.length ? [`Ort nicht gefunden: ${unknown.map((p) => `${p.label} ${n(p.count)}`).join(" · ")}.`] : [];

  const rows = albums.map((a) => {
    const s = data.albums[a.id] ?? { views: 0, zips: 0, photos: 0 };
    const info = infos.get(a.id)!;
    return {
      tags: info.tags,
      id: a.id,
      href: info.other ? `/weitere/${a.id}` : `/album/${a.id}`,
      title: info.cleanTitle || info.title,
      hidden: !!settings.albums[a.id]?.hidden,
      season: info.season,
      start: a.start,
      count: a.count,
      ...s,
      downloads: s.zips + s.photos,
    };
  });
  if (sort === "aufrufe") rows.sort((a, b) => b.views - a.views);
  if (sort === "downloads") rows.sort((a, b) => b.downloads - a.downloads);

  // pro Tag: Alben, Fotos, Aufrufe, Downloads (nur Spielalben; Off-Court hat keine Tags)
  const tagRows = new Map<string, { label: string; cup: boolean; albums: number; count: number; views: number; downloads: number }>();
  for (const r of rows) {
    for (const t of r.tags) {
      const key = t.kind === "cup" ? "CUP (alle Runden)" : t.label;
      const e = tagRows.get(key) ?? { label: key, cup: t.kind === "cup", albums: 0, count: 0, views: 0, downloads: 0 };
      e.albums++;
      e.count += r.count;
      e.views += r.views;
      e.downloads += r.downloads;
      tagRows.set(key, e);
    }
  }
  const tagList = [...tagRows.values()].sort((a, b) => b.albums - a.albums || a.label.localeCompare(b.label, "de"));

  // neue Zähler (seit Dez. 2026): Wochenverlauf, meistgeladene Fotos, Athletenseiten
  const topPhotos = Object.entries(data.photoDownloads)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12);
  const [albumOf, people] = await Promise.all([
    topPhotos.length ? photoAlbums(albums) : Promise.resolve(new Map<string, Album>()),
    getPeople().catch(() => []),
  ]);
  const shownPhotos = topPhotos.filter(([id]) => albumOf.has(id));
  const names = new Map(people.map((p) => [p.id, p.name]));
  const athletes = Object.entries(data.athleteViews)
    .filter(([id]) => names.has(id))
    .map(([id, count]) => ({ label: names.get(id)!, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "de"));
  const athleteTotal = athletes.reduce((t, a) => t + a.count, 0);

  const total = rows.reduce((t, r) => ({ views: t.views + r.views, zips: t.zips + r.zips, photos: t.photos + r.photos }), { views: 0, zips: 0, photos: 0 });
  // Die Albumzähler laufen seit data.since, der Wochenverlauf erst seit Dez. 2026: "vorher" schliesst die Lücke
  const { rows: weeks, sum: weekSum, earlier, since: weeksSince } = weekTable(data.weeks, total.views, 12);
  // der Wochenverlauf beginnt irgendwann in seiner ersten Woche (Update), darum nur die Woche nennen
  const weeksFrom = weeksSince ? `KW ${Number(isoWeek(weeksSince).slice(6))}` : null;

  return (
    <>
      <AdminNav active="/statistik" />
      <header className="page-head">
        <div>
          <p className="eyebrow">Nur für dich</p>
          <h1 className="h-album">Statistik</h1>
          <p className="meta">Gezählt seit {formatDate(data.since)} · ohne Bots · Aufrufe einmal pro Browser-Tab</p>
        </div>
      </header>

      <div className="st-cards">
        {weeksFrom && (
          <div className="st-card st-card-hl">
            <span className="st-num">{n(weekSum.photoViews)}</span>
            <span className="st-label">Fotoaufrufe</span>
            <span className="st-sub">in der Grossansicht, neu seit Dez. 2026</span>
          </div>
        )}
        <div className="st-card">
          <span className="st-num">{n(total.views)}</span>
          <span className="st-label">Albumaufrufe</span>
        </div>
        {weeksFrom && (
          <div className="st-card">
            <span className="st-num">{n(weekSum.athletes)}</span>
            <span className="st-label">Athletenseiten</span>
            <span className="st-sub">gezählt seit {weeksFrom}</span>
          </div>
        )}
        <div className="st-card">
          <span className="st-num">{n(total.zips)}</span>
          <span className="st-label">ZIPs aus Alben</span>
          {weeksFrom && <span className="st-sub">{n(weekSum.zips)} ZIPs insgesamt seit {weeksFrom}</span>}
        </div>
        <div className="st-card">
          <span className="st-num">{n(total.photos)}</span>
          <span className="st-label">Einzelfotos aus Alben</span>
          {weeksFrom && <span className="st-sub">{n(weekSum.photos)} insgesamt seit {weeksFrom}</span>}
        </div>
      </div>

      <h2 className="st-h2 st-section">Verlauf pro Woche</h2>
      {weeks.length === 0 ? (
        <p className="st-empty">Noch keine Zahlen. Der Wochenverlauf beginnt mit dem ersten Aufruf nach diesem Update.</p>
      ) : (
        <>
          <div className="st-scroll">
            <table className="st-table st-weeks">
              <thead>
                <tr>
                  <th scope="col" rowSpan={2}>
                    Woche
                  </th>
                  <th scope="col" rowSpan={2} className="st-r st-strong">
                    Fotoaufrufe
                  </th>
                  <th scope="col" rowSpan={2} className="st-r">
                    Albumaufrufe
                  </th>
                  <th scope="col" rowSpan={2} className="st-r">
                    Athletenseiten
                  </th>
                  <th scope="colgroup" colSpan={3} className="st-c st-group">
                    ZIPs
                  </th>
                  <th scope="col" rowSpan={2} className="st-r">
                    Einzelfotos (alle)
                  </th>
                </tr>
                <tr>
                  <th scope="col" className="st-r st-sub-th">alle</th>
                  <th scope="col" className="st-r st-sub-th">Album</th>
                  <th scope="col" className="st-r st-sub-th">Athlet</th>
                </tr>
              </thead>
              <tbody>
                {Object.values(earlier).some((v) => v > 0) && (
                  <tr className="st-earlier">
                    <td className="st-date">vorher</td>
                    <td className="st-r st-strong">{dash(earlier.photoViews)}</td>
                    <td className="st-r">{n(earlier.views)}</td>
                    <td className="st-r">{dash(earlier.athletes)}</td>
                    <td className="st-r">{dash(earlier.zips)}</td>
                    <td className="st-r">{dash(earlier.albumZips)}</td>
                    <td className="st-r">{dash(earlier.athleteZips)}</td>
                    <td className="st-r">{dash(earlier.photos)}</td>
                  </tr>
                )}
                {weeks.map(({ key, label, w }) => (
                  <tr key={key}>
                    <td className="st-date">{label}</td>
                    <td className="st-r st-strong">{n(w.photoViews)}</td>
                    <td className="st-r">{n(w.views)}</td>
                    <td className="st-r">{n(w.athletes)}</td>
                    <td className="st-r">{n(w.zips)}</td>
                    <td className="st-r">{n(w.albumZips)}</td>
                    <td className="st-r">{n(w.athleteZips)}</td>
                    <td className="st-r">{n(w.photos)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row">Total</th>
                  <td className="st-r st-strong">{n(weekSum.photoViews)}</td>
                  <td className="st-r">{n(total.views)}</td>
                  <td className="st-r">{n(weekSum.athletes)}</td>
                  <td className="st-r">{n(weekSum.zips)}</td>
                  <td className="st-r">{n(weekSum.albumZips)}</td>
                  <td className="st-r">{n(weekSum.athleteZips)}</td>
                  <td className="st-r">{n(weekSum.photos)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
          <p className="st-note">
            Albumaufrufe werden seit {formatDate(data.since)} gezählt, der Wochenverlauf erst seit {weeksFrom}: «vorher» sind die Aufrufe davor, das
            Total ist die Zahl oben in den Karten. Athletenseiten, ZIPs (alle) und Einzelfotos gibt es seit {weeksFrom}, Fotoaufrufe und die Aufteilung
            der ZIPs erst seit dem Update vom Dez. 2026 (in den Wochen davor ergeben Album + Athlet darum weniger als «alle»). «alle» heisst auch Auswahl-ZIPs; ein Aufruf zählt
            einmal pro Browser-Tab, ein Download jedes Mal.
          </p>
        </>
      )}

      <div className="st-panels">
        <section className="st-panel">
          <h2 className="st-h2">Meistgeladene Fotos</h2>
          {shownPhotos.length ? (
            <ol className="st-top-photos">
              {shownPhotos.map(([id, count]) => {
                const album = albumOf.get(id)!;
                const href = `${infos.get(album.id)?.other ? "/weitere" : "/album"}/${album.id}?foto=${id}`;
                return (
                  <li key={id}>
                    <Link href={href} title={infos.get(album.id)?.cleanTitle}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/statistik/vorschau/${id}`} alt="" loading="lazy" />
                      <span>{n(count)}×</span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className="st-empty">Noch keine Downloads gezählt (Original).</p>
          )}
        </section>
        <BarList title="Athletenseiten (Aufrufe)" items={athletes} total={athleteTotal} />
      </div>

      <h2 className="st-h2 st-section">Fotos</h2>
      {overview ? (
        <>
          <div className="st-cards">
            <div className="st-card">
              <span className="st-num">{n(overview.total)}</span>
              <span className="st-label">Fotos online</span>
            </div>
            <div className="st-card">
              <span className="st-num">{n(overview.albums)}</span>
              <span className="st-label">Alben</span>
            </div>
            <div className="st-card">
              <span className="st-num">{n(overview.cameras.filter((c) => !c.label.startsWith("Unbekannt")).length)}</span>
              <span className="st-label">Kameras</span>
            </div>
            <div className="st-card">
              <span className="st-num">{n(overview.lenses.filter((c) => !c.label.startsWith("Unbekannt")).length)}</span>
              <span className="st-label">Objektive</span>
            </div>
          </div>
          {mapDots.length > 0 && <PhotoMap places={mapDots} notes={mapNotes} />}
          <div className="st-panels">
            <BarList title="Kameras" items={overview.cameras} total={overview.total} />
            <BarList title="Objektive" items={overview.lenses} total={overview.total} />
            <BarList title="Kamera + Objektiv" items={overview.combos} total={overview.total} />
            <BarList title="Orte" items={overview.places} total={overview.total} />
          </div>
          <p className="st-note">
            Orte: {n(overview.withGps)} von {n(overview.total)} Fotos haben einen GPS-Ort in den EXIF-Daten, bei den übrigen gilt der Spielort aus dem
            Albumnamen («… in Ort»).
          </p>
        </>
      ) : (
        <p className="st-empty">Die Kamera- und Ortsangaben konnten gerade nicht aus Immich geladen werden.</p>
      )}

      <h2 className="st-h2 st-section">Tags</h2>
      {tagList.length ? (
        <div className="st-scroll">
          <table className="st-table">
            <thead>
              <tr>
                <th scope="col">Tag</th>
                <th scope="col" className="st-r">Alben</th>
                <th scope="col" className="st-r">Fotos</th>
                <th scope="col" className="st-r">Aufrufe</th>
                <th scope="col" className="st-r">Downloads</th>
              </tr>
            </thead>
            <tbody>
              {tagList.map((t) => (
                <tr key={t.label}>
                  <td>
                    <span className={t.cup ? "st-tag st-tag-cup" : "st-tag"}>{t.label}</span>
                  </td>
                  <td className="st-r">{n(t.albums)}</td>
                  <td className="st-r">{n(t.count)}</td>
                  <td className="st-r st-strong">{n(t.views)}</td>
                  <td className="st-r">{n(t.downloads)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="st-empty">Noch keine Spielalben.</p>
      )}

      <h2 className="st-h2 st-section">Alben</h2>
      <p className="st-sort">
        Sortieren:{" "}
        {(Object.keys(SORTS) as Sort[]).map((k) => (
          <Link key={k} href={k === "datum" ? "/statistik" : `/statistik?sort=${k}`} className={k === sort ? "st-active" : undefined} aria-current={k === sort ? "true" : undefined}>
            {SORTS[k]}
          </Link>
        ))}
      </p>

      <div className="st-scroll">
        <table className="st-table">
          <thead>
            <tr>
              <th scope="col">Album</th>
              <th scope="col">Datum</th>
              <th scope="col" className="st-r">Fotos</th>
              <th scope="col" className="st-r">Aufrufe</th>
              <th scope="col" className="st-r">ZIP</th>
              <th scope="col" className="st-r">Einzelfotos</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>
                  <Link href={r.href}>{r.title}</Link>
                  {r.hidden && <span className="st-tag st-tag-off">AUSGEBLENDET</span>}
                  {(r.season || r.tags.length > 0) && (
                    <span className="st-season">
                      {r.season}
                      {r.tags.map((t) => (
                        <span key={t.label} className={t.kind === "cup" ? "st-tag st-tag-cup" : "st-tag"}>
                          {t.label}
                        </span>
                      ))}
                    </span>
                  )}
                </td>
                <td className="st-date">{r.start ? formatDate(r.start) : "–"}</td>
                <td className="st-r">{n(r.count)}</td>
                <td className="st-r st-strong">{n(r.views)}</td>
                <td className="st-r">{n(r.zips)}</td>
                <td className="st-r">{n(r.photos)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
