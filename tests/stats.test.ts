import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { checkStatsAuth } from "../src/proxy";
import { createStatsStore, isBot, isoWeek } from "../src/lib/stats";

const A = "11111111-1111-4111-8111-111111111111";
const tmp = async () => join(await mkdtemp(join(tmpdir(), "stats-")), "sub", "stats.json");

describe("createStatsStore", () => {
  it("zählt pro Album und Art", async () => {
    const s = createStatsStore(await tmp());
    await s.add(A, "views");
    await s.add(A, "views");
    await s.add(A, "zips");
    expect(await s.get(A)).toEqual({ views: 2, zips: 1, photos: 0 });
    expect(await s.get("anderes")).toEqual({ views: 0, zips: 0, photos: 0 });
  });

  it("speichert in die Datei und liest sie wieder", async () => {
    const file = await tmp();
    const s = createStatsStore(file);
    await s.add(A, "photos");
    await s.flush();
    const saved = JSON.parse(await readFile(file, "utf8"));
    expect(saved.albums[A]).toEqual({ views: 0, zips: 0, photos: 1 });
    const again = createStatsStore(file);
    await again.add(A, "photos");
    expect((await again.get(A)).photos).toBe(2);
    expect((await again.all()).since).toBe(saved.since);
  });

  it("beginnt bei kaputter Datei neu, statt abzustürzen", async () => {
    const file = await tmp();
    const s0 = createStatsStore(file);
    await s0.add(A, "views");
    await s0.flush();
    await writeFile(file, "{kaputt");
    const s = createStatsStore(file);
    expect(await s.get(A)).toEqual({ views: 0, zips: 0, photos: 0 });
  });
});

describe("neue Zähler (Woche, Fotos, Athleten)", () => {
  it("zählt pro Woche, pro Foto und pro Athletenseite und speichert sie", async () => {
    const file = await tmp();
    const s = createStatsStore(file);
    const now = new Date("2026-12-11T20:00:00Z");
    await s.week("views", now);
    await s.week("views", now);
    await s.week("zips", now);
    await s.photo(A);
    await s.photo(A);
    await s.athlete("p1");
    await s.flush();
    const d = await createStatsStore(file).all();
    expect(d.weeks["2026-W50"]).toEqual({ views: 2, zips: 1, photos: 0, athletes: 0, photoViews: 0, albumZips: 0, athleteZips: 0 });
    expect(d.photoDownloads[A]).toBe(2);
    expect(d.athleteViews.p1).toBe(1);
  });

  it("liest alte Dateien ohne die neuen Zähler", async () => {
    const file = await tmp();
    const s0 = createStatsStore(file);
    await s0.add(A, "views");
    await s0.flush();
    const old = JSON.parse(await readFile(file, "utf8"));
    await writeFile(file, JSON.stringify({ since: old.since, albums: old.albums }));
    const d = await createStatsStore(file).all();
    expect(d.albums[A].views).toBe(1);
    expect(d).toMatchObject({ photoDownloads: {}, athleteViews: {}, weeks: {} });
  });

  it("ergänzt in alten Wochen die neueren Zähler mit 0 und zählt dort weiter", async () => {
    const file = await tmp();
    const s0 = createStatsStore(file);
    await s0.add(A, "views");
    await s0.flush();
    await writeFile(file, JSON.stringify({ since: "2026-11-27T00:00:00Z", albums: {}, weeks: { "2026-W51": { views: 1, zips: 2, photos: 0, athletes: 3 } } }));
    const s = createStatsStore(file);
    await s.week("photoViews", new Date("2026-12-18T12:00:00Z"));
    expect((await s.all()).weeks["2026-W51"]).toEqual({ views: 1, zips: 2, photos: 0, athletes: 3, photoViews: 1, albumZips: 0, athleteZips: 0 });
  });

  it("isoWeek: Montag bis Sonntag, Jahreswechsel nach ISO", () => {
    expect(isoWeek(new Date("2026-12-07T00:00:00Z"))).toBe("2026-W50");
    expect(isoWeek(new Date("2026-12-13T23:00:00Z"))).toBe("2026-W50");
    expect(isoWeek(new Date("2026-12-14T00:00:00Z"))).toBe("2026-W51");
    expect(isoWeek(new Date("2027-01-01T12:00:00Z"))).toBe("2026-W53");
    expect(isoWeek(new Date("2025-12-29T12:00:00Z"))).toBe("2026-W01");
  });
});

describe("isBot", () => {
  it("erkennt Bots und fehlende Kennung", () => {
    expect(isBot("Mozilla/5.0 (compatible; Googlebot/2.1)")).toBe(true);
    expect(isBot("WhatsApp/2.23")).toBe(true);
    expect(isBot(null)).toBe(true);
    expect(isBot("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1")).toBe(false);
  });
});

describe("checkStatsAuth", () => {
  const basic = (s: string) => `Basic ${btoa(s)}`;
  it("ohne Passwort gibt es die Seite nicht", () => {
    expect(checkStatsAuth(basic("luc:x"), undefined)).toBe("fehlt");
  });
  it("prüft nur das Passwort", () => {
    expect(checkStatsAuth(basic("luc:geheim:1"), "geheim:1")).toBe("ok");
    expect(checkStatsAuth(basic(":geheim:1"), "geheim:1")).toBe("ok");
    expect(checkStatsAuth(basic("luc:falsch"), "geheim:1")).toBe("falsch");
    expect(checkStatsAuth(null, "geheim:1")).toBe("falsch");
    expect(checkStatsAuth("Basic %%%", "geheim:1")).toBe("falsch");
  });
});

describe("flushSync", () => {
  it("schreibt sofort (für das Prozessende)", async () => {
    const file = await tmp();
    const s = createStatsStore(file, { flushMs: 60_000 });
    await s.add(A, "zips");
    s.flushSync();
    expect(JSON.parse(await readFile(file, "utf8")).albums[A].zips).toBe(1);
  });
});
