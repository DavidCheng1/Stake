"""Cuts Lian's picture into the layers of her puppet and writes her skeleton (played by flower-dynasty-web/puppet.js).

    python flower-dynasty/lian_rig.py <pack folder>/character/empress_original.png

All positions are in units: the trimmed picture is 1000 high. Writes assets/lian/{back,flower,front,top,faces}.webp and rig.json;
`flower` is the lotus over her hand, which can leave it; `top` is the hanging jewellery, which swings on its own. `firm` zones (face, neckline, waist) follow one bone only and never stretch.
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from rig_tools import cut_out, smile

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
        (111, 590), (100, 601), (82, 632), (68, 665), (53, 705), (47, 728), (49, 741), (44, 758), (30, 765), (-10, 720), (-10, 160), (150, 205), (181, 205), (181, 178.5), (203, 178.5)]
PETAL = [(8, 545), (46, 545), (46, 606), (34, 613), (8, 613)]  # this petal floats on its own in the front layer
# the petals around the lotus float in the back layer, so they do not tear its glow
PETALS = [[(488, 101), (515, 104), (533, 116), (541, 138), (537, 155), (528, 147), (510, 137), (503, 122), (488, 107)], [(529, 165), (550, 161), (583, 161), (583, 206), (560, 216), (537, 215), (537, 208), (555, 204), (562, 190), (554, 176), (529, 172)],
          [(438, 209), (417, 212), (399, 228), (399, 242), (416, 243), (434, 238), (433, 231), (425, 228), (429, 219)], [(478, 314), (535, 314), (535, 420), (478, 420)]]
BEHIND_HAND = [(79, 498), (115, 498), (128, 530), (110, 560), (96, 560), (90, 546), (84, 526)]
RIBBON = [(91, 750), (134, 766), (134, 779), (91, 766)]
LOCK = [(404, 480), (412, 494), (426, 506.5), (442, 514.5), (459, 520.5), (459, 531), (452, 560), (453, 620), (440, 648), (410, 670), (394, 664), (419, 625), (422, 600), (415, 580), (401, 556), (395.5, 535), (397, 525)]
q = lambda x, y: (385 + x / 3.045, 85 + y / 3.045)                                # read off an enlarged piece of the picture
FLOWER = [q(*c) for c in ((96, 130), (540, 130), (540, 400), (470, 392), (436, 396), (404, 404), (386, 396), (387, 372), (382, 362), (374, 368), (366, 380), (357, 385), (352, 374), (343, 374), (332, 386), (322, 401), (306, 412), (262, 420), (200, 424), (120, 424), (96, 400))]
mask = np.clip(poly(HAIR, RIBBON, LOCK) - poly(PETAL), 0, 1)
loose = poly(*PETALS); flower = poly(FLOWER) * (1 - loose) * (1 - mask); front = alpha * (1 - mask) * (1 - loose) * (1 - flower)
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


save(np.where(((mask + loose) * alpha > .5)[..., None], rgb, back), back_a, "back.webp")
# the lotus without her fingers in front of it: the small gap they leave is painted in from the petals around it
gap = poly([q(*c) for c in ((318, 402), (326, 384), (342, 366), (360, 372), (382, 352), (396, 368), (392, 392), (372, 402), (340, 408))]); gap = np.minimum(1, gap + grow(gap, 1) * (flower < .99)) > .3
turned = np.clip(np.round(2 * 483.5 * K - np.arange(W)).astype(int), 0, W - 1); fl, fa = np.where(gap[..., None], rgb[:, turned], rgb), np.where(gap, (alpha * (flower > .5))[:, turned], alpha * flower)  # its left half, mirrored
solid = np.clip((fa - .8) / .15, 0, 1); halo = np.asarray(Image.fromarray((solid * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(7 * K))) / 255 * .75; a_ = solid + halo * (1 - solid)  # a clean edge and an even glow of its own
save((fl * solid[..., None] + np.array((236, 170, 255)) * (halo * (1 - solid))[..., None]) / np.maximum(a_, 1e-3)[..., None], a_, "flower.webp")
fly = Image.open(OUT / "flower.webp").crop([round(v * K) for v in (484 - 59, 186 - 46, 484 + 59, 186 + 32.4)]); fly.transpose(Image.FLIP_LEFT_RIGHT).save(OUT / "flower-fly.webp", quality=90, method=6)   # alone, the way the game shows it, for its flight
near = poly([(395, 95), (590, 95), (590, 262), (470, 262), (430, 262), (395, 240)]); front = np.where(near > .5, front * np.clip((alpha - .55) / .35, 0, 1), front)   # no rest of the old glow around her hand
JEWELS = [[(268, 156), (275, 155.5), (281, 160), (282, 166), (285, 173), (280.5, 182), (278, 185), (281.5, 212), (264.5, 211), (270, 185), (267, 182), (261.5, 174), (266, 167), (267, 162)],  # her earrings and the tassel beside the flower
          [(349, 170.5), (354, 171), (357, 177), (355.5, 182), (359.5, 189.5), (354, 198), (356, 203), (361, 227.5), (353, 230.5), (346, 228.5), (348.5, 203), (349, 198), (341, 189.5), (346, 182), (345, 177)],
          [(166.5, 120.5), (172, 120.5), (181, 131), (173, 142), (178.5, 199), (168, 202), (154.5, 199), (165, 142), (156.5, 131)]]
bare, top = cut_out(Image.fromarray(np.dstack([rgb, front * 255]).round().astype("uint8")), JEWELS, K, cheek=(1,)); bare.save(OUT / "front.webp", quality=90, method=6); top.save(OUT / "top.webp", quality=90, method=6)

# ---- faces: open, two steps of a blink, closed, and the same four smiling. Only the part around eyes and mouth is stored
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


def brush(pic, pts, widths, colour, soft=0):  # a smooth line with its own width at every point
    z, t, i, p = 6, np.linspace(0, len(pts) - 1, 260), np.arange(len(pts)), np.array(pts, float); ox, oy, w, h = round(280 * K), round(108 * K), round(94 * K), round(78 * K)
    cx, cy = (np.polyval(np.polyfit(i, p[:, k], min(len(pts) - 1, 4)), t) for k in (0, 1)); im = Image.new("L", (w * z, h * z)); d = ImageDraw.Draw(im)
    for x, y, r in zip((cx * K - ox) * z, (cy * K - oy) * z, np.interp(t, i, widths) * K * z / 2): d.ellipse([x - r, y - r, x + r, y + r], fill=255)
    im = im.resize((w, h), Image.BOX); m = np.zeros((H, W, 1)); m[oy:oy + h, ox:ox + w, 0] = np.asarray(im.filter(ImageFilter.GaussianBlur(soft * K)) if soft else im) / 255
    return pic * (1 - m) + np.array(colour) * m


def blank(pic, *shapes, steps=70):  # paints skin over eyes or mouth, taken from the skin around them
    m = poly(*shapes); f = fill(pic, (m <= .02) & (pic[..., 0] > 175), steps); m = np.maximum(m, (m > .02) * 1.)[..., None]
    return pic * (1 - m) + f * m


LIDS = ([(294, 122.5), (300, 121.8), (313, 124.5), (320, 127.5), (326, 135.5), (325, 138.5), (313, 138.5), (303, 137), (296, 133.5), (293, 128)],
        [(339.5, 146), (341.5, 141.5), (347, 139.4), (353, 140), (358.5, 143.5), (358, 148), (355, 150.3), (351, 152.5), (345, 150), (340, 147)])
LASH, SHADE = (28, 10, 26), (222, 138, 152)
closed = blank(rgb, *LIDS)
rest = (poly([(297.6, 119.8), (300.5, 119.5), (301.1, 121.7), (298.8, 122.1)], [(292.4, 123), (293.9, 122), (294.2, 125.6), (292.8, 125.9)], [(358, 144.4), (360.5, 142.2), (360.8, 148.6), (358, 148.6)], [(301.5, 120), (312, 119.5), (328, 131), (328, 139), (296, 139)], [(338, 137), (346, 135.5), (357, 138.5), (359.4, 142), (358, 147), (355.5, 152.6), (351, 153.5), (338, 151)]) > .5) & (closed.min(2) < 120)  # bits of the old lashes on the lids
rest = grow(rest.astype(float), 1) > .5; closed = np.where(rest[..., None], fill(closed, ~rest & (closed[..., 0] > 175), 40), closed)


def lashes(pic, left, right, flicks):  # closed lids: a soft shade, a line that is thin at the nose and full at the outside, and a few fine lashes
    for pts, w in ((left, (1.2, 3.1, 3.2, 2.3, .6)), (right, (.6, 2, 2.9, 3, 1.1))): pic = brush(brush(pic, [(x, y + 1.6) for x, y in pts], [v * .9 for v in w], SHADE, .5), pts, w, LASH)
    for f in flicks: pic = brush(pic, f, (1.5, .9, .25), LASH)
    return pic


def spot(x, y, rx, ry): return np.exp(-((xx - x) / rx) ** 2 - ((yy - y) / ry) ** 2)


def warp(pic, dx, dy):  # moves parts of the picture by dx, dy units
    x, y = np.clip((xx - dx) * K, 0, W - 1.001), np.clip((yy - dy) * K, 0, H - 1.001); i, j = y.astype(int), x.astype(int); f, g = (y - i)[..., None], (x - j)[..., None]
    return (pic[i, j] * (1 - g) + pic[i, j + 1] * g) * (1 - f) + (pic[i + 1, j] * (1 - g) + pic[i + 1, j + 1] * g) * f


shut = lashes(closed, [(290.5, 124.5), (296, 130), (304, 133.8), (314, 135.8), (324.5, 135.6)], [(340.8, 146), (345, 149.2), (351, 150.8), (357, 150), (363.5, 147.6)],
              [[(294, 129), (291.5, 130.2), (288.8, 130.2)], [(299, 132.4), (296.6, 134.4), (294, 135)], [(359, 149.6), (361.5, 151.4), (364, 151.6)]])
SMILE = [(309 * K, 136.5 * K, 12 * K), (351 * K, 151.5 * K, 7.5 * K)], [(316.5 * K, 158.5 * K), (338.5 * K, 164 * K)], K
faces = [rgb, lid(.4), lid(.8), shut]; faces += [smile(f, *SMILE) for f in faces]
plain = np.asarray(bare)[..., :3].astype(float); cut = (np.abs(plain - rgb.round()).sum(2) > 0)[..., None]  # where the right earring was, every face shows what is under it
strip = np.concatenate([np.where(cut, plain, f)[FY0:FY1, FX0:FX1] for f in faces], 0)
Image.fromarray(np.clip(strip, 0, 255).round().astype("uint8")).save(OUT / "faces.webp", quality=95, method=6)

# ---- the skeleton. Body bones move by themselves (rot in degrees, x/y in units, every motion = [amount, seconds, phase]); `shapes` say which part of the picture follows which bone
body = [dict(id="legs", at=[312, 985], rot=[.3, 7, 0]), dict(id="spine", up="legs", at=[325, 430], rot=[.55, 7, .12], grow=[.004, 3.9, 0]), dict(id="chest", up="spine", at=[322, 310], rot=[.35, 7, .2], grow=[.009, 3.9, .06]),
        dict(id="head", up="chest", at=[312, 192], rot=[1.5, 7, .34], y=[.8, 3.9, .16]),
        dict(id="armL", up="chest", at=[262, 228], rot=[.7, 7, .3]), dict(id="foreL", up="armL", at=[232, 365], rot=[1.1, 7, .42]), dict(id="handL", up="foreL", at=[145, 462], rot=[2.4, 5.2, .5]),
        dict(id="armR", up="chest", at=[395, 300], rot=[.5, 7, .55]), dict(id="foreR", up="armR", at=[412, 362], rot=[1.3, 5.2, .3]), dict(id="handR", up="foreR", at=[447, 240], rot=[2.2, 5.2, .42]),
        dict(id="lotus", up="handR", at=[476, 214], rot=[1.6, 4.3, .2], grow=[.035, 2.6, 0])]
S = lambda bone, r, *pts, f=14, pr=1, layer="front": dict(bone=bone, r=r, f=f, pr=pr, pts=pts, layer=layer)
# legs and shoes are firm (pr, small f): the cloth next to them must not pull them along
shapes = [S("legs", 40, (296, 490), (326, 610), pr=4, f=7), S("legs", 24, (334, 640), (292, 800), pr=4, f=7), S("legs", 17, (284, 810), (256, 950), pr=5, f=6), S("legs", 17, (305, 660), (320, 800), (314, 930), pr=4, f=7),
          S("legs", 12, (240, 882), (226, 938), pr=8, f=5), S("legs", 15, (244, 945), (260, 985), pr=8, f=5), S("legs", 13, (284, 905), (291, 988), pr=8, f=5), S("legs", 15, (306, 950), (344, 992), pr=8, f=5),
          S("spine", 50, (325, 440), (325, 330)), S("chest", 46, (322, 300), (322, 225)), S("head", 52, (315, 150), (305, 60), pr=2), S("head", 26, (205, 145), (245, 180), pr=2), S("head", 14, (182, 85), (200, 110), pr=2),
          S("armL", 26, (262, 235), (248, 300)), S("armL", 30, (235, 330), (215, 360)), S("foreL", 28, (205, 390), (150, 455)), S("handL", 22, (130, 480), (80, 530), pr=3),
          S("armR", 14, (396, 310), (400, 380)), S("foreR", 24, (412, 355), (445, 250), pr=3), S("handR", 18, (450, 235), (530, 232), pr=3), S("lotus", 30, (478, 200), (480, 165), layer="flower"),
          S("head", 34, (235, 185), (262, 190), pr=3, layer="back"), S("chest", 18, (425, 478), (455, 500), pr=3, layer="back")]
# chains swing by themselves: bend = degrees per joint in a light breeze, tips bend more
C = lambda up, r, bend, *pts, f=12, pr=1, layer="front", slack=1., id="": dict(id=id, up=up, r=r, bend=bend, f=f, pr=pr, pts=pts, layer=layer, slack=slack)
chains = [C("head", 14, 3.4, (232, 200), (195, 222), (150, 226), (108, 230), (80, 256), (74, 292), layer="back"), C("head", 22, 2.4, (222, 232), (180, 258), (140, 284), (116, 318), layer="back"),
          C("head", 22, 2.6, (212, 292), (170, 326), (120, 338), (74, 350), (36, 376), (10, 404), layer="back"), C("head", 18, 2.8, (150, 345), (100, 366), (62, 402), (36, 440), (48, 476), layer="back"),
          C("head", 32, 2.0, (200, 340), (150, 410), (112, 460), (96, 520), (112, 584), layer="back"), C("head", 12, 3., (118, 440), (84, 462), (70, 494), (36, 497), layer="back", pr=.8),
          C("head", 7, 3.5, (204, 200), (190, 198), (186, 180), (192, 163), layer="back", pr=2), C("chest", 22, 3., (428, 502), (440, 555), (441, 610), (408, 660), layer="back"),
          C("head", 5, 4.5, (278, 40), (264, 8), (238, 4), (215, 26), pr=3), C("head", 9, 3., (374, 135), (388, 180), (379, 232), pr=1.5), C("head", 7, 3.4, (384, 112), (396, 150), (408, 173), pr=1.5),
          C("head", 13, 5., (169, 121), (168, 145), (166, 198), layer="top", slack=1.6), C("head", 9, 4.5, (273, 158), (274, 183), (273, 211), layer="top", slack=1.6), C("head", 9, 4.5, (350, 172), (352, 199), (354, 228), layer="top", slack=1.6),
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
# firm zones: everything inside follows this one bone exactly, so her face and her body never stretch; outside they fade out over f units
F = lambda bone, f, *pts: dict(bone=bone, f=f, layer="front", pts=pts)
firm = [F("head", 9, (196, 112), (180, 92), (196, 62), (226, 62), (262, 46), (300, 24), (338, 44), (352, 92), (363, 118), (364, 158), (352, 178), (330, 192), (302, 180), (284, 164), (262, 152), (252, 172), (226, 178), (200, 176), (178, 152), (200, 126)),
        F("chest", 7, (284, 192), (302, 190), (318, 206), (331, 214), (372, 236), (400, 254), (407, 290), (396, 318), (384, 334), (302, 334), (292, 300), (283, 262), (301, 233), (284, 214)), F("spine", 16, (302, 348), (383, 348), (378, 378), (292, 378)),
        F("legs", 8, (262, 442), (328, 442), (345, 500), (356, 560), (363, 615), (360, 650), (340, 690), (330, 740), (318, 830), (314, 900), (330, 950), (352, 985), (342, 996), (300, 994), (230, 970), (215, 935), (235, 870), (262, 810), (268, 740), (280, 690), (292, 640), (290, 590), (282, 540), (265, 505), (252, 470))]
(OUT / "rig.json").write_text(json.dumps(dict(size=[round(W / K, 2), 1000], face=[FX0, FY0, FX1 - FX0, FY1 - FY0], faces=len(faces), glow=[480, 180, 85], flower=[484, 186], body=body, shapes=shapes, chains=chains, firm=firm, bands=bands, floats=floats), separators=(",", ":")))
print({p.name: p.stat().st_size // 1024 for p in OUT.iterdir()})
