import type { Place } from "@/lib/photoStats";
import { MAP_HEIGHT, MAP_WIDTH, project, SWISS_OUTLINE } from "@/lib/swissMap";

const n = (v: number) => v.toLocaleString("de-CH");
const LABELS = 14;
const FONT = 24;

type Box = { x1: number; y1: number; x2: number; y2: number };
const hits = (a: Box, b: Box) => a.x1 < b.x2 && b.x1 < a.x2 && a.y1 < b.y2 && b.y1 < a.y2;

/**
 * Beschriftungen ohne Überlappung: rechts, links, oben oder unten vom Punkt, die erste freie Stelle.
 * Findet sich keine, bleibt der Punkt ohne Beschriftung (Name und Zahl im Tooltip).
 */
function placeLabels(dots: { label: string; count: number; x: number; y: number; r: number }[], blocked: Box[]) {
  const taken: Box[] = [...blocked];
  const out = new Map<string, { x: number; y: number; anchor: "start" | "end" | "middle" }>();
  for (const d of dots.slice(0, LABELS)) {
    const w = (d.label.length + String(d.count).length + 1) * FONT * 0.56;
    const h = FONT;
    const options = [
      { x: d.x + d.r + 6, y: d.y + h / 3, anchor: "start" as const, box: { x1: d.x + d.r + 4, y1: d.y - h / 2, x2: d.x + d.r + 8 + w, y2: d.y + h / 2 } },
      { x: d.x - d.r - 6, y: d.y + h / 3, anchor: "end" as const, box: { x1: d.x - d.r - 8 - w, y1: d.y - h / 2, x2: d.x - d.r - 4, y2: d.y + h / 2 } },
      { x: d.x, y: d.y - d.r - 8, anchor: "middle" as const, box: { x1: d.x - w / 2, y1: d.y - d.r - 8 - h, x2: d.x + w / 2, y2: d.y - d.r - 4 } },
      { x: d.x, y: d.y + d.r + h + 2, anchor: "middle" as const, box: { x1: d.x - w / 2, y1: d.y + d.r + 2, x2: d.x + w / 2, y2: d.y + d.r + h + 6 } },
    ];
    const free = options.find((o) => !taken.some((t) => hits(t, o.box)));
    if (!free) continue;
    taken.push(free.box);
    out.set(d.label, free);
  }
  return out;
}

/** Landkarte der Schweiz: ein Punkt pro Ort, Fläche ∝ Anzahl Fotos, die grössten mit Name und Zahl */
export function PhotoMap({ places }: { places: Place[] }) {
  const located = places.filter((p) => p.lat !== null && p.lon !== null);
  const onMap = located.flatMap((p) => {
    const pt = project(p.lat!, p.lon!);
    return pt ? [{ ...p, ...pt }] : [];
  });
  const outside = located.filter((p) => !onMap.some((m) => m.label === p.label));
  const unknown = places.filter((p) => p.lat === null || p.lon === null);
  const max = Math.max(1, ...onMap.map((p) => p.count));
  // grosse Punkte zuerst zeichnen, damit kleine darüber sichtbar bleiben
  const dots = [...onMap].sort((a, b) => b.count - a.count).map((p) => ({ ...p, r: 6 + 20 * Math.sqrt(p.count / max) }));
  // Beschriftungen dürfen keine Punkte verdecken
  const labels = placeLabels(
    dots,
    dots.map((d) => ({ x1: d.x - d.r, y1: d.y - d.r, x2: d.x + d.r, y2: d.y + d.r })),
  );

  return (
    <section className="st-panel st-map">
      <h2 className="st-h2">Wo die Fotos entstanden sind</h2>
      <svg viewBox={`-40 -20 ${MAP_WIDTH + 80} ${MAP_HEIGHT + 40}`} role="img" aria-label="Karte der Schweiz mit der Anzahl Fotos pro Ort">
        <path d={SWISS_OUTLINE} className="st-map-land" />
        {dots.map((p) => (
          <circle key={p.label} cx={p.x} cy={p.y} r={p.r} className="st-map-dot">
            <title>{`${p.label}: ${n(p.count)} Fotos`}</title>
          </circle>
        ))}
        {dots.map((p) => {
          const l = labels.get(p.label);
          return (
            l && (
              <text key={p.label} x={l.x} y={l.y} textAnchor={l.anchor} className="st-map-label" aria-hidden="true">
                {p.label} <tspan className="st-map-count">{n(p.count)}</tspan>
              </text>
            )
          );
        })}
      </svg>
      {(outside.length > 0 || unknown.length > 0 || dots.length > labels.size) && (
        <p className="st-note st-map-more">
          {outside.length > 0 && <>Ausserhalb der Schweiz: {outside.map((p) => `${p.label} ${n(p.count)}`).join(" · ")}. </>}
          {dots.length > labels.size && (
            <>
              Zu eng für eine Beschriftung:{" "}
              {dots
                .filter((d) => !labels.has(d.label))
                .map((d) => `${d.label} ${n(d.count)}`)
                .join(" · ")}
              .{" "}
            </>
          )}
          {unknown.length > 0 && <>Ort nicht gefunden: {unknown.map((p) => `${p.label} ${n(p.count)}`).join(" · ")}.</>}
        </p>
      )}
    </section>
  );
}
