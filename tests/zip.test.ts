import { describe, expect, it } from "vitest";
import { parseSelection } from "../src/lib/zip";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

describe("parseSelection", () => {
  it("nimmt gültige IDs, ohne Doppelte", () => {
    expect(parseSelection(`${id(1)}, ${id(2)},${id(1)},`)).toEqual([id(1), id(2)]);
  });

  it("lehnt Unsinn, leere und zu grosse Auswahlen ab", () => {
    expect(parseSelection("")).toBeNull();
    expect(parseSelection(`${id(1)},../etc/passwd`)).toBeNull();
    expect(parseSelection(Array.from({ length: 501 }, (_, i) => id(i)).join(","))).toBeNull();
    expect(parseSelection(Array.from({ length: 500 }, (_, i) => id(i)).join(","))).toHaveLength(500);
  });
});
