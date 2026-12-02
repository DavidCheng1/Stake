"""Remove green-screen spill from a WebM with alpha (VP9, yuva420p): where a pixel is greener than it is red, its green is
pulled down to its red, so fire and glow keyed off a green backdrop turn back from lime to yellow-orange.

    python tools/video/despill.py <in.webm> <out.webm> [--crf 30]

Decoded with libvpx-vp9 (keeps the alpha), every frame processed, encoded again as VP9 with alpha at the same rate.
"""

import argparse
import os
import re
import subprocess
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from loop import ffmpeg  # noqa: E402


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("src")
    ap.add_argument("out")
    ap.add_argument("--crf", type=int, default=30)
    a = ap.parse_args()
    info = subprocess.run([ffmpeg(), "-hide_banner", "-c:v", "libvpx-vp9", "-i", a.src], capture_output=True, text=True).stderr
    w, h = map(int, re.search(r"(\d{2,5})x(\d{2,5})", info).groups())
    fps = re.search(r"(\d+(?:\.\d+)?) fps", info).group(1)
    raw = subprocess.run([ffmpeg(), "-hide_banner", "-loglevel", "error", "-c:v", "libvpx-vp9", "-i", a.src, "-f", "rawvideo", "-pix_fmt", "rgba", "-"],
                         capture_output=True, check=True).stdout
    fr = np.frombuffer(raw, np.uint8).reshape(-1, h, w, 4).copy()
    r, g = fr[..., 0].astype(int), fr[..., 1].astype(int)
    spill = g > r
    fr[..., 1] = np.where(spill, r, g).astype(np.uint8)
    enc = subprocess.run([ffmpeg(), "-hide_banner", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", f"{w}x{h}", "-r", fps, "-i", "-",
                          "-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p", "-crf", str(a.crf), "-b:v", "0", "-row-mt", "1", "-an", a.out], input=fr.tobytes())
    print(f"{a.out}: {len(fr)} frames {w}x{h}, {spill.mean():.1%} of pixels despilled, {os.path.getsize(a.out) / 1e3:.0f} KB")


if __name__ == "__main__":
    main()
