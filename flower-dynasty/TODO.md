# Flower Dynasty: to do

Written down on 2026-12-16, nothing of it is started. "User" = asked for, "idea" = Claude's suggestion, not decided.

## Next round (user)

1. **A lotus that stays looks cut off.** The kept lotus (`.hold` in `style.css`) is a solid box with a straight gold edge.
   Symbols passing on the reel behind it end hard at that edge, and their tips show above it.
   - Idea: no box. The lotus floats over the reel with a soft glow, and the reel fades out around it.
2. **Lian at the bonus: a video instead of the hop.** The user makes it in their own chat, not here (no API costs).
   First step of the round: prompt and reference pictures on the prompts page (`prompts-animation.md`).
   - Today's hop: `mood(2, true)` after the lanterns in `game.js`.
   - Idea: 2 to 3 seconds in her place on the right. She lifts the lotus, it lights up and flies to the middle, where the
     window builds. First and last picture = exactly her pose in the game, so the live Lian takes over without a jump.
     Plain green background, camera still, whole body in the picture.
   - To solve: video without background must also run on iPhones (for example colour and mask side by side, put together in WebGL).
   - Videos 1 to 3 on the page are older full scenes and do not fit this.
3. **Lotus window from its own parts.** Cut pieces of one picture look cut. The user is willing to generate the parts.
   - Write a prompt for one sheet, every part painted whole, with space around it: centre disc, ring, petal, small lotus,
     leaf pair, perhaps one gold ornament. Reference: `new-art/Background bonus.png`.
   - **A different sound per part.** Idea: leaves, petals and lotuses each have their own sound, rising in pitch, and a deep
     gong when the disc closes. Can be made with `make_audio.py`, no costs.
4. **New total win.** Lian filling the whole screen is too much, and it is just a picture. Preferably made in code.
   - Idea: no Lian. The bonus room goes dark, the window parts of point 3 come back and form a wreath, the amount counts up
     in its middle, old Chinese coins fall around it. Needs no extra art.
5. **The left side of the screen is empty.** A new mechanic or something else, see below. Needs the user's decision.
6. **The win calculation must not rotate.** The sign under the reels ("0.40 × 3 = 1.20") turns a little when it appears.
   - Cause: `.maths` in `style.css` uses the animation `pop`, which starts tilted by 14 degrees. Give it its own, only fading
     in and growing a little. `pop` stays for the other places.
7. **An own animation for every special symbol,** like the fan or the potion. Today the whole picture only tilts or sways.
   - Idea: something happens inside the symbol. The fan folds open, the potion sloshes and bubbles, the crown's jewels light up
     one after another, light runs through the crystal, petals circle the moon, the flame in the lantern flares up.
   - The fan, the potion and the crown probably need their parts as separate pictures (prompts), the others may work in code.
8. **Cooler effects in the grid when spinning.** The user's two ideas, try both and compare:
   - A purple light at the bottom of the grid, behind the symbols, into which they disappear.
   - The symbols fall: the old ones drop out at the bottom, the new ones fall in from above.
   - Keep in mind: about 2 seconds per spin, the zoom on the third lantern and turbo must still work.
9. **Be more creative in general.** Start the round with a few bold ideas for the whole game to choose from, before building.

## The left side (idea)

**Moon gate:** a round Chinese garden gate on the left that turns with every spin and shows one picture. Most of the time only
clouds; sometimes "every lotus opens one step", "one more lotus lands", "win ×2", or Lian looks through it and comes to a reel.
In the bonus it never shows clouds. On phones it sits small above the reels.

- It changes the maths, so decide before the real maths is made.
- It needs art: the gate and 4 or 5 small pictures.
- Not possible: filling something up over many spins. On Stake every spin is a finished result of its own.
- Smaller way without new maths: three large lanterns there that light up with the lanterns on the reels.

## What else could be better (ideas, most important first)

1. Real maths. Payouts and chances are still made up, and every feature above depends on them.
2. The bonus button only shows the studio logo. Nobody can tell that it opens the bonus page.
3. Letters are as large and colourful as crown and moon. Make them a little smaller and calmer.
4. Lian is visible twice when she is on a reel. She should leave her place and step onto it.
5. MEGA and EPIC lie on top of each other for a moment while the win climbs.
6. Sounds and music are synthesized. Listen to them, then replace the most important ones.
7. Test on a real phone. Replay screen and Stake review run are missing.

## Waiting for the user's permission

- New art for Lian on the reel, with animation and a more detailed lotus circle.
- Commit of everything since `e59fb56`.
