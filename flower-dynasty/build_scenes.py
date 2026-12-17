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
