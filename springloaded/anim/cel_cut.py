"""A celebration animation sheet (Gemini: nine drawings of a symbol in a 3x3 grid on magenta) into a strip that sits
exactly on the symbol's still in the game.

    cel_cut.py sheet.png still.webp out.webp [--box 1.54] [--px 240] [--fps 12]

The artist's drawings drift and change size a little from frame to frame; here one scale is used for all of them (the
one that makes frame 1 the size of the still) and every frame stands on the same bottom-centre point as the still, so the
celebration starts on the still and only the pose moves. The strip's frame is the game's .anim box: --box times the
symbol's art box, centred on it (the still is drawn into the art box with object-fit: contain)."""
import argparse
import sys

import numpy as np
from PIL import Image

sys.path.insert(0, __file__.rsplit("\\", 1)[0].rsplit("/", 1)[0])
from sheet_cut import unmix  # noqa: E402


def keep_main(cell, q=4):
    """Keeps the drawing's biggest connected piece (found on a 1/q mask, grown a little), clearing stray bits of the
    neighbouring cells' drawings that poke over the border."""
    from collections import deque
    m = cell[..., 3] > 30; h, w = m.shape; sm = m[: h // q * q, : w // q * q].reshape(h // q, q, w // q, q).any((1, 3))
    lab = np.zeros(sm.shape, int); best, best_n, n = 0, 0, 0
    for y0, x0 in zip(*np.nonzero(sm)):
        if lab[y0, x0]: continue
        n += 1; lab[y0, x0] = n; dq = deque([(y0, x0)]); cnt = 0
        while dq:
            y, x = dq.popleft(); cnt += 1
            for yy, xx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                if 0 <= yy < sm.shape[0] and 0 <= xx < sm.shape[1] and sm[yy, xx] and not lab[yy, xx]:
                    lab[yy, xx] = n; dq.append((yy, xx))
        if cnt > best_n: best, best_n = n, cnt
    keep = lab == best
    keep = keep | np.roll(keep, 1, 0) | np.roll(keep, -1, 0) | np.roll(keep, 1, 1) | np.roll(keep, -1, 1)
    full = np.zeros((h, w), bool); full[: h // q * q, : w // q * q] = np.repeat(np.repeat(keep, q, 0), q, 1)
    cell[..., 3] = np.where(full, cell[..., 3], 0)


def bbox(a, t=40):
    ys, xs = np.nonzero(a[..., 3] > t)
    return xs.min(), ys.min(), xs.max(), ys.max()


def main():
    p = argparse.ArgumentParser()
    p.add_argument("sheet"); p.add_argument("still"); p.add_argument("out")
    p.add_argument("--box", type=float, default=1.54)
    p.add_argument("--px", type=int, default=240)
    p.add_argument("--q", type=int, default=82)
    p.add_argument("--ceiling", type=float, default=0, help="clear everything more than this share of the still's height above its top (small idles: .15)")
    a = p.parse_args()
    F = a.px
    # the still in its art box (1 x 1), then in the anim box (box x box) scaled to F px
    st = Image.open(a.still).convert("RGBA"); sw, sh = st.size; k = min(1 / sw, 1 / sh)
    dw, dh = sw * k, sh * k                                        # displayed still, art box = 1
    unit = F / a.box                                               # art box in strip px
    off = (F - unit) / 2
    tgt_h = dh * unit; tgt_bottom = off + (1 + dh) / 2 * unit; cx = F / 2
    im = np.array(Image.open(a.sheet).convert("RGB")).astype(np.float64); H, W = im.shape[:2]
    cells = [unmix(im[round(r * H / 3):round((r + 1) * H / 3), round(c * W / 3):round((c + 1) * W / 3)]) for r in range(3) for c in range(3)]
    for cell in cells:  # bits of a neighbouring cell's drawing that poke over the border: keep only the main drawing
        keep_main(cell)
    x0, y0, x1, y1 = bbox(cells[0]); s = tgt_h / (y1 - y0 + 1)
    frames = []
    for cell in cells:
        bx0, by0, bx1, by1 = bbox(cell)
        img = Image.fromarray(cell, "RGBA").crop((bx0, by0, bx1 + 1, by1 + 1))
        img = img.resize((max(1, round(img.width * s)), max(1, round(img.height * s))), Image.LANCZOS)
        fr = Image.new("RGBA", (F, F)); fr.alpha_composite(img, (round(cx - img.width / 2), round(tgt_bottom - img.height)))
        fa = np.array(fr)
        if a.ceiling:  # nothing far above the still's top (stray bits of the cell above in the artist's sheet)
            fa[:max(0, round(tgt_bottom - tgt_h * (1 + a.ceiling))), :, 3] = 0
        frames.append(fa)
    cut = [i for i, f in enumerate(frames) if max(f[:1, :, 3].max(), f[-1:, :, 3].max(), f[:, :1, 3].max(), f[:, -1:, 3].max()) > 40]
    Image.fromarray(np.hstack(frames), "RGBA").save(a.out, "WEBP", quality=a.q, method=6)
    print(f"{a.out}: 9 frames of {F}px, scale {s:.3f}; frames against the strip's edge: {cut or 'none'}")


if __name__ == "__main__":
    main()
