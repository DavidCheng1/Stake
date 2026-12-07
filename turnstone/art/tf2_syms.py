"""Turnstone Forge symbols v3 (the soul forge reskin, in the style of the user's character drawing): picks each symbol
from the painted sheets in imagegen-out (take-NN-cut.png), removes the magenta fringe, adds one thin black outer stroke
(the art is ink-drawn already; the stroke only keeps every silhouette clear on the dark board) and keeps the drawn
texture (no smoothing, unlike tf_syms.py for the cartoon set). Writes the 640 px stills (turnstone/symbols, which
tools/sprites/symanim.py --game tf films) and the 256 px game symbols (turnstone-web/assets/sym). The game's symbol ids
stay: anvil (sword on the anvil), gauntlet (the fist in red wraps), crown (the skull with the scarf), salamander (the top
symbol: the character's mask), wild (the Soul Orb), eye (the scatter).

    math-sdk\\env\\Scripts\\python.exe turnstone\\art\\tf2_syms.py [--preview]

--preview writes imagegen-out/tf2-syms-preview.png only (old and new side by side on the board colour)."""
import os, sys
import numpy as np, cv2
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(ROOT, "imagegen-out")
OUT_GAME = os.path.join(ROOT, "turnstone-web", "assets", "sym")
OUT_HI = os.path.join(ROOT, "turnstone", "symbols")
LOW, HIGH, SCAT = ("tf2-syms-low-b", 4, 2), ("tf2-syms-high-b", 2, 2), ("tf2-scatter", 3, 1)  # sheet, columns, rows
PICK = {  # id: (sheet, take, row, col)
    "fire": (LOW, 1, 0, 0), "frost": (LOW, 1, 0, 1), "violet": (LOW, 1, 0, 2), "gold": (LOW, 1, 0, 3), "jade": (LOW, 1, 1, 0),
    "wild": (LOW, 1, 1, 1), "eye": (LOW, 2, 1, 2),
    "anvil": (HIGH, 2, 0, 0), "gauntlet": (HIGH, 2, 0, 1), "salamander": (HIGH, 2, 1, 0), "crown": (HIGH, 2, 1, 1)}
if "--scatter" in sys.argv:  # --scatter T C: the scatter from tf2-scatter take T, candidate C (0 lantern, 1 mask, 2 stone)
    i = sys.argv.index("--scatter"); PICK["eye"] = (SCAT, int(sys.argv[i + 1]), 0, int(sys.argv[i + 2]))
WORK, STROKE = 768, 4
# share of the canvas each symbol fills: the stones a little smaller (equal visual area), the high symbols bigger
FILL = {"fire": .95, "frost": .95, "violet": .90, "gold": .88, "jade": .86, "anvil": 1.0, "gauntlet": .96, "crown": .98,
        "salamander": 1.0, "wild": .97, "eye": .97}
INK = np.array([14, 12, 16], np.float32)  # the outline colour: ink black

sheets = {}
def sheet(d, t):
    if (d, t) not in sheets:
        im = np.asarray(Image.open(os.path.join(SRC, d, f"take-{t:02d}-cut.png")).convert("RGBA"))
        a = (im[..., 3] > 24).astype(np.uint8)
        n, lab, st, cen = cv2.connectedComponentsWithStats(a, 8)
        sheets[d, t] = (im, lab, st, cen)
    return sheets[d, t]

def cut(sh, t, r, c):
    (d, cols, rows) = sh
    im, lab, st, cen = sheet(d, t)
    H, W = im.shape[:2]
    keep = [i for i in range(1, len(st)) if st[i, 4] > 60 and int(cen[i][0] // (W / cols)) == c and int(cen[i][1] // (H / rows)) == r]
    m = np.isin(lab, keep)
    ys, xs = np.nonzero(m)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    rgba = im[y0:y1, x0:x1].copy()
    rgba[..., 3] = np.where(m[y0:y1, x0:x1], rgba[..., 3], 0)
    return rgba

def clean(rgba, fill):
    h, w = rgba.shape[:2]
    s = (WORK - 2 * (STROKE + 4)) * fill / max(h, w)
    sym = cv2.resize(rgba, (round(w * s), round(h * s)), interpolation=cv2.INTER_AREA)
    can = np.zeros((WORK, WORK, 4), np.uint8)
    oy, ox = (WORK - sym.shape[0]) // 2, (WORK - sym.shape[1]) // 2
    can[oy:oy + sym.shape[0], ox:ox + sym.shape[1]] = sym
    rgb, a = can[..., :3].astype(np.float32), can[..., 3].astype(np.float32) / 255
    # magenta fringe: semi-transparent or pink-cast pixels at the rim take the ink colour
    rim = cv2.dilate((a > .02).astype(np.uint8), None) - cv2.erode((a > .98).astype(np.uint8), np.ones((5, 5), np.uint8))
    pink = (rgb[..., 0] - rgb[..., 1] > 50) & (rgb[..., 2] - rgb[..., 1] > 50)
    rgb[(rim > 0) | (pink & (a < 1))] = INK
    # one thin even outer stroke from the silhouette, the drawing itself untouched
    solid = (a > .5).astype(np.uint8)
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * STROKE + 1, 2 * STROKE + 1))
    stroke = cv2.GaussianBlur(cv2.dilate(solid, k).astype(np.float32), (0, 0), 1.0)
    inner = cv2.GaussianBlur(cv2.erode(solid, np.ones((3, 3), np.uint8)).astype(np.float32), (0, 0), .8)
    out_rgb = rgb * inner[..., None] + INK * (1 - inner[..., None])
    out_a = np.maximum(stroke, inner)
    return np.dstack([out_rgb, out_a * 255]).clip(0, 255).astype(np.uint8)

done = {n: Image.fromarray(clean(cut(*PICK[n]), FILL[n]), "RGBA") for n in PICK}
if "--preview" in sys.argv:
    cell = 140
    pv = Image.new("RGBA", (len(done) * cell, 2 * cell), (26, 30, 40, 255))
    for i, n in enumerate(PICK):
        old = os.path.join(OUT_GAME, n + ".webp")
        if os.path.exists(old):
            o = Image.open(old).convert("RGBA").resize((cell - 16, cell - 16), Image.LANCZOS); pv.alpha_composite(o, (i * cell + 8, 8))
        pv.alpha_composite(done[n].resize((cell - 16, cell - 16), Image.LANCZOS), (i * cell + 8, cell + 8))
    p = os.path.join(SRC, "tf2-syms-preview.png"); pv.save(p); print(p)
else:
    os.makedirs(OUT_HI, exist_ok=True)
    for n, im in done.items():
        im.resize((640, 640), Image.LANCZOS).save(os.path.join(OUT_HI, n + ".webp"), "WEBP", quality=92, method=6)
        im.resize((256, 256), Image.LANCZOS).save(os.path.join(OUT_GAME, n + ".webp"), "WEBP", quality=90, method=6)
    print("wrote", len(done), "symbols to", OUT_HI, "and", OUT_GAME)
