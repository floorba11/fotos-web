// Beschriftungen für die Landkarte ohne Überlappung: rechts, links, oben oder unten vom Punkt, die erste freie Stelle.
// Alle Masse in Bildschirmpixeln; nach jedem Zoomen oder Verschieben neu berechnet.

export type Dot = { label: string; count: number; x: number; y: number; r: number };
export type Label = { x: number; y: number; anchor: "start" | "end" | "middle" };
type Box = { x1: number; y1: number; x2: number; y2: number };

const hits = (a: Box, b: Box) => a.x1 < b.x2 && b.x1 < a.x2 && a.y1 < b.y2 && b.y1 < a.y2;

/** dots: grösste zuerst; font: Schriftgrösse in Pixeln; nur Punkte in view werden beschriftet */
export function placeLabels(dots: Dot[], font: number, max: number, view?: Box): Map<string, Label> {
  const taken: Box[] = dots.map((d) => ({ x1: d.x - d.r, y1: d.y - d.r, x2: d.x + d.r, y2: d.y + d.r }));
  const out = new Map<string, Label>();
  const gap = font / 4;
  for (const d of dots) {
    if (out.size >= max) break;
    if (view && (d.x < view.x1 || d.x > view.x2 || d.y < view.y1 || d.y > view.y2)) continue;
    const w = (d.label.length + String(d.count).length + 1) * font * 0.56;
    const h = font;
    const options: (Label & { box: Box })[] = [
      { x: d.x + d.r + gap, y: d.y + h / 3, anchor: "start", box: { x1: d.x + d.r, y1: d.y - h / 2, x2: d.x + d.r + gap + w, y2: d.y + h / 2 } },
      { x: d.x - d.r - gap, y: d.y + h / 3, anchor: "end", box: { x1: d.x - d.r - gap - w, y1: d.y - h / 2, x2: d.x - d.r, y2: d.y + h / 2 } },
      { x: d.x, y: d.y - d.r - gap, anchor: "middle", box: { x1: d.x - w / 2, y1: d.y - d.r - gap - h, x2: d.x + w / 2, y2: d.y - d.r } },
      { x: d.x, y: d.y + d.r + h, anchor: "middle", box: { x1: d.x - w / 2, y1: d.y + d.r, x2: d.x + w / 2, y2: d.y + d.r + h + gap } },
    ];
    const free = options.find((o) => !taken.some((t) => hits(t, o.box)));
    if (!free) continue;
    taken.push(free.box);
    out.set(d.label, { x: free.x, y: free.y, anchor: free.anchor });
  }
  return out;
}
