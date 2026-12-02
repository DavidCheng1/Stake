# Turnstone Forge (working title, first "Tilt Temple"), alpha

An original slot for Stake Engine: a volcanic forge of bronze and obsidian, the Forgemaster (a dwarven smith with a
mechanical arm and a magma hammer) beside a stone board that **turns**. Alpha: everything here may change. The folders
keep the old name (`tilt-temple`, `tilt-temple-web`) until the name is final.

Play the prototype: `tilt-temple-web/` (any static server, e.g. `python -m http.server` in that folder). Local random
play only, no RGS, no balanced math. Test buttons: the round button with the cube (a guaranteed win, to watch the turn)
and the bonus square (free spins).

Name ideas: **Turnstone Forge** (in use), Forge Turn, Magma Turn, Gearfall Forge. "Tilt Temple" was dropped (close to
Relax Gaming's "Temple Tumble"). Check the final name against live titles (review item 253).

## The game (prototype v1)

- **Board:** 7 x 7, cluster pays: 5 or more of a symbol touching horizontally or vertically pay, more for bigger
  clusters (5 ... 15+).
- **The Turn (signature):** after every win the winners burst, then the whole board turns 90 degrees clockwise as one
  block (lifted, set down hard). Everything falls toward the new floor, righting itself, and new symbols drop in.
- **Magma gauge:** each turn in a spin raises the multiplier x1, x2, x3, x5, x10 (a full turn = 4 turns). The gauge is a
  forge column with five sockets: x1 at the bottom by the crucible, the glow climbs with every turn.
- **Free spins, "The Forge Awakens":** 3 / 4 / 5+ Forge Eyes = 8 / 10 / 12 spins (3+ in the bonus: +5). The way in: the
  Forgemaster strikes and the whole board makes a full turn in one go.
  - the multiplier never cools: it keeps climbing for the whole bonus (x1 ... x100 in the prototype);
  - **Molten Wilds:** a wild in a win does not burst, it stays (glowing) and turns and falls with the board for the
    rest of the spin;
  - **Forge Strike:** every full turn (4 turns) the Forgemaster swings his hammer: +2 spins and every symbol of one low
    kind on the board is forged into a wild.
- **Wild:** the Lava Orb. Scatter: the Forge Eye.

Next ideas: a buy ladder (free spins; a super bonus starting at x5), Forge Strike sounds and a board-wide spark burst,
the math (RTP 96 %, max win, 3-star metrics) once the feel is right.

## Look and assets (`tilt-temple-web/assets`)

- `bg.webm` / `bg.mp4`: the user's cave painting filmed as a seamless 6.8 s loop (Gemini Omni,
  `prompts/tt-bgloop-video.txt`, closed with tools/video/loop.py; the MP4 for Apple devices), `bg.webp` its first frame.
- `board.webp`: the square board (Gemini, `prompts/tt-board.txt` take 2), squared and centred so the symbols sit in the
  painted cells after every turn; `board-glow.webp`: its magma cracks cut out as a mask, pulsing and with molten light
  flowing through them (CSS), turning with the board.
- `sym/*.webp`: 11 symbols from one sheet (`prompts/tt-symbols.txt` take 2).
- `forgemaster.webp`, `fm-idle.webm` (loop), `fm-strike.webm` (the Forge Strike, despilled with tools/video/despill.py),
  `fm-idle.webp` (animated WebP for iPhones): Gemini, `prompts/tt-forgemaster*.txt` (take 5 is the character).
- `gauge.webp`: the magma gauge (`prompts/tt-mult-totem.txt` take 2); the numbers are HTML in its sockets.
- Covers and a media background: `cover/` (`prompts/tt-cover.txt`, `tt-tile.txt`, `tt-media-bg.txt`), no logo.
- The stone king (`ref/king-strip.jpg`) is no longer in the game.

Lessons from Ghost Duels' iPhone 12 review apply from the start: H.264 twins of the clips for Apple devices, no VP9
alpha there (animated WebP instead), and a light mode before release.
