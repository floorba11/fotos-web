import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dateState, immichLink, type PhotoCheck, photosWithoutDate, unnamedFaces } from "../src/lib/cleanup";
import { clearCache, getAlbumChecks, unnamedInGames } from "../src/lib/immich";

const photo = (id: string, more: Partial<PhotoCheck> = {}): PhotoCheck => ({ id, name: `${id}.jpg`, takenAt: "2026-10-18T18:00:00.000Z", date: "ok", unnamed: [], hasPeople: false, ...more });

describe("dateState", () => {
  const modified = "2026-10-20T08:15:30.123Z";
  it("echtes Datum mit Kamera", () => {
    expect(dateState({ dateTimeOriginal: "2026-10-18T18:00:00.000Z", make: "NIKON CORPORATION", model: "NIKON Z 6_2" }, modified)).toBe("ok");
  });
  it("kein Datum, oder nur das Dateidatum", () => {
    expect(dateState(null, modified)).toBe("fehlt");
    expect(dateState({ dateTimeOriginal: null }, modified)).toBe("fehlt");
    expect(dateState({ dateTimeOriginal: modified, make: "Canon" }, modified)).toBe("fehlt");
  });
  it("ohne Kamera und Zeitzone: prüfen", () => {
    expect(dateState({ dateTimeOriginal: "2026-10-19T18:00:00.000Z" }, modified)).toBe("pruefen");
  });
  it("mit Zeitzone gilt das Datum, auch wenn es dem Dateidatum entspricht", () => {
    expect(dateState({ dateTimeOriginal: modified, timeZone: "UTC+2" }, modified)).toBe("ok");
  });
  it("ohne Dateidatum zählt nur die Kamera", () => {
    expect(dateState({ dateTimeOriginal: modified, model: "X" }, undefined)).toBe("ok");
  });
});

it("photosWithoutDate: nur betroffene Alben, jedes Foto einmal", () => {
  const bad = photo("a", { date: "fehlt" });
  expect(photosWithoutDate([{ album: "neu", photos: [bad, photo("b")] }, { album: "alt", photos: [bad] }])).toEqual([{ album: "neu", photos: [bad] }]);
});

it("unnamedFaces: zählt Fotos und Alben, meiste zuerst", () => {
  const checks = [
    { album: "neu", photos: [photo("a", { unnamed: ["x"] }), photo("b", { unnamed: ["y"] })] },
    { album: "alt", photos: [photo("c", { unnamed: ["y"] }), photo("b", { unnamed: ["y"] })] },
  ];
  expect(unnamedFaces(checks)).toEqual([
    { id: "y", photos: 2, albums: 2, newest: { album: "neu", photoId: "b" } },
    { id: "x", photos: 1, albums: 1, newest: { album: "neu", photoId: "a" } },
  ]);
});

it("immichLink: mit und ohne Adresse", () => {
  expect(immichLink("/people/1", "immich.example.ch")).toBe("https://immich.example.ch/people/1");
  expect(immichLink("/people/1", "https://immich.example.ch/")).toBe("https://immich.example.ch/people/1");
  expect(immichLink("/people/1", "")).toBeNull();
});

describe("getAlbumChecks", () => {
  beforeEach(() => {
    process.env.IMMICH_URL = "http://immich.test";
    process.env.IMMICH_API_KEY = "k";
    clearCache();
  });
  afterEach(() => vi.restoreAllMocks());

  it("ohne _-Alben; benannte, ausgeblendete und Off-Court-Gesichter zählen nicht", async () => {
    const ok = (body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status: 200 }));
    const asset = (id: string, people: unknown[]) => ({ id, type: "IMAGE", originalFileName: `${id}.JPG`, width: 3, height: 2, fileCreatedAt: "2026-01-01T00:00:00Z", people });
    const album = (id: string, albumName: string) => ({ id, albumName, albumThumbnailAssetId: null, assetCount: 1, startDate: "2026-01-01T00:00:00Z" });
    const who = (id: string, name = "", isHidden = false) => ({ id, name, isHidden });
    const inAlbum: Record<string, unknown[]> = {
      spiel: [asset("a", [who("neu"), who("anna", "Anna"), who("publikum", "", true)])],
      natur: [asset("n", [who("wanderer")])],
    };
    const spy = vi.spyOn(globalThis, "fetch").mockImplementation((input, init) =>
      String(input).endsWith("/albums")
        ? ok([album("spiel", "Saison_26-27 – A_vs_B"), album("natur", "weitere – Natur"), album("privat", "_Privat – X")])
        : ok({ assets: { items: inAlbum[JSON.parse(String(init?.body)).albumIds[0]], nextPage: null } }),
    );
    const checks = await getAlbumChecks();
    expect(checks.map((c) => c.album.id)).toEqual(["spiel", "natur"]);
    expect(unnamedInGames(checks).map((f) => f.id)).toEqual(["neu"]);
    expect(checks[0].photos[0]).toMatchObject({ date: "fehlt", hasPeople: true });
    expect(spy.mock.calls.some(([, init]) => String(init?.body).includes("privat"))).toBe(false);
  });
});
