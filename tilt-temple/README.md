# Tilt Temple (working title), alpha

An original slot for Stake Engine: a volcanic forge temple of bronze and obsidian, a sleeping stone king behind the
board, and a board that **tilts**. Alpha: everything here may change.

Play the prototype: `tilt-temple-web/` (any static server, e.g. `python -m http.server` in that folder). Local random
play only, no RGS, no balanced math; the symbols are SVG placeholders until the painted ones exist.

## The game (proposal, prototype v0)

- **Board:** 7 x 7, cluster pays: 5 or more of a symbol touching horizontally or vertically pay. Pays grow with the
  cluster size (5, 6, ... 15+).
- **The Tilt (signature mechanic):** after every win the winning symbols burst, then the whole temple board turns 90
  degrees clockwise as one block. Everything falls toward the new floor (each symbol rights itself as it falls) and
  new symbols drop in from the new top. A win therefore reshuffles the board in a new direction every time.
- **Tilt multiplier:** each turn in a spin raises the win multiplier: x1, x2, x3, x5, x10 (a full turn = 4 tilts). It
  resets with the next spin.
- **Free spins, "The King Wakes":** 3 / 4 / 5+ King's Eye scatters = 8 / 10 / 12 free spins (3+ in the bonus: +5).
  The king opens his glowing eyes, and the tilt multiplier no longer resets between spins: it keeps climbing for the
  whole bonus (x1 x2 x3 x5 x10 x15 x20 x30 x50 x100 in the prototype).
- **Wild:** the Lava Orb, part of any cluster.

Open questions (rethinking the free games was asked for): a full turn (4 tilts in one spin) could give +1 spin or a
lava burst; the bonus could start with the board already turned (x2); a buy ladder like Night Drive's (free spins,
a super version starting at x5). The math (RTP 96 %, max win, 3-star metrics) comes after the mechanic feels right.

## Look

- Background: `ref/background.jpg` (the user's painting: the forge cave, lava, gears, pillars) as is; later a seamless
  loop video of it (flowing lava, turning gears, a pulsing glow), Gemini Omni image_to_video, about $0.07 per second.
- The king: `ref/king-strip.jpg`, two pictures (asleep, awake with glowing cyan eyes), cut out on magenta. He sits at
  the top edge of the screen (the crown is cut there), the board hides him from the nose down.
- The board: `ref/scene-with-grid.jpg` is the reference. Its cells are not square (192 x 178 px) and its frame has gears
  on the sides, which would point up and down after a turn, so the prototype uses its magma cells squared
  (`assets/cells.webp`) in a code-drawn bronze frame that is the same on all four sides. A painted square frame is
  prompted in `prompts/tt-board.txt`. The turn itself is done in code (the symbols turn with the board), not as a video.
- Symbols (`prompts/tt-symbols.txt`): high: the king's crown, a bronze idol mask, a forge hammer on an anvil, a gear
  medallion with a magma core; low: fire ruby, ice crystal, amethyst, gold nugget, jade shard; scatter: the King's
  Eye (a bronze disc with his glowing cyan eye); wild: the Lava Orb (lava in a bronze cage). Bold vector-like 2D
  cartoon, thick dark outlines, magma orange and cyan accents.

## Notes

- Originality: everything is our own. The name is close to Relax Gaming's "Temple Tumble"; check before release
  (review item 253, distinct from live titles).
- Gemini (AI Studio) credits ran out on 2026-12-02 when the board and symbol sheet were first requested (HTTP 402);
  the prompts are ready in `prompts/`.
