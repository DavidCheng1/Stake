# Flower Dynasty: to do

"User" = asked for, "idea" = Claude's suggestion, not decided.

## Waiting for the user (prompts at http://localhost:8137/prompts/)

1. **Lian leans out of the moon gate** (`gate-lian.png`, transparent). Then run `build_scenes.py`. Until then her bud drawing stands in.
2. **Painted doors for the moon gate** (`gate-doors.png`), optional. Then run `build_scenes.py`.
3. **The twelve zodiac animals, painted** (`zodiac-animals.png`), optional. Then run `build_zodiac.py` again. Until then simple golden animals from a free font stand in.

## Waiting for the user's decision

- **Symbols (Claude's strict view):** every special symbol contains the same glowing lotus, so they resemble each other and the wild; wild, bonus lantern, moon and the J are all purple;
  wild and bonus have the same kind of sign; the crystal is a common game gem; the letters are flatter than the rest. Proposal: red and gold bonus lantern, jade pendant instead of the crystal, then the letters.
- **Moon gate:** it stays (without it the demo pays about half as much in normal play and a fifth in the bonus) and now says "The moon gate can change your spin" under it. Enough?
- **Ideas left, with sketches** at http://localhost:8137/prompts/ideas.html: living night (looks only) and silk painting (changes the maths,
  so decide before the real maths is made). Not possible: filling something up over many spins, on Stake every spin stands alone.

## Later (ideas)

1. Real maths (about 1½ to 2 working days). Payouts and chances are still made up (rough numbers in `README.md`). Nearly the whole bonus comes from Lian: without weights half of all bought bonuses pay less than 1×.
   The demo now keeps results by size (`TUNE.shape` in `demo.js`, the bonus as it should feel: typical 30× for 100×, 5% under 1×, 19% pay the price back). The optimizer of the real maths needs the same targets.
2. Lian is visible twice when she is on a reel. She could leave her place and step onto it.
3. Sounds and music are synthesized. Listen to them, then replace the most important ones.
4. Test on a real phone.
5. Stake review again before the upload: fill in RTP and max win per mode (`game-data.js`), delete `demo.js`, and let a person look at age, theme, name and the two screen sizes (points 213, 217, 253, 193, 194).

## Done on 2026-12-18, sixth round (not judged by the user yet)

Lantern path in the free spins (every 3 lanterns take the 10, then the J, then the Q off the reels, test button "Lantern path"); Lian's voice is gone completely, also the "Oh?";
the bought bonus is even (weights in the demo); more lanterns in the free spins, the bonus comes in 1 of 240 normal spins instead of 150.

## Done on 2026-12-17, fifth round (not judged by the user yet)

Lian's three gifts (bud, petal, fan) with their own effects, rules and test buttons; Lian comes out of the moon gate with ×10 instead of ×20 in Moon Night; laughs removed; Lian leans out of the moon gate; the
Cancel button on the bonus page no longer leaves its card.

## Done on 2026-12-17, fourth round (not judged by the user yet)

4 special symbols and 5 letters (elixir gone), 4 straight and 6 zigzag lines, new game info page with pictures; wild on all reels, up to five Lians; five ways to play; lanterns in free spins give
more spins; three zodiac animals bring only x1; closed doors on the moon gate; Lian no longer jumps, has six small scenes, follows the mouse, reacts to taps, near misses and bad luck; winning
symbols keep their size and place; symbols fade behind a kept lotus; a hidden tab pauses round and sound.

## Done on 2026-12-17, third round: the points of the Stake review

All currencies with the right decimals, long amounts always fit (bar, bonus page, rules), rules explain all buttons, multipliers, free spins and modes, replay with start window
and Play again, window for a lost connection, social words complete, broken language codes, own layout for 400×225. Open: RTP.

## Done on 2026-12-17, second round (not judged by the user yet)

Zodiac wheel in the painted style of the game (petals, leaves, violet and pink; the red one is kept in `new-art/old/zodiac-red`); the user is fine with its multipliers (Dragon x10 1%, Tiger x5 4%,
Snake, Horse and Monkey x3 20%, the others x2 75%). The rocks beside Lian go on to the right, so nothing is cut off in windows wider than 16:9.

## Done on 2026-12-17

Special symbols move and shine each in their own rhythm; living fireworks instead of the painted ones; lotus flowers and lanterns that send rings over the water; zodiac
wheel in the bonus; the bonus has its own place (palaces, waterfalls, sky full of lanterns) and its own festival song; Lian throws her lotus into the air, it opens and
the lotus window builds around it; her smile has open eyes; both wheels of the total win are whole.

## Done on 2026-12-16 (fourth round)

Lian with petal and with fan on the reel; wild no longer blinks; free spins by number of lanterns; rich background that lives, platform under Lian; effects of their own
in all special symbols; gust of petals that changes the world at the start and the end of the bonus; the reel stays filled after Lian leaves.

## Done on 2026-12-16 (third round)

First drawing of Lian on the reel, alive (`build_reel.py`: breathing, hair, earrings, bud in her hands, blink, smile). Lotus window from 41 whole parts, a sound
per kind, the centre falls in last with the gong. Total win with two wheels turning against each other.

## Done on 2026-12-16 (second round)

Turning reels (chosen by the user; the pond and falling symbols are gone), moon gate that stands still until it gives something,
letters that hop at rest like in Oh, Lilith, kept lotuses without a box, win calculation without turning, own animation inside every special symbol (the fan folds
in code, no picture needed), calmer letters, bonus lantern on the bonus button, MEGA and EPIC no longer overlap, total win without Lian.
