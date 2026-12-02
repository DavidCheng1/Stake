# Gemini-Prompts für Tilt Temple

So funktioniert es: Jeder Prompt besteht aus drei Bausteinen, die du hintereinander einfügst:

1. den **Stil-Block** (immer gleich),
2. den **Setting-Block** (je Thema einer),
3. den **Asset-Auftrag** (was genau gezeichnet werden soll).

Die Prompts sind auf Englisch, weil Bildmodelle damit zuverlässiger arbeiten.

## Tipps für gleichbleibende Qualität

- **Erst einen Stil-Anker erzeugen.** Lass als Erstes das wertvollste Symbol (z. B. die Maske) 3–4-mal generieren und wähle das beste. Häng dieses Bild danach **bei jedem weiteren Auftrag als Referenz an** und schreib dazu: *"Match the exact art style, outline thickness, shading and lighting of the attached reference image."*
- **Ein Bild pro Asset.** Ganze Symbol-Sheets werden oft ungleichmäßig.
- **Magenta-Hintergrund (`#FF00FF`) für alles, was freigestellt wird.** Danach `tools/assets/cutout.py` nutzen. Die dicke Kontur sorgt dafür, dass Magenta im Motiv selbst nicht mit entfernt wird.
- **Lesbarkeit prüfen:** Verkleinere jedes Symbol auf 64 px. Es muss dann noch eindeutig erkennbar sein und sich in Form und Farbe von allen anderen unterscheiden.
- **Kein Text in Bildern.** Bildmodelle verschreiben sich oft. Schrift macht das Spiel im Code.
- **Wenn etwas nicht passt, gezielt nachbessern** statt neu zu würfeln, z. B. *"Same image, but make the outline thicker and remove the background shadow."*

---

## 1 · Stil-Block (immer zuerst einfügen)

```
ART STYLE: premium online slot game art in a bold cartoon comic style. Thick, clean, even dark outlines
(very dark navy #071820, about 3–4% of the object's width) around every shape and inner detail.
Flat, vibrant colours with exactly one hard-edged cel-shadow tone and one highlight tone per material,
plus small crisp white specular glints. Lighting from the top left. Chunky, slightly exaggerated,
friendly proportions with clear silhouettes that stay readable at 64 px. Polished vector-like finish:
no painterly brush texture, no noise, no photorealism, no 3D render look, no blur, no lens effects.
No text, no letters, no numbers, no watermark, no signature, no frame or border around the image.
```

## 2 · Setting-Blöcke

### A – Versunkener Ozean-Tempel (aktuelles Spiel)
```
SETTING: a sunken ocean temple on the sea floor – weathered teal stone, gold trim and relics,
coral, kelp, bubbles and soft god rays from above. Palette: abyss teal-black #021821, sea teal,
aqua glow #46e6d2, temple gold #f2c04a, coral red #ff5a6e as accent, purple for the kraken.
```
Symbole (Rolle → Motiv):

| Datei | Motiv |
|---|---|
| mask | golden sea-king mask with a trident crown, teal beard, glowing aqua eyes – the richest, most valuable piece |
| kraken | purple kraken head with big yellow slit eyes and curling tentacles |
| horse | jade-green seahorse with gold fins |
| shell | orange-cream nautilus shell with a closed spiral |
| pearl | pink clam shell open with a big white pearl |
| coral | branching red coral |
| star | orange starfish |
| glass | cyan sea-glass crystal |
| tide | **scatter:** round golden compass disk with a swirling turquoise whirlpool in the centre and two curved rotation arrows, glowing |
| anchor | **feature:** golden ship anchor on a round dark-teal stone seal with a gold rim |

### B – Vulkan-Schmiede
```
SETTING: an ancient forge temple inside a volcano – black obsidian, glowing orange magma cracks,
bronze and brass, embers and sparks drifting up. Palette: obsidian #120d10, magma orange #ff6a1a,
ember yellow #ffc83a, bronze #b8742c, smoky purple shadows.
```
| Datei | Motiv |
|---|---|
| mask | fire-golem mask of cracked obsidian with glowing magma eyes |
| kraken | fiery phoenix head |
| horse | dragon egg with lava cracks |
| shell | bronze forge hammer |
| pearl | ruby gem |
| coral | amber gem |
| star | obsidian gem |
| glass | fire-opal gem |
| tide | **scatter:** round magma rune stone with a spiralling fire vortex and two rotation arrows |
| anchor | **feature:** glowing bronze anvil |

### C – Dschungel-Ruine
```
SETTING: an overgrown jungle step-pyramid ruin – mossy grey-green stone, carved glyphs, jade and gold,
hanging vines, warm sunbeams through the canopy, butterflies. Palette: jungle green #1f5b3a, jade #3fd08a,
sun gold #f5c542, terracotta #c9643b, deep shadow #0d2418.
```
| Datei | Motiv |
|---|---|
| mask | jaguar-warrior mask of jade and gold |
| kraken | quetzal bird with long green tail feathers |
| horse | golden poison-dart frog |
| shell | feathered serpent head |
| pearl | carved red glyph stone |
| coral | carved blue glyph stone |
| star | carved green glyph stone |
| glass | carved yellow glyph stone |
| tide | **scatter:** golden sun-calendar disk with a turning centre and two rotation arrows |
| anchor | **feature:** small carved stone totem pillar |

### D – Eis-Zitadelle
```
SETTING: a frozen citadel temple in a glacier – translucent ice, frosted white stone, silver,
aurora lights in the sky, drifting snow. Palette: ice blue #8fe3ff, deep glacier #0b2a4a,
aurora green #6dffb5, aurora violet #b28cff, silver #d9e6f2.
```
| Datei | Motiv |
|---|---|
| mask | frost-king helmet of ice with silver horns |
| kraken | white frost wolf head |
| horse | snowy owl |
| shell | woolly mammoth tusk carved with runes |
| pearl | blue ice rune crystal |
| coral | violet ice rune crystal |
| star | green ice rune crystal |
| glass | white snowflake medallion |
| tide | **scatter:** round aurora compass with a swirling green-violet vortex and two rotation arrows |
| anchor | **feature:** frozen ice pillar |

### E – Wüsten-Pyramide
```
SETTING: a golden desert pyramid tomb – sandstone, hieroglyph walls, lapis lazuli and gold,
torch light, drifting sand. Palette: sand #e8c27a, lapis blue #1f4fa8, gold #f2c04a,
turquoise #2fc6b8, deep shadow #2a1a10.
```
| Datei | Motiv |
|---|---|
| mask | golden pharaoh death mask with lapis stripes |
| kraken | black jackal head with gold collar |
| horse | golden scarab beetle |
| shell | ankh amulet |
| pearl | red cartouche gem |
| coral | blue cartouche gem |
| star | green cartouche gem |
| glass | gold cartouche gem |
| tide | **scatter:** winged sun disk with a turning centre and two rotation arrows |
| anchor | **feature:** small sandstone obelisk |

### F – Neon-Cyber-Tempel
```
SETTING: a futuristic neon temple floating in space – dark chrome, glowing neon circuitry,
holograms, starfield. Palette: night #0a0820, neon cyan #2cf3ff, neon magenta #ff3df0,
acid yellow #e8ff3a, chrome grey #9aa3b8. Outlines stay dark navy, glow is drawn as flat shapes.
```
| Datei | Motiv |
|---|---|
| mask | chrome robot guardian head with glowing visor |
| kraken | neon dragon head |
| horse | plasma core orb |
| shell | hologram cube |
| pearl | cyan neon chip |
| coral | magenta neon chip |
| star | yellow neon chip |
| glass | white neon chip |
| tide | **scatter:** glowing portal ring with a swirling vortex and two rotation arrows |
| anchor | **feature:** gravity anchor device (metal clamp with a glowing core) |

> Eigene Themen funktionieren genauso. Du brauchst immer **2 hohe, 2 mittlere, 4 niedrige** Symbole, einen **Scatter** (rund, „dreht sich“, wirkt besonders) und ein **Feature-Objekt**, das schwer und unbeweglich wirkt (es dreht sich als Einziges nicht mit).

---

## 3 · Asset-Aufträge

### Symbol (für jede Zeile der Tabelle einzeln)
```
ASSET: a single slot-game symbol: {MOTIV AUS DER TABELLE}.
Square 1:1 image. The object is centred, facing the viewer, and fills about 85% of the canvas with an
even margin. No cast shadow on the background. BACKGROUND: perfectly flat solid magenta #FF00FF,
nothing else in the background.
{FÜR HOHE SYMBOLE:} This is a top-value symbol: richest detail, most gold, a subtle glow behind it.
{FÜR NIEDRIGE SYMBOLE:} This is a low-value symbol: simple shape, fewer details, one dominant colour.
```

### Hintergrund – Laptop (16:9)
```
ASSET: wide game background, 16:9 landscape, for a slot machine screen. Scene: {SETTING-SZENE, z. B.
the inside of a sunken ocean temple: broken columns, arches, kelp, coral, sand floor, god rays}.
COMPOSITION: the central 50% of the width must stay calm, darker and low in detail (the game board
sits there); put interesting details at the left and right edges and along the bottom; soft depth
with a slightly lighter centre glow. No characters, no UI, no text. Fill the whole frame.
```

### Hintergrund – Handy (9:16)
```
ASSET: tall game background, 9:16 portrait, same scene and style as the attached landscape
background. The area from 20% to 85% of the height must stay calm and darker (game board);
details at the very top and bottom. No characters, no UI, no text.
```

### Raster-Kachel
```
ASSET: one square tile for a single slot-grid cell: a shallow carved {stone/ice/obsidian …} recess
with rounded corners and a subtle inner shadow, seen straight on. Very low contrast and dark so that
symbols on top stay readable. Fill the entire square, no magenta, no border outside the tile.
```

### Raster-Rahmen (für später, im Code noch nicht verdrahtet)
```
ASSET: a square ornamental frame for a 7×7 slot grid, seen straight on (orthographic, no perspective).
Carved weathered {material} with gold trim, round gold sockets with gemstones in the four corners,
a small gold ornament centred on the top and bottom edge, a few decorative details from the setting.
The inner window (about 87% of the width, centred) is completely empty and filled with flat magenta
#FF00FF, and so is everything outside the frame. 1:1.
```

### Statue / Wächter hinter dem Raster (für später)
```
ASSET: the crowned stone head of a giant sleeping {sea god / fire golem / jaguar god …}, front view,
only the upper half visible (crown, brow and closed eyes), wide 3:1 format, flat magenta #FF00FF
background. Then the same image again with the eyes open and glowing {aqua}.
```

### Spin-Knopf / UI (für später)
```
ASSET: round golden slot-machine spin button seen from the front, two thick curved white arrows
forming a circle in the middle, dark outline ring, slight dome highlight. Flat magenta background. 1:1.
```

### Maskottchen (optional)
```
ASSET: full-body mascot character for the slot: {cheeky purple kraken with a tiny tilted gold crown,
holding a gold coin on one tentacle}. Front view, neutral idle pose, all limbs clearly separated and
not overlapping the face, flat magenta background, 1:1.
```
Für die Animation in Rigby2D braucht man einzelne Teile. Bildmodelle können keine Ebenen liefern. Dafür eignet sich der gezeichnete Kraken in `art/kraken/` (fertige PSD mit 22 Ebenen) besser.

---

## Danach

1. Bilder freistellen: `python tools/assets/cutout.py <dateien> --out assets/symbols`
2. Hintergründe als `assets/background/desktop.jpg` und `mobile.jpg` speichern, die Kachel als `assets/board/cell.png`.
3. `npm run build`, dann `npm test`, dann die Screenshots in `tools/test/out/` ansehen.
4. Bei einem neuen Thema in Claude Code zum Beispiel sagen: *„Stell das Spiel auf das Setting Vulkan-Schmiede um: Namen, Farben, Texte, Hintergrund-Szene und Stimmung in den Freispielen. Die Mathematik bleibt gleich.“*
