# Spring Loaded: production brief

An original Stake Engine slot. Working title **Spring Loaded** (the name still has to be checked against existing
slots before release). The playable prototype is `prototype/index.html`; the rules below are the prototype's.

## Prompt for Claude (paste this to continue the work)

> We are making the art and animation for Spring Loaded, our next Stake Engine slot. Read `springloaded/README.md`
> first: the game, the style bible, the cast, the asset list, the budget rules and the order of work are all there.
> The prototype (`springloaded/prototype/index.html`) shows the mechanic; keep its rules.
>
> Work in the order of "Order of work" below, one step at a time, and show me each step's picks (contact sheets)
> before the next one. Stills are painted with the image-gen skill (Gemini), animations with the higgsfield skill
> (or Gemini video as a fallback). Spend the Higgsfield credit only on the character animations, one test clip
> first. Tell me how many pictures and clips each step costs before you paint them; ask before more than about
> 12 pictures or 3 clips in one go.
>
> Rules: everything original. The style reference I showed (a 1930s rubber-hose mining slot by another studio) is
> for the feel only: never pass it to a model, never copy its characters (no miners, no dynamite, no pickaxes, no
> lanterns as symbols), its layout details or its lettering. Our world is a toy shop on Christmas Eve. No Cuphead or
> Disney characters or look-alikes. Numbers and words that change are HTML, never painted; only the logo and the
> letters on the toy blocks are painted. No glows, no gradient plates, no sparkle twinkles, no light rays (Stake
> rejected Turnstone for exactly those). Edges cut clean, nothing chopped by the canvas.

## The game (from the prototype)

- 6 × 5 shelves, **pay anywhere**: 8 or more of the same toy pay. Winning toys go poof, new ones tumble in.
- Every tumble turns the crank of the **Jack**'s box one notch (4 lamps on the box). On the 4th notch the Jack
  pops out with a sign: a multiplier (×2, ×3, ×5, ×10, rarely ×25) on the whole spin. Pops in one spin add up.
- **Wind-up key (wild):** counts as one of every toy (a toy still needs one of its own); every key in a win turns
  the crank one extra notch.
- **Wound Up** (free spins): 3 presents give 10 spins; 4 give **Super Wound Up** (10 spins with the Jack already out at
  ×10, the same as the bought one); 5 or more open the hidden bonus, **Midnight Wound Up**: 15 spins, the Jack out at
  ×10 and the crank turning two notches every spin.
  Every free spin turns the crank by itself; the crank and the multiplier carry over and keep growing. The room turns
  to midnight for the bonus (bg-*-fs.webp). 3 presents in the bonus: +5 spins. **Buys:** Wound Up 52×, Super Wound Up 67× (10 spins, the Jack
  starts at ×5).
- Prototype balance (simulated, not final math): ~96 % RTP (base ~58 %, bonus ~42 %), wins on 44 % of spins, a pop
  every ~14 spins, Wound Up every ~140 spins. Final math goes through `templates/stake-3star` later.
- The playable prototype with the real art is `prototype/index.html` (assets in `prototype/assets/`); the first one
  with drawn-in-code art is `prototype/v1-placeholder-art.html`.

## Style bible

- **Era:** a 1930s rubber-hose cartoon short. Black ink outlines with a slightly uneven, hand-inked line weight;
  pie-cut eyes; white four-finger gloves; rubber-hose arms and legs; round big shoes; bouncy, squashy poses.
- **Tone:** printed in black and white: paper white, three or four flat greys and a soft grey wash for shading,
  pure black for the darkest shapes. Slight paper texture is fine; it is added in the game as a light grain overlay,
  not painted into every asset.
- **Accent colours, only two:** Christmas **red** (`#b5392b`) and **brass gold** (`#dca43a`). They mark what matters:
  the Jack's box and his sign, the presents (scatter), the notch lamps, the logo, the buy button, wins. Everything
  else stays grey. (A small pine green is allowed only on the garland.)
- **Christmas, winter:** snow outside the shop window, a garland, wrapped presents, a little tree in the background;
  the cast wear winter things (red knitted scarves and bobble hats, caps of snow, holly sprigs, sleigh bells).
  Holly is drawn **grey with red berries** (no green). Winning toys vanish in a **snow poof**. No Santa hats, no
  reindeer: it must still feel right in February.
- **Picks so far:** `concept/` (jack, drummer, teddy, horse, mouse, train, present, snowpoof; sheet:
  `concept/cast-winter-sheet.png`). Later pictures use `concept/jack.webp` as the style reference. Cut takes with
  `springloaded/cut.py` (keys by greenness; see the margin note in it).
- **Never:** glows, gradient plates, airbrush sheen, sparkle stars, light rays, lens flares, 3D-render look, photo
  textures, text other than the logo and block letters.
- **Motion:** held poses and snappy timing like the era: 12 frames per second ("on twos") for characters, squash and
  stretch, anticipation before every big move, everything bouncing to one beat. The Jack's box shakes harder with
  every notch.

## Cast

- **The Jack** (hero, left of the board): a clown head on a coiled spring in a red-and-gold box with a side crank and
  four lamps on the front. Pointed hat with a pompom, ruff collar, round red nose, big grin, white gloves. Cheeky,
  impatient. States: rattling in his box (lid lifting, an eye peeking), POP (springs out, holding up a blank sign:
  the number is HTML), laughing outside, diving back in.
- **The Drummer** (sidekick, right of the board): a wind-up toy soldier with a tall hat and a key in his back,
  playing a toy drum. He builds the tension: a slow drum roll that speeds up with every notch. States: idle (marching
  on the spot), drum roll, startled at the pop (hat flies off), cheering at a big win.

## Assets

| # | Asset | Size in game | How |
|---|---|---|---|
| 1 | The Jack: character sheet (box closed, peeking, popped with blank sign) | ~300 px tall | still, then video |
| 2 | The Drummer: character sheet (idle, drumming, startled) | ~360 px tall | still, then video |
| 3 | High symbols: teddy bear, rocking horse, wind-up mouse, toy train | 110 px cell | still each |
| 4 | Low symbols: wooden alphabet blocks A, K, Q, J | 110 px cell | still each |
| 5 | Scatter: wrapped present (red paper, gold ribbon) | 110 px cell | still |
| 6 | Poof cloud (3 frames) | 110 px cell | stills |
| 7 | Background: the toy shop at night, landscape 16:9 and portrait 9:16 | full screen | still, `--bg none` |
| 8 | Board frame: wooden shelf cabinet, 6 × 5 open cells | ~700 px wide | still |
| 9 | Logo: "Spring Loaded", 1930s title-card lettering, a coiled spring in it | ~500 px wide | still |
| 10 | UI: blank sign, blank win plaque, spin button, buy-button tag, lit and unlit lamp | small | stills |

Animation, by cost:
- **Free (in code):** symbols landing (squash), win wobble, poof, the box shaking, lamps lighting, the logo's
  letters bouncing in, the multiplier sign flying to the board, the line boil (desktop only; phones skip it).
- **Paid (Higgsfield, ~$5):** the Jack's rattle loop, the Jack's pop, the Drummer's idle loop, drum roll loop and
  startled reaction: 5 clips of about 4 seconds, filmed on a flat green backdrop, keyed with `tools/video/alpha.py`,
  played at 12 fps. One test clip first to learn the real cost and quality; the cheapest model that keeps the style.

## Order of work

1. **Style anchor:** the Jack, 3 takes. When picked, it is the reference for every later picture.
2. The Drummer and the four high symbols (2 takes each).
3. Low blocks, present, poof frames.
4. Background (both formats), board frame, logo, UI pieces.
5. Put the stills into a copy of the prototype and check it on desktop and phone.
6. Animation: one test clip of the Jack, then the rest within the budget.
7. Concept check with the user, then math (`templates/stake-3star`) and the real frontend.

## Production build (2026-12-16)

- **Math** `math-sdk/games/spring_loaded` (from Turnstone's release layer + pay-anywhere rules): 6x5 pay anywhere,
  tumbles, the crank (a notch per tumble, two per key reel in a win, one per free spin; 4 = a pop, x2/x3/x5/x10/x25,
  pops add up, the whole spin's win multiplied at its end), the key as an expanding wild (keys only on the middle two
  reels), presents 3/4/5+ -> Wound Up 10 / Super Wound Up 10 at x10 / Midnight 15 at x10 with two notches a spin,
  +5 on 3 in the bonus (`tiers.py` measures each tier: about 85x / 145x / 390x). Modes: base 1x, boost (Chance x3) 2x,
  woundup 90x (lands with exactly 3 presents), superwound 150x (exactly 4), mystery 50x (Mystery Present, Dec 22: one
  spin, about 60 % no bonus, 30 % Wound Up, 8 % Super, 2 % Midnight; release.py's tiers scale the odds to 96 % and
  its fences find each tier's books by the trigger's "tier" record), cap 25,000x, all at 96.00 %. Quick run:
  `run.py 20000 5000`; full run `run.py --batch 5000`.
  `natural.py` measures the rules without the optimizer.
- **Frontend** `springloaded-web` (Turnstone's frame: Maestro Studios loader, dashboard, bonus menu, autoplay, info,
  replay, jurisdiction): the board, the key columns, the Jack (rattle loop + pop clip, lamps and sign in HTML), the
  Nutcracker (idle + walnut crack), intro panels, free-spin intro, win screens, ElevenLabs sounds and music.
  Local: `math-sdk\env\Scripts\python.exe tools\mock_rgs.py --port 8082 --web springloaded-web --publish
  math-sdk/games/spring_loaded/library/publish_files --game spring_loaded`.
- **Audio** `springloaded/audio.py` + `audio.json` (ElevenLabs sound effects and two looping songs).
- **Art** concept picks in `concept/`, Higgsfield takes in `hf-out/`; the cut tool is `springloaded/cut.py`.
