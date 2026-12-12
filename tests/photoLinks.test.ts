import { describe, expect, it } from "vitest";
import { fileSlug, photoLink, reportMailto } from "../src/lib/photoLinks";

describe("photoLinks", () => {
  it("setzt und entfernt den Direktlink, andere Parameter bleiben", () => {
    expect(photoLink("https://fotos.test/spieler/a?mit=b", "f1")).toBe("https://fotos.test/spieler/a?mit=b&foto=f1");
    expect(photoLink("https://fotos.test/album/x?foto=f1", "f2")).toBe("https://fotos.test/album/x?foto=f2");
    expect(photoLink("https://fotos.test/album/x?foto=f1", null)).toBe("https://fotos.test/album/x");
  });

  it("Mail für «Foto melden» mit Betreff und Link", () => {
    const href = reportMailto("hallo@test.ch", "URE D1 vs Wizards – Foto 3", "https://fotos.test/album/x?foto=f1");
    expect(href.startsWith("mailto:hallo@test.ch?subject=")).toBe(true);
    const url = new URL(href);
    expect(url.searchParams.get("subject")).toBe("Foto melden: URE D1 vs Wizards – Foto 3");
    expect(url.searchParams.get("body")).toContain("Foto: https://fotos.test/album/x?foto=f1");
  });

  it("Dateinamen ohne heikle Zeichen", () => {
    expect(fileSlug("Lea von Rotz & Mia")).toBe("Lea_von_Rotz_Mia");
    expect(fileSlug("///")).toBe("foto");
  });
});
