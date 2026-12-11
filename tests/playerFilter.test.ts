import { describe, expect, it } from "vitest";
import { filterPhotos, type Game, gameCounts, seasonCounts } from "../src/lib/playerFilter";

const games = new Map<string, Game>([
  ["g1", { id: "g1", season: "Saison 26-27", title: "URE vs A", date: "" }],
  ["g2", { id: "g2", season: "Saison 26-27", title: "URE vs B", date: "" }],
  ["g3", { id: "g3", season: "Saison 25-26", title: "URE vs C", date: "" }],
]);
// neueste zuerst, wie auf der Athletenseite
const photos = [
  { id: "1", albumId: "g2" },
  { id: "2", albumId: "g1" },
  { id: "3", albumId: "g1" },
  { id: "4", albumId: "g3" },
  { id: "5", albumId: null },
];

describe("playerFilter", () => {
  it("zählt Saisons, neueste zuerst", () => {
    expect(seasonCounts(photos, games)).toEqual([
      { value: "Saison 26-27", count: 3 },
      { value: "Saison 25-26", count: 1 },
    ]);
  });

  it("zählt Spiele, optional nur einer Saison", () => {
    expect(gameCounts(photos, games, "Saison 26-27").map((g) => [g.value.id, g.count])).toEqual([
      ["g2", 1],
      ["g1", 2],
    ]);
    expect(gameCounts(photos, games, null)).toHaveLength(3);
  });

  it("filtert nach Saison oder Spiel", () => {
    expect(filterPhotos(photos, games, null, null)).toHaveLength(5);
    expect(filterPhotos(photos, games, "Saison 25-26", null).map((p) => p.id)).toEqual(["4"]);
    expect(filterPhotos(photos, games, "Saison 26-27", "g1").map((p) => p.id)).toEqual(["2", "3"]);
  });
});
