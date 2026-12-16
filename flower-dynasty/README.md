# Flower Dynasty (prototype)

5x4 reels, 10 lines. Run it: double-click `flower-dynasty/play.bat` (needs Python), it opens http://localhost:8137/.
Lian's panel opens the game on the middle reel. With http://localhost:8137/?lian every normal spin brings it too, after the
lotus has opened three times, about 10 seconds (prototype only, in `demo.js`).

**Idea:** lotuses are wilds on reels 2 to 4. Every win a lotus is in opens it one stage (×1, ×2, ×3), it stays and the rest
spins again. A win in full bloom calls Lian: she fills the reel as a wild with ×5. 3 lanterns start 8 free spins in which
lotuses and Lian stay, and Lian grows by 1 with every win.

| Part | File |
| --- | --- |
| Page, look, logic | `flower-dynasty-web/index.html`, `style.css` (colours and sizes in `:root`; the bet bar is plain CSS without theme art, meant as the standard for later games), `game.js` |
| From the earlier games | `rgs.js` (unchanged), `loader.js` (only the name of the saved sound setting) |
| **Demo rounds, to be deleted** | `flower-dynasty-web/demo.js`: makes rounds up in the browser, in the event format of math-sdk |
| Rough check of the demo rounds | `node flower-dynasty/simulate.js` |
| Music and sounds, synthesized | `python flower-dynasty/make_audio.py` (numpy, ffmpeg) |
| Small pictures from the source art | `python flower-dynasty/build_assets.py <individual_assets> <ui_drafts>` (logo: `logo-source.png`, letters: `letters.png`, symbol colours: `COLOURS`, closed and half-open wild: `wild_stages.py`) |
| Lian's movement (hair, cloth, tassels, breathing, blink, laugh, jump) | Layers, faces and skeleton: `python flower-dynasty/lian_rig.py <pack>/character/empress_original.png`. Played live by `flower-dynasty-web/puppet.js`, which works for any character with such a folder (`assets/lian/`). Without WebGL, or with reduced motion, the still picture stays |
| Picture prompts | `flower-dynasty/prompts.md` |
| Animation pictures and videos to generate | `flower-dynasty/prompts-animation.md`, shown with its reference pictures at http://localhost:8137/prompts/ |

**Found while building:** if Lian stays and respins go on without a limit, the base game pays about 280× per spin. So respins
bring no new lotuses, and her arrival gives one last spin. The real maths needs the same limit.

**Still open:** new poses for Lian (need new drawings), real maths (RTP, hit rates,
10,000× cap are placeholders), win screens with art, replay screen, Stake review run.
