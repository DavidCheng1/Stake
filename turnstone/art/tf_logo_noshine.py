"""Turnstone Forge: the white shine that sweeps across the logo's letters is painted out of the logo loop (WebM with alpha
and the Apple animated WebP). The letters never move, so every pixel the shine brightens and bleaches is taken from a
clean reference (the median of the frames the shine doesn't touch); the flames and embers stay as filmed.
Reads the originals from git (7b18be6^), so it can be re-run."""
import io, os, subprocess, sys, tempfile
import numpy as np, cv2, imageio_ffmpeg
from PIL import Image

ROOT = r"C:\Users\DAJABS\Github\Stake"
FF = imageio_ffmpeg.get_ffmpeg_exe()
A = os.path.join(ROOT, "turnstone-web", "assets")
git = lambda f: subprocess.run(["git", "-C", ROOT, "show", f"7b18be6^:turnstone-web/assets/{f}"], capture_output=True, check=True).stdout

def clean(frames, ref_range):
    """frames: N x H x W x 4 uint8 RGBA; returns the same without the shine"""
    ref = np.median(frames[ref_range[0]:ref_range[1]], axis=0).astype(np.uint8)
    hsv_ref = cv2.cvtColor(np.ascontiguousarray(ref[..., :3]), cv2.COLOR_RGB2HSV).astype(np.float32)
    out = []
    for f in frames:
        hsv = cv2.cvtColor(np.ascontiguousarray(f[..., :3]), cv2.COLOR_RGB2HSV).astype(np.float32)
        brighter = (hsv[..., 2] - hsv_ref[..., 2]) / 255
        bleached = (hsv_ref[..., 1] - hsv[..., 1]) / 255
        m = np.clip((brighter - .04) / .12, 0, 1) * np.clip((bleached + .02) / .1, 0, 1) * (ref[..., 3] > 200)
        m = cv2.GaussianBlur(cv2.dilate(m.astype(np.float32), np.ones((3, 3), np.uint8)), (0, 0), 1.2)[..., None]
        g = f.astype(np.float32) * (1 - m) + ref.astype(np.float32) * m
        out.append(g.clip(0, 255).astype(np.uint8))
    return np.stack(out)

# ---- the WebM (VP9 with alpha)
tmp = tempfile.mkdtemp(prefix="logo-")
src = os.path.join(tmp, "in.webm"); open(src, "wb").write(git("logo-loop.webm"))
W, H, FPS = 852, 680, 30
raw = subprocess.run([FF, "-v", "error", "-c:v", "libvpx-vp9", "-i", src, "-f", "rawvideo", "-pix_fmt", "rgba", "-"], capture_output=True, check=True).stdout
fr = np.frombuffer(raw, np.uint8).reshape(-1, H, W, 4)
cl = clean(fr, (8, 34))
enc = subprocess.Popen([FF, "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                        "-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p", "-auto-alt-ref", "0", "-b:v", "0", "-crf", "30", "-row-mt", "1",
                        "-metadata:s:v:0", "alpha_mode=1", os.path.join(A, "logo-loop.webm")], stdin=subprocess.PIPE)
for f in cl: enc.stdin.write(f.tobytes())
enc.stdin.close(); enc.wait()

# ---- the Apple animated WebP
im = Image.open(io.BytesIO(git("logo-loop.webp")))
frames, durs = [], []
for i in range(im.n_frames):
    im.seek(i); frames.append(np.asarray(im.convert("RGBA"))); durs.append(im.info.get("duration", 66))
n = len(frames)
cw = clean(np.stack(frames), (round(n * 8 / 90), round(n * 34 / 90)))
pics = [Image.fromarray(f, "RGBA") for f in cw]
pics[0].save(os.path.join(A, "logo-loop.webp"), save_all=True, append_images=pics[1:], duration=durs, loop=0, quality=86, method=6)

# ---- a check sheet: every 6th frame of the WebM, before and after
SCR = os.path.join(ROOT, "imagegen-out"); idx = list(range(0, len(fr), 9))
sheet = Image.new("RGB", (len(idx) * 284, 2 * 227), (60, 0, 60))
for j, i in enumerate(idx):
    for k, src_ in enumerate((fr, cl)):
        p = Image.fromarray(src_[i], "RGBA").resize((284, 227)); b = Image.new("RGB", p.size, (60, 0, 60)); b.paste(p, (0, 0), p)
        sheet.paste(b, (j * 284, k * 227))
sheet.save(os.path.join(SCR, "logo_noshine.png")); print("done", len(fr), "frames;", n, "webp frames; sheet imagegen-out/logo_noshine.png")
