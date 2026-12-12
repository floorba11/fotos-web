import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminNav, AdminNotice } from "@/components/AdminNav";
import { admin, LIMITS } from "@/lib/admin";
import { albumInfo, COMPETITIONS } from "@/lib/albumInfo";
import { formatDateRange } from "@/lib/format";
import { getAlbumPhotosRaw, getAllAlbums, isUuid } from "@/lib/immich";
import "@/styles/statistik.css";

// Nur für Luc (Passwortschutz in src/proxy.ts)
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Album bearbeiten" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string }> };

export default async function AdminAlbum({ params, searchParams }: Props) {
  const { id } = await params;
  const { ok } = await searchParams;
  if (!isUuid(id)) notFound();
  const [albums, settings] = await Promise.all([getAllAlbums(), admin.read()]);
  const album = albums.find((a) => a.id === id);
  if (!album) notFound();
  const photos = await getAlbumPhotosRaw(id);
  const edit = settings.albums[id] ?? {};
  const auto = albumInfo(album.name, id); // ohne Änderungen: zeigt, was automatisch gilt
  const info = albumInfo(album.name, id, edit);
  const competitionPreset = edit.competition && (COMPETITIONS as readonly string[]).includes(edit.competition) ? edit.competition : edit.competition ? "eigen" : "";
  const cover = edit.cover && !settings.hiddenPhotos[edit.cover] ? edit.cover : album.coverId;
  const hiddenCount = photos.filter((p) => settings.hiddenPhotos[p.id]).length;
  const publicHref = info.other ? `/weitere/${id}` : `/album/${id}`;

  return (
    <>
      <AdminNav active="/statistik/alben" />
      <nav className="crumbs" aria-label="Zurück">
        <Link href="/statistik/alben">← Alle Alben</Link>
      </nav>
      <header className="page-head">
        <div>
          <p className="eyebrow">{info.season ?? "Album"}</p>
          <h1 className="h-album">{info.cleanTitle || info.title}</h1>
          <p className="meta">
            Ordner in Immich: <code>{album.name}</code> · {formatDateRange(album.start, album.end)} · {photos.length} Fotos
            {hiddenCount > 0 && ` (${hiddenCount} ausgeblendet)`}
          </p>
        </div>
        {!edit.hidden && (
          <Link className="btn-ghost" href={publicHref}>
            Album ansehen ↗
          </Link>
        )}
      </header>
      <AdminNotice text={ok} />

      <form className="adm-form" method="post" action={`/statistik/alben/${id}/speichern`}>
        <p className="adm-hint">Leere Felder gelten automatisch, so wie es aus dem Ordnernamen gelesen wird (grau vorgeschlagen).</p>
        <label className="adm-field">
          Titel
          <input type="text" name="title" defaultValue={edit.title ?? ""} placeholder={auto.title} maxLength={LIMITS.title} />
          <small>Mit «vs» zwischen den Teams, z.B. «URE D1 vs Wizards». Badges gehören nicht in den Titel.</small>
        </label>
        {!info.other && (
          <>
            <div className="adm-row">
              <label className="adm-field">
                Resultat
                <input type="text" name="score" defaultValue={edit.score ?? ""} placeholder="z.B. 5:4 oder 5:4 n.V." maxLength={LIMITS.score} />
              </label>
              <label className="adm-field">
                Ort
                <input type="text" name="location" defaultValue={edit.location ?? ""} placeholder={auto.location ?? "z.B. Schüpfheim"} maxLength={LIMITS.location} />
              </label>
            </div>
            <div className="adm-row">
              <label className="adm-field">
                Wettbewerb-Badge
                <select name="competition" defaultValue={competitionPreset}>
                  <option value="">Automatisch ({auto.competition.label})</option>
                  {COMPETITIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                  <option value="eigen">Eigener Text …</option>
                </select>
              </label>
              <label className="adm-field">
                Eigener Wettbewerb-Text
                <input
                  type="text"
                  name="competitionCustom"
                  defaultValue={competitionPreset === "eigen" ? edit.competition : ""}
                  placeholder="nur bei «Eigener Text», z.B. SUPERCUP"
                  maxLength={LIMITS.competition}
                />
                <small>Mit «CUP» im Text wird das Badge rot wie ein Cup-Spiel.</small>
              </label>
            </div>
            <div className="adm-row">
              <label className="adm-field">
                Heimrunde-Badge
                <select name="home" defaultValue={edit.home === undefined ? "" : edit.home ? "ja" : "nein"}>
                  <option value="">Automatisch ({auto.isHeimrunde ? "ja" : "nein"})</option>
                  <option value="ja">Ja</option>
                  <option value="nein">Nein</option>
                </select>
              </label>
              <label className="adm-field">
                Zusatz-Badge
                <input type="text" name="extra" defaultValue={edit.extra ?? ""} placeholder="z.B. DERBY, FINAL, SAISONSTART" maxLength={LIMITS.extra} />
              </label>
            </div>
          </>
        )}
        <div className="adm-row">
          <label className="adm-field">
            Link zum Spiel
            <input type="url" name="link" defaultValue={edit.link ?? ""} placeholder="https://… (Matchbericht, Video, Liveticker)" maxLength={LIMITS.link} />
          </label>
          <label className="adm-field">
            Beschriftung des Links
            <input type="text" name="linkLabel" defaultValue={edit.linkLabel ?? ""} placeholder="Matchbericht" maxLength={LIMITS.linkLabel} />
          </label>
        </div>
        <label className="adm-check">
          <input type="checkbox" name="hidden" value="1" defaultChecked={!!edit.hidden} /> Album auf der Website ausblenden
        </label>
        <div className="adm-actions">
          <button type="submit" className="btn">
            Speichern
          </button>
          <button type="submit" name="reset" value="1" className="adm-link-btn adm-danger" formNoValidate>
            Alle Änderungen an diesem Album zurücksetzen
          </button>
        </div>
      </form>

      <h2 className="st-h2 st-section">Fotos</h2>
      <p className="adm-hint">
        Titelbild = Bild auf dem Spiel-Poster. Ausgeblendete Fotos verschwinden überall auf der Website (Album, Athleten, ZIPs, Best of), bleiben aber in
        Immich.
      </p>
      <form method="post" action={`/statistik/alben/${id}/fotos`} className="adm-photos">
        {photos.map((p, i) => {
          const hidden = !!settings.hiddenPhotos[p.id];
          const isCover = p.id === cover;
          const isHero = p.id === settings.site.heroId;
          return (
            <div key={p.id} className={`adm-photo${hidden ? " is-hidden" : ""}${isCover ? " is-cover" : ""}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/statistik/vorschau/${p.id}`} alt={`Foto ${i + 1}`} loading="lazy" />
              <span className="adm-photo-tags">
                {isCover && <span>TITELBILD</span>}
                {isHero && <span>STARTSEITE</span>}
                {hidden && <span>AUSGEBLENDET</span>}
              </span>
              <span className="adm-photo-btns">
                {!hidden && !isCover && (
                  <button type="submit" name="cover" value={p.id} className="adm-link-btn">
                    Als Titelbild
                  </button>
                )}
                {!hidden && !isHero && p.width > p.height && (
                  <button type="submit" name="hero" value={p.id} className="adm-link-btn">
                    Auf Startseite
                  </button>
                )}
                {hidden ? (
                  <button type="submit" name="show" value={p.id} className="adm-link-btn">
                    Einblenden
                  </button>
                ) : (
                  <button type="submit" name="hide" value={p.id} className="adm-link-btn adm-danger">
                    Ausblenden
                  </button>
                )}
              </span>
            </div>
          );
        })}
      </form>
      {edit.cover && (
        <form method="post" action={`/statistik/alben/${id}/fotos`} className="adm-actions">
          <button type="submit" name="coverReset" value="1" className="adm-link-btn">
            Titelbild wieder automatisch (wie in Immich)
          </button>
        </form>
      )}
    </>
  );
}
