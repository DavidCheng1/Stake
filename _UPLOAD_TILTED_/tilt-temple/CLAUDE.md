# Tilt Temple – Projektnotizen für Claude Code

Browser-Slot-Prototyp („Stake-Stil“) mit Kipp-Mechanik. Die Ausgabe ist **eine einzige, selbstständige HTML-Datei** (`dist/index.html`). Alles ist inline: CSS, JS, SVG-Grafiken und optionale Rasterbilder als `data:`-URIs. Der Code wird mit Spielgeld gespielt und ist kein Echtgeld-Produkt.

Sprache der Oberfläche: **Deutsch**. Der Nutzer schreibt Deutsch, deshalb bitte auch Deutsch antworten.

## Befehle

```bash
npm install                    # einmalig; installiert sharp (verkleinert Bilder aus assets/ beim Build)
npm run build                  # = node tools/build.js  -> dist/index.html
npm test                       # = python tools/test/smoke.py (Playwright; Screenshots in tools/test/out/)
npm run rtp                    # = node tools/sim/rtp.js  -> Auszahlungsquote per Simulation
```
Für den Test brauchst du einmalig `pip install playwright && python -m playwright install chromium`.

**Nach jeder Änderung:** `npm run build` ausführen, dann `npm test`. Bei optischen Änderungen die Screenshots in `tools/test/out/` ansehen. `dist/index.html` niemals von Hand bearbeiten, sie wird bei jedem Build überschrieben.

## Dateien

| Pfad | Inhalt |
|---|---|
| `src/index.html` | Markup-Gerüst. Platzhalter: `/*STYLES*/`, `/*GAME*/`, `<!--ART-->` (Symbol-Sprite), `<!--KRAKEN-->` (Maskottchen-Markup) |
| `src/styles.css` | Alle Styles. Desktop = 16:9-Bühne in `cqw`-Einheiten (`--u`), Handy = `@container (max-width:700px)` mit gestapeltem Layout |
| `src/game.js` | Die gesamte Spiellogik, in einem `{ … }`-Block. Platzhalter: `/*ASSETS*/{}` und `/*KRAKEN_JS*/` |
| `src/art/symbols.js` | SVG-Sprite aller Symbole (`<symbol id="s-mask">` usw.) und gemeinsame Verläufe (`gGold`, `gVortex` …). Im Format `const INK=…; const ART=\`<svg>…\`` |
| `src/kraken/` | Maskottchen: `kraken.js` (Controller `KR`), `kraken_markup.html` (Gesicht als SVG), `kraken_data.json` (Tentakel-Kontrollpunkte). Die beiden letzten erzeugt `tools/kraken/snippet.py` |
| `assets/` | Optionale Rasterbilder (z. B. von Gemini), siehe `assets/README.md` |
| `tools/build.js` | Baut alles zu `dist/index.html` zusammen und bettet `assets/` als WebP ein |
| `tools/sim/rtp.js` | Mathe-Simulation (aktuelles Modell inkl. Anker). `rtp-base-legacy.js` = altes Modell ohne Anker, nur als Referenz |
| `tools/test/smoke.py` | Headless-Test: Kaskade, Super-Bonus-Kauf, Big Win, Handy-Layout |
| `tools/assets/cutout.py` | Stellt generierte Bilder frei (flacher Magenta-Hintergrund), schneidet zu und skaliert |
| `tools/kraken/` | Prozedurale Kraken-Zeichnung (`gen.py`), PNG-Teile rendern (`render.py`), Ebenen-PSD schreiben (`psd.py`), Export ins Spiel (`snippet.py`) |
| `art/kraken/` | Fertiger Kraken: Poster, SVG, PSD, Einzelteile (für Rigby2D) |
| `docs/GEMINI_PROMPTS.md` | Prompts für Bildgenerierung + weitere Themen-Settings |

## Spielmechanik (Ist-Zustand)

- 7×7-Raster. Eine Gruppe ab 5 gleichen, orthogonal verbundenen Symbolen gewinnt.
- **Kaskade:** Gewinner zerplatzen → die Platte kippt 90° im Uhrzeigersinn (`reorder()`: `N[r][c] = M[n-1-c][r]`) → Schwerkraft nach unten → oben wird aufgefüllt. Jedes Kippen gibt **+1 Multiplikator**. Im Hauptspiel startet jeder Spin wieder bei ×1.
- **Scatter „Gezeitenstein“** (`TIDE`): 3/4/5+ geben 10/12/15 Freispiele. Bei 2 liegenden Steinen läuft die Spannungs-Sequenz in `dropIn()` (Zeitlupe, Drone, flackernde Augen).
- **Freispiele:**
  - Der Multiplikator bleibt erhalten, und jeder Spin beginnt mit einem Gratis-Kippen.
  - Jede volle Umdrehung (4 Kipps) gibt +1 Freispiel und +1 auf alle Anker.
  - 3 Scatter geben +5 Freispiele.
- **Anker der Tiefe** (`ANCH`, Liste `anchors`):
  - Im ersten Freispiel kommt ein Anker garantiert, danach mit `A_P` = 15 % pro Spin, maximal `A_MAX` = 4. Ein Anker startet bei `A_START` = ×2.
  - Anker drehen sich **nicht** mit. Sie liegen in einer eigenen Ebene über der Platte (`.anchors`/`.agrid`).
  - Was beim Kippen auf eine Anker-Zelle gedreht wird, zerschellt. Die Schwerkraft fließt um Anker herum.
  - Eine Gruppe, die einen Anker berührt, wird mit `Multiplikator × Summe der berührten Ankerwerte` bezahlt.
- **Bonus-Kauf:** `BUY_N` = 178× (normal), `BUY_S` = 250× (Super: 2 Anker, Start ×3).
- **Big Win:** Ab 20× zählt der Betrag hoch, Stufen in `TIERS` (20/50/150/500×). Maximalgewinn `CAP` = 10.000× Einsatz.
- Test-Knöpfe unter der Bühne: erzwungene Kaskade, erzwungener Bonus, Big-Win-Vorschau.

## Mathematik – wichtig beim Ändern

Ziel-RTP ist **≈ 96 %**. Aktuell laut Simulation:
- Basisspiel ≈ 62 %, Bonus ≈ 34 %, Trefferquote ≈ 25 %.
- Freispiele etwa 1 in 540 Spins, im Schnitt ≈ 180×.

Die Simulation ist volatil: Für ±0,5 % braucht es 10 Mio.+ Spins, also mehrere Läufe parallel.

**Jede Änderung an `WEIGHT`, `PAYS`, `A_P`, `A_MAX`, `A_START`, Freispiel-Anzahlen, Multiplikator-Regeln oder Kaufpreisen muss in `tools/sim/rtp.js` gespiegelt und neu simuliert werden.** Dort sind die Gewinne = `PAYS` in `game.js` ÷ 3 (`SCALE`). Kaufpreise = durchschnittlicher Bonuswert ÷ 0,96 (`BONUS_ONLY=1 BUY=1 [SUPER=1]`).

## Grafik- und Code-Konventionen

- **Stil:** Comic mit dicker Kontur. Tinte `#071820`, Kontur ≈ 3 Einheiten pro 100. Flache Farben mit einem harten Schattenton und einem Lichtton. Verläufe aus dem Sprite wiederverwenden.
- **Farben:** Abyss `#021821`, Aqua `#46e6d2`, Gold `#f2c04a`, Rand `#c99a3e`, Koralle `#ff5a6e`.
- **Schriften:** Cinzel Decorative (Titel/Banner), Cinzel (Überschriften), Barlow Condensed (Zahlen/UI). Alle über Google Fonts.
- **Performance** ist dem Nutzer wichtig (ein früheres Spiel hat geruckelt):
  - Nur `transform`/`opacity` animieren, keine animierten Filter oder Blend-Modes.
  - Partikel auf Canvas (`#fx`, `#amb`); der Kraken rendert mit etwa 30 fps und pausiert unsichtbar.
  - `prefers-reduced-motion` respektieren (`RM`, `D()`).
- **Zeiten:** `D(ms)` statt fester Zeiten verwenden, damit Turbo (×0,5) und reduzierte Bewegung funktionieren.
- **Sound:** komplett synthetisch über Web Audio (`SND`), keine Audiodateien. Die Lautstärke ist relativ klein gehalten.
- **Maskottchen:** Über `KR.mood("idle"|"spin"|"tense"|"party")`, `KR.react("win"|"tilt"|"meh"|"flinch")` und `KR.setFS(bool)` steuern.
- **Veröffentlichung als Claude-Artifact:** nur Inline-Inhalte. Bilder ausschließlich als `data:`-URI, Schriften nur von fonts.googleapis.com, keine externen Skripte.

## Rasterbilder (Gemini usw.)

Bilder in `assets/` legen (Dateinamen siehe `assets/README.md`) und `npm run build` ausführen. Der Build verkleinert sie zu WebP und bettet sie ein. `applyAssets()` in `game.js` tauscht dann die SVG-Symbole, den Hintergrund (`.bgimg` statt `.scene`) und die Zellen-Kachel aus. Fehlt ein Bild, bleibt die SVG-Grafik.

Noch **nicht** über `assets/` austauschbar sind Rahmen, Statue/Schrein, Säulen, Logo, Spin-Knopf und Steintafel. Das ist ein guter nächster Schritt: Muster wie bei `board_cell` (CSS-Variable + Klasse an `#stage`).

## Ideen-Backlog (vom Nutzer gutgeheißen oder vorgeschlagen)

- **„Der Gott blinzelt“:** Im Hauptspiel öffnet die Statue selten die Augen und wirft für einen Spin einen Anker.
- **Anker verschmelzen**, wenn zwei nebeneinander liegen.
- **Leviathan-Finale** bei 4 Ankern.
- Spielhistorie, Ladebildschirm mit einkippendem Logo, gelegentlich ein Rochen-Schatten.
- **Weitere Themen-Settings** (siehe `docs/GEMINI_PROMPTS.md`). Die Symbol-IDs (`IDS`) sind Rollen (2× hoch, 2× mittel, 4× niedrig, Scatter, Feature). Für ein neues Thema `NAMES`, `COL`, Bilder und Texte tauschen, die Mathematik bleibt gleich.
