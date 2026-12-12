import { describe, expect, it } from "vitest";
import config from "../next.config";

// Wichtig für den Datenschutz: noindex muss auf allen Pfaden bleiben (siehe PROJEKTWISSEN.md, Abschnitt 5)
describe("Header auf allen Pfaden", () => {
  it("sperrt Suchmaschinen aus und setzt die Sicherheits-Header", async () => {
    const rules = await config.headers!();
    const all = rules.find((r) => r.source === "/:path*");
    const h = Object.fromEntries((all?.headers ?? []).map((x) => [x.key, x.value]));
    expect(h["X-Robots-Tag"]).toBe("noindex, nofollow, noarchive, nosnippet, noimageindex");
    expect(h["Referrer-Policy"]).toBe("same-origin");
    expect(h["X-Frame-Options"]).toBe("DENY");
    expect(h["X-Content-Type-Options"]).toBe("nosniff");
  });
});
