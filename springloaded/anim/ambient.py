"""A room's ambient loop (Kling of the painting, first frame = last frame) into a see-through VP9 video that only holds
the parts that move (snow in the window, blinking bulbs, the tree's lights): the still painting under it stays sharp
everywhere else.   ambient.py clip.mp4 out.webm [--thr 2.2] [--crf 34]
The mask: each pixel's spread over the clip's frames (luma), above --thr, grown and feathered; the colours are the
clip's own, so frame 0 matches the painting the clip was made from."""
import argparse, subprocess, re
import numpy as np, imageio_ffmpeg
from PIL import Image, ImageFilter

FF = imageio_ffmpeg.get_ffmpeg_exe()
p = argparse.ArgumentParser(); p.add_argument("clip"); p.add_argument("out"); p.add_argument("--thr", type=float, default=2.2)
p.add_argument("--crf", type=int, default=34); p.add_argument("--mask", default="")
p.add_argument("--region", default="", help="a grey mask (any size): the video shows only there (e.g. the curtains), the motion is not measured")
p.add_argument("--smooth", type=float, default=0, help="even out jerky AI motion: each frame a Gaussian blend of its neighbours (sigma in frames), round the loop")
p.add_argument("--pingpong", action="store_true", help="a clip that only starts on the painting (no end frame): forward, then back")
a = p.parse_args()
pr = subprocess.run([FF, "-i", a.clip], capture_output=True, text=True).stderr
w, h = map(int, re.search(r", (\d+)x(\d+)[, ]", pr).groups())
raw = subprocess.run([FF, "-v", "error", "-i", a.clip, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True).stdout
fr = np.frombuffer(raw, np.uint8).reshape(-1, h, w, 3)
lum = fr[::2, ::2, ::2].astype(np.float32) @ np.array([.299, .587, .114], np.float32)
spread = lum.std(0)
m = Image.fromarray(((spread > a.thr) * 255).astype(np.uint8)).filter(ImageFilter.MedianFilter(3)).filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(4))
m = np.array(m.resize((w, h), Image.BILINEAR)).astype(np.float32) / 255
m = np.clip(m * 1.6, 0, 1)
if a.region:
    m = np.array(Image.open(a.region).convert("L").resize((w, h), Image.BILINEAR)).astype(np.float32) / 255
if a.mask: Image.fromarray((m * 255).astype(np.uint8)).save(a.mask)
alpha = (m * 255).astype(np.uint8)
enc = subprocess.Popen([FF, "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", f"{w}x{h}", "-r", "24", "-i", "-",
                        "-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p", "-b:v", "0", "-crf", str(a.crf), "-auto-alt-ref", "0", "-row-mt", "1", "-g", "9999", a.out], stdin=subprocess.PIPE)
seq = list(fr) + list(fr[-2:0:-1]) if a.pingpong else list(fr[:-1])  # (first = last frame: left out, so it is not held twice)
if a.smooth:  # round the loop, so the end flows into the start (and the turn of a forward-and-back loop eases)
    r = int(np.ceil(a.smooth * 2.5)); wts = np.exp(-0.5 * (np.arange(-r, r + 1) / a.smooth) ** 2); wts /= wts.sum()
    out = []
    for i in range(len(seq)):
        acc = np.zeros(seq[0].shape, np.float32)
        for k, wt in zip(range(-r, r + 1), wts):
            acc += wt * seq[(i + k) % len(seq)]
        out.append(np.clip(acc + .5, 0, 255).astype(np.uint8))
    seq = out
for f in seq:
    enc.stdin.write(np.dstack([f, alpha]).tobytes())
enc.stdin.close(); enc.wait()
print(f"{a.out}: {len(seq)} frames {w}x{h}, moving area {float((m > .5).mean()) * 100:.1f}% of the picture")
