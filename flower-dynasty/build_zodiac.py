"""The Chinese zodiac wheel in the game's own painted look (petals, leaves and gold of the lotus window) -> flower-dynasty-web/assets/zodiac (wheel, hub, pin, animals = 12 plates in a row).
    python build_zodiac.py <folder with NotoEmoji.ttf and WenKai.ttf>          (build_scenes.py first: it cuts the petals and leaves)
Both fonts are free for commercial use (SIL Open Font License): https://github.com/google/fonts  ofl/notoemoji/NotoEmoji[wght].ttf and ofl/lxgwwenkaitc/LXGWWenKaiTC-Bold.ttf
Painted animals replace the ones from the font: one picture new-art/zodiac-animals.png, 4 columns x 3 rows, Rat first, plain dark or transparent background.
The first wheel, red lacquer and metal, is kept in new-art/old/zodiac-red."""
import sys
from pathlib import Path
import cv2, numpy as np
from PIL import Image, ImageDraw, ImageFont
HERE = Path(__file__).resolve().parent; WEB = HERE.parent / "flower-dynasty-web" / "assets"; OUT = WEB / "zodiac"; OUT.mkdir(exist_ok=True); FONTS = Path(sys.argv[1])
emoji = ImageFont.truetype(str(FONTS / "NotoEmoji.ttf"), 600); emoji.set_variation_by_axes([620]); kai = ImageFont.truetype(str(FONTS / "WenKai.ttf"), 400)
ANIMALS, SIGNS = "🐀🐂🐅🐇🐉🐍🐎🐐🐒🐓🐕🐖", "鼠牛虎兔龍蛇馬羊猴雞狗豬"; N = 2000; C = N / 2  # drawn at twice the size
RAMP = np.array([0, .25, .5, .72, .9, 1]), np.array([[186, 84, 16], [230, 132, 10], [250, 172, 32], [255, 206, 84], [255, 238, 170], [255, 252, 226]], np.float32)  # the painted gold of the lotus window
PLUM = np.array([74, 8, 62], np.float32); INK = np.array([128, 34, 40], np.float32)  # outline around gold, lines inside gold
blur = lambda a, s: cv2.GaussianBlur(a.astype(np.float32), (0, 0), s); dist = lambda m: cv2.distanceTransform((m > .5).astype(np.uint8), cv2.DIST_L2, 5); rgb = lambda *c: np.array(c, np.float32)

def glyph(font, ch, size):  # 0..1, centred in a square of this size
    g = Image.new("L", (900, 900)); ImageDraw.Draw(g).text((450, 450), ch, font=font, fill=255, anchor="mm"); b = g.getbbox(); g = g.crop(b); k = size / max(g.size); g = g.resize((max(1, round(g.width * k)), max(1, round(g.height * k))), Image.LANCZOS)
    o = Image.new("L", (size, size)); o.paste(g, ((size - g.width) // 2, (size - g.height) // 2)); return np.asarray(o, np.float32) / 255
def raised(mask, edge): return blur(np.sqrt(np.clip(1 - (1 - np.clip(dist(mask) / edge, 0, 1)) ** 2, 0, 1)) * edge, max(.8, edge * .12))  # height of a shape with round edges
def gold(h, base=.52, light=(-.46, -.66, .6)):  # painted gold: light from the upper left, soft and warm, never black
    gx, gy = cv2.Sobel(h, cv2.CV_32F, 1, 0, ksize=3) / 8, cv2.Sobel(h, cv2.CV_32F, 0, 1, ksize=3) / 8; n = np.sqrt(gx * gx + gy * gy + 1); d = (-gx * light[0] - gy * light[1] + light[2]) / n
    v = np.clip(base + (d - light[2]) * .8, 0, 1); return np.stack([np.interp(v, RAMP[0], RAMP[1][:, c]) for c in range(3)], -1).astype(np.float32)
def put(pic, col, a, shadow=0, off=0):  # over a picture, with a soft plum shadow below the shape
    a = np.clip(a, 0, 1)[..., None]
    if shadow: s = blur(np.roll(a[..., 0], (off, off // 2), (0, 1)), shadow)[..., None] * .6; pic[:] = pic * (1 - s) + rgb(30, 0, 40) * s
    pic[:] = pic * (1 - a) + col * a
def outlined(pic, shape, h, line=4, base=.52, shadow=8): put(pic, PLUM, np.clip(line + .5 - dist(shape <= .5), 0, 1) if shape.max() > .5 else shape, shadow, shadow); put(pic, gold(h, base), shape)  # gold with a thin dark outline, like all painted parts
def glow(d, dark, mid, light):  # 0 = edge, 1 = heart of a petal
    d = np.clip(d, 0, 1)[..., None]; return np.where(d < .5, dark + (mid - dark) * d * 2, mid + (light - mid) * (d * 2 - 1))

def animal(i, size):  # (colour, alpha) of a painted golden animal with clean lines
    sheet = HERE / "new-art" / "zodiac-animals.png"
    if sheet.exists():
        s = Image.open(sheet).convert("RGBA"); w, h = s.width // 4, s.height // 3; s = np.asarray(s.crop((i % 4 * w, i // 4 * h, i % 4 * w + w, i // 4 * h + h)), np.float32); a = s[..., 3] / 255 if s[..., 3].min() < 200 else np.clip((s[..., :3].max(-1) - 60) / 50, 0, 1)
        ys, xs = np.where(a > .4); s, a = s[ys.min():ys.max() + 1, xs.min():xs.max() + 1, :3], a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; k = size / max(a.shape); a = cv2.resize(a, None, fx=k, fy=k, interpolation=cv2.INTER_AREA); s = cv2.resize(s, a.shape[::-1], interpolation=cv2.INTER_AREA); y, x = (size - a.shape[0]) // 2, (size - a.shape[1]) // 2; o, al = np.zeros((size, size, 3), np.float32), np.zeros((size, size), np.float32); o[y:y + a.shape[0], x:x + a.shape[1]] = s; al[y:y + a.shape[0], x:x + a.shape[1]] = a; return o, al
    line = np.pad(glyph(emoji, ANIMALS[i], size - 32), 16); out = (line < .5).astype(np.uint8); cv2.floodFill(out, None, (0, 0), 2); body = blur(out != 2, 1.2); d = dist(body)
    col = gold(raised(body, size * .12), .66); t = np.linspace(0, 1, size, dtype=np.float32)[:, None, None]; col = col * (1 - .5 * t ** 2) + (col * rgb(1, .72, .62)) * .5 * t ** 2  # warmer towards the feet
    lines = np.clip(line * 1.2, 0, 1) * np.clip((d - size * .02) / 2, 0, 1); rim = np.clip(size * .016 - d, 0, 1)[..., None]; col = col * (1 - rim) + rgb(255, 236, 168) * rim; col = col * (1 - lines[..., None]) + INK * lines[..., None]
    a = np.clip(size * .02 + .5 - dist(body <= .5), 0, 1); b = np.clip(body * 1.6 - .3, 0, 1)[..., None]; return PLUM * (1 - b) + col * b, a

yy, xx = np.mgrid[:N, :N].astype(np.float32); X, Y = xx - C + .5, yy - C + .5; R = np.hypot(X, Y); A = np.degrees(np.arctan2(X, -Y)) % 360  # 0 = top, clockwise
band = lambda r0, r1: np.clip(np.minimum(R - r0, r1 - R) + .5, 0, 1)
def turned(col, a, deg, r):  # something drawn upright, turned to its place on the wheel
    h, w = a.shape; t = np.radians(deg); M = cv2.getRotationMatrix2D((w / 2, h / 2), -deg, 1); M[:, 2] += (C + np.sin(t) * r - w / 2, C - np.cos(t) * r - h / 2); return cv2.warpAffine(col, M, (N, N), flags=cv2.INTER_LINEAR), cv2.warpAffine(a, M, (N, N), flags=cv2.INTER_LINEAR)
def part(name, width):  # a painted part of the lotus window: (colour, alpha); colour is spread below the soft edge
    im = Image.open(WEB / "scene" / f"w-{name}.webp").convert("RGBA"); im = np.asarray(im.resize((width, round(im.height * width / im.width)), Image.LANCZOS), np.float32); a = im[..., 3] / 255; return im[..., :3], a

# ---- the wheel that turns: twelve petals and leaves around it, every animal in its own lotus petal
pic = np.zeros((N, N, 3), np.float32); alpha = np.clip(836 - R, 0, 1) * np.clip(R - 300, 0, 1)
def crown(p, deg, r):
    c, a = turned(*p, deg, r); put(pic, c, a, 7, 6); alpha[:] = np.maximum(alpha, a)
petal, leaf, gem = part("petal", 430), part("leaf", 236), part("gem", 62)
for i in range(12): crown(petal, i * 30, 998 - petal[1].shape[0] / 2)
for i in range(12): crown(leaf, i * 30 + 15, 890)
inner = np.clip(836 - R, 0, 1); ground = glow(1 - np.abs(R - 560) / 420, rgb(30, 2, 44), rgb(56, 8, 84), rgb(84, 18, 120)); put(pic, ground, inner, 10, 8)
T = (A + 15) % 30 - 15; u = np.clip((R - 640) / 166, 0, 1); half = 13.7 * (1 - u ** 2.1) ** 1.12; side = (half - np.abs(T)) * np.pi / 180 * R; field = np.clip(np.minimum(np.minimum(side, R - 478), 806 - R) + .5, 0, 1); d = dist(field); k = ((A + 15) // 30).astype(int) % 12
heart = np.clip(d / 120, 0, 1) * .62 + .38 * np.exp(-((R - 560) / 130) ** 2 - (T / 9) ** 2); fill = np.where((k % 2 == 0)[..., None], glow(heart, rgb(150, 4, 84), rgb(232, 26, 128), rgb(255, 132, 196)), glow(heart, rgb(58, 8, 98), rgb(122, 34, 168), rgb(196, 112, 232)))
vein = np.zeros((N, N), np.float32)
for v in (-.62, -.3, 0, .3, .62): vein = np.maximum(vein, np.clip(2.2 - np.abs(T - v * half) * np.pi / 180 * R, 0, 1) * np.clip((R - 600) / 160, 0, 1))
fill = fill + (255 - fill) * (vein * .3)[..., None]; put(pic, fill, field); edge = field * np.clip(9.5 - d, 0, 1); put(pic, gold(raised(edge, 6), .6), edge, 4, 3)
for i in range(12): put(pic, *turned(*gem, i * 30 + 15, 758), 4, 4)
ring = np.max([band(812, 840), band(454, 476), band(298, 322)], 0); outlined(pic, ring, raised(ring, 13), 4, .56)
for i in range(12):
    c, a = turned(*animal(i, 290), i * 30, 628); put(pic, rgb(255, 214, 240), blur(a, 16) * .5); put(pic, c, a, 8, 8)
    s = glyph(kai, SIGNS[i], 100); c, a = turned(np.repeat((rgb(255, 250, 222) + (rgb(255, 190, 70) - rgb(255, 250, 222)) * np.linspace(0, 1, 100, dtype=np.float32)[:, None])[:, None], 100, 1), s, i * 30, 388); put(pic, c, a, 5, 5)
def save(col, a, name, size, q=88):
    im = np.dstack([np.clip(col, 0, 255), np.clip(a, 0, 1) * 255]).astype(np.uint8); Image.fromarray(im).resize(size, Image.LANCZOS).save(OUT / name, quality=q, method=6); print(name, size, (OUT / name).stat().st_size // 1024, "KB")
save(pic, alpha, "wheel.webp", (1000, 1000))

# ---- the middle that stands still: the eight trigrams around yin and yang, a violet and a pink petal
hub = glow(1 - np.abs(R - 240) / 110, rgb(40, 2, 56), rgb(84, 12, 112), rgb(120, 30, 150)); tri = np.zeros((N, N), np.float32)
for i, bars in enumerate(("101", "000", "110", "111", "010", "001", "100", "011")):  # later heaven order from the south at the top, clockwise; the first line is the inner one
    t = np.radians(i * 45); along, out = X * np.cos(t) + Y * np.sin(t), X * np.sin(t) - Y * np.cos(t)
    for j, b in enumerate(bars): bar = np.clip(np.minimum(7.5 - np.abs(out - (212 + j * 27)), 46 - np.abs(along)) + .5, 0, 1); tri = np.maximum(tri, bar if b == "1" else bar * np.clip(np.abs(along) - 8, 0, 1))
put(hub, gold(raised(tri, 7), .66), tri, 5, 4); r0 = 168; up, low = np.hypot(X, Y + r0 / 2), np.hypot(X, Y - r0 / 2); S2 = ((X < 0) & (low > r0 / 2) | (up < r0 / 2)) & (R < r0); yang = np.clip(blur(S2, 1.2), 0, 1); disc = np.clip(r0 - R, 0, 1)
put(hub, glow(dist(disc * (1 - yang)) / 70, rgb(48, 4, 84), rgb(112, 28, 160), rgb(188, 96, 228)), disc); put(hub, glow(dist(yang) / 70, rgb(240, 44, 142), rgb(255, 142, 200), rgb(255, 236, 248)), yang)
seam = np.clip(5.5 - np.minimum(dist(yang), 99) - dist(yang <= .5), 0, 1) * disc; dots = np.maximum(np.clip(26 - up, 0, 1), np.clip(26 - low, 0, 1)); line = np.max([seam, band(163, 182), band(306, 336)], 0); outlined(hub, line, raised(line, 12), 3, .58, 5); outlined(hub, dots, raised(dots, 22), 3, .62, 4)
c0, c1 = int(C - 340), int(C + 340); save(hub[c0:c1, c0:c1], np.clip(336 - R, 0, 1)[c0:c1, c0:c1], "hub.webp", (340, 340))

# ---- the pointer: the open lotus of the game above a golden drop, its tip points down at the animal
W, H = 440, 440; y, x = np.mgrid[:H, :W].astype(np.float32); x -= W / 2 - .5; drop = blur((y > 190) & (y < 432) & (np.abs(x) < 66 * np.clip(1 - ((y - 190) / 242) ** 1.5, 0, 1)), 1.5); P = np.zeros((H, W, 3), np.float32); outlined(P, drop, raised(drop, 34), 5, .56, 0); pa = np.clip(5.5 - dist(drop <= .5), 0, 1)
lotus = Image.open(WEB / "win" / "lotus.webp").convert("RGBA").crop((1024, 340, 1536, 680)); lotus = lotus.crop(lotus.getbbox()); lotus = np.asarray(lotus.resize((W - 8, round(lotus.height * (W - 8) / lotus.width)), Image.LANCZOS), np.float32); lh = lotus.shape[0]
def lay(im, x0, y0): h, w = im.shape[:2]; a = im[..., 3:] / 255; P[y0:y0 + h, x0:x0 + w] = P[y0:y0 + h, x0:x0 + w] * (1 - a) + im[..., :3] * a; pa[y0:y0 + h, x0:x0 + w] = np.maximum(pa[y0:y0 + h, x0:x0 + w], a[..., 0])
lay(lotus, 4, 0); g = np.dstack([part("gem", 84)[0], part("gem", 84)[1] * 255]); lay(g, W // 2 - 42, 282); save(P, pa, "pin.webp", (220, 220))

# ---- the twelve plates for the result: a glowing petal, the animal, a golden rim
S = 480; row = np.zeros((S, S * 12, 3), np.float32); al = np.zeros((S, S * 12), np.float32); y, x = np.mgrid[:S, :S].astype(np.float32) - S / 2 + .5; r = np.hypot(x, y)
for i in range(12):
    p = glow(1 - np.hypot(x, y - 10) / 215, *((rgb(140, 2, 80), rgb(226, 24, 126), rgb(255, 150, 206)) if i % 2 == 0 else (rgb(52, 6, 92), rgb(120, 32, 168), rgb(206, 130, 240)))); rim = np.maximum(np.clip(np.minimum(r - 206, 234 - r) + .5, 0, 1), np.clip(np.minimum(r - 191, 196 - r) + .5, 0, 1)); outlined(p, rim, raised(rim, 13), 4, .56, 6)
    c, a = animal(i, 330); pad = (S - 330) // 2; C2, A2 = np.zeros((S, S, 3), np.float32), np.zeros((S, S), np.float32); C2[pad:pad + 330, pad:pad + 330], A2[pad:pad + 330, pad:pad + 330] = c, a; put(p, rgb(255, 226, 244), blur(A2, 18) * .5 * np.clip(190 - r, 0, 1)); put(p, C2, A2, 9, 9)
    row[:, i * S:i * S + S], al[:, i * S:i * S + S] = p, np.clip(238 - r, 0, 1)
save(row, al, "animals.webp", (300 * 12, 300))
