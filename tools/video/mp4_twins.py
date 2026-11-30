"""H.264 MP4 twins of a game's WebM clips, for Apple devices: iPhones (Safari and every other browser there) and Safari
on a Mac decode H.264 in hardware, while VP9 WebM is decoded in software on older iPhones (the iPhone 12 has no VP9
decoder) and makes play stutter. Only clips without an alpha channel can have a twin (H.264 has no alpha).

    python tools/video/mp4_twins.py <folder> [--crf 22] [--force]

Every .webm under <folder> gets a .mp4 next to it (same size, frame rate and frame count; yuv420p, High profile,
faststart, no audio). A clip with alpha is skipped with a note. Existing twins newer than their WebM are kept unless
--force. The game picks the twin on Apple devices (VIDEO_EXT in game.js).
"""

import argparse
import os
import re
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from loop import ffmpeg  # noqa: E402


def probe(path):
    out = subprocess.run([ffmpeg(), "-hide_banner", "-i", path], capture_output=True, text=True).stderr
    alpha = "alpha_mode" in out and re.search(r"alpha_mode\s*:\s*1", out) is not None
    return out, alpha


def frames(path, decoder=None):
    cmd = [ffmpeg(), "-hide_banner"] + (["-c:v", decoder] if decoder else []) + ["-i", path, "-map", "0:v:0", "-f", "null", "-"]
    err = subprocess.run(cmd, capture_output=True, text=True).stderr
    m = re.findall(r"frame=\s*(\d+)", err)
    return int(m[-1]) if m else -1


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("folder")
    ap.add_argument("--crf", type=int, default=22)
    ap.add_argument("--force", action="store_true")
    a = ap.parse_args()
    clips = sorted(os.path.join(r, f) for r, _, fs in os.walk(a.folder) for f in fs if f.endswith(".webm"))
    for src in clips:
        dst = src[:-5] + ".mp4"
        info, alpha = probe(src)
        if alpha:
            print(f"skip (alpha): {src}")
            continue
        if not a.force and os.path.exists(dst) and os.path.getmtime(dst) >= os.path.getmtime(src):
            print(f"kept: {dst}")
            continue
        fps = re.search(r"(\d+(?:\.\d+)?) fps", info).group(1)
        subprocess.run([ffmpeg(), "-hide_banner", "-loglevel", "error", "-y", "-i", src, "-map", "0:v:0", "-an",
                        "-c:v", "libx264", "-profile:v", "high", "-pix_fmt", "yuv420p", "-preset", "slow", "-crf", str(a.crf),
                        "-r", fps, "-fps_mode", "cfr", "-movflags", "+faststart", dst], check=True)
        n0, n1 = frames(src), frames(dst)
        flag = "" if n0 == n1 else f"  FRAME COUNT DIFFERS ({n0} vs {n1})"
        print(f"{dst}: {os.path.getsize(src) / 1e6:.2f} MB webm -> {os.path.getsize(dst) / 1e6:.2f} MB mp4, {n1} frames{flag}")


if __name__ == "__main__":
    main()
