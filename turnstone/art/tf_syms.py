"""Turnstone Forge symbols v2: picks each symbol from the painted sheets (imagegen-out/tf-symbols-v2/take-NN-cut.png),
cleans it (edge-preserving smoothing against AI micro-texture, magenta fringe removed), gives every symbol one even dark
outline, scales all to the same visual size and writes 256 px WebPs. --preview writes a comparison sheet only."""
import sys, os
import numpy as np, cv2
from PIL import Image

ROOT = r"C:\Users\DAJABS\Github\Stake"
SRC = os.path.join(ROOT, "imagegen-out")
OUT = os.path.join(ROOT, "turnstone-web", "assets", "sym")
SCR = os.path.join(ROOT, "imagegen-out")  # previews (ignored by git)
V4 = ("tf-symbols-v4", 4, 3)       # sheet folder, columns, rows: the high symbols, the wild and the eye
V5 = ("tf-symbols-v5-low", 3, 2)   # the low symbols: carved runestones (the user: redo the gems)
NAMES = [["fire", "frost", "violet", "gold"], ["jade", "anvil", "gauntlet", "crown"], ["salamander", "wild", "eye"]]
PICK = {n: (V4, 1, r, c) for r, row in enumerate(NAMES) for c, n in enumerate(row)}   # name: (sheet, take, row, col)
PICK.update({"fire": (V5, 1, 0, 0), "frost": (V5, 1, 0, 1), "violet": (V5, 1, 0, 2), "gold": (V5, 1, 1, 0), "jade": (V5, 1, 1, 1)})
WORK, STROKE = 768, 5
# share of the canvas each symbol fills: the stones smaller (equal visual area), the high symbols bigger
FILL = {"fire": .95, "frost": .95, "violet": .92, "gold": .91, "jade": .88, "anvil": 1.0, "gauntlet": .96, "crown": 1.0,
        "salamander": .98, "wild": .95, "eye": .97}
INK = np.array([38, 20, 14], np.float32)  # the outline colour (dark warm brown)
FINAL = 256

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

DEPINK = {"anvil", "salamander"}   # their fire glow picked up the magenta backdrop: pink turns to fire orange

def depink(rgba):
    f = rgba.astype(np.float32); r, g, b = f[..., 0], f[..., 1], f[..., 2]
    k = np.clip((b - g + 5) / 40, 0, 1) * (r > 140)                     # how magenta a pixel is (fire has less blue than green)
    fire = np.dstack([np.full_like(r, 255), 120 + .35 * g, 40 + .1 * b])
    f[..., :3] = f[..., :3] * (1 - k[..., None]) + fire * k[..., None]
    return f.clip(0, 255).astype(np.uint8)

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
    # smoothing: flatten the painted micro-texture, keep the edges
    flat = rgb.clip(0, 255).astype(np.uint8)
    flat = cv2.bilateralFilter(flat, 5, 16, 3)   # light: only the AI noise, the painted detail stays
    rgb = flat.astype(np.float32)
    # one even outer stroke from the silhouette
    solid = (a > .5).astype(np.uint8)
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * STROKE + 1, 2 * STROKE + 1))
    stroke = cv2.dilate(solid, k).astype(np.float32)
    stroke = cv2.GaussianBlur(stroke, (0, 0), 1.0)
    inner = cv2.GaussianBlur(cv2.erode(solid, np.ones((3, 3), np.uint8)).astype(np.float32), (0, 0), .8)
    out_rgb = rgb * inner[..., None] + INK * (1 - inner[..., None])
    out_a = np.maximum(stroke, inner)
    out = np.dstack([out_rgb, out_a * 255]).clip(0, 255).astype(np.uint8)
    return out

def final(img):
    return Image.fromarray(img, "RGBA").resize((FINAL, FINAL), Image.LANCZOS)

def preview(done):
    bg = Image.open(os.path.join(ROOT, "turnstone-web", "assets", "bg.webp")).convert("RGB")
    names = list(PICK)
    cell = 120
    W = len(names) * cell
    sheet_ = Image.new("RGB", (W, cell * 3 + 20), (28, 18, 16))
    tile = bg.resize((W, round(bg.height * W / bg.width))).crop((0, 300, W, 300 + cell * 3 + 20))
    sheet_.paste(tile)
    for i, n in enumerate(names):
        old = Image.open(os.path.join(ROOT, "turnstone-web", "assets", "sym", n + ".webp")).convert("RGBA").resize((102, 102), Image.LANCZOS)
        new = done[n].resize((102, 102), Image.LANCZOS)
        big = done[n].resize((cell - 4, cell - 4), Image.LANCZOS)
        sheet_.paste(old, (i * cell + 9, 9), old)
        sheet_.paste(new, (i * cell + 9, cell + 9), new)
        sheet_.paste(big, (i * cell + 2, 2 * cell + 12), big)
    p = os.path.join(SCR, "syms_preview.png"); sheet_.save(p); print(p)

done = {n: final(clean(depink(cut(*PICK[n])) if n in DEPINK else cut(*PICK[n]), FILL[n])) for n in PICK}
if "--preview" in sys.argv:
    preview(done)
    big = Image.new("RGBA", (FINAL * 6, FINAL * 2), (34, 22, 18, 255))
    for i, n in enumerate(PICK):
        big.alpha_composite(done[n], ((i % 6) * FINAL, (i // 6) * FINAL))
    p = os.path.join(SCR, "syms_full.png"); big.save(p); print(p)
else:
    for n, im in done.items():
        im.save(os.path.join(OUT, n + ".webp"), "WEBP", quality=90, method=6)
    print("wrote", len(done), "symbols to", OUT)
