"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import { placeLabels } from "@/lib/mapLabels";

export type MapPlace = { label: string; count: number; lat: number; lon: number };

const n = (v: number) => v.toLocaleString("de-CH");
/** Schweiz: so öffnet sich die Karte */
const SWISS: [[number, number], [number, number]] = [
  [45.8, 5.95],
  [47.81, 10.49],
];
const FONT = 13;

/**
 * Interaktive Landkarte (Leaflet, Kartenbild von OpenStreetMap): ein Punkt pro Ort, Fläche ∝ Anzahl Fotos.
 * Zoomen und verschieben wie bei jeder Online-Karte. Beschriftet werden die grössten Orte, die ohne Überlappung
 * Platz haben; beim Hineinzoomen werden es mehr. Die Karte lädt nur Kartenbilder, die Fotos bleiben hier.
 */
export function PhotoMap({ places, notes }: { places: MapPlace[]; notes: string[] }) {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let map: import("leaflet").Map | null = null;
    let cancelled = false;
    void import("leaflet").then(({ default: L }) => {
      if (cancelled || !box.current) return;
      const accent = getComputedStyle(box.current).getPropertyValue("--accent").trim() || "#7a3b3b";
      map = L.map(box.current, { zoomSnap: 0.5, minZoom: 5, maxZoom: 16 }).fitBounds(SWISS, { padding: [10, 10] });
      // OpenStreetMap verlangt einen Referer: nur die Adresse der Website mitschicken, nie den Pfad
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        referrerPolicy: "strict-origin-when-cross-origin",
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(map);

      const max = Math.max(1, ...places.map((p) => p.count));
      const sorted = [...places].sort((a, b) => b.count - a.count);
      const markers = sorted.map((p) => {
        const radius = 5 + 16 * Math.sqrt(p.count / max);
        const m = L.circleMarker([p.lat, p.lon], { radius, color: "#fff", weight: 2, fillColor: accent, fillOpacity: 0.8 }).addTo(map!);
        return { p, m, radius };
      });

      const text = (p: MapPlace) => {
        const el = document.createElement("span");
        el.textContent = `${p.label} `;
        const b = document.createElement("b");
        b.textContent = n(p.count);
        el.append(b);
        return el;
      };

      // Beschriftungen nach jedem Zoomen/Verschieben neu verteilen (in Bildschirmpixeln)
      const relabel = () => {
        if (!map) return;
        const size = map.getSize();
        const dots = markers.map(({ p, radius }) => {
          const pt = map!.latLngToContainerPoint([p.lat, p.lon]);
          return { label: p.label, count: p.count, x: pt.x, y: pt.y, r: radius };
        });
        const labels = placeLabels(dots, FONT, 40, { x1: 0, y1: 0, x2: size.x, y2: size.y });
        for (const [i, { p, m, radius }] of markers.entries()) {
          m.unbindTooltip();
          const l = labels.get(p.label);
          if (!l) {
            m.bindTooltip(text(p), { direction: "top", offset: [0, -radius], className: "st-map-tip" });
            continue;
          }
          const dir = l.anchor === "start" ? "right" : l.anchor === "end" ? "left" : l.y < dots[i].y ? "top" : "bottom";
          const offset: [number, number] = dir === "right" ? [radius, 0] : dir === "left" ? [-radius, 0] : dir === "top" ? [0, -radius] : [0, radius];
          m.bindTooltip(text(p), { permanent: true, direction: dir, offset, className: "st-map-tip st-map-tip-fixed" }).openTooltip();
        }
      };
      map.on("zoomend moveend", relabel);
      relabel();
    });
    return () => {
      cancelled = true;
      map?.remove();
    };
  }, [places]);

  return (
    <section className="st-panel st-map">
      <h2 className="st-h2">Wo die Fotos entstanden sind</h2>
      <div ref={box} className="st-map-box" role="region" aria-label="Karte mit der Anzahl Fotos pro Ort" />
      <p className="st-note st-map-more">
        Zoomen mit Mausrad, zwei Fingern oder +/−; ziehen zum Verschieben. Kleine Orte ohne Beschriftung zeigen Name und Zahl, wenn du darauf zeigst.
        {notes.map((t) => (
          <span key={t}> {t}</span>
        ))}
      </p>
    </section>
  );
}
