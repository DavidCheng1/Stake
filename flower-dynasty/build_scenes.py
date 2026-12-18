"""Flower Dynasty: pictures for scenes.js (bonus start, start and bonus page). Free, local.
    python flower-dynasty/build_scenes.py
Reads new-art/window-parts.png (the parts of the lotus window), "Background bonus.png" (the moon gate) and the frame of Lian's wild reel; writes assets/scene/."""
import os
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = Path(__file__).resolve().parent
WEB = HERE.parent / "flower-dynasty-web" / "assets"; OUT = WEB / "scene"; OUT.mkdir(exist_ok=True)


def save(im, name, q=88):
    im.save(OUT / name, quality=q, method=6, alpha_quality=95); print(f"{name:18s} {im.size} {os.path.getsize(OUT / name) // 1024} KB")


# ---- the lotus window: whole parts, each drawn once. Name: box in the sheet, size on the window (1254 wide), distance from the middle, first angle, how many.
# The order is from back to front. scenes.js has the same distances and angles (KINDS) and lets the parts fly in one by one
PARTS = dict(petal=((627, 100, 460, 382), .84, 455, 0, 8), leaf=((75, 617, 533, 321), .46, 500, 22.5, 8), slim=((767, 560, 171, 417), .66, 340, 22.5, 8),
             lotus=((1129, 126, 329, 325), .7, 345, 0, 8), gem=((1120, 603, 305, 326), .2, 452, 22.5, 8), disc=((60, 19, 523, 510), .96, 0, 0, 1))
a = np.asarray(Image.open(HERE / "new-art" / "window-parts.png").convert("RGBA")).astype(np.float32); a[..., 3] = np.clip((a[..., 3] - 24) / 210, 0, 1) * 255; sheet = Image.fromarray(a.round().astype("uint8"))
part = {n: sheet.crop((x - 4, y - 4, x + w + 4, y + h + 4)).resize((round((w + 8) * k), round((h + 8) * k)), Image.LANCZOS) for n, ((x, y, w, h), k, *_) in PARTS.items()}
for n, p in part.items(): save(p, f"w-{n}.webp", 90); print("   size for KINDS:", n, p.size)


def window(*names):
    o = Image.new("RGBA", (1254, 1254))
    for n in names:
        _, _, r, first, count = PARTS[n]
        for k in range(count):
            t = first + k * 360 / count; q = part[n].rotate(-t, expand=True, resample=Image.BICUBIC); o.alpha_composite(q, (round(627 + r * np.sin(np.radians(t)) - q.width / 2), round(627 - r * np.cos(np.radians(t)) - q.height / 2)))
    return o


save(window(*PARTS).resize((800, 800), Image.LANCZOS), "window.webp", 86)                                          # whole, behind the pages
save(window("petal", "leaf", "gem").resize((1000, 1000), Image.LANCZOS), "wheel-out.webp", 84); save(window("slim", "lotus").resize((1000, 1000), Image.LANCZOS).crop((110, 110, 890, 890)), "wheel-in.webp", 84)  # total win: two wheels turning against each other

# ---- the moon gate on the left: the petals of the first drawing as a ring (its plain background goes), and the moon over the palace behind it
im = Image.open(HERE / "new-art" / "Background bonus.png").convert("RGB"); a = np.asarray(im).astype(int)
plain = Image.fromarray(((np.abs(a - a[4, 4]).max(2) < 14) * 255).astype("uint8")).filter(ImageFilter.MinFilter(3))
for c in ((0, 0), (im.width - 1, 0), (0, im.height - 1), (im.width - 1, im.height - 1)): ImageDraw.floodfill(plain, c, 128) if plain.getpixel(c) == 255 else None
im.putalpha(Image.fromarray(((np.asarray(plain) != 128) * 255).astype("uint8")).filter(ImageFilter.MinFilter(5)).filter(ImageFilter.GaussianBlur(1.1)))
S2 = 460; w = im.resize((S2 * 2, S2 * 2), Image.LANCZOS); hole = Image.new("L", w.size, 255); R = S2 * 2 * .352; ImageDraw.Draw(hole).ellipse([S2 - R, S2 - R, S2 + R, S2 + R], fill=0)
w.putalpha(Image.fromarray(np.minimum(np.asarray(w.getchannel("A")), np.asarray(hole)))); d = ImageDraw.Draw(w)
for r, col, n in ((R + 15, "#4a1a0c", 30), (R + 12, "#b9772a", 24), (R + 9, "#f2c468", 16), (R + 6, "#fff0b8", 5)): d.ellipse([S2 - r, S2 - r, S2 + r, S2 + r], outline=col, width=n)
save(w.resize((S2, S2), Image.LANCZOS), "gate-ring.webp")
sky = Image.open(WEB / "bg.webp").convert("RGB").crop((590, 0, 920, 330)).resize((360, 360), Image.LANCZOS); save(sky, "gate-moon.webp", 86)

# ---- the two leaves of the gate: red lacquer, golden studs, and the painted lotus plate and leaves in the middle. A painted picture wins: new-art/gate-doors.png (round, 1:1)
def doors(n=900):
    y, x = np.mgrid[0:n, 0:n] / n - .5; r = np.hypot(x, y) * 2; rng = np.random.default_rng(4)
    light = 1.12 - .75 * (y + .5) * .55 - .34 * np.clip(r, 0, 1) ** 3 + .22 * np.exp(-((x + .2) ** 2 + (y + .26) ** 2) / .05)  # light from the upper left
    plank = (np.abs(x) * n) % 112; seam = np.exp(-(np.minimum(plank, 112 - plank) / 3.2) ** 2); edge = np.exp(-((plank - 8) / 4) ** 2)
    grain = np.asarray(Image.fromarray((rng.random((8, n)) * 255).astype("uint8")).resize((n, n), Image.BICUBIC)) / 255 - .5
    c = np.array([176, 22, 52])[None, None] * (light * (1 + .1 * grain) * (1 - .62 * seam) + .16 * edge)[..., None]; c += np.array([70, 4, 60])[None, None] * np.clip(r - .45, 0, 1)[..., None] * .6
    o = Image.fromarray(np.clip(c, 0, 255).astype("uint8")).convert("RGBA"); d = ImageDraw.Draw(o); m = n / 2
    for rr, col, w in ((m * .955, "#4a0a14", 22), (m * .945, "#b9772a", 17), (m * .938, "#f2c468", 10), (m * .93, "#fff0b8", 3)): d.ellipse([m - rr, m - rr, m + rr, m + rr], outline=col, width=w)
    for s in (-1, 1):  # every leaf has a golden edge where they meet
        for a, b, col in ((0, 25, "#4a0a14"), (3, 22, "#b9772a"), (5, 18, "#f2c468"), (6, 10, "#fff0b8")): d.rectangle(sorted([m + s * a, m + s * b])[:1] + [m * .05] + sorted([m + s * a, m + s * b])[1:] + [n - m * .05], fill=col)
    k = 46; yy, xx = np.mgrid[0:k * 4, 0:k * 4] / (k * 2) - 1; q = np.hypot(xx, yy); lit = np.clip(.5 - .55 * (xx * .6 + yy * .8) + .75 * np.exp(-((xx + .34) ** 2 + (yy + .4) ** 2) / .05), 0, 1.4)
    ball = np.zeros((k * 4, k * 4, 4)); ramp = np.stack([np.interp(lit, [0, .35, .75, 1.4], v) for v in ((96, 196, 246, 255), (44, 126, 200, 250), (10, 38, 96, 214))], -1); ball[..., :3] = ramp; ball[..., 3] = np.clip((.86 - q) * 40, 0, 1) * 255
    rim = np.clip((1 - q) * 40, 0, 1) * 255; ball[..., :3] = np.where((q > .8)[..., None], np.array([64, 14, 14]), ball[..., :3]); ball[..., 3] = np.maximum(ball[..., 3], rim); ball = Image.fromarray(ball.astype("uint8")).resize((k, k), Image.LANCZOS)
    for s in (-1, 1):
        for i in range(3):
            for j in range(7):
                px, py = s * (n * .145 + i * n * .125), (j - 3) * n * .128
                if n * .235 < np.hypot(px, py) < n * .405 and not (abs(px) < n * .2 and abs(py) > n * .2): o.alpha_composite(ball, (round(m + px - k / 2), round(m + py - k / 2)))
    def lay(name, w, dy, up=False):
        p = part[name]; p = p.resize((w, round(p.height * w / p.width)), Image.LANCZOS); p = p.transpose(Image.FLIP_TOP_BOTTOM) if up else p; sh = Image.new("RGBA", p.size, (40, 0, 20, 0)); sh.putalpha(p.getchannel("A").point(lambda v: v * .6)); at = (round(m - p.width / 2), round(m + dy * n - p.height / 2))
        big = Image.new("RGBA", o.size, (0, 0, 0, 0)); big.paste(sh, (at[0] + 4, at[1] + 12)); o.alpha_composite(big.filter(ImageFilter.GaussianBlur(9))); o.alpha_composite(p, at)
    lay("leaf", round(n * .26), .33); lay("leaf", round(n * .26), -.33, True); lay("lotus", round(n * .4), 0)
    return o
hand = HERE / "new-art" / "gate-doors.png"; g = Image.open(hand).convert("RGBA") if hand.exists() else doors()
b = g.getchannel("A").getbbox(); g = g.crop(b).resize((560, 560), Image.LANCZOS); flat = Image.new("RGBA", g.size, "#4a0a14"); flat.alpha_composite(g); save(flat.convert("RGB"), "gate-door.webp", 88)

# ---- Lian leans out of the open gate. The picture lies over the ring: 1116 px, the ring has 900 of them. Inside the hole she is cut off by its edge, her head reaches over the ring.
# A picture of its own wins: new-art/gate-lian.png (transparent, forearms resting on the lower edge of the gate)
N, hand = 1116, HERE / "new-art" / "gate-lian.png"; yy, xx = np.mgrid[0:N, 0:N]; her = Image.new("RGBA", (N, N))
if hand.exists():
    p = Image.open(hand).convert("RGBA"); p = p.crop(p.getchannel("A").point(lambda v: 255 * (v > 20)).getbbox()); k = min(900 / p.width, 860 / p.height); p = p.resize((round(p.width * k), round(p.height * k)), Image.LANCZOS); her.paste(p, (round(558 - p.width / 2), 935 - p.height)); FACE = (558, 935 - p.height * .55)
else:
    p = Image.open(HERE / "new-art" / "lian-reel.png").convert("RGBA"); k = .98; p = p.resize((round(p.width * k), round(p.height * k)), Image.LANCZOS); her.paste(p, (22, 142)); FACE = (540, 470)
    a = np.asarray(her).copy(); out = np.hypot(xx - 558, yy - 558) > 322; a[..., 3][out & (yy > np.where(xx < 236, 700, 575))] = 0; her = Image.fromarray(a)  # on the left her tassel hangs down in front of the ring
a = np.asarray(her).astype(np.float32); lum = a[..., :3].mean(2) / 255; k = np.exp(-((xx - FACE[0] - 20) ** 2 + (yy - FACE[1] - 10) ** 2) / 24000) * np.clip((lum - .45) * 2.4, 0, 1); a[..., :3] += (255 - a[..., :3]) * (k * .34)[..., None] * np.array([1, .86, .72])
her = Image.fromarray(np.clip(a, 0, 255).astype("uint8")); sh = Image.new("RGBA", (N, N), (24, 0, 44, 0)); sh.putalpha(Image.fromarray(np.roll(np.asarray(her.getchannel("A")), 9, 0)).filter(ImageFilter.GaussianBlur(11)).point(lambda v: v * .6)); sh.alpha_composite(her)
save(sh.resize((640, 640), Image.LANCZOS), "gate-her.webp", 90)
x, y = map(round, FACE); g = Image.new("RGBA", (N, N), "#ffd3e6"); g.alpha_composite(her); save(g.convert("RGB").crop((x - 215, y - 215, x + 215, y + 215)).resize((200, 200), Image.LANCZOS), "gate-lian.webp", 90)  # small round picture in the list under the gate

# ---- frames for the panels, used as border-image: only the plain bars between the ornaments get longer
f = Image.open(WEB / "ui" / "reel-frame.webp").convert("RGBA"); TOP, BOT = 236, 124; H = f.height
bar = f.crop((0, 560, 413, 690))                                     # a clean piece of both side bars
tall = Image.new("RGBA", (413, TOP + 130 + BOT)); tall.paste(f.crop((0, 0, 413, TOP)), (0, 0)); tall.paste(bar, (0, TOP)); tall.paste(f.crop((0, H - BOT, 413, H)), (0, TOP + 130)); save(tall, "panel-tall.webp", 90)

W = 1000; wide = Image.new("RGBA", (W, 160 + 40 + BOT)); side = f.crop((16, 560, 37, 690))  # phones: the same ornaments on longer bars, without tassels
def strip(y0, y1, at, bar_y, flip):
    s = f.crop((0, y0, 413, y1)); b = side.rotate(-90, expand=True).resize((W, 32))
    wide.alpha_composite((b.transpose(Image.FLIP_TOP_BOTTOM) if flip else b).crop((95, 0, W - 95, 32)), (95, at + bar_y))
    for x0, x1, x, soft in ((0, 150, 0, (0, 46)), (263, 413, W - 150, (46, 0)), (128, 285, (W - 157) // 2, (40, 40))):  # the ornaments melt into the bar
        c = np.array(s.crop((x0, 0, x1, y1 - y0))).astype(np.float32); w = x1 - x0; r = np.arange(w); c[..., 3] *= np.clip((r + 1) / max(soft[0], 1), 0, 1) * np.clip((w - r) / max(soft[1], 1), 0, 1); wide.alpha_composite(Image.fromarray(c.round().astype("uint8")), (x, at))
strip(0, 160, 0, 30, False); strip(H - BOT, H, 200, 64, True)
for x0, x1, x in ((0, 36, 0), (377, 413, W - 36)): wide.paste(f.crop((x0, 600, x1, 600 + 68)), (x, 92))          # plain bars where the tassels hung
for x0, x in ((0, 0), (353, W - 60)): wide.paste(f.crop((x0, 600, x0 + 60, 640)), (x, 160))
save(wide, "panel-wide.webp", 90)
