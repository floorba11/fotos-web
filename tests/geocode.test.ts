import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createGeocoder } from "../src/lib/geocode";
import { project } from "../src/lib/swissMap";

const tmp = async () => join(await mkdtemp(join(tmpdir(), "geo-")), "orte.json");
const reply = (hits: unknown[]) => new Response(JSON.stringify(hits), { status: 200 });

describe("createGeocoder", () => {
  it("schlägt jeden Namen nur einmal nach und merkt sich auch «nicht gefunden»", async () => {
    const file = await tmp();
    const urls: string[] = [];
    const fetchFn = async (url: string) => {
      urls.push(url);
      return url.includes("Bern") ? reply([{ lat: "46.95", lon: "7.45" }]) : reply([]);
    };
    const geo = createGeocoder(file, { fetchFn, pauseMs: 0 });
    const a = await geo.locate(["Bern", "Nirgendwo"]);
    expect(a.get("Bern")).toEqual({ lat: 46.95, lon: 7.45 });
    expect(a.has("Nirgendwo")).toBe(false);
    expect(urls).toHaveLength(3); // Bern (CH), Nirgendwo (CH + weltweit)
    await geo.locate(["Bern", "Nirgendwo"]);
    expect(urls).toHaveLength(3);
    expect(JSON.parse(await readFile(file, "utf8"))).toEqual({ Bern: { lat: 46.95, lon: 7.45 }, Nirgendwo: null });
  });

  it("merkt sich bei Netzfehlern nichts und höchstens maxPerCall Namen pro Aufruf", async () => {
    let calls = 0;
    const down = createGeocoder(await tmp(), { fetchFn: async () => (calls++, new Response("", { status: 503 })), pauseMs: 0 });
    expect((await down.locate(["A", "B"])).size).toBe(0);
    expect(calls).toBe(1);
    const geo = createGeocoder(await tmp(), { fetchFn: async () => reply([{ lat: "47", lon: "8" }]), pauseMs: 0, maxPerCall: 2 });
    expect((await geo.locate(["A", "B", "C"])).size).toBe(2);
    expect((await geo.locate(["A", "B", "C"])).size).toBe(3);
  });
});

describe("project", () => {
  it("legt Schweizer Orte auf die Karte, ferne Orte nicht", () => {
    expect(project(46.95, 7.45)).not.toBeNull();
    expect(project(48.86, 2.35)).toBeNull(); // Paris
  });
});
