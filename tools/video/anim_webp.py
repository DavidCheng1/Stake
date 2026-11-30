"""Turn a WebM with alpha (VP9, yuva420p: Night Drive's main character) into an animated WebP with alpha, for browsers
that cannot play VP9 alpha (Safari on Mac and every browser on iPhone and iPad) or block autoplaying video (low power
mode). Animated WebP plays everywhere as a plain image.

    python tools/video/anim_webp.py <in.webm> <out.webp> [--width 400] [--fps 15] [--quality 80]

The clip is decoded with libvpx-vp9 (ffmpeg's own VP9 decoder drops the alpha), scaled to --width (height kept in
proportion, even), resampled to --fps (frames dropped evenly) and saved as a looping lossy WebP with alpha.
"""

import argparse
import os
import subprocess
import sys

from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from loop import ffmpeg  # noqa: E402


def main():
    p = argparse.ArgumentParser()
    p.add_argument("src")
    p.add_argument("out")
    p.add_argument("--width", type=int, default=400)
    p.add_argument("--fps", type=float, default=15)
    p.add_argument("--quality", type=int, default=80)
    a = p.parse_args()

    probe = Image.open  # noqa: F841 (keeps Pillow's WebP plugin loaded early)
    # size: ask ffmpeg for one frame first
    first = subprocess.run([ffmpeg(), "-hide_banner", "-loglevel", "error", "-c:v", "libvpx-vp9", "-i", a.src, "-frames:v", "1",
                            "-f", "image2pipe", "-vcodec", "png", "-"], capture_output=True, check=True).stdout
    import io
    w0, h0 = Image.open(io.BytesIO(first)).size
    w = a.width - a.width % 2
    h = round(h0 * w / w0 / 2) * 2
    raw = subprocess.run([ffmpeg(), "-hide_banner", "-loglevel", "error", "-c:v", "libvpx-vp9", "-i", a.src,
                          "-vf", f"fps={a.fps},scale={w}:{h}:flags=lanczos", "-f", "rawvideo", "-pix_fmt", "rgba", "-"],
                         capture_output=True, check=True).stdout
    n = len(raw) // (w * h * 4)
    frames = [Image.frombuffer("RGBA", (w, h), raw[i * w * h * 4:(i + 1) * w * h * 4], "raw", "RGBA", 0, 1) for i in range(n)]
    alpha_min = min(f.getchannel("A").getextrema()[0] for f in frames)
    frames[0].save(a.out, save_all=True, append_images=frames[1:], duration=round(1000 / a.fps), loop=0,
                   quality=a.quality, alpha_quality=90, method=6, minimize_size=False, allow_mixed=False)
    print(f"{n} frames {w}x{h} at {a.fps} fps -> {a.out} ({os.path.getsize(a.out) / 1e6:.2f} MB); "
          f"transparent pixels: {'yes' if alpha_min == 0 else 'NO (alpha lost)'}")


if __name__ == "__main__":
    main()
