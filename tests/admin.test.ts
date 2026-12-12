import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { cleanAlbumEdit, createAdminStore, parseAdminData, safeLink, sameOrigin } from "../src/lib/admin";

const A = "11111111-1111-4111-8111-111111111111";
const P = "22222222-2222-4222-8222-222222222222";
const tmp = async () => join(await mkdtemp(join(tmpdir(), "admin-")), "sub", "admin.json");

describe("cleanAlbumEdit", () => {
  it("kürzt, trimmt, lässt Leeres weg", () => {
    expect(cleanAlbumEdit({ title: "  URE   D1 vs X ", score: "", extra: "derby", home: false })).toEqual({ title: "URE D1 vs X", extra: "DERBY", home: false });
    expect(cleanAlbumEdit({ title: " ", score: "" })).toBeNull();
    expect(cleanAlbumEdit({ title: "x".repeat(500) })!.title).toHaveLength(120);
  });

  it("Links nur mit http(s), Beschriftung nur mit Link", () => {
    expect(safeLink("javascript:alert(1)")).toBeUndefined();
    expect(safeLink("https://example.ch/a b")).toBe("https://example.ch/a%20b");
    expect(cleanAlbumEdit({ linkLabel: "Video" })).toBeNull();
    expect(cleanAlbumEdit({ link: "https://x.ch", linkLabel: "Video" })).toEqual({ link: "https://x.ch/", linkLabel: "Video" });
  });
});

describe("parseAdminData", () => {
  it("nimmt nur Gültiges aus einer Sicherung", () => {
    const d = parseAdminData({
      albums: { [A]: { title: "T", cover: "kein-uuid" }, "../x": { title: "böse" } },
      hiddenPhotos: { [P]: { album: A, at: "2026-12-11T00:00:00.000Z" }, nope: {} },
      site: { heroId: P, banner: "Hallo", bannerOn: true },
      fremd: 1,
    });
    expect(d).toEqual({
      albums: { [A]: { title: "T" } },
      hiddenPhotos: { [P]: { album: A, at: "2026-12-11T00:00:00.000Z" } },
      site: { heroId: P, banner: "Hallo", bannerOn: true },
    });
    expect(parseAdminData("Unsinn")).toEqual({ albums: {}, hiddenPhotos: {}, site: {} });
  });
});

describe("createAdminStore", () => {
  it("speichert sofort und liest wieder", async () => {
    const file = await tmp();
    const s = createAdminStore(file);
    await s.update((d) => (d.albums[A] = { score: "3:1" }));
    expect(JSON.parse(await readFile(file, "utf8")).albums[A]).toEqual({ score: "3:1" });
    expect((await createAdminStore(file).read()).albums[A]).toEqual({ score: "3:1" });
  });

  it("beginnt bei kaputter Datei leer", async () => {
    const file = await tmp();
    await createAdminStore(file).update((d) => (d.site.banner = "x"));
    await writeFile(file, "{kaputt");
    expect(await createAdminStore(file).read()).toEqual({ albums: {}, hiddenPhotos: {}, site: {} });
  });
});

describe("sameOrigin", () => {
  const req = (headers: Record<string, string>) => new Request("http://fotos.test/statistik/alben", { method: "POST", headers });
  it("erlaubt die eigene Seite, sperrt fremde", () => {
    expect(sameOrigin(req({ "sec-fetch-site": "same-origin" }))).toBe(true);
    expect(sameOrigin(req({ "sec-fetch-site": "cross-site" }))).toBe(false);
    expect(sameOrigin(req({ origin: "https://boese.example", host: "fotos.test" }))).toBe(false);
    expect(sameOrigin(req({ origin: "https://fotos.test", host: "fotos.test" }))).toBe(true);
  });
});
