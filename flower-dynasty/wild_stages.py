"""The wild's closed and half-open lotus, cut and put together from the finished WILD sign, so all three stages are one symbol.
Used by build_assets.py. Points are in the 909 px picture symbols/special/wild.png."""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

N = 909
PETAL = [(309,443),(300,436),(290,424),(281,410),(276,396),(273,380),(272,365),(273,350),(277,332),(282,318),(289,305),(296,292),(299,280),(300,270),(304,265),(310,266),(318,272),(330,280),(345,287),(360,295),(375,303),(390,312),(403,323),(415,336),(427,352),(435,368),(440,384),(441,396),(436,402),(427,415),(419,432),(414,450),(413,465),(405,466),(390,456),(370,447),(340,442)]  # the left front petal
FOOT = [(309,443),(330,466),(360,484),(395,497),(430,503),(447,480),(450,450),(448,420),(441,396)]  # its part that is hidden in the sign
SIGN = [(0,330),(100,340),(149,358),(152,366),(158,385),(170,405),(190,422),(205,430),(230,438),(260,444),(290,444),(330,441),(370,447),(395,461),(410,476),(420,487),(432,494),(440,485),(470,465),(494,453),(500,457),(512,474),(520,477),(540,473),(580,461),(620,457),(645,452),(662,440),(678,430),(692,424),(706,409),(719,385),(728,364),(731,357),(780,340),(909,330),(909,909),(0,909)]  # the sign without the flower
BASE, LEAN, AT = (430, 490), 29.2, (440, 500)  # the petal's foot, its lean to the left, where every petal grows from


def cut(im, pts):
    m = Image.new("L", (N * 4, N * 4)); ImageDraw.Draw(m).polygon([(x * 4, y * 4) for x, y in pts], fill=255)
    m = np.array(m.resize((N, N), Image.LANCZOS).filter(ImageFilter.GaussianBlur(.8))) / 255
    a = np.array(im); a[..., 3] = (a[..., 3] * m).astype("uint8"); return Image.fromarray(a)


def stages(wild):
    """Returns (closed, half-open) with the sign at exactly the same place as in `wild`."""
    sign, k = cut(wild, SIGN), 4
    p = Image.new("RGBA", (N * k, N * k)); d = ImageDraw.Draw(p); pts = [(x * k, y * k) for x, y in FOOT]; d.polygon(pts, fill=(250, 214, 226, 255))
    for line in (pts[:5], pts[5:]): d.line(line, fill=(238, 172, 92, 255), width=9 * k, joint="curve")
    p = p.resize((N, N), Image.LANCZOS); p.alpha_composite(cut(wild, PETAL)); p = p.crop((200, 200, 520, 520))

    def petal(lean, scale, dx, dy, light=1.):  # a mirrored petal for the right side
        z = 2; q = p.resize((round(320 * scale * z),) * 2, Image.LANCZOS); c = Image.new("RGBA", (N * z, N * z))
        c.alpha_composite(q, (round(N - (BASE[0] - 200) * scale * z), round(1300 - (BASE[1] - 200) * scale * z)))
        c = c.rotate(-LEAN, Image.BICUBIC, center=(N, 1300))
        if lean > 0: c = c.transpose(Image.FLIP_LEFT_RIGHT)
        c = c.rotate(-lean, Image.BICUBIC, center=(N, 1300)); r, g, b, a = c.split()
        c = Image.merge("RGBA", [x.point(lambda v, f=f: int(v * f)) for x, f in ((r, light), (g, light ** 2), (b, light ** .5))] + [a])
        o = Image.new("RGBA", c.size); o.paste(c, (round((AT[0] + dx) * z - N), round((AT[1] + dy) * z - 1300))); return o.resize((N, N), Image.LANCZOS)

    def pair(lean, scale, dx, dy, light=1.): return [petal(-lean, scale, -dx, dy, light), petal(lean, scale, dx, dy, light)]

    def bloom(petals, radius, strength):
        f = Image.new("RGBA", (N, N))
        for q in petals: f.alpha_composite(q)
        yy, xx = np.mgrid[0:N, 0:N]; g = np.clip(1 - np.hypot((xx - 440) / 1.25, yy - 480) / radius, 0, 1) ** 1.5 * strength * np.array(f.getchannel("A"))  # light from the middle
        f.alpha_composite(Image.fromarray(np.dstack([np.full((N, N), c) for c in (255, 236, 226)] + [g]).astype("uint8"))); f.alpha_composite(sign); return f

    closed = bloom(pair(78, 1.0, 34, 22, .72) + pair(13, 1.5, 34, 48, .88) + [petal(0, 1.72, -10, 50)], 190, .75)
    half = bloom(pair(76, 1.3, 20, 26, .76) + [petal(0, 1.74, -8, 30, .88)] + pair(52, 1.5, 26, 30, .88) + pair(28, 1.62, 24, 34, .95) + pair(12, 1.24, 34, 46), 210, .8)
    return closed, half
