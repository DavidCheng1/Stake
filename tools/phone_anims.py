"""Phone versions of a game's big animated WebPs: the same frames and timing, scaled down, in assets/phone/.

A phone shows the Soulsmith's idle at about 400 x 710 px of the stage (upright) or 500 x 880 (landscape, 1.3 device px a
stage px), but the full file is 960 x 1708 in 26 frames, 171 MB once decoded: the phone decodes 2.4x the pixels it can
show, every frame. The game takes assets/phone/<name>.webp on phones and tablets (game.js, PHONE).

    python tools/phone_anims.py                          Turnstone Forge's list below
    python tools/phone_anims.py --web other-web fm-idle.webp:0.6

Scaled premultiplied (RGBa), so the soft edges keep their own colour (no dark fringe); every frame keeps its duration.
Rerun after one of the full-size files changes.
"""

import argparse
import os

from PIL import Image, ImageSequence

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# name: scale. Sized for a landscape phone (the larger of the two views) at about 0.9 device px per file px
TURNSTONE = {"fm-idle.webp": .6, "logo-loop.webp": .75}


def shrink(src, dst, k):
    im = Image.open(src)
    frames, durs = [], []
    for fr in ImageSequence.Iterator(im):
        durs.append(fr.info.get("duration", im.info.get("duration", 40)))
        f = fr.convert("RGBA").convert("RGBa")
        w, h = round(im.width * k), round(im.height * k)
        frames.append(f.resize((w, h), Image.LANCZOS).convert("RGBA"))
    frames[0].save(dst, save_all=True, append_images=frames[1:], duration=durs, loop=im.info.get("loop", 0),
                   quality=86, alpha_quality=100, method=6)
    a, b = os.path.getsize(src), os.path.getsize(dst)
    print(f"{os.path.basename(dst):18} {im.size} -> {frames[0].size} x{len(frames)}   {a // 1024} KB -> {b // 1024} KB   "
          f"decoded {im.width * im.height * 4 * len(frames) / 1e6:.0f} -> {frames[0].width * frames[0].height * 4 * len(frames) / 1e6:.0f} MB")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--web", default="turnstone-web")
    ap.add_argument("files", nargs="*", help="name:scale (default: Turnstone Forge's list)")
    a = ap.parse_args()
    todo = {f.split(":")[0]: float(f.split(":")[1]) for f in a.files} if a.files else TURNSTONE
    assets = os.path.join(ROOT, a.web, "assets")
    os.makedirs(os.path.join(assets, "phone"), exist_ok=True)
    for name, k in todo.items():
        shrink(os.path.join(assets, name), os.path.join(assets, "phone", name), k)


if __name__ == "__main__":
    main()
