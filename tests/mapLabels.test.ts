import { describe, expect, it } from "vitest";
import { placeLabels } from "../src/lib/mapLabels";

describe("placeLabels", () => {
  it("beschriftet ohne Überlappung und weicht auf die andere Seite aus", () => {
    const l = placeLabels(
      [
        { label: "Luzern", count: 400, x: 500, y: 300, r: 20 },
        { label: "Kriens", count: 50, x: 640, y: 300, r: 8 },
      ],
      24,
      10,
    );
    // rechts von Luzern liegt der Punkt Kriens: die Beschriftung weicht nach links aus
    expect(l.get("Luzern")?.anchor).toBe("end");
    expect(l.get("Kriens")?.anchor).toBe("start");
  });

  it("lässt Punkte ohne Platz und ausserhalb des Ausschnitts weg", () => {
    const dots = [0, 1, 2, 3, 4].map((i) => ({ label: `Ort${i}`, count: 10, x: 500, y: 300 + i, r: 5 }));
    expect(placeLabels(dots, 24, 10).size).toBeLessThan(5);
    expect(placeLabels(dots, 24, 10, { x1: 0, y1: 0, x2: 100, y2: 100 }).size).toBe(0);
  });
});
