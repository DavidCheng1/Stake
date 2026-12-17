"""Flower Dynasty: turns the drawings of Lian for her wild reel into living pictures for puppet.js. Free, local.
    python flower-dynasty/build_reel.py [--check]
Reads new-art/<file> for every entry of LADIES and writes assets/reel/<number>/: front.webp, top.webp (hanging jewellery), faces.webp
(her blink, open and smiling: the blink is taken over from assets/lian if the head is held the same way, else painted from the points in `eyes`), still.webp (without WebGL) and rig.json. The game shows them in turn.
All points are pixels of the drawing. `--check` draws the skeleton over the picture (reel-rig-check.png in the temp folder)."""
import json, os, sys, tempfile
from pathlib import Path
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from rig_tools import cut_out, smile

HERE = Path(__file__).resolve().parent; WEB = HERE.parent / "flower-dynasty-web" / "assets"
FACE = (124, 100)  # size of one face in assets/lian/faces.webp: open, two steps of a blink, closed; then the same four smiling (made here again, with `smile`)


def load(file):  # faint leftovers around her go; only the largest piece stays
    a = np.asarray(Image.open(HERE / "new-art" / file).convert("RGBA")).astype(np.float32); al = np.clip((a[..., 3] - 40) / 190, 0, 1)
    n, lab, stat, _ = cv2.connectedComponentsWithStats((al > .05).astype("uint8")); al[lab != 1 + stat[1:, 4].argmax()] = 0
    return Image.fromarray(np.dstack([a[..., :3], al * 255]).round().astype("uint8"))


def faces(bare, guess, pad=14):
    """Lays the small faces of the standing Lian over this one (same woman, same angle) and takes only what changes: lids and mouth."""
    pic = np.asarray(bare)[..., :3].astype(np.float32); small = np.asarray(Image.open(WEB / "lian" / "faces.webp").convert("RGB")).astype(np.float32).reshape(8, FACE[1], FACE[0], 3)[:4]
    size = (bare.width, bare.height); grey = lambda p: cv2.GaussianBlur(cv2.cvtColor(p.astype("uint8"), cv2.COLOR_RGB2GRAY), (0, 0), 1.2).astype(np.float32)
    s, x, y = guess; inv = np.array([[1 / s, 0, -x / s], [0, 1 / s, -y / s]], np.float32)                       # drawing -> small face
    fwd = np.array([[s, 0, x], [0, s, y]], np.float32); score, fwd = cv2.findTransformECC(grey(small[0]), grey(pic), fwd, cv2.MOTION_AFFINE, (3, 400, 1e-6), None, 5)
    M = cv2.invertAffineTransform(fwd); put = lambda p, how=cv2.INTER_CUBIC: cv2.warpAffine(p, cv2.invertAffineTransform(M), size, flags=how); print("faces laid over with a match of", round(score, 3))
    corners = cv2.transform(np.array([[[0, 0], [FACE[0], 0], [0, FACE[1]], FACE]], np.float32), fwd)[0]; x0, y0 = (corners.min(0) - pad).astype(int).clip(0); x1, y1 = (corners.max(0) + pad).astype(int); out = []
    for f in small:
        m = (np.abs(f - small[0]).sum(2) > 34).astype("uint8"); m[:, :3] = m[:, -3:] = 0; m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((2, 2), "uint8")); m = cv2.dilate(m, np.ones((4, 4), "uint8")).astype(np.float32)
        m = np.clip(cv2.GaussianBlur(put(m, cv2.INTER_LINEAR), (0, 0), 1.6), 0, 1)[..., None]; out.append(pic * (1 - m) + put(f).clip(0, 255) * m)
    at = lambda x, y: cv2.transform(np.array([[[x * 1.523 - 436, y * 1.523 - 174]]], np.float32), fwd)[0, 0]; r = 1.523 * s  # the points of lian_rig.py on this drawing
    out += [smile(p, [(*at(309, 136.5), 12 * r), (*at(351, 151.5), 7.5 * r)], [at(316.5, 158.5), at(338.5, 164)], r) for p in out]; out = [p[y0:y1, x0:x1] for p in out]
    return Image.fromarray(np.concatenate(out).clip(0, 255).round().astype("uint8")), [int(x0), int(y0), int(x1 - x0), int(y1 - y0)]


def stroke(pic, pts, widths, colour, soft=0, z=4):  # a smooth line with its own width at every point
    p = np.array(pts, float); i = np.arange(len(p)); t = np.linspace(0, len(p) - 1, 400); cx, cy = (np.polyval(np.polyfit(i, p[:, k], min(len(p) - 1, 4)), t) for k in (0, 1)); w = np.interp(t, i, widths) / 2
    x0, y0 = int(cx.min() - 12), int(cy.min() - 12); W, H = int(cx.max() + 12) - x0, int(cy.max() + 12) - y0; m = Image.new("L", (W * z, H * z)); d = ImageDraw.Draw(m)
    for x, y, r in zip((cx - x0) * z, (cy - y0) * z, w * z): d.ellipse((x - r, y - r, x + r, y + r), fill=255)
    m = m.resize((W, H), Image.BOX); a = np.asarray(m.filter(ImageFilter.GaussianBlur(soft)) if soft else m).astype(np.float32)[..., None] / 255
    pic[y0:y0 + H, x0:x0 + W] = pic[y0:y0 + H, x0:x0 + W] * (1 - a) + np.array(colour, np.float32) * a


LASH, CREASE, BLUSH = (30, 10, 26), (190, 98, 116), (240, 150, 168)
def painted(bare, eyes, mouth, pad=16):
    """Closed eyes painted over the drawing. eyes: for each eye the outline of what disappears (`hole`), the lash line open and shut, the fold above it, a few lashes and the lower lid; mouth: its corners, or None if it is hidden."""
    pic = np.asarray(bare)[..., :3].astype(np.float32); h, w = pic.shape[:2]; out = []
    def area(*shapes, blur=1.2): m = np.zeros((h, w), np.uint8); [cv2.fillPoly(m, [np.round(np.array(s) * 16).astype(np.int32)], 255, cv2.LINE_AA, 4) for s in shapes]; return cv2.GaussianBlur(m.astype(np.float32) / 255, (0, 0), blur)[..., None]
    holes = area(*[e["hole"] for e in eyes], blur=.8)[..., 0]; skin = ((pic[..., 0] > 205) & (pic[..., 1] > 150) & (holes < .02)).astype(np.float32); skin = cv2.erode(skin, np.ones((3, 3)))  # bare skin around the eyes, spread over them
    fill = cv2.GaussianBlur(pic * skin[..., None], (0, 0), 15) / np.maximum(cv2.GaussianBlur(skin, (0, 0), 15), 1e-4)[..., None]
    mix = lambda a, b, t: [(x + (u - x) * t, y + (v - y) * t) for (x, y), (u, v) in zip(a, b)]; wide = lambda e, v: v if e["left"] else v[::-1]
    for part in (0, .45, .85, 1):
        p = pic.copy()
        for e in eyes if part else []:
            line = mix(e["open"], e["shut"], part); full = part == 1
            if full: m = area(e["hole"])
            else: top = [q for q in e["hole"] if q[1] < np.interp(q[0], [a for a, _ in line], [b for _, b in line])]; top.sort(); m = area([*top, *line[::-1]])
            p = p * (1 - m) + fill * m
            if full: c = np.mean(line, 0); yy, xx = np.mgrid[:h, :w]; g = (.2 * np.exp(-((xx - c[0]) / 34) ** 2 - ((yy - c[1] + 14) / 13) ** 2))[..., None] * m; p = p * (1 - g) + np.array(BLUSH, np.float32) * g
            stroke(p, e["fold"], (1.2, 2, 2, 1.2), CREASE, .5); stroke(p, line, wide(e, (4.5, 7.5, 7, 5, 1.6) if full else (6, 10, 9.5, 7, 2)), LASH)
            for f in e["lashes"]: stroke(p, f, (3.4, 2.2, .8), LASH)
        out.append(p)
    out += [smile(p, [e["low"] for e in eyes], mouth, 3.1) for p in out]
    xs, ys = zip(*[q for e in eyes for k in ("hole", "open", "shut") for q in e[k]], *[(x, y + s * 22) for x, y, _ in (e["low"] for e in eyes) for s in (0, 1)], *[(x, y + 8) for x, y in mouth or ()]); x0, y0, x1, y1 = int(min(xs)) - pad, int(min(ys)) - pad, int(max(xs)) + pad, int(max(ys)) + pad
    return Image.fromarray(np.concatenate([p[y0:y1, x0:x1] for p in out]).clip(0, 255).round().astype("uint8")), [x0, y0, x1 - x0, y1 - y0]


def build(no, file, view, jewels, cheek, glow, body, shapes, chains, firm, guess=None, eyes=None, mouth=None, over=None, size=.62):  # over: [x, y, half width, half height] of what reaches out over the golden frame, besides her head
    out = WEB / "reel" / str(no); out.mkdir(parents=True, exist_ok=True); im = load(file); K = im.height / 1000
    bare, top = cut_out(im, [[(x / K, y / K) for x, y in j] for j in jewels], K, cheek=cheek); strip, box = faces(bare, guess) if guess else painted(bare, eyes, mouth)
    small = lambda p: p.resize((round(p.width * size), round(p.height * size)), Image.LANCZOS)
    # everything is stored smaller than drawn; the face box starts on whole pixels of the small picture
    bx, by = round(box[0] * size), round(box[1] * size); bw, bh = int(box[2] * size), int(box[3] * size); rows = []
    for i in range(8): p = bare.copy(); p.paste(strip.crop((0, i * box[3], box[2], (i + 1) * box[3])), (box[0], box[1])); p.putalpha(bare.getchannel("A")); rows.append(np.asarray(small(p))[by:by + bh, bx:bx + bw])
    Image.fromarray(np.concatenate(rows)).save(out / "faces.webp", quality=93, method=6)
    for p, n in ((small(bare), "front"), (small(top), "top")): p.save(out / f"{n}.webp", quality=90, method=6, alpha_quality=95)
    x, y, w, h = view; still = Image.new("RGBA", (w, h)); still.alpha_composite(im.crop((max(x, 0), max(y, 0), min(x + w, im.width), min(y + h, im.height))), (max(-x, 0), max(-y, 0))); still.resize((w // 2, h // 2), Image.LANCZOS).save(out / "still.webp", quality=86, method=6)
    u = lambda pts: [[round(a / K, 1), round(b / K, 1)] for a, b in pts]; r1 = lambda v: round(v / K, 1)
    rig = dict(size=[round(im.width / K, 2), 1000], face=[bx, by, bw, bh], faces=8, view=[r1(v) for v in view], **(dict(over=[round((over[0] - x) / w * 100, 1), round((over[1] - y) / h * 100, 1), round(over[2] / w * 100, 1), round(over[3] / h * 100, 1)]) if over else {}), glow=[r1(v) for v in glow], bands=[], floats=[],
               body=[dict(id=i, at=u([at])[0], **({"up": up} if up else {}), **m) for i, up, at, m in body],
               shapes=[dict(bone=b, r=r1(r), f=r1(o.get("f", 24)), pr=o.get("pr", 2), pts=u(p), layer=o.get("layer", "front")) for b, r, p, o in shapes],
               chains=[dict(id="", up=b, r=r1(r), bend=bend, f=r1(o.get("f", 18)), pr=o.get("pr", 1), slack=o.get("slack", 1.2), pts=u(p), layer=o.get("layer", "front")) for b, r, bend, p, o in chains],
               firm=[dict(bone=b, f=r1(f), layer="front", pts=u(p)) for b, f, p in firm])
    (out / "rig.json").write_text(json.dumps(rig, separators=(",", ":"))); print(no, {p.name: os.path.getsize(p) // 1024 for p in out.iterdir()}, "KB")
    if "--check" in sys.argv:
        o = Image.new("RGBA", im.size, (120, 150, 135, 255)); o.alpha_composite(im); d = ImageDraw.Draw(o)
        for _, _, p, _ in shapes: d.line(p, fill=(0, 200, 60), width=5)
        for _, _, _, p, _ in chains: d.line(p, fill=(235, 30, 60), width=4); [d.ellipse((a - 6, b - 6, a + 6, b + 6), fill=(255, 210, 0)) for a, b in p]
        for _, _, p in firm: d.line([*p, p[0]], fill=(255, 255, 255), width=3)
        for j in jewels: d.line([*j, j[0]], fill=(0, 230, 255), width=2)
        d.rectangle((view[0], view[1], view[0] + view[2], view[1] + view[3]), outline=(0, 60, 255), width=3); o.convert("RGB").save(Path(tempfile.gettempdir()) / f"reel-rig-check-{no}.png")


calm = 4.2  # seconds for one breath; everything follows one after the other
LADIES = [dict(
    file="lian-reel.png", guess=(1.43, 474, 305), view=(168, -34, 704, 1500), glow=(612, 655, 95),          # view: what fills 1.6 reels
    jewels=[[(424, 411), (448, 409), (459, 426), (465, 457), (450, 480), (452, 500), (460, 563), (440, 568), (415, 563), (431, 498), (431, 480), (411, 457), (421, 428)],
            [(636, 456), (648, 466), (648, 480), (659, 501), (646, 524), (649, 540), (663, 603), (645, 608), (624, 606), (629, 540), (629, 524), (611, 501), (620, 476)],
            [(191, 323), (200, 330), (220, 353), (201, 374), (201, 390), (223, 524), (196, 530), (167, 526), (183, 390), (183, 374), (166, 353), (184, 330)]], cheek=(1,),
    body=[("legs", None, (540, 1530), dict(rot=[.35, calm * 2, 0])), ("spine", "legs", (540, 1080), dict(rot=[.3, calm * 2, .1])), ("chest", "spine", (525, 900), dict(grow=[.009, calm, 0], y=[-1.6, calm, 0], rot=[.3, calm * 2, .16])),
          ("head", "chest", (515, 545), dict(rot=[1.5, calm * 2, .3], y=[-.8, calm, .1])), ("hands", "chest", (600, 930), dict(rot=[.9, calm * 2, .42], y=[-2.6, calm, .14]))],
    shapes=[("legs", 130, [(540, 1250), (540, 1520)], {}), ("spine", 110, [(560, 980), (550, 1120)], {}), ("chest", 150, [(440, 720), (640, 740)], {}), ("chest", 60, [(350, 640), (340, 800)], {}), ("chest", 46, [(510, 560), (520, 620)], {}),
            ("head", 130, [(560, 300), (570, 400)], dict(pr=3)), ("head", 110, [(480, 170), (420, 260)], dict(pr=3)), ("head", 90, [(330, 230), (330, 300)], dict(pr=3)), ("head", 24, [(160, 300), (240, 295)], dict(pr=3)),
            ("hands", 46, [(612, 640), (605, 770)], dict(pr=5, f=16)), ("hands", 34, [(540, 830), (440, 930)], dict(pr=3)), ("hands", 34, [(632, 830), (690, 940)], dict(pr=3))],
    chains=[("head", 12, 4.2, [(492, 92), (455, 42), (375, 14), (300, 28), (276, 82)], dict(pr=4)), ("head", 26, 2.6, [(690, 250), (722, 340), (738, 420), (778, 456)], dict(pr=3)), ("head", 9, 3, [(738, 400), (757, 370), (752, 334)], dict(pr=3)),
            ("head", 18, 1.8, [(430, 330), (380, 368), (330, 368), (298, 346)], dict(pr=2)), ("head", 60, 1.6, [(300, 400), (310, 520), (262, 700), (215, 900), (180, 1100), (178, 1260), (210, 1410)], dict(pr=1.4)), ("head", 24, 2.4, [(678, 470), (700, 560), (690, 625)], dict(pr=1.4)),
            ("head", 13, 4.5, [(438, 418), (438, 482), (438, 562)], dict(layer="top", slack=1.6)), ("head", 13, 4.5, [(636, 462), (637, 524), (644, 604)], dict(layer="top", slack=1.6)), ("head", 15, 5, [(192, 326), (192, 382), (196, 526)], dict(layer="top", slack=1.6)),
            ("spine", 16, 3, [(540, 1105), (540, 1190), (540, 1290)], dict(pr=3)), ("spine", 18, 3, [(565, 1110), (595, 1210), (606, 1420)], dict(pr=3)), ("chest", 80, 1.2, [(290, 850), (270, 1060), (250, 1290), (240, 1530)], {}), ("chest", 60, 1.2, [(745, 850), (770, 1060), (775, 1290), (780, 1530)], {})],
    firm=[("head", 10, [(470, 330), (520, 250), (590, 235), (655, 262), (668, 330), (668, 400), (650, 450), (575, 503), (520, 470), (468, 425)]), ("head", 10, [(226, 285), (238, 182), (318, 132), (382, 178), (440, 152), (446, 205), (398, 272), (300, 328), (240, 310)]),
          ("hands", 10, [(555, 640), (610, 596), (660, 640), (690, 700), (660, 790), (600, 800), (548, 780), (540, 700)])]),
    dict(  # close, a petal between her fingers
    file="lian-reel-2.png", view=(170, -40, 740, 1577), glow=(570, 618, 60), over=(700, 655, 125, 125), mouth=[(504, 563), (573, 565)],
    eyes=[dict(left=True, low=(487, 492, 38), hole=[(436, 455), (447, 443), (470, 441), (490, 447), (504, 461), (520, 474), (525, 484), (515, 490), (490, 492), (465, 493), (447, 488), (436, 476), (432, 463)], open=[(431, 452), (446, 455), (468, 457), (494, 468), (519, 483)], shut=[(431, 456), (446, 474), (466, 485), (490, 490), (519, 485)], fold=[(446, 448), (466, 455), (490, 463), (510, 473)], lashes=[[(440, 468), (433, 474), (426, 476)], [(453, 480), (446, 488), (440, 491)]]),
          dict(left=False, low=(620, 504, 36), hole=[(572, 489), (584, 474), (600, 464), (620, 456), (640, 457), (653, 464), (657, 474), (652, 487), (641, 500), (622, 505), (600, 502), (582, 496)], open=[(573, 490), (594, 477), (618, 469), (640, 468), (659, 471)], shut=[(574, 490), (597, 498), (621, 498), (642, 488), (660, 471)], fold=[(584, 477), (606, 470), (630, 465), (648, 463)], lashes=[[(650, 482), (657, 488), (664, 490)], [(637, 493), (643, 501), (650, 504)]])],
    jewels=[[(222, 328), (239, 328), (257, 362), (239, 386), (238, 402), (256, 547), (230, 556), (200, 547), (221, 402), (221, 386), (203, 362)], [(396, 512), (413, 512), (416, 530), (435, 556), (415, 582), (415, 600), (427, 685), (404, 690), (382, 682), (395, 600), (395, 582), (375, 556), (395, 530)]], cheek=(1,),
    body=[("legs", None, (540, 1530), dict(rot=[.35, calm * 2, 0])), ("spine", "legs", (530, 1180), dict(rot=[.3, calm * 2, .1])), ("chest", "spine", (520, 980), dict(grow=[.008, calm, 0], y=[-1.6, calm, 0], rot=[.3, calm * 2, .16])),
          ("head", "chest", (500, 650), dict(rot=[1.6, calm * 2, .3], y=[-1, calm, .1])), ("hand", "head", (690, 820), dict(rot=[1.1, calm * 1.4, .5], y=[-1.4, calm, .2]))],
    shapes=[("legs", 130, [(530, 1330), (530, 1520)], {}), ("spine", 110, [(520, 1080), (520, 1200)], {}), ("chest", 130, [(430, 880), (600, 890)], {}), ("chest", 60, [(290, 720), (300, 900)], {}), ("chest", 44, [(510, 700), (520, 760)], {}), ("chest", 44, [(670, 960), (670, 1100)], {}),
            ("head", 120, [(550, 420), (550, 520)], dict(pr=3)), ("head", 110, [(580, 160), (480, 260)], dict(pr=3)), ("head", 90, [(350, 190), (330, 280)], dict(pr=3)), ("head", 24, [(195, 315), (270, 305)], dict(pr=3)),
            ("hand", 34, [(560, 615), (640, 640), (690, 700)], dict(pr=5, f=14)), ("hand", 40, [(690, 700), (730, 620)], dict(pr=5, f=14)), ("hand", 30, [(690, 720), (775, 665)], dict(pr=5, f=14)), ("hand", 40, [(680, 740), (668, 850)], dict(pr=4, f=20))],
    chains=[("head", 12, 4.2, [(505, 85), (470, 38), (395, 14), (315, 30), (268, 78), (285, 106)], dict(pr=4)), ("head", 26, 2.6, [(690, 270), (728, 360), (748, 440), (776, 494)], dict(pr=3)), ("head", 9, 3, [(748, 432), (770, 400), (738, 336)], dict(pr=3)),
            ("head", 18, 1.8, [(440, 380), (390, 418), (340, 418), (296, 372)], dict(pr=2)), ("head", 60, 1.6, [(310, 470), (275, 600), (215, 800), (160, 960), (115, 1150), (135, 1400)], dict(pr=1.4)), ("head", 26, 2.2, [(705, 520), (745, 640), (775, 780), (788, 870)], dict(pr=1.2)), ("head", 22, 1.6, [(395, 600), (410, 700), (440, 745)], dict(pr=1.2)),
            ("head", 15, 5, [(230, 332), (230, 392), (228, 552)], dict(layer="top", slack=1.6)), ("head", 13, 4.5, [(404, 516), (405, 592), (404, 686)], dict(layer="top", slack=1.6)), ("spine", 16, 3, [(487, 1230), (487, 1320), (487, 1415)], dict(pr=3)), ("spine", 18, 3, [(495, 1230), (540, 1340), (552, 1525)], dict(pr=3)),
            ("chest", 80, 1.2, [(290, 1050), (280, 1250), (280, 1530)], {}), ("chest", 70, 1.2, [(760, 900), (790, 1150), (840, 1530)], {})],
    firm=[("head", 10, [(440, 438), (505, 372), (560, 350), (640, 380), (664, 440), (656, 540), (604, 596), (525, 600), (470, 590), (440, 550)]), ("head", 10, [(226, 290), (254, 140), (375, 94), (420, 130), (466, 130), (466, 220), (425, 280), (308, 336)]),
          ("hand", 8, [(528, 590), (610, 600), (680, 640), (694, 562), (715, 560), (735, 600), (760, 590), (770, 640), (804, 655), (730, 740), (705, 780), (640, 770), (610, 700), (598, 655), (545, 650)])]),
    dict(  # close, behind her fan; the fan and the hand are a layer of their own
    file="lian-reel-3.png", view=(128, -40, 780, 1662), glow=(520, 650, 120), over=(512, 660, 285, 150),
    eyes=[dict(left=True, low=(488, 471, 38), hole=[(432, 438), (445, 422), (470, 419), (491, 427), (504, 445), (518, 457), (523, 467), (512, 471), (490, 470), (465, 470), (446, 462), (436, 452)], open=[(430, 433), (446, 434), (468, 437), (494, 450), (518, 466)], shut=[(430, 436), (444, 454), (464, 464), (490, 469), (518, 467)], fold=[(446, 428), (468, 434), (492, 444), (511, 456)], lashes=[[(438, 450), (431, 456), (424, 458)], [(451, 460), (444, 468), (438, 471)]]),
          dict(left=False, low=(616, 495, 36), hole=[(569, 480), (581, 464), (600, 454), (622, 449), (640, 450), (654, 457), (658, 470), (651, 481), (637, 494), (618, 495), (598, 490), (582, 486)], open=[(572, 479), (592, 467), (615, 460), (640, 461), (658, 467)], shut=[(573, 480), (595, 488), (618, 488), (640, 479), (658, 467)], fold=[(582, 467), (604, 460), (628, 456), (648, 456)], lashes=[[(648, 474), (655, 480), (662, 481)], [(635, 484), (641, 492), (648, 495)]])],
    jewels=[[(231, 312), (248, 312), (264, 344), (249, 368), (251, 386), (263, 531), (238, 540), (211, 531), (228, 386), (229, 368), (213, 344)],
            [*[(510 + 344 * np.sin(a), 880 - 344 * np.cos(a)) for a in np.linspace(-.803, .835, 40)], (600, 813), (582, 866), (574, 960), (562, 1010), (522, 1022), (527, 1102), (478, 1107), (488, 985), (458, 942), (456, 890), (466, 860)]], cheek=(1,),
    body=[("legs", None, (540, 1530), dict(rot=[.35, calm * 2, 0])), ("spine", "legs", (500, 1250), dict(rot=[.3, calm * 2, .1])), ("chest", "spine", (500, 1030), dict(grow=[.008, calm, 0], y=[-1.6, calm, 0], rot=[.3, calm * 2, .16])),
          ("head", "chest", (500, 700), dict(rot=[1.6, calm * 2, .3], y=[-1, calm, .1])), ("fan", "chest", (525, 960), dict(rot=[2, calm * .8, .45], y=[-2, calm, .14]))],
    shapes=[("legs", 130, [(480, 1380), (480, 1520)], {}), ("spine", 110, [(480, 1180), (480, 1280)], {}), ("chest", 140, [(420, 960), (580, 960)], {}), ("chest", 60, [(290, 800), (290, 1000)], {}), ("chest", 60, [(720, 800), (730, 950)], {}), ("chest", 44, [(600, 1060), (640, 1200)], {}),
            ("head", 130, [(555, 400), (550, 530)], dict(pr=3)), ("head", 110, [(590, 130), (500, 240)], dict(pr=3)), ("head", 90, [(370, 200), (330, 290)], dict(pr=3)), ("head", 24, [(205, 290), (280, 290)], dict(pr=3)), ("fan", 300, [(515, 960), (515, 640)], dict(layer="top", pr=8, f=10))],
    chains=[("head", 12, 4.2, [(512, 58), (470, 24), (400, 12), (330, 36), (302, 78), (310, 92)], dict(pr=4)), ("head", 26, 2.6, [(705, 280), (745, 380), (756, 455), (790, 514)], dict(pr=3)), ("head", 9, 3, [(756, 470), (778, 430), (760, 384)], dict(pr=3)), ("head", 18, 1.8, [(450, 400), (390, 455), (330, 468), (268, 428)], dict(pr=2)),
            ("head", 60, 1.7, [(310, 520), (235, 640), (175, 760), (150, 900), (130, 1100), (150, 1400)], dict(pr=1.4)), ("head", 55, 1.7, [(735, 560), (775, 700), (825, 830), (855, 1000), (870, 1200), (840, 1300)], dict(pr=1.4)), ("head", 15, 5, [(239, 316), (239, 378), (238, 536)], dict(layer="top", slack=1.6, pr=20)),
            ("spine", 16, 3, [(430, 1300), (432, 1380), (432, 1475)], dict(pr=3)), ("spine", 18, 3, [(440, 1300), (475, 1400), (485, 1530)], dict(pr=3)), ("chest", 70, 1.2, [(270, 1080), (240, 1300), (220, 1530)], {}), ("chest", 80, 1.2, [(740, 1060), (740, 1300), (760, 1530)], {})],
    firm=[("head", 10, [(432, 430), (505, 340), (560, 310), (640, 330), (664, 430), (656, 520), (600, 620), (470, 620), (436, 540)]), ("head", 10, [(236, 285), (258, 180), (325, 114), (400, 150), (478, 130), (468, 230), (400, 285), (308, 340)])])]
for i, l in enumerate(LADIES): build(i + 1, **l)
