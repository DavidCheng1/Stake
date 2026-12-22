"""A keyed clip (VP9 with alpha, from tools/video/alpha.py) into one horizontal sprite strip (WebP with alpha) for CSS
steps() playback: many at once cost little and play on Apple devices too (no VP9 alpha there). Checks every frame for
art against the strip cell's edges.   strip.py clip.webm WxH out.webp"""
import subprocess, sys
import numpy as np, imageio_ffmpeg
from PIL import Image

FF = imageio_ffmpeg.get_ffmpeg_exe()
clip, size, out = sys.argv[1], sys.argv[2], sys.argv[3]
Q = int(sys.argv[4]) if len(sys.argv) > 4 else 86
w, h = map(int, size.split("x"))
raw = subprocess.run([FF, "-v", "error", "-c:v", "libvpx-vp9", "-i", clip, "-f", "rawvideo", "-pix_fmt", "rgba", "-"], capture_output=True).stdout
a = np.frombuffer(raw, np.uint8).reshape(-1, h, w, 4)
hits = [i for i, f in enumerate(a) if max((f[:2, :, 3] > 40).sum(), (f[-2:, :, 3] > 40).sum(), (f[:, :2, 3] > 40).sum(), (f[:, -2:, 3] > 40).sum()) > 3]
s = Image.fromarray(np.hstack(list(a)), "RGBA"); s.save(out, "WEBP", quality=Q, method=6)
print(f"{out}: {len(a)} frames of {w}x{h}; frames touching the edge: {hits or 'none'}")
