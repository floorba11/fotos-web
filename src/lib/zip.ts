import { createLimiter, guardStream } from "./limit";
import { immich, isUuid } from "./immich";
import { fileSlug, MAX_SELECTION } from "./photoLinks";

// Ein ZIP-Download belastet den kleinen Server; mehr als ein paar gleichzeitige lehnen wir höflich ab.
// Gilt für alle ZIPs zusammen (ganzes Album, Athlet, Auswahl).
const limiter = createLimiter(3);

/**
 * Lässt Immich ein ZIP der Fotos packen und reicht es als Download durch.
 * onStart läuft erst, wenn der Download wirklich beginnt (z.B. zum Zählen).
 */
export async function zipResponse(assetIds: string[], name: string, onStart?: () => void): Promise<Response> {
  if (!assetIds.length) return new Response("Keine Fotos", { status: 404 });
  const release = limiter.acquire();
  if (!release) {
    return new Response("Gerade laden viele Leute herunter, bitte in einer Minute noch einmal versuchen.", {
      status: 503,
      headers: { "Retry-After": "60" },
    });
  }

  try {
    // Eine einzige Archivdatei verlangen (Grenze 100 GB)
    const info = await immich("/download/info", {
      method: "POST",
      body: JSON.stringify({ assetIds, archiveSize: 100 * 1024 ** 3 }),
    });
    if (!info.ok) throw new Error(`download/info ${info.status}`);
    const archive = ((await info.json()) as { archives: { assetIds: string[] }[] }).archives[0];
    const upstream = await immich("/download/archive", {
      method: "POST",
      body: JSON.stringify({ assetIds: archive.assetIds }),
      headers: { Accept: "*/*" },
    });
    if (!upstream.ok || !upstream.body) throw new Error(`download/archive ${upstream.status}`);
    onStart?.();

    return new Response(guardStream(upstream.body, release), {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${fileSlug(name)}.zip"`,
        "Cache-Control": "no-store",
      },
    });
  } catch {
    release();
    return new Response("Download nicht möglich", { status: 502 });
  }
}

/** "id1,id2,…" aus dem Auswahl-Formular → eindeutige, gültige IDs; null bei Unsinn oder zu vielen */
export function parseSelection(raw: string): string[] | null {
  const ids = [...new Set(raw.split(",").map((s) => s.trim()).filter(Boolean))];
  if (!ids.length || ids.length > MAX_SELECTION || !ids.every(isUuid)) return null;
  return ids;
}
