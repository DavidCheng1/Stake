"""An animation sheet painted by Gemini (frames in a grid on flat magenta) into a sprite strip for CSS steps() playback.

    sheet_cut.py sheet.png COLSxROWS out.webp [--size 256] [--frames 0,1,2,...] [--q 80]

The magenta is keyed out everywhere (not only from the border: ring-shaped frames hold magenta inside), and colour is
unmixed from it, so half-see-through smoke and ink edges keep their own colour instead of a pink fringe: a pixel is taken
as a * F + (1 - a) * magenta, with a from how magenta it is (min(r, b) - g). Each cell is cut whole (the artist centred
the frames in their cells), scaled to --size and checked for art against the cell's edges."""
import argparse

import numpy as np
from PIL import Image

M = np.array([255.0, 0.0, 255.0])


def unmix(rgb):
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    d = np.minimum(r, b) - g                      # how magenta: ~255 on the backdrop, <= 0 on neutral or warm art
    a = np.clip(1 - (d - 25) / 170, 0, 1)         # fully opaque below 25, gone above 195
    a3 = a[..., None]
    f = np.where(a3 > 0.02, (rgb - (1 - a3) * M) / np.maximum(a3, 0.02), 0)
    return np.dstack([np.clip(f, 0, 255), a * 255]).astype(np.uint8)


def main():
    p = argparse.ArgumentParser()
    p.add_argument("sheet"); p.add_argument("grid"); p.add_argument("out")
    p.add_argument("--size", type=int, default=256)
    p.add_argument("--frames", default="")
    p.add_argument("--q", type=int, default=80)
    a = p.parse_args()
    cols, rows = map(int, a.grid.lower().split("x"))
    im = np.array(Image.open(a.sheet).convert("RGB")).astype(np.float64)
    h, w = im.shape[:2]
    cells = []
    for r in range(rows):
        for c in range(cols):
            x0, x1, y0, y1 = round(c * w / cols), round((c + 1) * w / cols), round(r * h / rows), round((r + 1) * h / rows)
            cells.append(unmix(im[y0:y1, x0:x1]))
    order = [int(i) for i in a.frames.split(",")] if a.frames else range(len(cells))
    out, hits = [], []
    for k, i in enumerate(order):
        c = Image.fromarray(cells[i], "RGBA").resize((a.size, a.size), Image.LANCZOS)
        al = np.array(c)[..., 3] > 40
        if max(al[:2].sum(), al[-2:].sum(), al[:, :2].sum(), al[:, -2:].sum()) > 3:
            hits.append(i)
        out.append(np.array(c))
    Image.fromarray(np.hstack(out), "RGBA").save(a.out, "WEBP", quality=a.q, method=6)
    print(f"{a.out}: {len(out)} frames of {a.size}px; cells touching their edge: {hits or 'none'}")


if __name__ == "__main__":
    main()
