// Fotos fürs Instagram-Format: das ganze Foto (nichts abgeschnitten) auf einer unscharfen, abgedunkelten
// Vergrösserung desselben Fotos, dazu ein kleiner floorba11-Credit.

import sharp from "sharp";
import { APERTURE } from "./aperture";

export type InstaFormat = "post" | "story";

export const INSTA_SIZES: Record<InstaFormat, { width: number; height: number }> = {
  post: { width: 1080, height: 1350 }, // Beitrag 4:5
  story: { width: 1080, height: 1920 }, // Story 9:16
};

export const isInstaFormat = (s: string | null): s is InstaFormat => s === "post" || s === "story";

export type Box = { left: number; top: number; width: number; height: number };

/** Foto (w × h) ganz in den Rahmen (W × H) einpassen, mittig */
export function fitInside(w: number, h: number, W: number, H: number): Box {
  const scale = Math.min(W / w, H / h);
  const width = Math.min(W, Math.round(w * scale));
  const height = Math.min(H, Math.round(h * scale));
  return { left: Math.round((W - width) / 2), top: Math.round((H - height) / 2), width, height };
}

/** Credit unten rechts; bei der Story höher, weil Instagram unten die Antwortzeile darüberlegt */
function creditSvg(W: number, H: number, format: InstaFormat, text: string): Buffer {
  const size = 30;
  const pillW = Math.round(text.length * size * 0.62 + size + 54);
  const pillH = size + 26;
  const x = W - pillW - 36;
  const y = H - pillH - (format === "story" ? 300 : 36);
  const esc = text.replace(/[<>&"]/g, (c) => `&#${c.charCodeAt(0)};`);
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
      <rect x="${x}" y="${y}" width="${pillW}" height="${pillH}" rx="${pillH / 2}" fill="#000" fill-opacity="0.38"/>
      <g transform="translate(${x + 16} ${y + 13}) scale(${size / 32})" fill="none" stroke="#fff" stroke-linecap="round">
        <circle cx="16" cy="16" r="13" stroke-width="2.4"/>
        <path d="${APERTURE}" stroke-width="2.2"/>
      </g>
      <text x="${x + size + 26}" y="${y + pillH / 2}" dominant-baseline="central" font-family="DejaVu Sans, Arial, sans-serif"
        font-size="${size}" font-weight="bold" fill="#fff">${esc}</text>
    </svg>`,
  );
}

/** JPEG im gewünschten Format aus einem beliebigen Bild (EXIF-Drehung wird berücksichtigt) */
export async function renderInsta(input: Buffer, format: InstaFormat, credit = "floorba11"): Promise<Buffer> {
  const { width: W, height: H } = INSTA_SIZES[format];
  // zuerst auf handliche Grösse: spart Speicher (der Container hat nur 256 MB) und Zeit
  const base = await sharp(input).rotate().resize(2 * W, 2 * W, { fit: "inside", withoutEnlargement: true }).toBuffer({ resolveWithObject: true });
  const box = fitInside(base.info.width, base.info.height, W, H);
  const [bg, fg] = await Promise.all([
    sharp(base.data).resize(W, H, { fit: "cover" }).blur(40).modulate({ brightness: 0.55 }).toBuffer(),
    sharp(base.data).resize(box.width, box.height, { fit: "fill" }).toBuffer(),
  ]);
  return sharp(bg)
    .composite([
      { input: fg, left: box.left, top: box.top },
      { input: creditSvg(W, H, format, credit), left: 0, top: 0 },
    ])
    .jpeg({ quality: 90, mozjpeg: true })
    .toBuffer();
}
