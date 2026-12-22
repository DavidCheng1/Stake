"""The win sign's chains (assets/chain-l.webp, chain-r.webp): one seamless period of the chain painted on the sign
(win-sign-*.webp, the two stubs above its snow), drawn again link by link so it repeats up out of sight without a seam:
a wide link seen from the front, then a narrow one seen from the side, threaded through each other, in the stubs' four
tones of gold with their dark outline. Drawn at the sign picture's own scale (1400 px for the 900 px sign) and in phase
with the stubs, so the CSS chain carries on from them: the tile's bottom is 2 game px below the sign's top edge (the
::before overlaps the stub by that much). The right chain's narrow links turn the other way, as painted.

    python springloaded/anim/chain.py      (writes both tiles, and chain-check.png in the temp folder: the joins over the sign)"""
import os, tempfile
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(HERE, "..", "..", "springloaded-web", "assets")
SS = 8                      # supersampling
K = 1400 / 900              # sign picture px per game px
PERIOD = 86.0               # wide link top to the next wide link top (sign picture px)
WIDE_Y, NARROW_Y = 7.5, 50.0    # link centres below the sign's top edge, as painted (then every PERIOD)
TILE_W = 58
BOTTOM = 2 * K              # the tile ends this far below the sign's top edge
INK, MID, LIGHT, HI = (58, 29, 8), (158, 117, 63), (220, 181, 106), (244, 207, 129)
DEEP = (118, 82, 38)        # the inside of a link, in shade


def rbox(px, py, a, b, r):
    """Signed distance to a rounded box of half size a x b, corner radius r (negative inside)."""
    qx, qy = np.abs(px) - (a - r), np.abs(py) - (b - r)
    return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r


def wide(px, py):
    """A link from the front: a rail 16 px wide all round (outline 3, mid 1, light 4 with a highlight core, mid 5,
    outline 3, outer side to inner side), its ends a little flatter than half circles."""
    d = rbox(px, py, 25.75, 32.5, 22.0)
    u = -d                                       # depth into the rail from its outer edge
    inside = (u >= 0) & (u <= 16)
    tone = np.full(px.shape, -1)
    tone[inside] = 0
    band = lambda lo, hi: inside & (u >= lo) & (u < hi)
    tone[band(3, 4)] = 1
    tone[band(4, 8)] = 2
    tone[band(5, 7) & (py < 18)] = 3             # the highlight runs down the rails, not round the bottom
    tone[band(8, 13)] = 1
    tone[band(11, 13) & (py > 14)] = 4           # under the bottom bend, the inside is in shade
    return tone


def narrow(px, py, flip):
    """A link from the side, a little turned: a bar 23 px wide with its hole showing as a dark slit off centre
    (left chain: right of centre; right chain: mirrored). Returns tones and which pixels are its far side."""
    if flip:
        px = -px
    d = rbox(px, py, 11.5, 32.0, 11.5)
    tone = np.full(px.shape, -1)
    body = d <= 0
    tone[body] = 0
    core = d <= -2.2
    x = px + 11.5                                # 0 at the left outer edge
    tone[core] = 1
    tone[core & (x >= 4) & (x < 5)] = 2
    tone[core & (x >= 5) & (x < 10)] = 3
    tone[core & (x >= 10) & (x < 12)] = 2
    slit = rbox(px - 6.2, py, 1.3, 32.0 - 9, 1.3) <= 0
    tone[slit] = 0
    far = body & (px > 5.0)                      # the part behind the slit: the wide link's bar passes over it
    return tone, far


def render(flip):
    h = int(round(PERIOD))
    ys = (np.arange(h * SS) + .5) / SS - PERIOD + BOTTOM        # sign px, 0 = the sign's top edge
    xs = (np.arange(TILE_W * SS) + .5) / SS - TILE_W / 2
    px, py = np.meshgrid(xs, ys)
    pal = np.array([INK, MID, LIGHT, HI, DEEP], np.float32)
    rgb = np.zeros(px.shape + (3,), np.float32)
    al = np.zeros(px.shape, np.float32)

    def lay(tone, mask=None):
        m = tone >= 0 if mask is None else (tone >= 0) & mask
        rgb[m] = pal[tone[m]]
        al[m] = 1

    offsets = [k * PERIOD for k in (-2, -1, 0, 1, 2)]
    nar = [narrow(px, py - (NARROW_Y + o), flip) for o in offsets]
    for t, far in nar:                           # the narrow links' far sides first,
        lay(t, far)
    for o in offsets:                            # then the wide links over them,
        lay(wide(px, py - (WIDE_Y + o)))
    for t, far in nar:                           # then the narrow links' near sides
        lay(t, ~far)
    # down to 1x: premultiplied box filter
    pre = np.concatenate([rgb * al[..., None], al[..., None]], -1).reshape(h, SS, TILE_W, SS, 4).mean((1, 3))
    a = pre[..., 3:]
    out = np.concatenate([pre[..., :3] / np.maximum(a, 1e-6), a * 255], -1)
    return Image.fromarray(np.clip(out + .5, 0, 255).astype(np.uint8), "RGBA")


def main():
    tiles = {}
    for side, flip in (("l", False), ("r", True)):
        im = render(flip)
        im.save(os.path.join(ASSETS, f"chain-{side}.webp"), lossless=True)
        tiles[side] = im
    # check: each chain stacked up from the sign as the CSS lays it (centres 272.5 and 1126.5 px of the sign picture)
    sign = Image.open(os.path.join(ASSETS, "win-sign-big.webp")).convert("RGBA")
    up = 4 * int(PERIOD)
    canvas = Image.new("RGBA", (sign.width, sign.height + up), (40, 110, 60, 255))
    canvas.alpha_composite(sign, (0, up))
    for side, cx in (("l", 272.5), ("r", 1126.5)):
        for k in range(4):
            canvas.alpha_composite(tiles[side], (int(round(cx - TILE_W / 2)), up + int(round(BOTTOM)) - (k + 1) * int(PERIOD)))
    crops = [canvas.crop((int(cx) - 60, 0, int(cx) + 60, up + 110)) for cx in (272.5, 1126.5)]
    check = Image.new("RGBA", (2 * 120 * 3 + 20, (up + 110) * 3), (255, 255, 255, 255))
    for i, c in enumerate(crops):
        check.paste(c.resize((360, (up + 110) * 3), Image.NEAREST), (i * 380, 0))
    check.convert("RGB").save(os.path.join(tempfile.gettempdir(), "chain-check.png"))
    print("chain tiles:", {k: v.size for k, v in tiles.items()}, "css size", f"{TILE_W / K:.3f}px {PERIOD / K:.3f}px",
          "left", f"{272.5 / K - TILE_W / K / 2:.2f}px", "right", f"{1126.5 / K - TILE_W / K / 2:.2f}px")


if __name__ == "__main__":
    main()
