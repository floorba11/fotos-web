import { isoWeek, type WeekStats } from "./stats";

export type WeekRow = { key: string; label: string; w: WeekStats };

const zero = (): WeekStats => ({ views: 0, zips: 0, photos: 0, athletes: 0 });

/** "2026-W50" → Montag dieser Woche (UTC) */
export function weekStart(key: string): Date {
  const [year, week] = [Number(key.slice(0, 4)), Number(key.slice(6))];
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const monday = new Date(jan4);
  monday.setUTCDate(jan4.getUTCDate() - ((jan4.getUTCDay() || 7) - 1) + (week - 1) * 7);
  return monday;
}

/**
 * Wochenverlauf so aufbereiten, dass die Spalten mit den Zahlen oben zusammenpassen:
 * - rows: die letzten n Kalenderwochen, älteste zuerst, erst ab der ersten gezählten Woche
 * - earlier: alles vor der ersten angezeigten Woche. Bei den Albumaufrufen auch die Zeit vor dem Wochenverlauf
 *   (die Albumzähler laufen länger), so ergibt jede Spalte zusammengezählt die Zahl in den Karten oben
 * - sum: Summe aller Wochen (auch der nicht angezeigten), also "seit Beginn des Wochenverlaufs"
 */
export function weekTable(weeks: Record<string, WeekStats>, totalAlbumViews: number, n: number, now = new Date()) {
  const keys = Object.keys(weeks).sort(); // "2026-W50" sortiert richtig
  const first = keys[0] ?? null;
  const rows: WeekRow[] = [];
  if (first) {
    for (let i = n - 1; i >= 0; i--) {
      const key = isoWeek(new Date(now.getTime() - i * 7 * 86_400_000));
      if (key < first) continue;
      rows.push({ key, label: `KW ${Number(key.slice(6))}`, w: weeks[key] ?? zero() });
    }
  }
  const sum = zero();
  for (const k of keys) for (const f of Object.keys(sum) as (keyof WeekStats)[]) sum[f] += weeks[k][f] ?? 0;
  const earlier = { ...sum };
  for (const r of rows) for (const f of Object.keys(earlier) as (keyof WeekStats)[]) earlier[f] -= r.w[f];
  // Aufrufe gelöschter Alben fehlen im Total der Albumliste: nie unter 0
  earlier.views = Math.max(0, totalAlbumViews - rows.reduce((t, r) => t + r.w.views, 0));
  return { rows, sum, earlier, since: first ? weekStart(first) : null };
}
