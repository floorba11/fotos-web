"use client";

import { useMemo, useState } from "react";
import { Gallery, type GalleryPhoto } from "./Gallery";
import "@/styles/album-filter.css";

type AlbumPerson = { id: string; name: string; photoIds: string[] };

/**
 * Filterleiste, Highlights und Galerie: Klick auf eine markierte Person zeigt nur ihre Fotos (ohne Highlights),
 * nochmal klicken hebt den Filter auf.
 */
export function AlbumGallery({
  photos,
  highlights,
  people,
  label,
  albumId,
}: {
  photos: GalleryPhoto[];
  /** Favoriten aus diesem Album; leer = kein eigener Abschnitt */
  highlights: GalleryPhoto[];
  people: AlbumPerson[];
  label?: string;
  /** damit Einzel-Downloads dem Album zugerechnet werden (Statistik) */
  albumId?: string;
}) {
  const [filterId, setFilterId] = useState<string | null>(null);

  const person = people.find((p) => p.id === filterId);
  const shown = useMemo(() => {
    if (!person) return photos;
    const ids = new Set(person.photoIds);
    return photos.filter((p) => ids.has(p.id));
  }, [photos, person]);

  return (
    <>
      {people.length > 0 && (
        <div className="af">
          <span className="af-label">Nur Fotos von:</span>
          {filterId && (
            <span className="af-count" aria-live="polite">
              {shown.length} von {photos.length} Fotos
            </span>
          )}
          <div className="af-list">
            {people.map((p) => (
              <button
                key={p.id}
                type="button"
                className="af-btn"
                aria-pressed={filterId === p.id}
                onClick={() => setFilterId((cur) => (cur === p.id ? null : p.id))}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/face/${p.id}`} alt="" width={36} height={36} loading="lazy" />
                {p.name}
              </button>
            ))}
          </div>
        </div>
      )}
      {highlights.length > 0 && !person && (
        <section aria-labelledby="highlights" className="highlights">
          <h2 id="highlights" className="section">
            Highlights
          </h2>
          {/* dieselben Fotos stehen unten nochmals: Direktlinks öffnet die grosse Galerie */}
          <Gallery photos={highlights} label={label} albumId={albumId} deepLink={false} selectable={false} />
        </section>
      )}
      {person ? <h2 className="section">Fotos von {person.name}</h2> : highlights.length > 0 && <h2 className="section">Alle Fotos</h2>}
      <Gallery key={filterId ?? "alle"} photos={shown} label={label} albumId={albumId} />
    </>
  );
}
