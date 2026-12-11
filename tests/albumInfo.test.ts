import { describe, expect, it } from "vitest";
import { albumInfo } from "../src/lib/albumInfo";

const ID = "11111111-1111-4111-8111-111111111111";

describe("albumInfo", () => {
  it("ohne Änderungen: wie aus dem Ordnernamen", () => {
    const a = albumInfo("Saison_26-27 – URE_D1_vs_Wohusen_CUP_1_16", ID);
    expect(a.season).toBe("Saison 26-27");
    expect(a.cleanTitle).toBe("URE D1 vs Wolhusen");
    expect(a.tags.map((t) => t.label)).toEqual(["CUP 1/16-FINAL"]);
    expect(a.isHighlight).toBe(true);
    expect(a.score).toBeNull();
    expect(a.link).toBeNull();
  });

  it("Änderungen aus dem Admin-Bereich überschreiben", () => {
    const a = albumInfo("Saison_26-27 – URE_D1_vs_Wizards", ID, {
      title: "URE D1 vs Wizards Bern-Burgdorf",
      location: "Schüpfheim",
      competition: "CUP HALBFINAL",
      home: true,
      extra: "DERBY",
      score: "5:4 n.V.",
      link: "https://example.ch/bericht",
    });
    expect(a.awayTeam).toBe("Wizards Bern-Burgdorf");
    expect(a.location).toBe("Schüpfheim");
    expect(a.tags).toEqual([
      { label: "CUP HALBFINAL", kind: "cup" },
      { label: "HEIMRUNDE", kind: "home" },
      { label: "DERBY", kind: "league" },
    ]);
    expect(a.isHighlight).toBe(true);
    expect(a.score).toBe("5:4 n.V.");
    expect(a.link).toEqual({ href: "https://example.ch/bericht", label: "Matchbericht" });
  });

  it("Heimrunde lässt sich auch abschalten, Wettbewerb ohne Cup = Meisterschafts-Farbe", () => {
    const a = albumInfo("Saison_26-27 – Heimrunde_URE_D1_vs_X_CUP", ID, { home: false, competition: "PLAYOFF" });
    expect(a.tags).toEqual([{ label: "PLAYOFF", kind: "league" }]);
    expect(a.isCup).toBe(false);
  });

  it("Off-Court: nur Titel, keine Badges", () => {
    const a = albumInfo("weitere – Natur – Aletsch", ID, { title: "Aletschgletscher", competition: "CUP" });
    expect(a.other).toBe(true);
    expect(a.title).toBe("Aletschgletscher");
    expect(a.tags).toEqual([]);
  });
});
