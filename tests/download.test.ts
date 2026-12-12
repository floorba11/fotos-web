import { describe, expect, it } from "vitest";
import { fileName } from "../src/lib/download";

const ID = "00000000-0000-4000-8000-000000000001";
const res = (disposition?: string) => new Response(null, { headers: disposition ? { "content-disposition": disposition } : {} });

describe("fileName", () => {
  it("nimmt den Dateinamen von Immich", () => {
    expect(fileName(res('attachment; filename="DSC_1234.JPG"'), ID)).toBe("DSC_1234.JPG");
  });

  it("dekodiert filename* und ersetzt Sonderzeichen", () => {
    expect(fileName(res("attachment; filename*=UTF-8''URE%20D1%20%2F%20Cup.jpg"), ID)).toBe("URE D1 _ Cup.jpg");
  });

  it("stürzt bei einem einzelnen %-Zeichen nicht ab", () => {
    expect(fileName(res('attachment; filename="100%.jpg"'), ID)).toBe("100_.jpg");
  });

  it("hat einen Ersatznamen, wenn Immich keinen schickt", () => {
    expect(fileName(res(), ID)).toBe("foto-00000000.jpg");
  });
});
