import { describe, expect, it } from "vitest";
import { emptyWeek, isoWeek } from "../src/lib/stats";
import { weekStart, weekTable } from "../src/lib/weekTable";

const w = (views: number, athletes = 0, zips = 0, photos = 0) => ({ ...emptyWeek(), views, athletes, zips, photos });

describe("weekStart", () => {
  it("gibt den Montag der ISO-Woche", () => {
    expect(weekStart("2026-W50").toISOString().slice(0, 10)).toBe("2026-12-07");
    expect(weekStart("2026-W01").toISOString().slice(0, 10)).toBe("2025-12-29");
    expect(isoWeek(weekStart("2027-W10"))).toBe("2027-W10");
  });
});

describe("weekTable", () => {
  const now = new Date("2026-12-18T12:00:00Z"); // KW 51

  it("ergänzt die Albumaufrufe vor dem Wochenverlauf, damit die Spalte das Total ergibt", () => {
    const t = weekTable({ "2026-W50": w(3, 0, 0, 1), "2026-W51": w(0, 9, 12, 0) }, 168, 12, now);
    expect(t.rows.map((r) => r.label)).toEqual(["KW 50", "KW 51"]);
    expect(t.earlier).toEqual(w(165));
    expect(t.sum).toEqual(w(3, 9, 12, 1));
    expect(t.since?.toISOString().slice(0, 10)).toBe("2026-12-07");
    expect(t.earlier.views + t.rows.reduce((s, r) => s + r.w.views, 0)).toBe(168);
  });

  it("zeigt leere Wochen dazwischen und zählt ältere Wochen unter «vorher»", () => {
    const t = weekTable({ "2026-W48": w(5, 1, 2, 3), "2026-W51": w(1) }, 6, 2, now);
    expect(t.rows.map((r) => [r.label, r.w.views])).toEqual([
      ["KW 50", 0],
      ["KW 51", 1],
    ]);
    expect(t.earlier).toEqual(w(5, 1, 2, 3));
  });

  it("geht nie unter null, wenn Alben gelöscht wurden", () => {
    expect(weekTable({ "2026-W51": w(4) }, 2, 12, now).earlier.views).toBe(0);
  });

  it("ohne Wochen: keine Zeilen", () => {
    const t = weekTable({}, 10, 12, now);
    expect(t.rows).toEqual([]);
    expect(t.since).toBeNull();
  });
});
