"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { fileSlug, MAX_SELECTION, PHOTO_PARAM, photoLink, reportMailto } from "@/lib/photoLinks";
import { copyText, showToast } from "@/lib/toast";
import { useContact } from "./Contact";
import { DownloadLink } from "./DownloadLink";
import "@/styles/gallery-extras.css";

export type GalleryPhoto = { id: string; name: string; width: number; height: number };

export function Gallery({
  photos,
  label,
  albumId,
  deepLink = true,
  selectable = true,
  zipName,
}: {
  photos: GalleryPhoto[];
  label?: string;
  /** damit Downloads dem Album zugerechnet werden (Statistik) */
  albumId?: string;
  /** ?foto=<id> in der Adresse öffnet die Grossansicht; aus, wenn dieselben Fotos noch in einer zweiten Galerie stehen */
  deepLink?: boolean;
  /** «Fotos auswählen» für ein Auswahl-ZIP anbieten */
  selectable?: boolean;
  /** Name des Auswahl-ZIPs, sonst label */
  zipName?: string;
}) {
  const [open, setOpen] = useState<number | null>(null);
  const [touchX, setTouchX] = useState<number | null>(null);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const shareFile = useRef<{ id: string; file: File } | null>(null);
  const zipForm = useRef<HTMLFormElement>(null);
  const contact = useContact();

  const step = useCallback((d: number) => setOpen((i) => (i === null ? i : (i + d + photos.length) % photos.length)), [photos.length]);
  const current = open === null ? null : photos[open];

  // Direktlink: ?foto=<id> öffnet die Grossansicht dieses Fotos
  useEffect(() => {
    if (!deepLink) return;
    const id = new URLSearchParams(window.location.search).get(PHOTO_PARAM);
    const i = id ? photos.findIndex((p) => p.id === id) : -1;
    // die Adresse kennt erst der Browser, darum hier und nicht beim ersten Rendern
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (i >= 0) setOpen(i);
    // nur beim ersten Anzeigen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Adresse mitführen, damit Teilen und Neuladen zum offenen Foto passen. Den Parameter entfernt nur die Galerie,
  // die ihn gesetzt hat: auf einer Seite mit mehreren Galerien löscht sonst die erste den Direktlink der zweiten.
  const ownsParam = useRef(false);
  useEffect(() => {
    if (!deepLink || (!current && !ownsParam.current)) return;
    ownsParam.current = !!current;
    const next = photoLink(window.location.href, current?.id ?? null);
    if (next !== window.location.href) window.history.replaceState(window.history.state, "", next);
  }, [deepLink, current]);

  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
      else if (e.key === "ArrowRight") step(1);
      else if (e.key === "ArrowLeft") step(-1);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    // nächstes und vorheriges Bild schon laden, damit das Blättern flüssig bleibt
    for (const d of [1, -1]) new Image().src = `/img/${photos[(open + d + photos.length) % photos.length].id}/preview`;
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, photos, step]);

  // Fürs Teilen das angezeigte Bild schon als Datei bereithalten (kommt aus dem Browser-Cache). Das Teilen-Menü
  // muss direkt im Klick aufgehen; ein Download erst beim Klick wäre dafür auf dem iPhone zu spät.
  useEffect(() => {
    if (!current || typeof navigator.canShare !== "function") return;
    let cancelled = false;
    fetch(`/img/${current.id}/preview`)
      .then((r) => (r.ok ? r.blob() : Promise.reject()))
      .then((blob) => {
        if (cancelled) return;
        const file = new File([blob], `${fileSlug(label ?? "foto")}_${current.id.slice(0, 8)}.jpg`, { type: blob.type || "image/jpeg" });
        shareFile.current = navigator.canShare({ files: [file] }) ? { id: current.id, file } : null;
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [current, label]);

  async function share(photo: GalleryPhoto) {
    const link = photoLink(window.location.href, photo.id);
    const title = label ?? "Foto";
    const ready = shareFile.current?.id === photo.id ? shareFile.current.file : null;
    try {
      if (ready) return await navigator.share({ files: [ready], title });
      if (typeof navigator.share === "function") return await navigator.share({ url: link, title });
    } catch (e) {
      if ((e as Error).name === "AbortError") return; // Teilen-Menü geschlossen
    }
    if (await copyText(link)) showToast({ message: "Link zum Foto kopiert." });
    else showToast({ message: "Link zum Foto:", copy: { label: "Kopieren", text: link } });
  }

  function toggle(id: string) {
    setSelected((cur) => {
      const next = new Set(cur);
      if (next.has(id)) next.delete(id);
      else if (next.size >= MAX_SELECTION) showToast({ message: `Höchstens ${MAX_SELECTION} Fotos auf einmal.` });
      else next.add(id);
      return next;
    });
  }

  function stopSelecting() {
    setSelecting(false);
    setSelected(new Set());
  }

  const alt = (i: number) => (label ? `${label} – Foto ${i + 1}` : `Foto ${i + 1}`);
  const albumQuery = albumId ? `&album=${albumId}` : "";
  const allSelected = selected.size === Math.min(photos.length, MAX_SELECTION);

  return (
    <>
      {selectable && photos.length > 1 && (
        <div className="gal-tools">
          {selecting ? (
            <span className="gal-hint">Tippe auf die Fotos, die du willst.</span>
          ) : (
            <button type="button" className="btn-ghost" onClick={() => setSelecting(true)}>
              Fotos auswählen
            </button>
          )}
        </div>
      )}

      <div className={selecting ? "grid selecting" : "grid"}>
        {photos.map((p, i) => {
          const isSel = selected.has(p.id);
          return (
            <button
              key={p.id}
              className={isSel ? "tile sel" : "tile"}
              // Blocksatz-Raster: jede Kachel wächst im Verhältnis ihres Seitenverhältnisses
              style={{ "--ar": p.width && p.height ? p.width / p.height : 1.5 } as React.CSSProperties}
              onClick={() => (selecting ? toggle(p.id) : setOpen(i))}
              aria-label={selecting ? `Foto ${i + 1} auswählen` : `Foto ${i + 1} vergrössern`}
              aria-pressed={selecting ? isSel : undefined}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/img/${p.id}/thumbnail`} alt={alt(i)} loading="lazy" width={p.width} height={p.height} />
              {selecting && <span className="tile-check" aria-hidden />}
            </button>
          );
        })}
        <span className="grid-fill" aria-hidden />
      </div>

      {selecting && (
        <div className="selbar" role="region" aria-label="Auswahl">
          <span className="selbar-count" aria-live="polite">
            {selected.size} ausgewählt
          </span>
          <button
            type="button"
            className="selbar-link"
            onClick={() => setSelected(allSelected ? new Set() : new Set(photos.slice(0, MAX_SELECTION).map((p) => p.id)))}
          >
            {allSelected ? "Keine" : "Alle"}
          </button>
          <button
            type="button"
            className="btn"
            disabled={!selected.size}
            onClick={() => {
              zipForm.current?.requestSubmit();
              showToast({ message: `${selected.size} Fotos werden als ZIP vorbereitet …` });
              stopSelecting();
            }}
          >
            Herunterladen (ZIP)
          </button>
          <button type="button" className="selbar-link" onClick={stopSelecting}>
            Abbrechen
          </button>
          {/* POST statt Link: eine Auswahl kann für eine Adresse zu lang sein. Die Antwort ist ein Download, die Seite bleibt. */}
          <form ref={zipForm} method="post" action="/zip/auswahl" hidden>
            <input type="hidden" name="ids" value={[...selected].join(",")} />
            {albumId && <input type="hidden" name="album" value={albumId} />}
            <input type="hidden" name="name" value={zipName ?? label ?? "Auswahl"} />
          </form>
        </div>
      )}

      {current && (
        <div
          className="lb"
          role="dialog"
          aria-modal="true"
          aria-label={`Foto ${open! + 1} von ${photos.length}`}
          onClick={() => setOpen(null)}
          onTouchStart={(e) => setTouchX(e.touches[0].clientX)}
          onTouchEnd={(e) => {
            if (touchX !== null) {
              const dx = e.changedTouches[0].clientX - touchX;
              if (Math.abs(dx) > 60) step(dx < 0 ? 1 : -1);
            }
            setTouchX(null);
          }}
        >
          <button className="lb-btn close" aria-label="Schliessen" onClick={() => setOpen(null)}>
            ×
          </button>
          <button
            className="lb-btn prev"
            aria-label="Vorheriges Foto"
            onClick={(e) => {
              e.stopPropagation();
              step(-1);
            }}
          >
            ‹
          </button>
          <figure onClick={(e) => e.stopPropagation()}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img key={current.id} src={`/img/${current.id}/preview`} alt={alt(open!)} />
            <figcaption>
              <span className="lb-count">
                {open! + 1} / {photos.length}
              </span>
              <div className="lb-actions">
                <DownloadLink href={`/img/${current.id}/original?download=1${albumQuery}`} download>
                  Original herunterladen
                </DownloadLink>
                <button type="button" className="lb-act" onClick={() => void share(current)}>
                  Teilen
                </button>
                <a className="lb-act" href={`/insta/${current.id}?format=post${albumQuery}`} download title="Instagram-Beitrag, 1080 × 1350">
                  Insta 4:5
                </a>
                <a className="lb-act" href={`/insta/${current.id}?format=story${albumQuery}`} download title="Instagram-Story, 1080 × 1920">
                  Story 9:16
                </a>
                {contact && (
                  <a className="lb-act lb-report" href={reportMailto(contact, `${alt(open!)}`, photoLink(window.location.href, current.id))}>
                    Melden
                  </a>
                )}
              </div>
            </figcaption>
          </figure>
          <button
            className="lb-btn next"
            aria-label="Nächstes Foto"
            onClick={(e) => {
              e.stopPropagation();
              step(1);
            }}
          >
            ›
          </button>
        </div>
      )}
    </>
  );
}
