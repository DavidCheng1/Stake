"""Recolours the cream (beige paper) panels of a painted prop into a deep colour, keeping the paint's grain and the ink
lines; only inside the given boxes (fractions of the picture), so cream bulbs, highlights and trim elsewhere stay.
    darken_panel.py in.webp out.webp "#173523" x0,y0,x1,y1 [x0,y0,x1,y1 ...]"""
import sys
import numpy as np
from PIL import Image

src, dst, hexcol, *boxes = sys.argv[1:]
im = np.array(Image.open(src).convert("RGBA")).astype(np.float32); H, W = im.shape[:2]
rgb = im[..., :3] / 255; mx = rgb.max(2); mn = rgb.min(2); sat = (mx - mn) / np.maximum(mx, 1e-5)
r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
cream = np.clip((mx - .52) / .26, 0, 1) * np.clip((.42 - sat) / .14, 0, 1) * ((r >= b) * 1.0)   # light, unsaturated, warm
inside = np.zeros((H, W), np.float32)
for bx in boxes:
    x0, y0, x1, y1 = (float(v) for v in bx.split(","))
    inside[int(y0 * H):int(y1 * H), int(x0 * W):int(x1 * W)] = 1
w = (cream * inside)[..., None]
lum = rgb @ np.array([.299, .587, .114], np.float32); med = np.median(lum[(cream * inside) > .9]) if ((cream * inside) > .9).any() else 1
tex = np.clip(1 + (lum / med - 1) * 1.4, .75, 1.3)[..., None]
target = np.array([int(hexcol[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255
out = rgb * (1 - w) + np.clip(target * tex, 0, 1) * w
Image.fromarray(np.dstack([out * 255, im[..., 3]]).clip(0, 255).astype(np.uint8), "RGBA").save(dst, "WEBP", quality=88, method=6)
print(dst, "recoloured", int(((cream * inside) > .5).sum()), "px")
