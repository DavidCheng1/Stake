"""Turnstone Forge board, calmed: the glowing grid lines and cracks inside the play area are painted out (they drowned the
symbols), the stone is darkened a little, and every cell becomes a shallow sunken socket with a dark seam between the
cells. A faint trace of the cracks stays for warmth. Reads the original from git (HEAD) so it can be re-run."""
import os, subprocess, io
import numpy as np, cv2
from PIL import Image

ROOT = r"C:\Users\DAJABS\Github\Stake"
SCR = os.path.join(ROOT, "imagegen-out")  # previews (ignored by git)
raw = subprocess.run(["git", "-C", ROOT, "show", "23914b0:turnstone-web/assets/board.webp"], capture_output=True, check=True).stdout
im = np.asarray(Image.open(io.BytesIO(raw)).convert("RGBA")).copy()
S = im.shape[0]                       # 1600
k = S / 820
P0, CELL = 50.225 * k, 719.55 / 7 * k
x0, x1 = round(P0), round(P0 + 7 * CELL)
rgb = im[..., :3].copy()
inner = rgb[x0:x1, x0:x1].copy()
hsv = cv2.cvtColor(inner, cv2.COLOR_RGB2HSV).astype(np.float32)
r, g, b = [inner[..., i].astype(np.float32) for i in range(3)]
hot = ((r > 120) & (r - b > 60) & (hsv[..., 1] > 110)) | ((r > 200) & (g > 120)) | ((r > 70) & (r - b > 30) & (hsv[..., 1] > 90))
hot = cv2.dilate(hot.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
stone = cv2.inpaint(cv2.cvtColor(inner, cv2.COLOR_RGB2BGR), hot, 9, cv2.INPAINT_TELEA)
stone = cv2.cvtColor(stone, cv2.COLOR_BGR2RGB).astype(np.float32)
stone = cv2.bilateralFilter(stone.astype(np.uint8), 9, 30, 9).astype(np.float32)
# darker, a little less saturated
grey = stone.mean(2, keepdims=True)
stone = (grey + (stone - grey) * .8) * .82
# a faint trace of the cracks (only the hot core, not the halo)
core = ((r > 170) & (r - b > 90)).astype(np.float32)
core = cv2.GaussianBlur(core, (0, 0), 1.2)[..., None]
stone = stone * (1 - .22 * core) + inner.astype(np.float32) * .22 * core
# the sockets: each cell darkens toward its edges (no light direction, the board turns), dark seams between the cells
n = x1 - x0
yy, xx = np.mgrid[0:n, 0:n].astype(np.float32)
cy, cx = (yy % CELL) / CELL, (xx % CELL) / CELL
d = np.minimum(np.minimum(cx, 1 - cx), np.minimum(cy, 1 - cy)) * CELL      # px to the nearest cell edge
shade = 1 - .38 * np.exp(-d / 9)                                            # the sunken rim
seam = np.clip(1 - (d - 1.2) / 1.6, 0, 1)                                   # the 3 px seam
ridge = np.exp(-((d - 5.5) / 2.2) ** 2) * .10                               # a soft lip just inside the seam
out = stone * shade[..., None] + np.array([255, 190, 130], np.float32) * ridge[..., None] * .5
out = out * (1 - seam[..., None]) + np.array([14, 9, 9], np.float32) * seam[..., None]
rgb[x0:x1, x0:x1] = out.clip(0, 255).astype(np.uint8)
im[..., :3] = rgb
Image.fromarray(im, "RGBA").save(os.path.join(ROOT, "turnstone-web", "assets", "board.webp"), "WEBP", quality=90, method=6)
Image.fromarray(im[..., :3]).resize((800, 800), Image.LANCZOS).save(os.path.join(SCR, "board_new.png"))
print("board written")
