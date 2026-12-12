import type { Metadata } from "next";
import Link from "next/link";
import { AdminNav, AdminNotice } from "@/components/AdminNav";
import { admin } from "@/lib/admin";
import { albumInfo } from "@/lib/albumInfo";
import { formatDate } from "@/lib/format";
import { getAllAlbums } from "@/lib/immich";
import "@/styles/statistik.css";

// Nur für Luc (Passwortschutz in src/proxy.ts)
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Alben bearbeiten" };

export default async function AdminAlbums({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const { ok } = await searchParams;
  const [albums, settings] = await Promise.all([getAllAlbums(), admin.read()]);

  return (
    <>
      <AdminNav active="/statistik/alben" />
      <header className="page-head">
        <div>
          <p className="eyebrow">Nur für dich</p>
          <h1 className="h-album">Alben bearbeiten</h1>
          <p className="meta">Titel, Badges, Resultat, Titelbild, Link, Fotos ausblenden. Die Fotos und Ordner in Immich bleiben unverändert.</p>
        </div>
      </header>
      <AdminNotice text={ok} />

      <div className="st-scroll">
        <table className="st-table">
          <thead>
            <tr>
              <th scope="col">Album</th>
              <th scope="col">Datum</th>
              <th scope="col">Resultat</th>
              <th scope="col" className="st-r">Fotos</th>
              <th scope="col">
                <span className="sr-only">Bearbeiten</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {albums.map((a) => {
              const edit = settings.albums[a.id];
              const info = albumInfo(a.name, a.id, edit);
              return (
                <tr key={a.id} id={`a-${a.id}`}>
                  <td>
                    <Link href={`/statistik/alben/${a.id}`}>{info.cleanTitle || info.title}</Link>
                    <span className="adm-badges">
                      {info.tags.map((t) => (
                        <span key={t.label} className={t.kind === "cup" ? "st-tag st-tag-cup" : "st-tag"}>
                          {t.label}
                        </span>
                      ))}
                      {edit?.hidden && <span className="st-tag st-tag-off">AUSGEBLENDET</span>}
                      {edit && <span className="st-tag">BEARBEITET</span>}
                    </span>
                    {info.season && <span className="st-season">{info.other ? `Off-Court · ${info.season}` : info.season}</span>}
                  </td>
                  <td className="st-date">{a.start ? formatDate(a.start) : "–"}</td>
                  <td className="adm-score">{info.score ?? (info.other ? "" : "–")}</td>
                  <td className="st-r">{a.count}</td>
                  <td>
                    <Link href={`/statistik/alben/${a.id}`} className="btn-ghost">
                      Bearbeiten
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
