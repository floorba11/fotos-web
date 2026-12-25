import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { about, inquiryMailto } from "../src/lib/about";

describe("Über mich", () => {
  it("eingetragene Bilder gibt es wirklich", () => {
    const images = [about.photo, ...about.offers.map((o) => o.image)].filter((src): src is string => !!src);
    for (const src of images) expect(existsSync(join("public", src)), src).toBe(true);
  });

  it("Anfrage-Mail hat Empfänger, Betreff und Vorlage", () => {
    const url = new URL(inquiryMailto("foto@example.com"));
    expect(url.pathname).toBe("foto@example.com");
    expect(url.searchParams.get("subject")).toBe("Anfrage Fotos");
    expect(url.searchParams.get("body")).toContain("Wunschdatum:");
  });
});
