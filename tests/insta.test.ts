import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { fitInside, INSTA_SIZES, isInstaFormat, renderInsta } from "../src/lib/insta";

describe("insta", () => {
  it("passt das ganze Foto mittig ein", () => {
    expect(fitInside(3000, 2000, 1080, 1350)).toEqual({ left: 0, top: 315, width: 1080, height: 720 });
    expect(fitInside(2000, 3000, 1080, 1350)).toEqual({ left: 90, top: 0, width: 900, height: 1350 });
    expect(fitInside(2000, 3000, 1080, 1920)).toEqual({ left: 0, top: 150, width: 1080, height: 1620 });
  });

  it("kennt nur Beitrag und Story", () => {
    expect(isInstaFormat("post")).toBe(true);
    expect(isInstaFormat("story")).toBe(true);
    expect(isInstaFormat("reel")).toBe(false);
    expect(isInstaFormat(null)).toBe(false);
  });

  it("liefert ein JPEG in Instagram-Grösse", async () => {
    const src = await sharp({ create: { width: 1500, height: 1000, channels: 3, background: "#7a3b3b" } }).jpeg().toBuffer();
    for (const format of ["post", "story"] as const) {
      const meta = await sharp(await renderInsta(src, format)).metadata();
      expect(meta.format).toBe("jpeg");
      expect([meta.width, meta.height]).toEqual([INSTA_SIZES[format].width, INSTA_SIZES[format].height]);
    }
  });
});
