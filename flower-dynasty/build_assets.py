"""Flower Dynasty: turns the source art (the unpacked asset zips) into the small WebP files the game loads. Free, local.
    python flower-dynasty/build_assets.py <individual_assets folder> <ui_drafts folder>
The art is used as it is, only the picture symbols get their own colours (COLOURS below).
The letters come from letters.png (made in ChatGPT, see prompts.md)."""
import os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from wild_stages import SIGN, cut, stages

SRC, DRAFTS = sys.argv[1:3]
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "flower-dynasty-web", "assets")
load = lambda p, root=SRC: Image.open(os.path.join(root, p)).convert("RGBA")


def trim(im, cut=24):
    """Drops faint leftovers of the cut-out (alpha below `cut`) and crops to the picture."""
    a = np.array(im); a[a[..., 3] < cut] = 0
    im = Image.fromarray(a)
    return im.crop(im.getchannel("A").getbbox())


def square(im, size, fill=.96):
    im = im.copy(); k = size * fill / max(im.size); im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    o = Image.new("RGBA", (size, size)); o.alpha_composite(im, ((size - im.width) // 2, (size - im.height) // 2)); return o


M1 = np.array([[.4122214708, .5363325363, .0514459929], [.2119034982, .6806995451, .1073969566], [.0883024619, .2817188376, .6299787005]])
M2 = np.array([[.2104542553, .793617785, -.0040720468], [1.9779984951, -2.428592205, .4505937099], [.0259040371, .7827717662, -.808675766]])
def tint(im, hue, chroma=1., light=0., keep=.45):
    """Gives only the purple and pink parts a new hue (OKLCH degrees); brightness, shading and gold stay.
    hue, chroma and light are numbers or functions of (brightness, x, y), each 0..1."""
    a = np.asarray(im).astype(float) / 255; c = a[..., :3]; yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]]; yy = yy / a.shape[0]; xx = xx / a.shape[1]
    lin = np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
    lab = np.cbrt(lin @ M1.T) @ M2.T; C = np.hypot(lab[..., 1], lab[..., 2]); H = np.degrees(np.arctan2(lab[..., 2], lab[..., 1])) % 360; L0 = lab[..., 0]
    dd = (H - 315 + 180) % 360 - 180; m = np.clip((62 - np.abs(dd)) / 14, 0, 1) * np.clip(C / .03, 0, 1)
    f = lambda v: v(L0, xx, yy) if callable(v) else v
    h2 = np.radians(f(hue) + dd * keep); C2 = C * f(chroma); L = L0 + f(light) * m * np.clip(L0 * 1.6, 0, 1)
    o = np.stack([np.clip(L, 0, 1), lab[..., 1] * (1 - m) + m * C2 * np.cos(h2), lab[..., 2] * (1 - m) + m * C2 * np.sin(h2)], -1)
    for _ in range(14):  # colours a screen cannot show lose a little strength instead of clipping
        rgb = (o @ np.linalg.inv(M2).T) ** 3 @ np.linalg.inv(M1).T; bad = ((rgb < -.002) | (rgb > 1.002)).any(-1) & (m > 0)
        if not bad.any(): break
        o[bad, 1:] *= .93
    rgb = np.clip(rgb, 0, 1); rgb = np.where(rgb <= .0031308, rgb * 12.92, 1.055 * rgb ** (1 / 2.4) - .055)
    return Image.fromarray((np.dstack([rgb, a[..., 3]]) * 255).round().astype('uint8'))
ss = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))


def fit(im, size): im.thumbnail((size, size), Image.LANCZOS); return im


def save(im, name, q=86):
    p = os.path.join(OUT, name); im.save(p, quality=q, method=6); print(f"{name:22s} {im.size} {os.path.getsize(p) // 1024} KB")


def cut_sheet(file, seeds):
    """Cuts a transparent picture sheet into its parts: everything that hangs together with a part's points belongs to it, loose specks go."""
    a = np.array(Image.open(os.path.join(os.path.dirname(os.path.abspath(__file__)), file)).convert("RGBA")).astype(float)
    al = np.clip((a[..., 3] - 40) / 200, 0, 1); a[..., 3] = al * 255
    a[..., :3] = np.where(al[..., None] < .95, (38, 14, 44), a[..., :3])  # soft edge pixels take the dark outline's colour: no red or white fringe
    out = {}
    for n, pts in seeds.items():
        m = Image.fromarray(np.where(al > .3, 255, 0).astype("uint8")).copy()
        for pt in pts:
            if m.getpixel(pt) == 255: ImageDraw.floodfill(m, pt, 128)
        near = np.array(m.point(lambda v: 255 if v == 128 else 0).filter(ImageFilter.MaxFilter(5))) > 0
        b = a.copy(); b[~near] = 0; out[n] = trim(Image.fromarray(b.astype("uint8")), 8)
        print(n, out[n].size)
    return out


# symbols; the pack's lotus symbol is left out, it looks too much like the WILD
COLOURS = {  # red and gold like a king's crown: dark parts red, light parts yellow
    "crown": (lambda L, x, y: 22 + 56 * ss(.56, .80, L), lambda L, x, y: 1.1 + .25 * ss(.56, .8, L), lambda L, x, y: .05 * ss(.56, .8, L)),
    "fan": (175, .9, .05),        # turquoise; pink: (355, .95, .05)
    "crystal": (240, .85, .05),   # ice blue
    "elixir": (138, 1.2, .09),    # glowing green; pink to orange: (lambda L, x, y: 350 + 75 * ss(.4, .95, y), 1.1, .06)
    "moon": None}                 # the original purple
for n, c in COLOURS.items():
    im = trim(load(f"symbols/premium/{n}.png")); save(square(tint(im, *c) if c else im, 320), f"sym/{n}.webp")
for n, im in cut_sheet("letters.png", {"A": [(150, 440)], "K": [(650, 300)], "Q": [(1100, 380)], "J": [(470, 640)], "10": [(880, 750), (960, 800)]}).items(): save(square(im, 320), f"sym/{n}.webp", 90)
save(square(trim(load("symbols/special/bonus.png")), 320), "sym/bonus.webp")
petal = load("petal.png", DRAFTS).rotate(47, Image.BICUBIC, expand=True); petal = trim(petal); petal = petal.resize((round(petal.width * 760 / petal.height), 760), Image.LANCZOS)
wild = load("symbols/special/wild.png"); box = Image.fromarray(np.where(np.array(wild)[..., 3] < 24, 0, 255).astype("uint8")).getbbox()
for n, im in enumerate((*stages(wild), wild), 1): save(square(im.crop(box), 320), f"sym/lotus{n}.webp", 90)  # closed, half-open, full bloom: same sign, same place
save(square(tint(petal, 315), 96), "petal.webp")
lian = trim(load("character/empress_original.png"), 10)
save(lian.resize((round(lian.width * 1000 / lian.height), 1000), Image.LANCZOS), "lian.webp", 88)
face = load("environment/background.png").crop((700, 0, 1100, 400)); face.alpha_composite(load("character/empress_original.png").crop((335, 0, 735, 400)), (0, 14)); ring = Image.new("L", (1600, 1600)); ImageDraw.Draw(ring).ellipse((8, 8, 1592, 1592), fill=255)
edge = Image.new("RGBA", (1600, 1600)); d = ImageDraw.Draw(edge); d.ellipse((8, 8, 1592, 1592), outline=(122, 62, 24, 255), width=64); d.ellipse((18, 18, 1582, 1582), outline=(238, 178, 92, 255), width=40); d.ellipse((28, 28, 1572, 1572), outline=(255, 226, 150, 255), width=12)
face.alpha_composite(edge.resize((400, 400), Image.LANCZOS)); face.putalpha(ring.resize((400, 400), Image.LANCZOS)); save(fit(face, 300), "ui/lian-face.webp", 90)  # round portrait for the intro and the bonus menu
# her reel's panel: the pack's frame without its picture, its straight sides stretched to the height of a reel, and the night palace behind it
HALF = [(543, 118), (530, 100), (470, 101), (440, 107), (420, 115), (405, 128), (333, 128), (333, 150), (313, 150), (313, 159), (289, 159), (289, 212), (285, 222), (275, 232), (268, 245), (267, 262),
        (267, 1258), (280, 1265), (289, 1280), (291, 1299), (316, 1299), (316, 1315), (333, 1315), (333, 1341), (370, 1343), (392, 1350), (398, 1340), (410, 1345), (415, 1330), (430, 1320), (455, 1315), (478, 1322), (478, 1331), (505, 1341), (520, 1331), (526, 1315), (543, 1297)]
pf = load("symbols/special/expanding_empress.png"); hole = Image.new("L", (pf.width * 4, pf.height * 4)); ImageDraw.Draw(hole).polygon([(x * 4, y * 4) for x, y in HALF + [(1086 - x, y) for x, y in HALF[::-1]]], fill=255)
hole = hole.resize(pf.size, Image.LANCZOS); a = np.array(pf); shape = np.where(a[..., 3] > 60, 255, 0).astype("uint8"); a[..., 3] = (a[..., 3] * (1 - np.array(hole) / 255.)).astype("uint8")


def tall(im, top=380, bottom=1200, size=(413, 1408)):
    im = im.crop((208, 0, 878, 1448)); k = size[0] / im.width; t, e = round(top * k), round((im.height - bottom) * k); o = Image.new(im.mode, size)
    for box, y, h in (((0, 0, 670, top), 0, t), ((0, top, 670, bottom), t, size[1] - t - e), ((0, bottom, 670, im.height), size[1] - e, e)): o.paste(im.crop(box).resize((size[0], h), Image.LANCZOS), (0, y))
    return o


save(tall(Image.fromarray(a)), "ui/reel-frame.webp", 90)
night = load("environment/background.png").crop((792, 0, 1068, 941)).resize((413, 1408), Image.LANCZOS); night.putalpha(Image.fromarray(np.minimum(np.array(tall(Image.fromarray(shape))), 255))); save(night, "ui/reel-night.webp", 84)
save(fit(trim(cut(wild, SIGN)), 400), "ui/wild-sign.webp", 90)
fr = trim(load("ui/reel_frame.png")); a = np.array(fr)[..., 3]; cy, cx = fr.height // 2, fr.width // 2
left = np.where(a[cy, :cx] > 40)[0].max(); right = cx + np.where(a[cy, cx:] > 40)[0].min(); x = fr.width // 3
top = np.where(a[:cy, x] > 40)[0].max(); bot = cy + np.where(a[cy:, x] > 40)[0].min()
print("frame opening %:", [round(100 * v, 2) for v in (left / fr.width, top / fr.height, right / fr.width, bot / fr.height)], fr.size)
save(fr, "frame.webp")
save(load("environment/background.png").convert("RGB").transpose(Image.FLIP_LEFT_RIGHT), "bg.webp", 82)
warm = np.array(load("environment/background_palace_original.png").convert("RGB").transpose(Image.FLIP_LEFT_RIGHT), dtype=float)
warm = np.clip(warm @ np.array([[1.12, .10, .0], [.22, .86, .0], [.38, .12, .46]]), 0, 255); save(Image.fromarray(warm.astype("uint8")), "bg-bonus.webp", 82)
# behind the symbols: the night palace, out of focus and dark, every reel rounded like a drum (one picture for all 5 x 4 places)
w, h = 1290, 880; night = load("environment/background.png").convert("RGB").crop((430, 165, 1250, 724)).resize((w, h), Image.LANCZOS).filter(ImageFilter.GaussianBlur(11))
n = np.asarray(night) / 255; n = n * .62 + n.mean(2, keepdims=True) * np.array([.30, .14, .46]); n = .50 * n ** 1.25
u = (np.arange(w) % (w / 5)) / (w / 5); drum = (.5 + .5 * np.sin(np.pi * u) ** .7)[None, :, None]; v = np.linspace(0, 1, h)[:, None, None]; ends = 1 - .55 * np.exp(-v / .05) - .55 * np.exp(-(1 - v) / .05)
n = (n + np.array([.045, .016, .085])) * drum * ends; gold = np.array([.80, .58, .30]) * (.25 + .55 * np.sin(np.pi * v))
for i in range(1, 5): x = round(i * w / 5); n[:, x - 4:x + 4] *= .35; n[:, x - 1:x + 1] = gold
save(Image.fromarray((np.clip(n, 0, 1) * 255).round().astype("uint8")), "reels.webp", 88)


# interface and effects
save(fit(trim(load("ui/buttons/close.png")), 180), "ui/close.webp", 90)  # the bet bar is drawn in style.css
for n, size in {"display_compact": 480, "display_wide": 800, "multiplier_badge": 160}.items(): save(fit(trim(load(f"ui/{n}.png")), size), f"ui/{n}.webp", 90)
# the logo: only what hangs together with its middle stays, loose specks of the cut-out go
im = Image.open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "logo-source.png")).convert("RGBA"); a = np.array(im)
m = Image.fromarray(np.where(a[..., 3] > 20, 255, 0).astype("uint8")).copy(); ImageDraw.floodfill(m, (im.width // 2, im.height // 2), 128); a[np.array(m) != 128] = 0
save(fit(trim(Image.fromarray(a), 8), 1000), "ui/logo.webp", 90)
# the pop-up frame came with grey smoke: everything colourless that can be reached from the picture's edge goes
im = trim(load("ui/popup_frame.png"), 60); a = np.array(im); sat = np.array(im.convert("RGB").convert("HSV"))[..., 1]
loose = Image.fromarray(np.where((a[..., 3] < 60) | (sat < 95), 255, 0).astype("uint8")); pad = Image.new("L", (loose.width + 2, loose.height + 2), 255); pad.paste(loose, (1, 1)); ImageDraw.floodfill(pad, (0, 0), 128)
a[np.array(pad)[1:-1, 1:-1] == 128] = 0; im = trim(Image.fromarray(a)); al = np.array(im)[..., 3]; cy, cx = int(im.height * .55), im.width // 2
print("popup opening %:", [round(100 * float(v), 1) for v in (np.where(al[cy, :cx] > 90)[0].max() / im.width, (cx + np.where(al[cy, cx:] > 90)[0].min()) / im.width)], im.size); save(fit(im, 1000), "ui/popup_frame.webp", 88)
for n, size in {"energy_ring": 360, "firework": 480}.items(): save(fit(trim(load(f"effects/{n}.png"), 10), size), f"fx/{n}.webp", 80)
