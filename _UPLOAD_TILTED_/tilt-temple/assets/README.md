# assets/ – eigene Bilder einsetzen

Alles hier ist optional. Fehlt eine Datei, nutzt das Spiel die eingebaute SVG-Grafik. Formate: `.png`, `.webp`, `.jpg`. Ist `sharp` installiert (`npm install`), verkleinert und komprimiert der Build die Bilder automatisch.

| Datei | Wofür | Empfohlen |
|---|---|---|
| `symbols/mask.png` | Hoch 1 – Meereskönig-Maske | 512×512, transparent |
| `symbols/kraken.png` | Hoch 2 – Kraken | 512×512, transparent |
| `symbols/horse.png` | Mittel 1 – Jade-Seepferd | 512×512, transparent |
| `symbols/shell.png` | Mittel 2 – Nautilus | 512×512, transparent |
| `symbols/pearl.png` | Niedrig 1 – Perlmuschel | 512×512, transparent |
| `symbols/coral.png` | Niedrig 2 – Rote Koralle | 512×512, transparent |
| `symbols/star.png` | Niedrig 3 – Seestern | 512×512, transparent |
| `symbols/glass.png` | Niedrig 4 – Meerglas | 512×512, transparent |
| `symbols/tide.png` | Scatter – Gezeitenstein | 512×512, transparent |
| `symbols/anchor.png` | Feature – Anker (Freispiele, Kaufen-Knopf) | 512×512, transparent |
| `background/desktop.jpg` | Hintergrund Laptop (ersetzt die gezeichnete Szene) | 1920×1080, Mitte ruhig |
| `background/mobile.jpg` | Hintergrund Handy | 1080×1920, Mitte ruhig |
| `board/cell.png` | Kachel hinter jedem Symbol im Raster | 256–512 px, quadratisch |

Die Dateinamen sind die festen Rollen im Spiel. Bei einem anderen Thema heißt die Datei trotzdem z. B. `mask.png`, auch wenn darauf ein Jaguar zu sehen ist.

## Generierte Bilder freistellen

Gemini liefert keine echte Transparenz. Lass die Bilder deshalb auf **flachem Magenta `#FF00FF`** erzeugen und so freistellen:

```bash
python tools/assets/cutout.py rohbilder/mask.png rohbilder/kraken.png --out assets/symbols
python tools/assets/cutout.py rohbilder/rahmen.png --out assets/board --no-square
npm run build
```
