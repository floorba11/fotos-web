import { describe, expect, it } from "vitest";
import { matchesName, matchesText, searchWords } from "../src/lib/search";

const name = (n: string, q: string) => matchesName(n, searchWords(q));
const text = (t: string, q: string) => matchesText(t, searchWords(q));

describe("searchWords", () => {
  it("leer bei Leerzeichen und Satzzeichen", () => expect(searchWords("  – ")).toEqual([]));
});

describe("matchesName", () => {
  it.each(["Lötscher", "loetscher", "LOTSCHER", "Lo\u0308tscher", "töngi", "fabienne töngi", "tön fab"])("Umlaute, Reihenfolge, Teile: %s", (q) =>
    expect(name("Fabienne Lötscher-Töngi", q)).toBe(true));
  it("Name mit ausgeschriebenem Umlaut", () => expect(name("Mia Mueller", "Müller")).toBe(true));
  it("Akzente", () => expect(name("Zoé Muster", "zoe")).toBe(true));
  it("nur am Wortanfang", () => expect(name("Jana Muster", "an")).toBe(false));
  it("alle Wörter müssen passen", () => expect(name("Anna Muster", "anna meier")).toBe(false));
});

describe("matchesText", () => {
  const game = "URE D1 vs Wolhusen in Schüpfheim Saison 26-27 CUP 1/16-FINAL";
  it.each(["wolhusen", "husen", "wolhusen ure", "schuepfheim", "26-27", "cup", "1/16", "D1 vs Wol"])("findet %s", (q) => expect(text(game, q)).toBe(true));
  it("alle Wörter müssen passen", () => expect(text(game, "wolhusen wizards")).toBe(false));
});
