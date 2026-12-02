# Turnstone Forge (first "Tilt Temple"), alpha

An original slot for Stake Engine: a volcanic forge of bronze and obsidian, the Forgemaster (a dwarven smith with a
mechanical arm and a magma hammer) on his forge dais beside a stone board that **turns**. Alpha: everything here may
change. The folders keep the old name (`tilt-temple`, `tilt-temple-web`).

Play the prototype: `tilt-temple-web/` (any static server, e.g. `python -m http.server` in that folder). Local random
play only, no RGS, no balanced math. Test buttons: the round button with the cube (a guaranteed win, to watch the turn)
and the bonus square (free spins).

"Tilt Temple" was dropped (close to Relax Gaming's "Temple Tumble"). Other name ideas: Forge Turn, Magma Turn, Gearfall
Forge. Check the final name against live titles (review item 253).

## The game (prototype v2)

- **Board:** 7 x 7, cluster pays: 5 or more of a symbol touching horizontally or vertically pay, more for bigger
  clusters (5 ... 15+). Wilds join any cluster.
- **The Turn (signature):** after every win the winners burst, then the whole board winds up, turns 90 degrees clockwise
  as one block (lifted, its shadow dropping away) and is set down hard. Everything falls toward the new floor, righting
  itself, and new symbols drop in.
- **Magma gauge:** each turn in a spin raises the multiplier x1, x2, x3, x5, x10.
- **Free spins, "The Forge Awakens":** 3 / 4 / 5+ Forge Eyes = 8 / 10 / 12 spins (3+ in the bonus: +5). The way in: the
  Forgemaster strikes, the forge heats up (the cave glows hotter, more embers, his dais and aura burn) and the whole
  board makes a full turn; an intro shows the five features.
  - **Ever-hot gauge:** the multiplier never cools, it climbs for the whole bonus (x1 ... x25 in the prototype);
  - **Molten Wilds:** a wild in a win does not burst, it stays molten for one more win;
  - **Heat Marks:** every cell that bursts glows hotter (x2, x3, x4, x5); a cluster pays times the hottest mark under
    it. The marks belong to the board, so they turn with it, and each free spin they cool a step;
  - **Forge Strike:** every full turn (4 turns, shown by four pips) the Forgemaster swings his hammer: a shockwave,
    +2 spins and up to 5 symbols of one low kind hammered into wilds;
  - **Eruption:** now and then (1 in 5 free spins) the cave erupts and 2 to 4 lava orbs rain onto the board as wilds.
- **Max win:** 10,000x the bet (the round stops there).
- **Win screens:** Big (15x), Mega (40x), Epic (100x), Legendary (400x): the amount counts up, each tier slams in with
  the hammer, molten coins burst out; a click skips. The bonus total uses the same screen.
- **Symbols:** lows are five turnstones (rune stones: fire, frost, violet, gold, jade, each its own shape); highs the
  sword on the anvil, the mechanical gauntlet, the molten crown, the lava salamander; the Lava Orb wild, the Forge Eye
  scatter.

Next: a buy ladder (free spins; a super bonus starting at a higher gauge), sounds, the math (RTP 96 %, 3-star metrics)
once the feel is right, a portrait layout for phones.

## Look and assets (`tilt-temple-web/assets`)

- `logo.webp` (`prompts/tt-logo.txt`, take 1) and `logo-glow.webp`, its magma cracks cut out as a mask: molten light
  flows through them, a shine passes over the bronze, it flares with every turn.
- `bg.webm` / `bg.mp4`: the user's cave painting filmed as a seamless loop, 48 fps (in-betweens drawn by ffmpeg's
  motion-compensated interpolation: `tools/video/loop.py --fps 48`), `bg.webp` its first frame.
- `board.webp` and `board-glow.webp` (its cracks as a mask, pulsing and with light flowing through, moved as a layer so
  the turn stays smooth; the board's shadow sits on a plate that does not turn).
- `sym/*.webp` (`prompts/tt-symbol-ideas.txt` is a prompt for a chat model to brainstorm more symbol ideas): `prompts/tt-syms-high.txt` (salamander, crown, anvil from take 1; gauntlet, eye from take 2) and
  `prompts/tt-syms-low.txt` (take 1); the wild from the first sheet (`prompts/tt-symbols.txt`).
- `forgemaster.webp`, `fm-idle.webm`, `fm-strike.webm`, `fm-idle.webp` (animated WebP for iPhones): Gemini,
  `prompts/tt-forgemaster*.txt`, keyed with `tools/video/alpha.py --fps 48 --choke 2 --despill` (48 fps; the matte
  pulled in 2 px and the edge colours spread outwards, which removed the dark green rim around him).
- `dais.webp`: his forge dais (`prompts/tt-pedestal.txt`, take 2).
- `gauge.webp`: the magma gauge (`prompts/tt-mult-totem.txt`); the numbers are HTML in its sockets.
- Covers and a media background: `cover/`: `cover-16x9.png` (`prompts/tt-cover.txt`, repainted with the new symbols, take 1) and `cover-16x9-logo.png`, `tile-3x4.png` and `tile-3x4-logo.png` (`tt-tile.txt`), `media-bg-16x9.png` (`tt-media-bg.txt`), `logo.png` (the full-size logo).

Lessons from Ghost Duels' iPhone 12 review apply from the start: H.264 twins of the clips for Apple devices, no VP9
alpha there (animated WebP instead), and a light mode before release.
