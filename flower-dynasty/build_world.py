"""Flower Dynasty: the world around the reels (flower-dynasty-web/world.js). Free, local.
    python flower-dynasty/build_world.py <pack folder>
Reads environment/background_palace_original.png (the lake full of lotuses) and background.png (the stone platform) of the pack,
new-art/9-scene-total.png (the sky full of lanterns: the place of the bonus, without Lian and her lotus) and 7-scene-bonus.png (the floating lanterns).
Writes assets/bg.webp, bg-bonus.webp and assets/world/: the platform in both lights, two lanterns."""
import os, sys
from pathlib import Path
import cv2
import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent; PACK = Path(sys.argv[1]) / "environment"; WEB = HERE.parent / "flower-dynasty-web" / "assets"; OUT = WEB / "world"; OUT.mkdir(exist_ok=True)
def save(a, name, q=86): im = Image.fromarray(a.clip(0, 255).round().astype("uint8")); im.save(WEB / name, quality=q, method=6, alpha_quality=95); print(f"{name:26s} {im.size} {os.path.getsize(WEB / name) // 1024} KB")
read = lambda p: np.asarray(Image.open(p).convert("RGB")).astype(np.float32)
FIRE = np.array([[1.12, .10, .0], [.22, .86, .0], [.38, .12, .46]], np.float32)   # the light of the bonus: the violet turns into gold and red
warm = lambda a: np.dstack([np.clip(a[..., :3] @ FIRE, 0, 255), *([a[..., 3:]] if a.shape[2] > 3 else [])])


def cut(a, pts, soft=.8):  # a piece with a smooth edge, trimmed
    m = np.zeros(a.shape[:2], np.uint8); cv2.fillPoly(m, [np.round(np.array(pts, float) * 16).astype(np.int32)], 255, cv2.LINE_AA, 4); m = cv2.GaussianBlur(m, (0, 0), soft).astype(np.float32); ys, xs = np.where(m > 2)
    return np.dstack([a, m])[ys.min():ys.max() + 1, xs.min():xs.max() + 1]


# ---- the lake: its front moves up by LIFT, because the dashboard covers the lowest part. Open water gives way for it, the lowest rows go on mirrored and dark
a = read(PACK / "background_palace_original.png"); H, W = a.shape[:2]; LIFT, Y0, Y1 = 58, 400, 690
y = np.arange(H, dtype=np.float32); src = np.where(y < Y0, y, np.where(y < Y1 - LIFT, Y0 + (y - Y0) * (Y1 - Y0) / (Y1 - LIFT - Y0), y + LIFT)); low = np.clip((src - H + 1) / LIFT, 0, 1); src = np.where(src > H - 1, 2 * (H - 1) - src, src)
xx = np.arange(W, dtype=np.float32)[None].repeat(H, 0); lake = cv2.remap(a, xx, src.astype(np.float32)[:, None].repeat(W, 1), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT) * (1 - .55 * low)[:, None, None]
# the painted fireworks go, because world.js lets off living ones
def spotlight(shape, x, y, r, soft): yy, xx = np.mgrid[:shape[0], :shape[1]].astype(np.float32); return np.clip((r - np.hypot(xx - x, yy - y)) / soft, 0, 1)[..., None]
for x, y, r in ((1400, 80, 100), (1249, 163, 52), (541, 128, 66)):
    yy, xx = np.mgrid[:H, :W].astype(np.float32); d = np.hypot(xx - x, yy - y); near = (d > r) & (d < r + 34); near &= lake.sum(2) < np.median(lake[near].sum(1)) + 14   # the sky around it, without stars and clouds, goes on under it
    f = np.stack([np.ones_like(xx), (xx - x) / r, (yy - y) / r], -1); sky = f @ np.linalg.lstsq(f[near], lake[near], rcond=None)[0]; m = spotlight(lake.shape, x, y, r + 10, 22); lake = lake * (1 - m) + (sky + np.random.default_rng(2).normal(0, 1.6, lake.shape)) * m
save(lake[:, ::-1], "bg.webp", 84)   # stored mirrored, shown mirrored again (style.css)

# ---- the place of the bonus: palaces and waterfalls under a sky full of lanterns, with a huge moon. Lian sat in the middle, where the reels are now: sky, moon, far shore and water are painted in
a = read(HERE / "new-art" / "9-scene-total.png")[:864]; H, W = a.shape[:2]; yy, xx = np.mgrid[:H, :W].astype(np.float32); rng = np.random.default_rng(5); SHORE = 492
HER = [(80, 688), (150, 670), (122, 486), (236, 520), (214, 470), (216, 372), (262, 340), (330, 334), (356, 300), (354, 262), (400, 230), (470, 222), (540, 236), (538, 140), (588, 110), (600, 92), (618, 40), (650, 28), (700, 40), (760, 66), (812, 110), (868, 180), (872, 222), (905, 258), (915, 306),
       (985, 300), (1032, 310), (1076, 346), (1096, 366), (1204, 370), (1232, 400), (1232, 500), (1398, 486), (1392, 560), (1352, 640), (1412, 668), (1400, 730), (1322, 800), (1250, 864), (240, 864), (225, 836), (110, 740)]
m = np.zeros((H, W), np.uint8); cv2.fillPoly(m, [np.array(HER, np.int32)], 255); gone = cv2.GaussianBlur(cv2.dilate(m, np.ones((13, 13))), (0, 0), 5).astype(np.float32)[..., None] / 255
def rows(*bands):  # the usual colour of every row, from places where nothing hides it
    c = np.median(np.concatenate([a[:, x0:x1] for x0, x1 in bands], 1), 1); return cv2.GaussianBlur(c[:, None], (1, 0), sigmaX=1, sigmaY=9)[:, 0]
def noise(sx, sy): n = cv2.GaussianBlur(rng.standard_normal((H, W)).astype(np.float32), (0, 0), sigmaX=sx, sigmaY=sy); return n / n.std()
sky = rows((400, 480), (985, 1070)) * .9; sky[300:] = sky[300] + (np.array([214, 92, 148]) - sky[300]) * (np.clip(np.arange(H - 300) / 170, 0, 1) ** 1.2)[:, None] * .38; sky *= 1 - np.clip((np.arange(H) - 90) / 190, 0, 1)[:, None] * np.array([.3, .2, 0]); new = sky[:, None].repeat(W, 1) + noise(30, 8)[..., None] * 3
MX, MY, MR = 769, 196, 191; d = np.hypot(xx - MX, yy - MY); face = a[:, np.clip(2 * MX - np.arange(W), 0, W - 1)]  # the moon: its free right side also serves the left
seen = (cv2.dilate(m, np.ones((17, 17)))[:, np.clip(2 * MX - np.arange(W), 0, W - 1)] < 1) & (d < MR - 3); free = (cv2.dilate(m, np.ones((17, 17))) < 1) & (d < MR - 3); k = (free | seen).astype(np.float32)[..., None]; src = np.where(free[..., None], a, face) * k
wide = lambda s: (cv2.GaussianBlur(src, (0, 0), s) + 1e-4 * np.array([250, 205, 140])) / (cv2.GaussianBlur(k, (0, 0), s)[..., None] + 1e-4); t = np.clip(cv2.GaussianBlur(k, (0, 0), 24) * 4, 0, 1)[..., None]; smooth = wide(24) * t + wide(70) * (1 - t); moon = src + (smooth + (np.clip(noise(16, 13), -1.6, 1.6) * 8 + np.clip(noise(5, 4), -1, 1) * 3)[..., None]) * (1 - k); disc = np.clip((MR - d) / 2.5, 0, 1)[..., None]
glow = np.exp(-np.clip(d - MR, 0, None) / 46)[..., None] * .55; new = new * (1 - glow) + np.array([255, 150, 130]) * glow; new = new * (1 - disc) + moon * disc
for base, high, col, seed in ((452, 46, (150, 62, 122), 70), (474, 34, (106, 40, 104), 38), (488, 20, (62, 24, 78), 22)):  # far hills in the mist
    ridge = base - high * (.5 + .5 * np.clip(noise(seed, 1)[0], -1.4, 1.4)); hill = np.clip((yy - ridge) / 2, 0, 1)[..., None]; mist = np.clip((yy - ridge) / 60, 0, 1)[..., None] * .35; new = new * (1 - hill) + (np.array(col) * (1 - mist) + np.array([214, 100, 150]) * mist) * hill
lake2 = rows((0, 24), (92, 120), (1410, 1432), (1505, 1520)); ripple = noise(34, .9) * 5 + noise(12, .7) * 3; water = lake2[:, None].repeat(W, 1) + ripple[..., None] * np.array([1.1, .7, 1.1]); shine = np.zeros((H, W), np.float32)
for x, s, v in ((176, 16, .5), (262, 24, .9), (352, 18, .7), (470, 26, .8), (610, 20, .6), (769, 74, 1), (930, 22, .7), (1060, 26, .8), (1180, 18, .6), (1275, 22, .8), (1352, 14, .5)):  # light of palaces, lanterns and moon on the water, broken by the waves
    shine += v * np.exp(-((xx - x - noise(1, 2.2)[:, :1] * 5) / (s * (.55 + .5 * np.clip((yy - SHORE) / 300, 0, 1)))) ** 2) * np.exp(-np.clip(yy - SHORE, 0, None) / 190)
shine *= np.clip(.5 + noise(13, 1) * .62, 0, 1.3); water += shine[..., None] * np.array([215, 112, 18]); new = np.where((yy > SHORE)[..., None], water, new); new = np.where((np.abs(yy - SHORE) < 4)[..., None], cv2.GaussianBlur(new.astype(np.float32), (0, 0), 2), new)
fest = a * (1 - gone) + new * gone; save(cv2.resize(fest.astype(np.float32), (1672, 941), interpolation=cv2.INTER_CUBIC)[:, ::-1], "bg-bonus.webp", 84)

# ---- the platform where Lian stands, with its lantern and rocks
PLATFORM = [(1098, 806), (1108, 795), (1118, 784), (1134, 772), (1138, 752), (1160, 742), (1178, 741), (1200, 748), (1201, 731), (1215, 716), (1250, 706), (1300, 699), (1350, 695.5), (1440, 694.5), (1444, 688), (1455, 675), (1470, 669), (1492, 673), (1503, 658), (1520, 645), (1535, 641),
            (1547, 643), (1544.5, 620), (1547, 616), (1560, 616), (1561, 602), (1564, 557), (1550, 553), (1537, 541), (1541, 538), (1560, 542), (1578, 533), (1584, 524), (1586, 512), (1590, 503), (1595, 512), (1597, 522), (1604, 532), (1625, 542), (1641, 537), (1644, 541), (1632, 553), (1617, 557),
            (1617, 602), (1622, 616), (1632, 592), (1655, 582), (1672, 579), (1672, 941), (1462, 941), (1490, 912), (1480, 880), (1432, 862), (1418, 838), (1390, 846), (1360, 850), (1260, 842), (1203, 828), (1196, 812), (1160, 808)]
p = cut(read(PACK / "background.png"), PLATFORM)
# the picture ends here, but wide windows show more: the rocks and bushes go on mirrored, with their own outline; the rocks from the left end of the platform hide where a second platform would begin
GO, (h, w) = 200, p.shape[:2]; far = np.pad(p, ((0, 0), (0, GO), (0, 0)), "symmetric"); end = np.pad(p, ((0, 0), (0, GO), (0, 0)))
def lay(dst, src, pts, start=576):  # only what lies inside the outline, from this column on
    m = np.zeros(dst.shape[:2], np.uint8); cv2.fillPoly(m, [np.round(np.array(pts, float) * 16).astype(np.int32)], 255, cv2.LINE_AA, 4); m = cv2.GaussianBlur(m, (0, 0), .8).astype(np.float32) / 255 * src[..., 3] / 255; m[:, :start] = 0
    a = dst[..., 3] / 255; o = m + a * (1 - m); dst[..., :3] = (src[..., :3] * m[..., None] + dst[..., :3] * (a * (1 - m))[..., None]) / np.maximum(o, 1e-4)[..., None]; dst[..., 3] = o * 255
lay(end, far, [(570, 78), (576, 79), (590, 80), (603, 87), (612, 98), (618, 111), (616, 124), (613, 138), (618, 150), (626, 160), (631, 170), (638, 181), (634, 187), (641, 196), (626, 206), (600, 216), (570, 230)])
K, X0, Y0 = 1.35, 566, 206; side = cv2.warpAffine(p, np.float32([[-K, 0, X0 + 104 * K], [0, K, Y0 - 240 * K]]), (w + GO, h), flags=cv2.INTER_CUBIC).clip(0, 255)
lay(end, side, [(X0 + (104 - x) * K, Y0 + (y - 240) * K) for x, y in ((2, 305), (12, 294), (22, 283), (38, 271), (42, 251), (64, 241), (80, 240), (92, 244), (99, 254), (100, 285), (104, 306), (64, 306))], 560)
lay(end, far, [(570, 252), (577, 251), (590, 246), (602, 241), (625, 247), (644, 252), (655, 266), (668, 285), (678, 300), (689, 299), (699, 289), (714, 281), (727, 287), (741, 300), (757, 309), (753, 321), (766, 340), (775, 358), (760, 365), (727, 366), (721, 371), (730, 380), (744, 400), (756, 412), (770, 440), (570, 440)])
p = end; p[-70:, :, 3] *= np.linspace(1, 0, 70)[:, None]   # the rocks fade out at the bottom, behind the dashboard
save(p, "world/platform.webp"); save(p * .5 + warm(p) * .5, "world/platform-bonus.webp")   # violet water and golden light

# ---- floating lanterns of the Lantern Festival, and one that flies
save(cut(read(HERE / "new-art" / "9-scene-total.png"), [(392, 96), (430, 96), (442, 107), (433, 157), (426, 166.5), (397, 166.5), (390, 157), (379.5, 107)]), "world/lantern-sky.webp")
s = read(HERE / "new-art" / "7-scene-bonus.png")
for i, pts in enumerate(([(1383, 737), (1395, 727), (1430, 722.5), (1480, 722.5), (1515, 728), (1531, 738), (1524, 850), (1526, 862), (1510, 873), (1460, 877), (1410, 873), (1391, 862), (1393, 850)],
                         [(1029, 643), (1045, 633), (1090, 630), (1130, 633), (1143.5, 643), (1136, 736), (1140, 745), (1120, 753), (1082, 756), (1046, 752), (1033, 744), (1038, 735)])): save(cut(s, pts), f"world/lantern{i + 1}.webp")
