"""Shared by lian_rig.py, build_reel.py and build_win.py: takes hanging jewellery out of a picture, so it can swing without pulling skin and cloth along; and makes a face smile."""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter


def cut_out(im, shapes, K, cheek=()):
    """im: RGBA picture, shapes: outlines in units (K pixels each), cheek: numbers of the shapes that touch the face. Returns (picture without them, painted in from around; only them)."""
    w, h = im.size
    def mask(some):
        m = Image.new("L", (w * 3, h * 3)); d = ImageDraw.Draw(m)
        for s in some: d.polygon([(x * K * 3, y * K * 3) for x, y in s], fill=255)
        m = m.resize((w, h), Image.BOX); wide = m.point(lambda v: 255 * (v > 0))
        for _ in range(max(1, round(1.6 * K))): wide = wide.filter(ImageFilter.MaxFilter(3))
        return np.asarray(m).astype(np.float32) / 255, np.asarray(wide) > 0
    a = np.asarray(im).astype(np.float32); m, every = mask(shapes); pic = np.dstack([a[..., :3] * a[..., 3:] / 255, a[..., 3]])
    for group, skin in (([s for i, s in enumerate(shapes) if i not in cheek], False), ([shapes[i] for i in cheek], True)):
        if not group: continue
        hole = mask(group)[1]; c = a[..., :3]; gold = (c[..., 0] > c[..., 2] + 45) & (c[..., 0] > 110); light = c.min(2) > 226
        never = (a[..., 3] > 25) & (gold | light if skin else c.max(2) > 125)  # only dark hair and cloth grow into the hole; next to the face skin too, but never gold or highlights
        p = pic.copy(); p[hole | never] = 0; k = (~hole & ~never).astype(np.float32)
        for _ in range(400):  # the surroundings grow into the hole
            if k[hole].min() > 0: break
            s = sum(np.roll(p, d, x) for d in (-1, 1) for x in (0, 1)); n = sum(np.roll(k, d, x) for d in (-1, 1) for x in (0, 1)); new = (k == 0) & (n > 0) & hole
            p[new] = (s / np.maximum(n, 1)[..., None])[new]; k[new] = 1
        p[~hole] = pic[~hole]
        soft = np.dstack([np.asarray(Image.fromarray(p[..., c].clip(0, 255).astype("uint8")).filter(ImageFilter.GaussianBlur(.6 * K))) for c in range(4)]).astype(np.float32); pic[hole] = soft[hole]
    al = np.where(every, np.clip((pic[..., 3] - 90) / 75, 0, 1) * 255, a[..., 3]); rgb = np.where(every[..., None], pic[..., :3] * 255 / np.maximum(pic[..., 3:], 1), a[..., :3])
    out = lambda c, t: Image.fromarray(np.dstack([c.clip(0, 255), t.clip(0, 255)]).round().astype("uint8"))
    return out(rgb, al), out(a[..., :3], a[..., 3] * m)


def smile(pic, low, mouth, r):
    """A smile with open eyes: the lower lids rise a little, the corners of the mouth go up and out, a light blush. (Eyes closed into two arcs looked like raised eyebrows.)
    pic: RGB picture, low: the middle of both lower lids as (x, y, half width), mouth: both corners, left first (or None if it is hidden), r: pixels per unit (a mouth is about 22 units wide)."""
    import cv2
    h, w = pic.shape[:2]; yy, xx = np.mgrid[:h, :w].astype(np.float32); pic = pic.astype(np.float32); dx, dy = np.zeros((2, h, w), np.float32)
    spot = lambda x, y, a, b: np.exp(-((xx - x) / a) ** 2 - ((yy - y) / b) ** 2)
    for x, y, half in low: dy -= 1.7 * r * spot(x, y + .6 * r, half, 3.4 * r)
    if mouth:
        (ax, ay), (bx, by) = mouth; dx += r * (-1.3 * spot(ax, ay, 5 * r, 4 * r) + 1.1 * spot(bx, by, 4.5 * r, 4 * r)); dy += r * (-1.9 * spot(ax, ay, 5 * r, 4 * r) - 1.9 * spot(bx, by, 4.5 * r, 4 * r) + .5 * spot((ax + bx) / 2, (ay + by) / 2 + r, 5 * r, 4 * r))
    out = cv2.remap(pic, xx - dx, yy - dy, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE).clip(0, 255)
    red = sum(.26 * spot(x, y + 7.5 * r, .95 * half, 4.2 * r) for x, y, half in low) * ((out[..., 0] > 195) & (out[..., 1] > 140)); red = cv2.GaussianBlur(red.astype(np.float32), (0, 0), .7 * r)[..., None]
    return out * (1 - red) + np.array((246, 138, 152), np.float32) * red
