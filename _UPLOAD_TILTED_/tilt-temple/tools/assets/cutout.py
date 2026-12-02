"""Cut generated images (e.g. from Gemini) out of a flat key-colour background and normalise them.
  python tools/assets/cutout.py IN.png [IN2.png ...] --out assets/symbols [--size 512] [--key FF00FF] [--tol 60]
Removes the background colour that touches the image border (flood fill, so the same colour inside the
outlined object survives), softens the edge, trims, pads to a square with a small margin and resizes.
Output keeps the input file name as .png (name files like the slot ids: mask.png, kraken.png, ...)."""
import argparse, pathlib, numpy as np
from collections import deque
from PIL import Image, ImageFilter

def cutout(img, key, tol):
    a = np.asarray(img.convert("RGB")).astype(np.int32)
    h, w, _ = a.shape
    near = (np.abs(a - np.array(key)).sum(axis=2) <= tol)
    bg = np.zeros((h, w), bool); q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if near[y, x] and not bg[y, x]: bg[y, x] = True; q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if near[y, x] and not bg[y, x]: bg[y, x] = True; q.append((y, x))
    while q:
        y, x = q.popleft()
        for ny, nx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
            if 0 <= ny < h and 0 <= nx < w and near[ny, nx] and not bg[ny, nx]: bg[ny, nx] = True; q.append((ny, nx))
    alpha = Image.fromarray(np.where(bg, 0, 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(.8))
    rgb = a.copy()
    # despill: pull key-coloured fringe pixels towards dark ink
    fringe = (np.asarray(alpha) < 250) & ~bg
    rgb[fringe] = (rgb[fringe] * .35).astype(np.int32)
    out = Image.fromarray(rgb.clip(0, 255).astype(np.uint8)); out.putalpha(alpha)
    return out

def normalise(im, size, margin=.06):
    bb = im.getbbox()
    if not bb: return im.resize((size, size))
    im = im.crop(bb); side = int(max(im.size) / (1 - 2 * margin))
    canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    canvas.paste(im, ((side - im.width) // 2, (side - im.height) // 2))
    return canvas.resize((size, size), Image.LANCZOS)

if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("files", nargs="+"); ap.add_argument("--out", default="assets/symbols")
    ap.add_argument("--size", type=int, default=512); ap.add_argument("--key", default="FF00FF"); ap.add_argument("--tol", type=int, default=60)
    ap.add_argument("--no-square", action="store_true", help="keep aspect ratio (e.g. frames, statue), only trim")
    a = ap.parse_args(); key = tuple(int(a.key[i:i + 2], 16) for i in (0, 2, 4))
    out = pathlib.Path(a.out); out.mkdir(parents=True, exist_ok=True)
    for f in a.files:
        im = cutout(Image.open(f), key, a.tol)
        im = im.crop(im.getbbox()) if a.no_square else normalise(im, a.size)
        dst = out / (pathlib.Path(f).stem + ".png"); im.save(dst); print("->", dst, im.size)
