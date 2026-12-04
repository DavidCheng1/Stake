# Turnstone Forge (first "Tilt Temple"), alpha

An original slot for Stake Engine: a volcanic forge of bronze and obsidian, the Forgemaster (an old dwarven smith with
a soot-black plaited beard, glowing rune tattoos and a rune-stone hammer) on his forge dais beside a stone board that **turns**. Alpha: everything here may
change.

| Folder | What it is |
|---|---|
| `turnstone/` | this README, the Gemini prompts (`prompts/`), the user's reference pictures (`ref/`), the high-resolution symbol stills (`symbols/`), covers and media pictures (`cover/`) |
| `turnstone-web/` | the game (frontend) |
| `math-sdk/games/turnstone_forge/` | the math (Stake math SDK): rules, reels, modes; `natural.py` and `debug_round.py` to check them |
| `audio-src/turnstone-forge/` | the sound list and every ElevenLabs take |

Play it against the real math (the way Stake serves it): `python tools/mock_rgs.py --web turnstone-web --publish
math-sdk/games/turnstone_forge/library/publish_files --game turnstone_forge` and open the printed URL. Without an
`rgs_url` (any static server in `turnstone-web/`) it plays locally with random boards, the same rules; test keys there:
**W** a guaranteed win, **B** free spins at no cost.

"Tilt Temple" was dropped (close to Relax Gaming's "Temple Tumble"). Other name ideas: Forge Turn, Magma Turn, Gearfall
Forge. Check the final name against live titles (review item 253).

## The game (prototype v4)

- **Board:** 7 x 7, cluster pays: 5 or more of a symbol touching horizontally or vertically pay, more for bigger
  clusters (5 ... 15+). Wilds join any cluster.
- **The Turn (signature):** after every win the winners catch fire and burn away, then the whole board winds up, turns
  90 degrees clockwise as one block (lifted, its shadow dropping away) and is set down hard. Everything falls toward the
  new floor, righting itself, and new symbols drop in. Every new spin the board trembles as the old symbols drop away;
  at rest a ripple of heat runs over the board now and then and the symbols come alive (their filmed idles). The game
  runs 1.3x its designed speed (turbo about 3.3x).
- **Magma gauge:** each turn in a spin raises the multiplier x1, x2, x3, x5, x10 (the numbers sit in its glass windows).
- **Forge Eyes:** a reel never shows two at once; an Eye stays where it lands until the board turns, then flies into
  the Eye counter left of the board (so no Eye ever turns with the board); the Eyes left at the end of the spin count too.
- **Free spins, "The Forge Awakens":** 3 / 4 / 5+ Forge Eyes in a spin = 8 / 10 / 12 spins (3 / 4 / 5+ in the bonus: +3 / +4 / +5). The way in: the
  Forgemaster strikes, the forge heats up (the cave glows hotter, more embers, his dais and aura burn), the board catches
  fire (a filmed ring of fire races round its frame) and makes a full turn while the bonus's name and its spins slam in
  over it; no box, no button. The features are explained in the game info.
  - **Ever-hot gauge:** the multiplier never cools, it climbs for the whole bonus (x1 ... x25 in the prototype);
  - **Molten Wilds:** a wild in a win does not burst, it stays molten for one more win;
  - **Heat Marks:** every cell that bursts glows hotter (x2, x3, x4, x5); a cluster pays times the hottest mark under
    it. The marks belong to the board, so they turn with it, and each free spin they cool a step;
  - **Forge Strike:** every full turn (4 turns, shown by four pips) the Forgemaster swings his hammer: a shockwave,
    +2 spins and up to 5 symbols of one low kind hammered into wilds;
  - **Eruption:** now and then (1 in 5 free spins) the cave erupts and 2 to 4 lava orbs rain onto the board as wilds.
- **Buy bonus** (the square left of the bar, like Night Drive and Ghost Duels; each confirmed with its cost):
  The Forge Awakens 100x (3 Forge Eyes, 8 spins), Molten Forge 250x (4 eyes, 10 spins, every cell at least x2 for the
  whole bonus), White-Hot Forge 500x (5 eyes, 12 spins, every cell x2+, the gauge starts at x5), Chance x3 (Forge Eyes
  3x as often, 2x the bet per spin). **The prices are placeholders until the math.**
- **Autoplay** (10, 25, 50, 100, 250, 500, 1000, endless), **turbo**, **menu** (game info, music and effects volume,
  sound on/off), **game info** (rules, pay table at the current bet, modes, controls), an **intro** (it starts the sound).
- **Max win:** 50,000x the bet (the round stops there; the forge overloads and the Max Win screen erupts).
- **Win screens:** Big (15x), Mega (40x), Epic (100x), Legendary (400x), Max: painted titles filmed with AI Studio (the
  painted still with a glow on Apple devices), the amount counting up below them in Luckiest Guy (no box), popping at each
  tier, each tier slammed in with the hammer and an anvil sound, molten coins bursting. The bonus total uses it too.
- **Cascades:** a winning symbol comes alive (its filmed win), then catches fire inside its cell (a 30-frame filmed
  flame burst, stepped by transform so nothing repaints) and crumbles away.
- **Symbols:** lows are five turnstones (rune stones: fire, frost, violet, gold, jade, each its own shape); highs the
  sword on the anvil, the mechanical gauntlet, the molten crown, the lava salamander; the Lava Orb wild, the Forge Eye
  scatter. Each has a filmed idle and win animation (sprite sheets, `tools/sprites/symanim.py --game tf`).

**Stake Engine, done so far** (as with Ghost Duels and Night Drive): the studio loading screen (`loader.js`), `rgs.js`
(money in the session's currency and language, `?currency=`; the social casino wording with `?social=true`; the
jurisdiction switches for autoplay, turbo, buy bonus and the space bar), every control and mode explained in the game
info with its cost, the disclaimer, autoplay with a confirmation step, every bonus confirmed with its cost, one sound
output with a mute, no scrolling or zoom at any size, nothing loaded from other hosts.
**Still to do:** the math (RTP 96 % per mode, the prices, 3-star metrics), then the RGS calls (authenticate, play,
end-round, resume, replay, bet levels: `rgs.js` has them), `tools/review` with a profile for the game, a portrait layout
for phones, a light mode for older phones.

## Look, sound and assets (`turnstone-web/assets`)

- `logo.webp` (`prompts/tt-logo.txt`, take 1); `logo-loop.webm` its filmed idle loop (`prompts/tf-logo-loop-video.txt`,
  keyed with `tools/video/alpha.py`), `logo-loop.webp` the animated WebP for Apple devices; `logo-glow.webp` its cracks as a
  mask (the light flowing through them when no clip plays).
- `bg.webm` / `bg.mp4`: the user's cave painting filmed again (`prompts/tf-bg2-video.txt`, 8 s of slow, even motion, take 2) and looped with a 2.5 s crossfade, 48 fps (`tools/video/loop.py --fade 2.5 --fps 48`): the old 1 s crossfade showed as a correction.
- `board.webp` and `board-glow.webp`; `board-magma.webp`: the board heated for the free spins (`prompts/tf-board-magma.txt`,
  take 2, its seams warped onto the cell lines) and `heat-1/2/3.webp`, the masks it heats up through (the lava creeps up
  the seams from below, the tiles turn red-hot behind it; it cools the other way round): `turnstone/art/tf_board_magma.py`.
- `burn.webp`: a filmed flame burst (`prompts/tf-flame-burst-video.txt`, keyed by its brightness) as an 18-frame sheet;
  it plays over every symbol that burns away.
- `lava.webm` / `.mp4`: flowing lava inside the spin button (`prompts/tf-lava-video.txt`).
- `sym/*.webp` (`prompts/tt-syms-high.txt`, `tt-syms-low.txt`; `tt-symbol-ideas.txt` is a prompt to brainstorm more);
  high-resolution stills in `turnstone/symbols`; `sym-anim/*`: the filmed idle and win sheets (`tools/sprites/symanim-tf.json`).
- `win/*.webp` the painted win titles (`prompts/tf-win-*.txt`), `win/*.webm` their filmed loops (`tf-win-video.txt`).
- `offer-*.webp`: the bonus cards (`prompts/tf-offer2-*.txt`, painted again with the new Forgemaster, the current board and
  Eye, without light rays or haze; takes awakens 1, molten 1, whitehot 2, boost 1; the old `tf-offer-*.txt` were the first set).
- The Forgemaster (`prompts/tf-forgemaster-v2.txt`, take 2, on green): `forgemaster.webp` his still (the idle's first
  frame), `fm-idle.webm` the filmed idle loop (`prompts/tf-fm2-idle-video.txt`), `fm-strike.webm` the Forge Strike
  (`tf-fm2-strike-video.txt`, take 2; the hammer lands at 1.8 s), `fm-act-twirl/brow/arm.webm` the idle moments
  (`tf-fm2-act-*-video.txt`: he weighs the hammer across his chest, strokes his beard, his arm runes flare; takes 2, 1,
  2), `fm-idle.webp` the idle as an animated WebP for Apple devices. All keyed with `tools/video/alpha.py --size 540x960
  --fps 60 --choke 2 --despill --despill-avg` (the idle `--loop 0.8`; strike and twirl `--feather 36`, their hammer
  leaves the filmed frame). `dais.webp`; `gauge.webp`.
- Sound: `sfx/*.mp3` (21 effects) and `music-base.mp3`, `music-fs.mp3` (seamless loops) from ElevenLabs, as set out in
  `audio-src/turnstone-forge/audio.json` (`tools/night_drive_audio.py --src audio-src/turnstone-forge --web
  turnstone-web/assets`, then `--finish`; the songs looped with `tools/audio_loop.py`).
- Covers and media (`cover/`): `cover-16x9.png` (2752x1536, no logo, `prompts/tf-cover.txt` take 1), `cover-16x9-1080p.png`,
  `cover-16x9-alt.png` (take 2), `cover-16x9-logo.png` (1080p with the logo); `media-bg-16x9.png` (2752x1536, no logo,
  `prompts/tf-media-bg.txt`) and `-1080p`; `tile-3x4.png` and `tile-3x4-logo.png` (`prompts/tt-tile.txt`); `logo.png`.
- `card.webp`: the intro cards' painted bronze-and-obsidian panel (`prompts/tf-card.txt`, take 2).

Lessons from Ghost Duels' iPhone 12 review apply from the start: H.264 twins of the clips for Apple devices, no VP9
alpha there (animated WebP or stills instead), and a light mode before release.
