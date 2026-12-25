import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { about } from "../src/lib/about";

describe("Über mich", () => {
  it("eingetragene Bilder gibt es wirklich", () => {
    const images = [about.photo, ...about.offers.map((o) => o.image)].filter((src): src is string => !!src);
    for (const src of images) expect(existsSync(join("public", src)), src).toBe(true);
  });
});
