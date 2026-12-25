// Texte und Bilder der Seite «Über mich» (/ueber-mich). Die Mailadresse kommt aus CONTACT_EMAIL (.env auf dem Server): dieses Repo ist öffentlich.
// Bilder: Datei nach public/ueber-mich/ legen und hier als Pfad eintragen, z.B. "/ueber-mich/luc.jpg".

type Offer = { title: string; text: string; /** Beispielfoto (Querformat 3:2); ohne Bild zeigt die Karte nur Text */ image?: string };

export const about: { photo: string | null; intro: string[]; offers: Offer[] } = {
  /** Foto von Luc (Hochformat 4:5); null = Platzhalter */
  photo: null,
  intro: [
    "Ich bin Unihockeyspieler und leidenschaftlicher Fotograf.",
    "Auf dieser Seite findest du meine Spielfotos, vor allem von UH Regio Entlebuch. Du kannst sie nach Spiel oder nach Person durchsuchen und gratis in voller Auflösung herunterladen.",
  ],
  offers: [
    { title: "Spielerporträts", text: "Porträts von einzelnen Spielerinnen und Spielern, zum Beispiel für die Kaderseite, einen Matchflyer oder Social Media." },
    { title: "Mannschaftsbilder", text: "Das Bild mit dem ganzen Team, zum Beispiel für die Website, ein Poster oder die Sponsoren." },
  ],
};

/** Mail an Luc mit den Angaben, die für eine Anfrage nützlich sind, als Vorlage im Text */
export function inquiryMailto(contact: string): string {
  const body = ["Hoi Luc", "", "Worum es geht (Spielerporträts, Mannschaftsbild):", "Verein und Team:", "Wunschdatum:", "Ort:", "Anzahl Personen:", "", ""].join("\n");
  return `mailto:${contact}?subject=${encodeURIComponent("Anfrage Fotos")}&body=${encodeURIComponent(body)}`;
}
