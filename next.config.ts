import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // Die Galerie zeigt Gesichter und Namen von Personen: Suchmaschinen sollen weder Seiten noch Bilder noch
          // Downloads aufnehmen (gilt für alle Pfade, auch /img, /face, /zip und public/)
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive, nosnippet, noimageindex" },
          // Fremde Seiten erfahren beim Klick auf einen Link (z.B. Instagram) nicht, von welcher Adresse er kam
          { key: "Referrer-Policy", value: "same-origin" },
          // Die Seite darf nicht in fremde Seiten eingebettet werden (Schutz vor untergeschobenen Klicks)
          { key: "X-Frame-Options", value: "DENY" },
          // Der Browser soll den Dateityp nicht erraten, sondern dem Server glauben
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
    ];
  },
};

export default nextConfig;
