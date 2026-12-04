"""Turnstone Forge: the magma board of the free spins and the masks it heats up through.

board-magma.webp: the board painted again, heated (prompts/tf-board-magma.txt, take 2): lava in every seam, the tiles
red-hot at their edges, dark in the middle. Its seams are warped onto the game's cell lines exactly (per axis,
piecewise linear between the detected seams; they were within 3 px) and it takes the board's own alpha.
heat-1/2/3.webp: where the heat has reached at three moments (the seams first, then the tile edges, then everything):
a heat order from the distance to the lava, with a little randomness per tile and the heat rising from below (the lava creeps up the seams, the tiles warm behind it). The game
lays the magma board over the board through these masks one after another, then whole (style.css .b-magma)."""
import os
import numpy as np, cv2
from PIL import Image

ROOT = r"C:\Users\DAJABS\Github\Stake"; A = os.path.join(ROOT, "turnstone-web", "assets")
S = 1600; k = S / 820; P0, CELL = 50.225 * k, 719.55 / 7 * k
board = np.asarray(Image.open(os.path.join(A, "board.webp")).convert("RGBA"))
t = np.asarray(Image.open(os.path.join(ROOT, "imagegen-out", "tf-board-magma", "take-02.png")).convert("RGB").resize((S, S), Image.LANCZOS)).astype(np.float32)

# ---- the seams onto the cell lines
r, g, b = t[..., 0], t[..., 1], t[..., 2]
hot = ((r > 200) & (g > 110) & (b < 120)).astype(np.float32)
def seams(prof):
    prof = np.convolve(prof, np.ones(5) / 5, "same"); out = []
    for i in range(1, 7):
        c = P0 + i * CELL; lo = int(c - 45); out.append(lo + float(np.argmax(prof[lo:lo + 90])))
    return out
sx, sy = seams(hot[200:1400].mean(0)), seams(hot[:, 200:1400].mean(1))
tgt = [P0 + i * CELL for i in range(1, 7)]
def axis_map(src):  # for each target coordinate, where to read in the take
    xs = [0, P0] + tgt + [P0 + 7 * CELL, S - 1]; ys = [0, P0] + src + [P0 + 7 * CELL, S - 1]
    return np.interp(np.arange(S), xs, ys).astype(np.float32)
mx, my = np.meshgrid(axis_map(sx), axis_map(sy))
t = cv2.remap(t, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
print("seams x", [round(v - w, 1) for v, w in zip(sx, tgt)], "y", [round(v - w, 1) for v, w in zip(sy, tgt)])
out = np.concatenate([np.clip(t + .5, 0, 255).astype(np.uint8), board[..., 3:]], -1)
Image.fromarray(out, "RGBA").save(os.path.join(A, "board-magma.webp"), quality=86, method=6)

# ---- the heat order: 0 at the lava, rising into the tiles, a little random per tile, rising from below
r, g, b = t[..., 0], t[..., 1], t[..., 2]
lava = ((r > 190) & (g > 90) & (b < 130)).astype(np.uint8)
lava = cv2.morphologyEx(lava, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
d = cv2.distanceTransform(1 - lava, cv2.DIST_L2, 5)
order = np.clip(d / (CELL * .5), 0, 1)
rng = np.random.default_rng(7)
jit = cv2.resize(rng.uniform(-.12, .12, (7, 7)).astype(np.float32), (round(7 * CELL), round(7 * CELL)), interpolation=cv2.INTER_NEAREST)
pad = np.zeros((S, S), np.float32); x0 = round(P0); pad[x0:x0 + jit.shape[0], x0:x0 + jit.shape[1]] = jit[:S - x0, :S - x0]
pad = cv2.GaussianBlur(pad, (0, 0), 18)
yy = np.linspace(0, 1, S, dtype=np.float32)[:, None]
order = np.clip(order * .42 + pad * .8 + (1 - yy) * .55, 0, 1)
order = cv2.GaussianBlur(order, (0, 0), 6)
for i, th in enumerate((.28, .52, .76), 1):
    m = np.clip((th - order) / .1 + .5, 0, 1)
    m = cv2.resize(m, (400, 400), interpolation=cv2.INTER_AREA)
    rgba = np.zeros((400, 400, 4), np.uint8); rgba[..., :3] = 255; rgba[..., 3] = (m * 255 + .5).astype(np.uint8)
    Image.fromarray(rgba, "RGBA").save(os.path.join(A, f"heat-{i}.webp"), lossless=True, method=6)
# a preview: the board, the three stages and the magma board
prev = []
for i in range(4):
    if i == 0: im = board.astype(np.float32)
    else:
        m = np.asarray(Image.open(os.path.join(A, f"heat-{i}.webp")).resize((S, S), Image.BILINEAR))[..., 3:].astype(np.float32) / 255
        im = board.astype(np.float32) * (1 - m) + out.astype(np.float32) * m
    prev.append(Image.fromarray(im[..., :3].astype(np.uint8)).resize((400, 400)))
prev.append(Image.fromarray(out[..., :3]).resize((400, 400)))
sheet = Image.new("RGB", (2000, 400)); [sheet.paste(p, (i * 400, 0)) for i, p in enumerate(prev)]
sheet.save(os.path.join(ROOT, "imagegen-out", "magma_stages.png"))
print({f: os.path.getsize(os.path.join(A, f)) // 1024 for f in ("board-magma.webp", "heat-1.webp", "heat-2.webp", "heat-3.webp")})
