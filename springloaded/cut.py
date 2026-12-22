"""Spring Loaded cut-out: the art has no green at all, so every green-tinted pixel of a take is backdrop.

    py springloaded/cut.py file <take.png> <out.webp|png> [--max 600] [--flecks] [--grey]
    py springloaded/cut.py sheet <sheet.png> <name> [<name> ...]     (imagegen-out/<name>/take-NN.png -> -clean.png)

How it keys:
  the backdrop colour is measured on the picture's border (Gemini paints pure green, Grok a darker green), and its
  greenness (g - max(r, b)) sets the thresholds: below 12 % of it opaque, above 45 % transparent, linear between
  (the anti-aliased outline);
  a 14 px band at the canvas border is cleared (models paint a dark strip along the edge);
  colour despilled (green pulled down to max(r, b));
  small pieces that do not touch the main art are removed (specks), unless --flecks (a poof keeps its snowballs);
  trimmed to the art with a 4 px margin; --max scales the longer side down; --grey drops all colour.
"""
import argparse
import sys
from collections import deque

import numpy as np
from PIL import Image, ImageDraw

ROOT = r"C:\Users\DAJABS\Github\Stake\imagegen-out"


def components(mask):
    h, w = mask.shape
    lab = np.zeros((h, w), np.int32)
    sizes = [0]
    cur = 0
    ys, xs = np.nonzero(mask)
    for sy, sx in zip(ys, xs):
        if lab[sy, sx]:
            continue
        cur += 1
        q = deque([(sy, sx)])
        lab[sy, sx] = cur
        n = 0
        while q:
            y, x = q.popleft()
            n += 1
            for ny, nx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not lab[ny, nx]:
                    lab[ny, nx] = cur
                    q.append((ny, nx))
        sizes.append(n)
    return lab, np.array(sizes)


def clean(path, flecks=False, grey=False):
    raw = np.array(Image.open(path).convert("RGB")).astype(np.float32)
    r, g, b = raw[..., 0], raw[..., 1], raw[..., 2]
    green = g - np.maximum(r, b)
    ring = np.concatenate([green[20:40].ravel(), green[-40:-20].ravel(), green[:, 20:40].ravel(), green[:, -40:-20].ravel()])
    gb = max(60.0, float(np.median(ring)))
    lo, hi = 0.12 * gb, 0.45 * gb
    alpha = np.clip((hi - green) / (hi - lo), 0, 1)
    band = 14
    alpha[:band], alpha[-band:], alpha[:, :band], alpha[:, -band:] = 0, 0, 0, 0
    g2 = np.minimum(g, np.maximum(r, b))
    solid = alpha > 0.35
    small = solid[::2, ::2]
    lab, sizes = components(small)
    if len(sizes) > 1:
        big = sizes[1:].max()
        limit = 40 if flecks else max(60, big * 0.002)
        dropmask = (sizes < limit)[lab] & small
        drop = np.repeat(np.repeat(dropmask, 2, 0), 2, 1)[: alpha.shape[0], : alpha.shape[1]]
        alpha[drop] = 0
    if grey:
        lum = 0.299 * r + 0.587 * g2 + 0.114 * b
        r, g2, b = lum, lum, lum
    out = np.dstack([r, g2, b, alpha * 255]).clip(0, 255).astype(np.uint8)
    im = Image.fromarray(out, "RGBA")
    bbox = im.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
    if bbox:
        x0, y0, x1, y1 = bbox
        im = im.crop((max(0, x0 - 4), max(0, y0 - 4), min(im.width, x1 + 4), min(im.height, y1 + 4)))
    return im


def save(im, out, longest=0):
    if longest and max(im.size) > longest:
        s = longest / max(im.size)
        im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    if out.lower().endswith(".webp"):
        im.save(out, "WEBP", quality=90, method=6)
    else:
        im.save(out)
    return im


def sheet(out, names, cell=300):
    tiles = []
    for n in names:
        k = 1
        while True:
            p = f"{ROOT}/{n}/take-{k:02d}.png"
            try:
                im = clean(p, flecks="poof" in n)
            except FileNotFoundError:
                break
            im.save(f"{ROOT}/{n}/take-{k:02d}-clean.png")
            tiles.append((f"{n} {k}", im))
            k += 1
    cols = 4
    rows = (len(tiles) + cols - 1) // cols
    s = Image.new("RGBA", (cols * cell, rows * (cell + 20)), (150, 150, 150, 255))
    d = ImageDraw.Draw(s)
    for i, (label, im) in enumerate(tiles):
        t = im.copy()
        t.thumbnail((cell - 10, cell - 10), Image.LANCZOS)
        x, y = (i % cols) * cell, (i // cols) * (cell + 20)
        s.alpha_composite(t, (x + (cell - t.width) // 2, y + 5))
        d.text((x + 6, y + cell + 4), label, fill=(0, 0, 0))
    s.convert("RGB").save(out)
    print(out, len(tiles), "takes")


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "sheet":
        sheet(sys.argv[2], sys.argv[3:])
        sys.exit()
    p = argparse.ArgumentParser()
    p.add_argument("mode", choices=["file"])
    p.add_argument("src")
    p.add_argument("out")
    p.add_argument("--max", type=int, default=0)
    p.add_argument("--flecks", action="store_true")
    p.add_argument("--grey", action="store_true")
    a = p.parse_args()
    im = save(clean(a.src, a.flecks, a.grey), a.out, a.max)
    print(a.out, im.size)
