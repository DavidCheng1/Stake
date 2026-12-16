"""Flower Dynasty: turns the new art into the files of the win screen (flower-dynasty-web/winshow.js). Free, local.
    python flower-dynasty/build_win.py
Reads new-art/ 5-effects, 6-lotus, 10-titles, 11-coin, 12-lian-dance; writes assets/win/ and assets/win/dance/ (Lian's layer and
skeleton for puppet.js). `--check` also writes the skeleton drawn over the picture to win-rig-check.png in the temp folder."""
import json, os, sys, tempfile
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from rig_tools import cut_out

HERE = Path(__file__).resolve().parent
ART, OUT = HERE / "new-art", HERE.parent / "flower-dynasty-web" / "assets" / "win"
(OUT / "dance").mkdir(parents=True, exist_ok=True)


def save(im, name, q=88):
    im.save(OUT / name, quality=q, method=6, alpha_quality=95); print(f"{name:20s} {im.size} {os.path.getsize(OUT / name) // 1024} KB")


def clean(file):
    """Faint leftovers around the cut-out go, and soft edge pixels take the colour of the solid ones next to them (no coloured fringe)."""
    a = np.asarray(Image.open(ART / file).convert("RGBA")).astype(np.float32); al = np.clip((a[..., 3] - 60) / 170, 0, 1); solid = (al > .98).astype(np.float32)
    k = np.exp(-np.arange(-5, 6) ** 2 / 9.7); k = (k / k.sum()).astype(np.float32)
    def blur(x):
        for ax in (0, 1): x = sum(w * np.roll(x, i - 5, ax) for i, w in enumerate(k))
        return x
    near = blur(solid); rgb = np.where((al < .98)[..., None] & (near > .004)[..., None], blur(a[..., :3] * solid[..., None]) / np.maximum(near, .004)[..., None], a[..., :3])
    al[near <= .004] = 0
    return Image.fromarray(np.dstack([np.clip(rgb, 0, 255), al * 255]).round().astype("uint8"))


# ---- the words: same letter height, so the game can set them side by side
sheet = clean("10-titles.png")
for name, box in dict(big=(55, 85, 690, 365), super=(715, 85, 1536, 360), mega=(0, 408, 780, 680), epic=(786, 408, 1536, 680), max=(20, 715, 765, 985), win=(770, 715, 1510, 975)).items():
    im = sheet.crop(box); save(im.crop(im.getchannel("A").getbbox()), name + ".webp", 90)

# ---- the coin: six steps of a turn, side by side, each centred in its cell
sheet, cells = clean("11-coin.png"), [(60, 40, 470, 460), (570, 40, 960, 460), (1110, 40, 1440, 460), (160, 540, 390, 970), (700, 540, 840, 970), (1140, 540, 1380, 970)]
strip = Image.new("RGBA", (6 * 170, 170))
for i, b in enumerate(cells):
    im = sheet.crop(b); im = im.crop(im.getchannel("A").getbbox()); im = im.resize((round(im.width * 164 / im.height), 164), Image.LANCZOS); strip.alpha_composite(im, (i * 170 + (170 - im.width) // 2, 3))
save(strip, "coin.webp")

# ---- the lotus: six steps, standing on the same spot (the middle of the lowest petals)
sheet = clean("6-lotus.png"); strip = Image.new("RGBA", (3 * 512, 2 * 340))
for i, b in enumerate([(110, 100, 430, 420), (590, 105, 925, 420), (1035, 95, 1480, 415), (40, 580, 485, 920), (515, 570, 995, 915), (1010, 560, 1516, 915)]):
    im = sheet.crop(b); im = im.crop(im.getchannel("A").getbbox()); strip.alpha_composite(im, (i % 3 * 512 + (512 - im.width) // 2, i // 3 * 340 + 334 - im.height))
save(strip, "lotus.webp")

# ---- light: on black in the art, see-through here
fx = np.asarray(Image.open(ART / "5-effects.png").convert("RGB")).astype(np.float32)
for name, i in dict(burst=0, rays=3, star=6).items():
    c = fx[i // 3 * 418:i // 3 * 418 + 418, i % 3 * 418:i % 3 * 418 + 418]; al = np.clip((c.max(-1) - 10) / 235, 0, 1); yy, xx = np.mgrid[-1:1:418j, -1:1:418j]
    al = al * np.clip((1 - np.hypot(xx, yy)) / .12, 0, 1)  # soft to the edge of its square
    im = Image.fromarray(np.dstack([np.clip(c / np.maximum(c.max(-1, keepdims=True), 1) * 255, 0, 255), al * 255]).round().astype("uint8")); save(im if name != "star" else im.resize((160, 160), Image.LANCZOS), name + ".webp", 80)

# ---- Lian dancing: one layer, 1000 units high. Points below are pixels of the 1536 x 1024 picture
im = clean("12-lian-dance.png"); X0, Y0, X1, Y1 = im.getchannel("A").getbbox(); im = im.crop((X0, Y0, X1, Y1)); K = (Y1 - Y0) / 1000
JEWELS = [[(428, 184), (437, 185), (444.5, 200), (433.5, 211), (425, 239), (402, 229), (425, 210), (416, 200)], [(509, 168), (514.5, 170), (520.5, 181), (532, 212), (518, 217.5), (512, 188), (503, 178)], [(298, 150), (305, 150), (313.5, 162), (304.5, 172), (313, 231), (301, 235), (288, 230), (297, 172), (288.5, 162)]]
bare, top = cut_out(im, JEWELS, K, cheek=(1,)); save(bare, "dance/front.webp", 90); save(top, "dance/top.webp", 90)  # her earrings and the tassel swing on their own layer
u = lambda *pts: [[round((x - X0) / K, 1), round((y - Y0) / K, 1)] for x, y in pts]
B = lambda id, up, at, **m: dict(id=id, at=u(at)[0], **({"up": up} if up else {}), **m)
beat = 3.4  # seconds for one sway; everything follows one after the other
body = [B("legs", None, (762, 1005), rot=[1.5, beat, 0]), B("spine", "legs", (850, 450), rot=[1.5, beat, .1], grow=[.006, beat, 0]), B("chest", "spine", (850, 320), rot=[1.5, beat, .2], grow=[.008, beat, .06]), B("head", "chest", (775, 215), rot=[2.4, beat, .34]),
        B("armL", "chest", (735, 255), rot=[2.6, beat, .32]), B("foreL", "armL", (615, 340), rot=[2.4, beat, .44]), B("handL", "foreL", (497, 403), rot=[4, beat, .54]),
        B("armR", "chest", (862, 225), rot=[2.2, beat, .42]), B("handR", "armR", (922, 80), rot=[4.5, beat, .56])]
S = lambda bone, r, *pts, f=14, pr=1: dict(bone=bone, r=r, f=f, pr=pr, pts=u(*pts), layer="front")
shapes = [S("legs", 40, (815, 515), (868, 635), pr=4, f=8), S("legs", 27, (870, 650), (740, 790), pr=4, f=8), S("legs", 24, (725, 810), (665, 935), pr=5, f=8), S("legs", 26, (815, 610), (800, 720), (765, 880), pr=4, f=8), S("legs", 24, (762, 890), (775, 1000), pr=5, f=8),
          S("spine", 52, (850, 395), (845, 455), pr=2.5), S("chest", 50, (850, 345), (845, 255), pr=2.5), S("chest", 24, (780, 235), (850, 225), pr=2),
          S("head", 66, (765, 165), (760, 105), pr=3), S("head", 48, (655, 112), (715, 65), pr=3), S("head", 22, (600, 135), (620, 110), pr=2),
          S("armL", 30, (735, 258), (640, 325), pr=3), S("foreL", 42, (625, 360), (520, 410), pr=3), S("handL", 26, (492, 405), (410, 440), pr=4, f=8),
          S("armR", 30, (868, 225), (885, 165), pr=3), S("armR", 24, (890, 140), (918, 84), pr=3), S("handR", 24, (926, 66), (1015, 25), pr=4, f=8)]
C = lambda up, r, bend, *pts, f=12, pr=1, slack=1.2, layer="front": dict(id="", up=up, r=r, bend=bend, f=f, pr=pr, pts=u(*pts), layer=layer, slack=slack)
chains = [C("head", 34, 4, (690, 225), (610, 240), (520, 235), (440, 190), (375, 175), (330, 215), (340, 262)), C("head", 32, 4, (680, 270), (590, 290), (500, 290), (410, 290), (345, 305), (318, 345)), C("head", 30, 4, (690, 320), (600, 345), (500, 365), (400, 388), (330, 400), (312, 455)), C("spine", 26, 3, (760, 420), (700, 435), (650, 455), (610, 490)),
          C("chest", 34, 3.4, (915, 310), (975, 365), (1040, 415)),
          C("head", 7, 4, (702, 52), (665, 18), (625, 28), (610, 62), pr=2), C("head", 11, 6, (592, 154), (592, 178), (592, 238), layer="top"), C("head", 11, 6, (728, 190), (724, 216), (712, 240), layer="top"), C("head", 10, 6, (806, 176), (812, 192), (822, 222), layer="top"),
          C("foreL", 38, 4, (650, 400), (560, 490), (470, 575), (385, 645), (325, 715), (365, 772)), C("foreL", 24, 4.4, (590, 470), (480, 500), (385, 512), (312, 535), (292, 592)),
          C("armR", 44, 3.6, (905, 190), (965, 255), (1045, 310), (1130, 335), (1205, 375), (1212, 445)), C("armR", 22, 4.2, (985, 235), (1050, 212), (1115, 212), (1158, 262)), C("armR", 34, 4.4, (1030, 375), (1120, 425), (1060, 482), (1000, 488), (968, 540)),
          C("spine", 24, 3.6, (760, 500), (690, 550), (610, 545), (530, 598)), C("spine", 42, 4, (735, 560), (655, 610), (570, 660), (520, 735), (488, 815), (488, 892)), C("spine", 36, 3.4, (765, 570), (735, 650), (700, 710), (702, 758)),
          C("spine", 50, 3.6, (915, 505), (950, 600), (1010, 660), (1070, 705), (1110, 762)), C("spine", 30, 4.2, (935, 560), (1010, 600), (1080, 590), (1140, 615), (1172, 660)), C("spine", 26, 3.6, (900, 590), (908, 690), (930, 775), (936, 858)), C("spine", 34, 3.8, (855, 700), (842, 790), (832, 870), (826, 930)),
          C("spine", 10, 6, (820, 405), (785, 445), (742, 470), pr=3, f=6), C("spine", 11, 6, (862, 435), (905, 490), (942, 520), pr=3, f=6), C("spine", 7, 6, (840, 415), (846, 465), pr=3, f=6)]
F = lambda bone, f, *pts: dict(bone=bone, f=f, layer="front", pts=pts)  # firm zones, in units: face, neckline and waist never stretch
firm = [F("head", 10, (372, 62), (410, 42), (455, 50), (482, 80), (512, 95), (528, 138), (514, 165), (507, 194), (478, 196), (455, 186), (432, 182), (395, 200), (342, 200), (320, 186), (345, 152), (322, 136), (326, 96), (350, 70)),
        F("chest", 10, (456, 208), (482, 206), (516, 228), (560, 240), (600, 250), (620, 275), (615, 305), (604, 322), (522, 322), (510, 280), (506, 246), (472, 229)), F("spine", 14, (502, 336), (608, 336), (612, 374), (570, 394), (520, 394), (484, 372)),
        F("legs", 8, (508, 458), (558, 458), (590, 520), (612, 600), (606, 640), (560, 690), (520, 740), (505, 800), (488, 870), (478, 900), (500, 950), (522, 985), (515, 998), (460, 998), (426, 985), (420, 910), (430, 880), (400, 900), (385, 935), (370, 940), (350, 900), (345, 860), (375, 815), (410, 770), (450, 700), (500, 655), (500, 590), (480, 530), (474, 500))]
(OUT / "dance" / "rig.json").write_text(json.dumps(dict(size=[round((X1 - X0) / K, 2), 1000], glow=[*u((826, 370))[0], 60], body=body, shapes=shapes, chains=chains, firm=firm, bands=[], floats=[]), separators=(",", ":")))
if "--check" in sys.argv:
    k = 1.4; o = Image.new("RGBA", im.size, (235, 235, 235, 255)); o.alpha_composite(im); o = o.resize((round(im.width * k), round(im.height * k))); d = ImageDraw.Draw(o); P = lambda pts: [(x * K * k, y * K * k) for x, y in pts]
    for s in shapes: d.line(P(s["pts"]), fill=(0, 170, 60), width=5)
    for c in chains: d.line(P(c["pts"]), fill=(235, 30, 60), width=3); [d.ellipse((x - 5, y - 5, x + 5, y + 5), fill=(255, 210, 0)) for x, y in P(c["pts"])]
    for b in body: x, y = P([b["at"]])[0]; d.ellipse((x - 8, y - 8, x + 8, y + 8), outline=(0, 60, 255), width=4)
    p = Path(tempfile.gettempdir()) / "win-rig-check.png"; o.convert("RGB").save(p); print(p)
