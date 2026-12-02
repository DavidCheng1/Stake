# Tilt Temple

Slot-Prototyp mit Kipp-Mechanik, Ankern, Bonus-Kauf, Big Win und Kraken-Maskottchen. Das Ergebnis ist eine einzelne HTML-Datei: `dist/index.html`. Du kannst sie direkt im Browser öffnen.

## Mit Claude Code weiterarbeiten

1. Den Ordner entpacken und im Terminal hineinwechseln: `cd tilt-temple`
2. Einmalig einrichten:
   ```bash
   npm install
   pip install playwright && python -m playwright install chromium
   ```
3. `claude` starten. Claude Code liest `CLAUDE.md` automatisch und kennt damit Aufbau, Befehle, Mathematik und Stilregeln.
4. Beispiele für Aufträge:
   - „Bau ‚Der Gott blinzelt‘ aus dem Backlog ein.“
   - „Ich habe neue Symbole in assets/symbols gelegt – bau neu und zeig mir die Screenshots.“
   - „Mach den Rahmen über assets/board/frame.png austauschbar.“

## Befehle

| | |
|---|---|
| `npm run build` | baut `dist/index.html` |
| `npm test` | spielt das Spiel headless durch, Screenshots in `tools/test/out/` |
| `npm run rtp` | simuliert die Auszahlungsquote (Ziel ≈ 96 %) |

## Eigene Bilder

Siehe `assets/README.md` (Dateinamen) und `docs/GEMINI_PROMPTS.md` (fertige Prompts, sechs Themen-Settings).
