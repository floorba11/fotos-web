import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createGeocoder } from "../src/lib/geocode";

const tmp = async () => join(await mkdtemp(join(tmpdir(), "geo-")), "orte.json");
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const topo = (lat: number, lon: number) => json({ results: [{ attrs: { lat, lon, label: "<b>Ort</b>" } }] });

describe("createGeocoder", () => {
  it("findet Schweizer Orte bei swisstopo, zuerst als Gemeinde, sonst als Ortsname", async () => {
    const urls: string[] = [];
    const fetchFn = async (url: string) => {
      urls.push(url);
      if (url.includes("Hildisrieden") && url.includes("gg25")) return topo(47.15, 8.23);
      if (url.includes("Zollbr") && url.includes("gazetteer")) return topo(46.97, 7.75);
      return url.includes("geo.admin.ch") ? json({ results: [] }) : json([]);
    };
    const geo = createGeocoder(await tmp(), { fetchFn, pauseMs: 0 });
    const r = await geo.locate(["Hildisrieden", "Zollbrück"]);
    expect(r.get("Hildisrieden")).toEqual({ lat: 47.15, lon: 8.23 });
    expect(r.get("Zollbrück")).toEqual({ lat: 46.97, lon: 7.75 });
    expect(urls.some((u) => u.includes("nominatim"))).toBe(false);
  });

  it("nimmt für das Ausland OpenStreetMap und merkt sich alles in der Datei", async () => {
    const file = await tmp();
    let calls = 0;
    const fetchFn = async (url: string) => {
      calls++;
      if (url.includes("geo.admin.ch")) return json({ results: [] });
      return url.includes("Paris") ? json([{ lat: "48.85", lon: "2.35" }]) : json([]);
    };
    const geo = createGeocoder(file, { fetchFn, pauseMs: 0, now: () => 1000 });
    expect((await geo.locate(["Paris", "Nirgendwo"])).get("Paris")).toEqual({ lat: 48.85, lon: 2.35 });
    const before = calls;
    await geo.locate(["Paris", "Nirgendwo"]);
    expect(calls).toBe(before); // beides gemerkt, auch «nicht gefunden»
    expect(JSON.parse(await readFile(file, "utf8"))).toEqual({ Paris: { lat: 48.85, lon: 2.35 }, Nirgendwo: { miss: 1000 } });
  });

  it("versucht «nicht gefunden» aus alten Dateien sofort und sonst nach einer Woche nochmals", async () => {
    const file = await tmp();
    await writeFile(file, JSON.stringify({ Sursee: null, Spiez: { miss: 0 }, Baar: { miss: 0 } }));
    const fetchFn = async (url: string) => (url.includes("gg25") ? topo(47, 8) : json({ results: [] }));
    const soon = createGeocoder(file, { fetchFn, pauseMs: 0, now: () => 86_400_000 });
    expect([...(await soon.locate(["Sursee", "Spiez"])).keys()]).toEqual(["Sursee"]);
    const later = createGeocoder(file, { fetchFn, pauseMs: 0, now: () => 8 * 86_400_000 });
    expect((await later.locate(["Spiez", "Baar"])).size).toBe(2);
  });

  it("merkt sich nichts, wenn kein Dienst erreichbar ist, und höchstens maxPerCall pro Aufruf", async () => {
    const down = createGeocoder(await tmp(), { fetchFn: async () => new Response("", { status: 503 }), pauseMs: 0 });
    expect((await down.locate(["A", "B"])).size).toBe(0);
    const geo = createGeocoder(await tmp(), { fetchFn: async () => topo(47, 8), pauseMs: 0, maxPerCall: 2 });
    expect((await geo.locate(["A", "B", "C"])).size).toBe(2);
    expect((await geo.locate(["A", "B", "C"])).size).toBe(3);
  });
});
