# Flower Dynasty (prototype)

5x4 reels, 10 lines. Run it: double-click `flower-dynasty/play.bat` (needs Python), it opens http://localhost:8137/.
Lian's panel opens the game on the middle reel. With http://localhost:8137/?lian every normal spin brings it too, after the
lotus has opened three times, about 10 seconds (prototype only, in `demo.js`).

**Idea:** lotuses are wilds on reels 2 to 4. Every win a lotus is in opens it one stage (×1, ×2, ×3), it stays and the rest
spins again. A win in full bloom calls Lian: she fills the reel as a wild with ×5. 3, 4 or 5 lanterns start 8, 10 or 12 free spins (a bought bonus lands them in a spin of its own) in which
lotuses and Lian stay, and Lian grows by 1 with every win. The moon gate can open every lotus one step, add a lotus, double the
win or bring Lian. When the free spins begin, the zodiac wheel turns once, and its animal multiplies every win of that bonus.

| Part | File |
| --- | --- |
| Page, look, logic | `flower-dynasty-web/index.html`, `style.css` (colours and sizes in `:root`), `game.js` |
| Dashboard, the same layout as Night Drive and Turnstone Forge, for every later game | `flower-dynasty-web/dash.css` (colours at the top) and the part between `msg` and `banner` in `index.html` |
| From the earlier games | `rgs.js` (unchanged), `loader.js` (only the name of the saved sound setting) |
| **Demo rounds, to be deleted** | `flower-dynasty-web/demo.js`: makes rounds up in the browser, in the event format of math-sdk |
| Rough check of the demo rounds | `node flower-dynasty/simulate.js` |
| Music and sounds, synthesized: a calm song for the normal game, a festival song of its own for the bonus | `python flower-dynasty/make_audio.py` (numpy, ffmpeg); with names, e.g. `tier coin music-bonus`, only those. The length it prints belongs into `LOOP` in `game.js` |
| Small pictures from the source art | `python flower-dynasty/build_assets.py <individual_assets> <ui_drafts>` (logo: `logo-source.png`, letters: `letters.png`, symbol colours: `COLOURS`, closed and half-open wild: `wild_stages.py`) |
| Lian's movement (hair, cloth, tassels, breathing, blink, smile with open eyes, jump, throwing her lotus: `toss()`) | Layers, faces and skeleton: `python flower-dynasty/lian_rig.py <pack>/character/empress_original.png`. Played live by `flower-dynasty-web/puppet.js`, which works for any character with such a folder (`assets/lian/`). Without WebGL, or with reduced motion, the still picture stays. Two things keep her from stretching: hanging jewellery is cut out onto its own layer (`rig_tools.py`), and outlined `firm` zones (head, chest, waist, legs) win over everything that swings |
| Lian on her wild reel | `python flower-dynasty/build_reel.py` makes a living picture from every drawing listed in `LADIES` there (bud, petal, fan: `new-art/lian-reel.png`, `-2`, `-3`) and writes `assets/reel/<number>/`. The game shows the folders in `LADIES` of `game.js` in turn |
| Moon gate on the left: stands still with the moon, and turns over when it changes the reels (about 1 in 8 normal spins, 1 in 3 free spins) | Chances and results: `TUNE.gate`, `gate()` in `demo.js`. In the events: a `gate` event says what it changes, `gate: 2` in a win is its ×2. Look and movement: `GATE`, `gateTurn()`, `gateGives()` in `game.js`, `.mg` in `style.css`, pictures from `build_scenes.py` |
| Reels turn (`spinTo()`); at rest the letters hop one reel after the other every 5 to 7 seconds (`hopLetters()`), and every special symbol moves and shines in a rhythm of its own (`oneSpecial()`, `SPECIAL`) | `game.js` |
| Special symbols sway a little (foot still, top tilts 2 to 4 degrees, tassels swing after it) and show what they are made of: fire, glow, bubbles, wind, sparks (on a win, when landing, and weaker with the letters at rest) | `flower-dynasty-web/sway.js` (WebGL, from the one still picture, usable in other games); the places that move and the effects (`fx`): `SWAY` in `game.js` |
| Living background: fireworks, lotus flowers that send rings over the water, fireflies, lanterns in the bonus, and the gust of petals that changes the world | `flower-dynasty-web/world.js`, usable in other games; places: `World.use()` in `game.js` (`night` = normal game, `fest` = bonus), `World.fireworks(n)` for a special moment. Backgrounds, platform and lanterns: `python flower-dynasty/build_world.py <pack>`. It also takes the painted fireworks out of the night sky and makes the place of the bonus from `new-art/9-scene-total.png`, without the Lian painted in it |
| Zodiac wheel: turns once after the wind, then its animal stays beside the moon gate | `flower-dynasty-web/zodiac.js` and `zodiac.css`, usable in other games. Multipliers: `FD.ZODIAC`, chances: `TUNE.zodiac` (`null` = no wheel), both in `demo.js`; event `zodiac`, `animal` in a win. Pictures: `python flower-dynasty/build_zodiac.py <folder with the two fonts>` (free fonts, links in the file; petals and leaves come from `build_scenes.py`). Painted animals: save them as `new-art/zodiac-animals.png` and run it again |
| Start screen, bonus page, bonus start (lotus window), total win (two wheels of the window turn against each other behind the amount) | `flower-dynasty-web/scenes.js` and `scenes.css`, usable in other games. Pictures: `python flower-dynasty/build_scenes.py` (window from the six parts in `new-art/window-parts.png`; `PARTS` there and `KINDS` in `scenes.js` hold the same places). Sounds of the parts: `petal`, `glass`, `leaf`, `plate`, `gem` |
| Wins on the reels: symbols light up and move from left to right, no lines | `style.css` from `.sym.hit` on (`--move` is each symbol's own movement), `mark()` in `game.js`. `INSIDE` in `game.js`: what happens inside a symbol (bubbles, light, petals). `ripple()`: wave through the grid when a lotus opens. `camera()`: zoom on a reel that can bring the third lantern |
| Win screen: BIG 20×, SUPER 50×, MEGA 150×, EPIC 500×, MAX at the cap | `flower-dynasty-web/winshow.js` (steps, coins, timing at the top) and `winshow.css`, usable in other games. Pictures and the dancing Lian's skeleton: `python flower-dynasty/build_win.py` (`--check` draws the skeleton). Look at it with http://localhost:8137/?win : buttons for every step, for the lantern zoom with the bonus start, and for the total win (prototype only, in `demo.js`) |
| Finished prompts, to reuse | `flower-dynasty/prompts.md` |
| Prompts that are still open, in order | `flower-dynasty/prompts-animation.md`, shown at http://localhost:8137/prompts/ |

**Found while building:** if Lian stays and respins go on without a limit, the base game pays about 280× per spin. So respins
bring no new lotuses, and her arrival gives one last spin. The real maths needs the same limit.

**To do:** `flower-dynasty/TODO.md`.

Every free spin more is worth much more than the one before, because lotuses stay: 12 spins pay four to five times as much as 8.
With 16 spins for 5 lanterns the bought bonus paid back 200%, therefore 8, 10, 12. The zodiac wheel multiplies by 2.4 on average, so fewer lotuses land in the
free spins than before (`lotusFree`), and Lian's Festival (SUPER) costs 500× instead of 300×.

**Still open:** real maths (RTP, hit rates,
10,000× cap are placeholders), replay screen, Stake review run.
`<pack>` is now `Downloads/lotus_dynasty_individual_assets_with_backgrounds`.
