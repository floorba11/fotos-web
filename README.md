# fotos-web – Foto-Website für die Spieler

Eigene Website mit eigenem Design (Next.js) für die Spieltagsfotos. Sie zeigt alle Spiele als Alben und alle Spielerinnen
und Spieler mit ihren Fotos aus allen Spielen. Die Fotos selbst verwaltet [Immich](https://immich.app) (Projekt
`fotos-server`); diese Website liest Alben und Personen per Immich-API und liefert die Bilder durch.

```
Besucher → Caddy (Portal, ~/unihockey) → fotos_web:3000 → Immich-API (immich-server:2283)
```

- **Spiele** (`/`): Alben nach Saison gruppiert, mit Suche nach Namen, Teams und Spielen. Album = Ordner auf der Storage Box (macht `album-sync`).
- **Album** (`/album/<id>`): Fotoraster, Grossansicht (Pfeiltasten, Wischen), Original- und ZIP-Download.
  Deine Immich-Favoriten (Herz) stehen oben als **Highlights**. Alben, die seit dem letzten Besuch dazugekommen sind,
  tragen auf der Startseite ein **«Neu»** (nur im Browser gemerkt, kein Cookie).
- **Grossansicht**: Original herunterladen und **Melden** (Mail an `CONTACT_EMAIL`
  mit dem Link zum Foto). `?foto=<id>` in der Adresse öffnet ein Foto direkt.
- **Fotos auswählen**: in jeder Galerie Fotos antippen und nur diese als ZIP laden (`POST /zip/auswahl`, höchstens 500).
- **Best of** (`/best-of`): alle Favoriten aus Spielalben, nach Saison. Link im Titelbild der Startseite.
- **Spieler** (`/spieler`, `/spieler/<id>`): benannte Personen aus Immich, alle Fotos der Person (neueste zuerst), ZIP-Download.
  Als Bild dient das Kaderporträt der Vereinsseite, sonst das Gesicht aus dem neusten Foto der Person. Filter nach
  Saison und Spiel. **Zusammen auf dem Foto** (`?mit=<id>`): nur Fotos, auf denen beide erkannt sind, auch als ZIP.
- **Weitere Fotos** (`/weitere`, `/weitere/<id>`): Fotos ohne Unihockey-Bezug (z.B. Natur) im Hauptordner `weitere` auf der
  Storage Box, z.B. `weitere/Natur/Aletsch` → Gruppe „Natur", Album „Aletsch". Mit Download, aber nicht bei den Spielen und
  nicht auf Spielerseiten.
- Der API-Schlüssel bleibt auf dem Server. Der Browser spricht nur mit dieser Website, nie direkt mit Immich.

## Statistik und Admin-Bereich (nur für dich)

Unter `/statistik` (Passwort `STATS_PASSWORD` in `.env`; der Browser fragt nach Benutzername (egal) und Passwort; ohne
Passwort gibt es die Seiten nicht). Oben fünf Reiter:

- **Statistik**: Aufrufe, ZIP- und Einzelfoto-Downloads pro Album, Verlauf pro Woche, meistgeladene Fotos, Aufrufe der
  Athletenseiten, Kameras/Objektive/Orte. Nur Zahlen, keine Personendaten (`/data/stats.json`).
- **Alben**: pro Album Titel, Resultat („Endstand 5:4 n.V."), Ort, Wettbewerb-Badge, Heimrunde, Zusatz-Badge (z.B. DERBY)
  und ein Link (z.B. Matchbericht) ändern; Titelbild wählen; Album oder einzelne Fotos ausblenden (verschwinden überall,
  auch aus ZIPs; in Immich bleibt alles unverändert). Gilt sofort, ohne Deploy.
- **Startseite**: Hinweis-Banner (z.B. „Fotos vom Cupspiel folgen am Sonntag") und ein festes Titelbild statt Zufall.
- **Aufräumen**: Spiele ohne Resultat (direkt eintragen), Gesichter ohne Namen und Fotos ohne sicheres Aufnahmedatum, mit
  Links zu Immich.
- **Werkzeuge**: „Neu laden" (neue Alben/Fotos sofort statt nach 2 Minuten), ausgeblendete Fotos wieder einblenden,
  Sicherung der Einstellungen herunterladen und wieder einspielen.

Die Einstellungen liegen in `/data/admin.json` im selben Docker-Volume wie die Statistik und bleiben bei Updates erhalten.

## Datenschutz (bitte lesen)

Die Website ist **öffentlich**, ohne Anmeldung. Wer die Adresse kennt, sieht alle Alben und alle Spielerseiten samt Gesichtern.

- Suchmaschinen sollen nichts aufnehmen (`X-Robots-Tag` und `<meta robots>` mit `noindex`). `robots.txt` erlaubt das
  Abrufen absichtlich, sonst sieht Google das `noindex` nie. Seriöse Suchmaschinen halten sich daran, es ist aber kein Zugriffsschutz.
- **Einwilligung** der Spieler einholen, bei Minderjährigen der Eltern. Gesichtserkennung verarbeitet biometrische Daten.
- Wer nicht erscheinen soll: in Immich die Person **ausblenden** (verschwindet aus `/spieler`) und die Fotos aus dem Album
  nehmen.
- **Private Aufträge** (nicht für die Website): Ordner mit `_` beginnen lassen, z.B. `_Privat/Hochzeit_Muster` auf der
  Storage Box. `album-sync` macht daraus das Album „_Privat – Hochzeit_Muster", und Alben, deren Name mit `_` beginnt,
  zeigt die Website nie. Auf Spielerseiten, in Spieler-ZIPs, als Gesichtsbild und unter `/img/…` erscheinen nur Fotos
  aus sichtbaren Alben; Fotos aus `_`-Alben oder ohne Album bleiben verborgen, auch wenn Immich darauf eine Spielerin
  erkennt. An Kunden gibst du solche Alben direkt in Immich weiter (*Teilen → Link erstellen*, mit Passwort/Ablaufdatum).
  Achtung: Die Gesichtserkennung von Immich läuft auch über diese Fotos.
- `CONTACT_EMAIL` setzen, dann steht im Fuss eine Adresse für „Foto soll weg" und auf `/ueber-mich` die Kontaktadresse.
- Falls die Seite doch geschützt sein soll (Passwort oder Link pro Spieler), ist das ein späterer Ausbau.

## Einrichten

Voraussetzung: Portal (`~/unihockey`) und Immich (`~/fotos`) laufen auf dem Server, Immich hat schon Alben.

1. **Immich-Schlüssel** für die Website: Immich → *Kontoeinstellungen → API-Schlüssel → Neuer Schlüssel*, **nur** die
   Berechtigungen `album.read`, `asset.read`, `asset.view`, `asset.download`, `person.read`. Nicht denselben Schlüssel wie
   für `album-sync` verwenden.
2. **Immich auf eine eigene Adresse legen**, damit diese Website die bekannte Adresse bekommt: DNS-A-Eintrag
   `immich.<domain>` auf den Server („DNS only"), in `~/fotos/.env` `IMMICH_DOMAIN=immich.<domain>` eintragen (bisher
   `FOTOS_DOMAIN`), dann in `~/fotos`: Dateien aus dem Repo `fotos-server` holen und `bash deploy.sh`.
3. In diesem Repo die Secrets `VM_HOST`, `VM_USER`, `VM_SSH_KEY` setzen (dieselben wie beim Portal).
4. Erster Deploy: *Actions → Deploy → Run workflow*. Er kopiert die Dateien nach `~/fotos-web`.
5. **DNS**: A-Eintrag der Website-Adresse (z.B. `fotos.<domain>`) auf den Server, bei Cloudflare **Proxied** (orange
   Wolke). So zählt Cloudflare die Besuche (*Analytics → Add filter → Host*). Die Website nimmt keine Uploads an, die
   100-MB-Grenze von Cloudflare spielt also keine Rolle. Nur `immich.<domain>` bleibt „DNS only".
6. Auf dem Server `.env` anlegen und starten:
   ```bash
   cd ~/fotos-web
   cp env.example .env && nano .env     # DOMAIN, IMMICH_API_KEY, CONTACT_EMAIL
   docker compose pull && bash deploy.sh
   ```
   `deploy.sh` startet die Website und trägt die Domain beim Caddy des Portals ein (Zertifikat automatisch).
7. Danach genügt ein Push auf `main`: Tests laufen, das Image wird gebaut und auf dem Server gestartet. Bei Pull Requests
   laufen dieselben Tests schon vorher (*Prüfen*), deployt wird dabei nichts.

## Entwickeln

```bash
npm install
IMMICH_URL=https://immich.<domain> IMMICH_API_KEY=… npm run dev
npm run lint && npm run typecheck && npm test
```

| Datei | Zweck |
|---|---|
| `src/lib/immich.ts` | Immich-API (Alben, Fotos, Personen), kleiner Zwischenspeicher (2 Min.) |
| `src/lib/admin.ts`, `src/lib/albumInfo.ts` | Einstellungen aus dem Admin-Bereich (`/data/admin.json`) und wie sie Titel, Badges und Resultat ändern |
| `src/lib/stats.ts` | Zähler für die Statistik (`/data/stats.json`) |
| `src/app/statistik/…`, `src/proxy.ts` | Statistik und Admin-Bereich, Passwortschutz |
| `src/lib/format.ts` | Albumnamen („Saison – Spiel") → Saison/Titel, Datum, Gruppierung |
| `src/lib/portraits.ts` | Kaderporträts: Ordner `_Portraits` auf der Storage Box (`Vorname Nachname.jpg`), Startbestand `public/portraits`; Zuordnung über den Namen in Immich |
| `src/lib/face.ts` | Gesichtsbild aus dem neusten Foto für alle ohne Kaderporträt |
| `src/lib/limit.ts` | höchstens 3 gleichzeitige ZIP-Downloads |
| `src/app/img/…`, `src/app/face/…`, `src/app/zip/…` | Bilder, Gesichter und ZIP-Archive aus Immich durchreichen |
| `src/app/globals.css` | das gesamte Design |

Hinweise zur Immich-Schnittstelle (v3.3.5): Die Fotosuche nutzt `POST /search/metadata` mit `albumIds`, `personIds` und `page`.
Diese Felder sind seit Immich v3.2 als „deprecated" markiert, funktionieren aber noch. Fällt das in einer späteren Version weg,
muss `searchPhotos` in `src/lib/immich.ts` auf den neuen `filter` umgestellt werden. Videos werden nicht angezeigt.

Alben und Personen werden 2 Minuten zwischengespeichert; neue Alben erscheinen also kurz nach dem nächsten `album-sync`-Lauf.
