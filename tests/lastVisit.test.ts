import { describe, expect, it } from "vitest";
import { isNewSince, rememberVisit } from "../src/lib/lastVisit";

const store = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe("lastVisit", () => {
  it("erster Besuch: nichts ist neu; nächster Besuch vergleicht mit dem vorherigen", () => {
    const local = store();
    expect(rememberVisit({ local, session: store() }, new Date("2026-12-01T10:00:00Z"))).toBeNull();
    expect(rememberVisit({ local, session: store() }, new Date("2026-12-08T10:00:00Z"))).toBe("2026-12-01T10:00:00.000Z");
  });

  it("innerhalb eines Besuchs bleibt der Vergleichszeitpunkt gleich (Neuladen)", () => {
    const local = store();
    local.setItem("fotos:letzterBesuch", "2026-12-01T10:00:00.000Z");
    const session = store();
    expect(rememberVisit({ local, session }, new Date("2026-12-08T10:00:00Z"))).toBe("2026-12-01T10:00:00.000Z");
    expect(rememberVisit({ local, session }, new Date("2026-12-08T10:05:00Z"))).toBe("2026-12-01T10:00:00.000Z");
  });

  it("neu = nach dem letzten Besuch angelegt", () => {
    expect(isNewSince("2026-12-05T00:00:00Z", "2026-12-01T00:00:00Z")).toBe(true);
    expect(isNewSince("2026-11-05T00:00:00Z", "2026-12-01T00:00:00Z")).toBe(false);
    expect(isNewSince("2026-12-05T00:00:00Z", null)).toBe(false);
    expect(isNewSince(null, "2026-12-01T00:00:00Z")).toBe(false);
  });
});
