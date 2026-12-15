"""Cuts Lian's picture into the layers of her puppet and writes her skeleton (played by flower-dynasty-web/puppet.js).

    python flower-dynasty/lian_rig.py <pack folder>/character/empress_original.png

All positions are in units: the trimmed picture is 1000 high. Writes assets/lian/{back,front,faces}.webp and rig.json.
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = Path(__file__).resolve().parent.parent / "flower-dynasty-web/assets/lian"; OUT.mkdir(exist_ok=True)
src = Image.open(sys.argv[1]).convert("RGBA")
src = src.crop(src.getchannel("A").point(lambda v: 255 * (v > 10)).getbbox())
W, H = src.size; K = H / 1000
rgb, alpha = np.asarray(src)[..., :3].astype(float), np.asarray(src)[..., 3] / 255


def poly(*shapes, blur=0):
    m = Image.new("L", (W * 3, H * 3))
    for s in shapes: ImageDraw.Draw(m).polygon([(x * K * 3, y * K * 3) for x, y in s], fill=255)
    m = m.resize((W, H), Image.BOX)
    return np.asarray(m.filter(ImageFilter.GaussianBlur(blur * K)) if blur else m) / 255


def grow(m, units):  # > 0 grows, < 0 shrinks
    im, n = Image.fromarray((m * 255).astype("uint8")), round(abs(units) * K)
    for _ in range(n): im = im.filter(ImageFilter.MaxFilter(3) if units > 0 else ImageFilter.MinFilter(3))
    return np.asarray(im) / 255


def fill(pic, known, steps):  # spreads the known colours into the unknown area
    pic, k = pic * known[..., None], known.astype(float).copy(); sure = known > .99; base = pic.copy()
    for _ in range(steps):
        s = sum(np.roll(pic, d, a) for d in (-1, 1) for a in (0, 1)) + pic; n = sum(np.roll(k, d, a) for d in (-1, 1) for a in (0, 1)) + k
        new = np.where(n[..., None] > 0, s / np.maximum(n, 1e-6)[..., None], 0); pic = np.where(sure[..., None], base, new); k = np.where(n > 0, 1., 0)
    return pic


# ---- the layer behind her: the long hair, the lock on the right and the ribbon
HAIR = [(205, 183), (262, 187), (262, 205), (250, 208), (240, 221), (237, 240), (236, 260), (234, 263), (234, 277), (224, 270), (196, 266.5), (192.5, 268), (205, 290), (218, 304), (213, 311), (215, 314),
        (173, 327), (170.5, 331), (186, 362), (150, 398), (135, 411), (132, 420), (135, 437), (138, 453), (130, 458), (129, 465), (123, 476), (98, 487), (90, 499), (61, 524), (61, 531), (80, 530),
        (77.5, 543), (100, 546), (106, 531), (113, 508), (114, 530), (122, 530), (136, 510), (142, 490), (140, 500), (136, 530), (128, 558),
        (111, 590), (100, 601), (82, 632), (68, 665), (53, 705), (47, 728), (49, 741), (44, 758), (30, 765), (-10, 720), (-10, 160), (150, 205), (181, 205), (181, 160), (197, 158)]
PETAL = [(8, 545), (46, 545), (46, 606), (34, 613), (8, 613)]  # this petal floats on its own in the front layer
# the petals around the lotus float in the back layer, so they do not tear its glow
PETALS = [[(488, 101), (515, 104), (533, 116), (541, 138), (537, 155), (528, 147), (510, 137), (503, 122), (488, 107)], [(529, 165), (550, 161), (583, 161), (583, 206), (560, 216), (537, 215), (537, 208), (555, 204), (562, 190), (554, 176), (529, 172)],
          [(438, 209), (417, 212), (399, 228), (399, 242), (416, 243), (434, 238), (433, 231), (425, 228), (429, 219)], [(478, 314), (535, 314), (535, 420), (478, 420)]]
BEHIND_HAND = [(79, 498), (115, 498), (128, 530), (110, 560), (96, 560), (90, 546), (84, 526)]
RIBBON = [(91, 750), (134, 766), (134, 779), (91, 766)]
LOCK = [(404, 480), (412, 494), (426, 506.5), (442, 514.5), (459, 520.5), (459, 531), (452, 560), (453, 620), (440, 648), (410, 670), (394, 664), (419, 625), (422, 600), (415, 580), (401, 556), (395.5, 535), (397, 525)]
mask = np.clip(poly(HAIR, RIBBON, LOCK) - poly(PETAL), 0, 1)
loose = poly(*PETALS); front = alpha * (1 - mask) * (1 - loose)
inner = grow((alpha > .95).astype(float), -5)                                   # painted-in hair stays away from the outer edge
under = np.clip(grow((mask * alpha > .5).astype(float), 24), 0, 1) * inner * (front > .02)
yy, xx = np.mgrid[0:H, 0:W] / K
under[(yy > 588) | ((xx < 184) & (yy < 215))] = 0                                 # none behind the long sleeve's edge and the hanging ornament
under = np.maximum(under, poly(BEHIND_HAND) * (front > .3))
known = ((grow(mask, -3) > .99) & (alpha > .95) & (rgb.max(2) < 95)).astype(float)  # only dark hair is painted under her arm and sleeve
back = fill(rgb, known, 90); back = np.where(back.sum(2, keepdims=True) > 30, back, (44, 32, 54))
back_a = np.maximum(alpha * mask, under)
# the ribbon goes on behind the sleeve and the skirt, so no gap opens when they swing
rib = poly([(36, 728), (52, 741), (92, 754), (134, 769), (156, 778), (156, 783), (134, 775), (92, 762), (48, 752), (32, 740)]) * (mask * alpha < .5) * (front > .02)
back = np.where(rib[..., None] > 0, (168, 92, 232), back); back_a = np.maximum(back_a, rib)
back = np.where(loose[..., None] > 0, rgb, back); back_a = np.maximum(back_a, alpha * loose)


def save(colour, a, name, box=None, q=90):
    im = Image.fromarray(np.dstack([np.clip(colour, 0, 255), np.clip(a * 255, 0, 255)]).round().astype("uint8"), "RGBA")
    (im.crop(box) if box else im).save(OUT / name, quality=q, method=6)


save(np.where(((mask + loose) * alpha > .5)[..., None], rgb, back), back_a, "back.webp"); save(rgb, front, "front.webp")

# ---- faces: open, two steps of a blink, closed, happy. Only the part around eyes and mouth is stored
FX0, FY0, FX1, FY1 = [round(v * K) for v in (286, 114, 368, 180)]
EYES = [dict(x=[293, 297, 305, 313, 318, 323, 325], top=[121, 119, 118, 121, 123.5, 127, 130], lash=[126, 127.8, 128, 129.5, 131.5, 135, 135], low=[126, 131, 134.5, 136, 136.8, 136.5, 135]),
        dict(x=[339, 341, 345, 350, 355, 358, 360], top=[137, 136, 135, 135.5, 138, 141, 143], lash=[144.5, 144.3, 143.3, 144, 147.5, 149.5, 150], low=[144.5, 145, 147.8, 150.6, 152, 151, 150])]


def sample(y):  # the picture read at other heights
    y = np.clip(y * K, 0, H - 1.001); i = y.astype(int); f = (y - i)[..., None]; c = np.arange(W)[None].repeat(H, 0)
    return rgb[i, c] * (1 - f) + rgb[i + 1, c] * f


def lid(part):  # the upper lid slides down over the eye, the skin above it stretches
    out = rgb.copy()
    for e in EYES:
        top, lash, low = (np.interp(xx, e["x"], e[n]) for n in ("top", "lash", "low")); s = (low - lash) * part; band = lash - 5.5
        y = np.where(yy > band + s, yy - s, top + (yy - top) * (band - top) / np.maximum(band + s - top, .1))
        here = (yy > top) & (yy < lash + s) & (xx > e["x"][0]) & (xx < e["x"][-1]); out = np.where(here[..., None], sample(y), out)
    return out


def stroke(pic, pts, width, colour):  # a tapered brush line through the points
    t = np.linspace(0, len(pts) - 1, 160); p = np.array(pts, float); idx = np.arange(len(pts)); c = np.polyfit(idx, p, len(pts) - 1)
    q = np.stack([np.polyval(c[:, 0], t), np.polyval(c[:, 1], t)], 1); z = 4; im = Image.new("L", (W * z, H * z)); d = ImageDraw.Draw(im)
    for (x, y), u in zip(q, t / t[-1]):
        r = width * K * z * (.22 + .78 * np.sin(np.pi * min(1, u * .86 + .1)) ** .8) / 2; d.ellipse([x * K * z - r, y * K * z - r, x * K * z + r, y * K * z + r], fill=255)
    m = np.asarray(im.resize((W, H), Image.BOX))[..., None] / 255
    return pic * (1 - m) + np.array(colour) * m


def blank(pic, *shapes, steps=70):  # paints skin over eyes or mouth, taken from the skin around them
    m = poly(*shapes); f = fill(pic, (m <= .02) & (pic[..., 0] > 175), steps); m = np.maximum(m, (m > .02) * 1.)[..., None]
    return pic * (1 - m) + f * m


LIDS = ([(294, 122.5), (300, 121.8), (313, 124.5), (320, 127.5), (326, 135.5), (325, 138.5), (313, 138.5), (303, 137), (296, 133.5), (293, 128)],
        [(339.5, 146), (341.5, 141.5), (347, 139.4), (353, 140), (358.5, 143.5), (358, 150), (356, 154), (351, 152.5), (345, 150), (340, 147)])
LASH, BLUSH = (28, 10, 26), (214, 120, 138)
closed = blank(rgb, *LIDS)
shut = stroke(stroke(closed, [(292, 125), (300, 132.2), (311, 136), (324, 136)], 3.6, LASH), [(341, 145.5), (346, 149.5), (352, 151.2), (361, 148.6)], 3.4, LASH)
happy = stroke(stroke(closed, [(291.5, 132), (299, 127.2), (309, 126.4), (324.5, 135.4)], 4, LASH), [(341, 149.5), (346, 144.6), (352, 143.8), (361, 149)], 3.7, LASH)
# the happy mouth: open, with teeth and tongue
happy = blank(happy, [(315, 157), (321, 158), (331, 159), (339, 163), (338, 168), (333, 172), (326, 170), (320, 164)])
up, lowlip = [(316.5, 159.5), (321, 162), (327, 164), (333, 165.2), (339, 164.8)], [(337.5, 169), (334, 173.2), (329.5, 174.2), (324, 171), (319.5, 165.5)]
mouth = poly(up + lowlip); deep = poly([(318, 160), (339, 164), (338, 168), (320, 164.6)]) * mouth; tongue = poly([(323, 171.5), (328, 168.6), (334, 169.4), (337, 172), (331, 177)], blur=.4) * mouth
for m, c in ((mouth, (122, 22, 48)), (tongue, (232, 112, 128)), (deep, (255, 250, 250))): happy = happy * (1 - m[..., None]) + np.array(c) * m[..., None]
happy = stroke(stroke(happy, [(315.5, 158.6), (322, 162.4), (330, 164.8), (340, 164)], 1.5, (112, 26, 44)), [(319, 164.5), (325, 172), (332, 174.6), (338.4, 167)], 1.2, (150, 46, 62))
faces = [rgb, lid(.4), lid(.8), shut, happy]
strip = np.concatenate([f[FY0:FY1, FX0:FX1] for f in faces], 0)
Image.fromarray(np.clip(strip, 0, 255).round().astype("uint8")).save(OUT / "faces.webp", quality=95, method=6)

# ---- the skeleton. Body bones move by themselves (rot in degrees, x/y in units, every motion = [amount, seconds, phase]); `shapes` say which part of the picture follows which bone
body = [dict(id="legs", at=[312, 985], rot=[.3, 7, 0]), dict(id="spine", up="legs", at=[325, 430], rot=[.55, 7, .12], grow=[.004, 3.9, 0]), dict(id="chest", up="spine", at=[322, 310], rot=[.35, 7, .2], grow=[.009, 3.9, .06]),
        dict(id="head", up="chest", at=[312, 192], rot=[1.5, 7, .34], y=[.8, 3.9, .16]),
        dict(id="armL", up="chest", at=[262, 228], rot=[.7, 7, .3]), dict(id="foreL", up="armL", at=[232, 365], rot=[1.1, 7, .42]), dict(id="handL", up="foreL", at=[145, 462], rot=[2.4, 5.2, .5]),
        dict(id="armR", up="chest", at=[395, 300], rot=[.5, 7, .55]), dict(id="foreR", up="armR", at=[412, 362], rot=[1.3, 5.2, .3]), dict(id="handR", up="foreR", at=[447, 240], rot=[2.2, 5.2, .42]),
        dict(id="lotus", up="handR", at=[476, 214], rot=[1.6, 4.3, .2], grow=[.035, 2.6, 0])]
S = lambda bone, r, *pts, f=14, pr=1, layer="front": dict(bone=bone, r=r, f=f, pr=pr, pts=pts, layer=layer)
shapes = [S("legs", 30, (290, 470), (335, 630), (290, 800), (262, 975)), S("legs", 22, (310, 640), (300, 800), (312, 930), (340, 990)), S("legs", 20, (275, 620), (265, 800)),
          S("spine", 50, (325, 440), (325, 330)), S("chest", 46, (322, 300), (322, 225)), S("head", 52, (315, 150), (305, 60), pr=2), S("head", 26, (205, 145), (245, 180), pr=2), S("head", 14, (182, 85), (200, 110), pr=2),
          S("armL", 26, (262, 235), (248, 300)), S("armL", 30, (235, 330), (215, 360)), S("foreL", 28, (205, 390), (150, 455)), S("handL", 22, (130, 480), (80, 530), pr=3),
          S("armR", 14, (396, 310), (400, 380)), S("foreR", 24, (412, 355), (445, 250), pr=3), S("handR", 18, (450, 235), (530, 232), pr=3), S("lotus", 30, (478, 200), (480, 165), pr=5, f=9),
          S("head", 34, (235, 185), (262, 190), pr=3, layer="back"), S("chest", 18, (425, 478), (455, 500), pr=3, layer="back")]
# chains swing by themselves: bend = degrees per joint in a light breeze, tips bend more
C = lambda up, r, bend, *pts, f=12, pr=1, layer="front", slack=1., id="": dict(id=id, up=up, r=r, bend=bend, f=f, pr=pr, pts=pts, layer=layer, slack=slack)
chains = [C("head", 14, 3.4, (232, 200), (195, 222), (150, 226), (108, 230), (80, 256), (74, 292), layer="back"), C("head", 22, 2.4, (222, 232), (180, 258), (140, 284), (116, 318), layer="back"),
          C("head", 22, 2.6, (212, 292), (170, 326), (120, 338), (74, 350), (36, 376), (10, 404), layer="back"), C("head", 18, 2.8, (150, 345), (100, 366), (62, 402), (36, 440), (48, 476), layer="back"),
          C("head", 32, 2.0, (200, 340), (150, 410), (112, 460), (96, 520), (112, 584), layer="back"), C("head", 12, 3., (118, 440), (84, 462), (70, 494), (36, 497), layer="back", pr=.8),
          C("head", 7, 3.5, (204, 200), (190, 198), (186, 180), (192, 163), layer="back", pr=2), C("chest", 22, 3., (428, 502), (440, 555), (441, 610), (408, 660), layer="back"),
          C("head", 5, 4.5, (278, 40), (264, 8), (238, 4), (215, 26), pr=3), C("head", 9, 3., (374, 135), (388, 180), (379, 232), pr=1.5), C("head", 7, 3.4, (384, 112), (396, 150), (408, 173), pr=1.5),
          C("head", 13, 5., (169, 122), (168, 150), (166, 198), pr=6, f=6, slack=1.6), C("head", 7, 4.5, (274, 156), (274, 180), (273, 211), pr=6, f=5, slack=1.6), C("head", 7, 4.5, (351, 166), (352, 190), (355, 228), pr=6, f=5, slack=1.6),
          C("spine", 8, 2.6, (312, 378), (316, 402), (318, 432), pr=5, f=6, slack=1.4), C("spine", 9, 1.8, (338, 404), (346, 440), (352, 486), pr=4, f=8),
          C("foreL", 34, 1.7, (192, 430), (172, 520), (142, 620), (112, 720), (86, 800), (92, 850), id="sleeve"), C("foreL", 12, 1.6, (228, 400), (222, 470), (205, 560), pr=.8),
          C("armR", 30, 1.5, (440, 380), (462, 470), (508, 540), (545, 590), f=16), C("armR", 34, 2., (490, 530), (505, 610), (492, 690), (512, 760), (535, 825), f=16),
          C("spine", 24, 1.5, (236, 500), (232, 600), (190, 700), (150, 800), (106, 892), id="skirt"), C("spine", 16, 2., (240, 640), (238, 740), (192, 815), (205, 870), (156, 942), pr=1.2),
          C("spine", 30, 1.5, (382, 470), (380, 570), (372, 680), (385, 790), (430, 895)), C("spine", 12, 1.9, (392, 660), (410, 750), (450, 815), (476, 882), pr=1.2)]
# bands hang between two joints of chains (chain, joint) and flutter in between
B = lambda a, b, amount, *pts: {"from": a, "to": b, "layer": "back", "r": 10, "f": 10, "pr": 1, "amount": amount, "pts": pts}
bands = [B(("sleeve", 1), ("sleeve", 3), 9, (112, 586), (60, 612), (20, 650), (4, 690), (18, 722), (48, 745)), B(("sleeve", 3), ("skirt", 2), 0, (60, 748), (92, 757), (136, 773), (150, 780))]
floats = [dict(rect=r, at=a, dx=dx, dy=dy, rot=rot, s=s, layer="front" if a[0] < 100 else "back") for r, a, dx, dy, rot, s in (((495, 100, 545, 156), (520, 126), 7, 10, 9, 5.1), ((533, 160, 600, 216), (560, 188), 8, 9, 8, 6.3), ((398, 208, 433, 243), (417, 226), 5, 7, 8, 4.7),
          ((478, 314, 535, 420), (512, 366), 9, 13, 7, 7.2), ((6, 544, 46, 614), (28, 580), 5, 12, 10, 5.7))]
(OUT / "rig.json").write_text(json.dumps(dict(size=[round(W / K, 2), 1000], face=[FX0, FY0, FX1 - FX0, FY1 - FY0], faces=len(faces), glow=[480, 180, 85], body=body, shapes=shapes, chains=chains, bands=bands, floats=floats), separators=(",", ":")))
print({p.name: p.stat().st_size // 1024 for p in OUT.iterdir()})
