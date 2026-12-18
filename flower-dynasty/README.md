# Flower Dynasty (prototype)

5x4 reels, 10 lines. Run it: double-click `flower-dynasty/play.bat` (needs Python), it opens http://localhost:8137/.
Lian's panel opens the game on the middle reel. With http://localhost:8137/?lian every normal spin brings it too, after the
lotus has opened three times, about 10 seconds (prototype only, in `demo.js`).

**Symbols:** 4 special ones (crown, fan, crystal, moon), 5 letters, lotus (wild), lantern (bonus). 4 straight lines and 6 zigzag lines.

**Idea:** lotuses are wilds on all five reels. Every win a lotus is in opens it one stage (×1, ×2, ×3), it stays and the rest
spins again. A win in full bloom calls Lian: she fills the reel as a wild with ×5, and what she holds is her gift. **Bud:** the numbers of all lotuses are added to hers (at least 2).
**Petal:** 2 to 4 symbols become lotuses. **Fan:** all letters leave, only special symbols land in their places, and that always wins. 3, 4 or 5 lanterns start 8, 10 or 12 free spins (a bought bonus lands them in a spin of its own) in which
lotuses and Lian stay, and Lian grows by 1 with every win. The moon gate can open every lotus one step, add a lotus, double the
win or bring Lian. In free spins every lantern gives one more spin and lights one light of the lantern path below the reels: every 3 lights take the next letter off the reels until the bonus ends (10, then J, then Q). When the free spins begin, the zodiac wheel turns once, and its animal multiplies every win of that bonus.

| Part | File |
| --- | --- |
| Page, look, logic | `flower-dynasty-web/index.html`, `style.css` (colours and sizes in `:root`), `game.js` |
| Dashboard, the same layout as Night Drive and Turnstone Forge, for every later game | `flower-dynasty-web/dash.css` (colours at the top) and the part between `msg` and `banner` in `index.html` |
| From the earlier games | `rgs.js` (all 85 Stake currencies, social wording, clear error texts; made for this game, can be used in the others), `loader.js` (only the name of the saved sound setting) |
| Numbers of the game: paytable, lines, modes with price, RTP and max win, zodiac | `flower-dynasty-web/game-data.js`. RTP is `null` until the real maths exists, the rules then say "not set yet" |
| **Demo rounds, to be deleted** | `flower-dynasty-web/demo.js`: makes rounds up in the browser, in the event format of math-sdk |
| Rough check of the demo rounds | `node flower-dynasty/simulate.js` |
| Five ways to play from the bonus page: Lantern Luck 3× and Moon Night 10× stay on, Lantern Festival 100×, Lian's Dance 200× and Lian's Festival 500× are bought once | `OFFERS` in `game.js`, prices in `MODES` of `game-data.js` |
| Music and sounds, synthesized: a calm song for the normal game, a festival song of its own for the bonus | `python flower-dynasty/make_audio.py` (numpy, ffmpeg); with names, e.g. `tier coin music-bonus`, only those. The length it prints belongs into `LOOP` in `game.js` |
| Small pictures from the source art | `python flower-dynasty/build_assets.py <individual_assets> <ui_drafts>` (logo: `logo-source.png`, letters: `letters.png`, symbol colours: `COLOURS`, closed and half-open wild: `wild_stages.py`) |
| Lian's movement (hair, cloth, tassels, breathing, blink, smile with open eyes, throwing her lotus: `toss()`, small scenes with the whole body: `POSES`, and `look()`: her head follows the mouse) | Layers, faces and skeleton: `python flower-dynasty/lian_rig.py <pack>/character/empress_original.png`. Played live by `flower-dynasty-web/puppet.js`, which works for any character with such a folder (`assets/lian/`). Without WebGL, or with reduced motion, the still picture stays. Two things keep her from stretching: hanging jewellery is cut out onto its own layer (`rig_tools.py`), and outlined `firm` zones (head, chest, waist, legs) win over everything that swings |
| Lian reacts: to wins, to a bonus that just fails to come (sorry), to several empty rounds (cheers up), to a tap or click, and by herself every 13 to 22 seconds. She has no voice: the user found the laughs corny and did not want the "Oh?" either | `mood()` and `HELLO` in `game.js`. The voice takes stay in `flower-dynasty/voice/` (`make_voice.py`, judged by ear with `ear.py`: Codex with GPT-6.3 Astra listens to sound files, on the ChatGPT plan) |
| Lantern path in the free spins: a row of 3 + 3 + 3 lanterns on the lower edge of the frame; a light flies from every lantern that lands to its place, and a full group crosses out its letter, which no longer lands until the bonus ends | Event `lanternPath` (`lit`, `gone`, `out`), made in `bonus()` of `demo.js` (`TUNE.path`, `pathEach`). Display: `lanternPath()`, `PATH`, `EACH` in `game.js`, `.path` in `style.css`. Test button "Lantern path" at http://localhost:8137/?win |
| Bought bonuses as even as they should be: results are kept by their size, like the weights the real maths gives its books | `TUNE.shape` and `round()` in `demo.js`. A bonus that comes by itself is weighed the same way, without changing how often it comes |
| Lian on her wild reel | `python flower-dynasty/build_reel.py` makes a living picture from every drawing listed in `LADIES` there (bud, petal, fan: `new-art/lian-reel.png`, `-2`, `-3`) and writes `assets/reel/<number>/`. Which one the game shows depends on her gift (`LADIES` and `POSE` in `game.js`) |
| Lian's three gifts, one every time she steps onto a reel during a spin | Event `gift` (`kind`, `reels` and what it changes), made by `gift()` in `demo.js`; chances and sizes: `TUNE.gift`, `fanUpTo`, `petals`, `special`. Display: `gift()`, texts `GIFTS`, drawing per gift `POSE` in `game.js`. Look at them with http://localhost:8137/?win : Lian: bud, petal, fan |
| Moon gate on the left: closed red doors, which open when it changes the reels (about 1 in 8 normal spins, 1 in 3 free spins) | Chances and results: `TUNE.gate`, `gate()` in `demo.js`. In the events: a `gate` event says what it changes, `gate: 2` in a win is its ×2. Look and movement: `GATE`, `gateTurn()`, `gateGives()` in `game.js`, `.mg` in `style.css`, pictures from `build_scenes.py` (doors, and Lian, who leans out over the frame: `gate-her.webp`; painted ones win: `new-art/gate-doors.png`, `new-art/gate-lian.png`) |
| Reels turn (`spinTo()`); at rest the letters hop one reel after the other every 5 to 7 seconds (`hopLetters()`), and every special symbol moves and shines in a rhythm of its own (`oneSpecial()`, `SPECIAL`) | `game.js` |
| Special symbols sway a little (foot still, top tilts 2 to 4 degrees, tassels swing after it) and show what they are made of: fire, glow, wind, sparks (on a win, when landing, and weaker with the letters at rest) | `flower-dynasty-web/sway.js` (WebGL, from the one still picture, usable in other games); the places that move and the effects (`fx`): `SWAY` in `game.js` |
| Living background: fireworks, lotus flowers that send rings over the water, fireflies, lanterns in the bonus, and the gust of petals that changes the world | `flower-dynasty-web/world.js`, usable in other games; places: `World.use()` in `game.js` (`night` = normal game, `fest` = bonus), `World.fireworks(n)` for a special moment. Backgrounds, platform and lanterns: `python flower-dynasty/build_world.py <pack>`. It also takes the painted fireworks out of the night sky and makes the place of the bonus from `new-art/9-scene-total.png`, without the Lian painted in it |
| Zodiac wheel: turns once after the wind, then its animal stays beside the moon gate | `flower-dynasty-web/zodiac.js` and `zodiac.css`, usable in other games. Multipliers: `FD.ZODIAC` in `game-data.js`, chances: `TUNE.zodiac` in `demo.js` (`null` = no wheel); event `zodiac`, `animal` in a win. Pictures: `python flower-dynasty/build_zodiac.py <folder with the two fonts>` (free fonts, links in the file; petals and leaves come from `build_scenes.py`). Painted animals: save them as `new-art/zodiac-animals.png` and run it again |
| Start screen, bonus page, bonus start (lotus window), total win (two wheels of the window turn against each other behind the amount) | `flower-dynasty-web/scenes.js` and `scenes.css`, usable in other games. Pictures: `python flower-dynasty/build_scenes.py` (window from the six parts in `new-art/window-parts.png`; `PARTS` there and `KINDS` in `scenes.js` hold the same places). Sounds of the parts: `petal`, `glass`, `leaf`, `plate`, `gem` |
| Wins on the reels: symbols light up and move from left to right, no lines | `style.css` from `.sym.hit` on (`--move` is each symbol's own movement), `mark()` in `game.js`. `INSIDE` in `game.js`: what happens inside a symbol (light, petals). All sizes are whole pixels, so nothing shifts when a symbol starts to move. `veil()`: symbols that pass behind a kept lotus fade out. `ripple()`: wave through the grid when a lotus opens. `camera()`: zoom on a reel that can bring the third lantern |
| Win screen: BIG 20×, SUPER 50×, MEGA 150×, EPIC 500×, MAX at the cap | `flower-dynasty-web/winshow.js` (steps, coins, timing at the top) and `winshow.css`, usable in other games. Pictures and the dancing Lian's skeleton: `python flower-dynasty/build_win.py` (`--check` draws the skeleton). Look at it with http://localhost:8137/?win : buttons for every step, for the lantern zoom with the bonus start, and for the total win (prototype only, in `demo.js`) |
| Finished prompts, to reuse | `flower-dynasty/prompts.md` |
| Prompts that are still open, in order | `flower-dynasty/prompts-animation.md`, shown at http://localhost:8137/prompts/ |

**Found while building:** if Lian stays and respins go on without a limit, the base game pays about 280× per spin. So respins
bring no new lotuses, and her arrival gives one last spin (after the fan not even that: the reels pay again at once). Respins also end when no lotus can open any more. The real maths needs the same limit.

**To do:** `flower-dynasty/TODO.md`.

Every free spin more is worth much more than the one before, because lotuses stay: 12 spins pay four to five times as much as 8.
With 16 spins for 5 lanterns the bought bonus paid back 200%, therefore 8, 10, 12. The zodiac wheel multiplies by 2 on average (Rat, Rabbit and Goat only by 1), so fewer lotuses land in the
free spins than before (`lotusFree`), and Lian's Festival (SUPER) costs 500× instead of 300×.

**A reel that turns into Lian never lowers a win:** she is wild, so every line keeps at least what it had (500,000 reels checked, none worse). She never steps onto a reel with a lantern, and no gift makes a win smaller that is still open (gate, Lian's Dance).

**Rough numbers of the demo** (return as a share of the price, very uneven): BASE 98%, BOOST 97%, MOON 98%, BONUS 93%, DANCE 96%, SUPER 95%; Lian comes in 1 of 37 normal spins; a win in 1 of 5 normal spins, the bonus 1 in 150.

**Stake review:** run on 2026-12-17, everything found is fixed except the RTP. Made-up rounds only start on localhost; on a website without a game server the game shows
"Connection problem". A replay opens with mode, bet and real cost, has Play and Play again, and no betting buttons. Windows below 576 px width get a layout of their own (`.tiny`).

**Still open:** real maths (RTP, hit rates, 10,000× cap are placeholders).
`<pack>` is now `Downloads/lotus_dynasty_individual_assets_with_backgrounds`.
