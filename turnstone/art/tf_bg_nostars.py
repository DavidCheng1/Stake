"""Turnstone Forge: the white four-point stars that twinkle in the filmed cave loop (bg.webm / bg.mp4) are painted out.
They sit at fixed spots (the brass edges), and the painting the loop was filmed from (bg.webp) has none and lines up
with the clip, so each star is covered with that spot of the painting, in every frame: colour-matched to the frame on
a ring around the star (gain and offset per channel), softened like the clip, and blended in over a feathered edge.
The white-hot core of the lava drip stays. Reads the originals from git (533ebb4), so it can be
re-run. Writes imagegen-out/bg_nostars.png (a frame before / after, the mask)."""
import os, subprocess
import numpy as np, cv2, imageio_ffmpeg
from PIL import Image

ROOT = r"C:\Users\DAJABS\Github\Stake"; FF = imageio_ffmpeg.get_ffmpeg_exe(); A = os.path.join(ROOT, "turnstone-web", "assets")
W, H, FPS = 1920, 1080, 48
src = subprocess.run(["git", "-C", ROOT, "show", "533ebb4:turnstone-web/assets/bg.webm"], capture_output=True, check=True).stdout
tmp = os.path.join(ROOT, "imagegen-out", "bg-src.webm"); open(tmp, "wb").write(src)
raw = subprocess.run([FF, "-v", "error", "-i", tmp, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True, check=True).stdout
fr = np.frombuffer(raw, np.uint8).reshape(-1, H, W, 3)

# the stars: near-white (brighter than the drifting smoke, little saturation) in any frame; spots of 8+ pixels, not the
# white-hot core of the lava drip at the bottom right
mx, mn = fr.max(-1), fr.min(-1)
acc = ((mx > 235) & (mx.astype(np.int16) - mn < 40)).any(0).astype(np.uint8)
n, lab, st, cen = cv2.connectedComponentsWithStats(acc, 8)
mask = np.zeros((H, W), np.uint8)
for i in range(1, n):
    (cx, cy), a = cen[i], st[i][4]
    if a >= 8 and not (1500 <= cx <= 1565 and 870 <= cy <= 965): mask[lab == i] = 255
# the rays and the soft halo around each star
mask = cv2.dilate(mask, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (27, 27)))
print("stars", cv2.connectedComponents(mask)[0] - 1, "mask px", int((mask > 0).sum()))

still = np.asarray(Image.open(os.path.join(A, "bg.webp")).convert("RGB").resize((W, H), Image.LANCZOS)).astype(np.float32)
still = cv2.GaussianBlur(still, (0, 0), .8)  # the clip is a little softer than the painting
soft = cv2.GaussianBlur(mask.astype(np.float32) / 255, (0, 0), 4)
soft = np.maximum(soft, cv2.erode(mask, np.ones((9, 9), np.uint8)).astype(np.float32) / 255)[..., None]
ring = cv2.dilate(mask, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (41, 41))) & ~cv2.dilate(mask, np.ones((5, 5), np.uint8))
n2, lab2, st2, _ = cv2.connectedComponentsWithStats(cv2.dilate(mask, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (41, 41))), 8)
boxes = [(st2[i][0], st2[i][1], st2[i][0] + st2[i][2], st2[i][1] + st2[i][3]) for i in range(1, n2)]
out = []
for f in fr:
    g = f.astype(np.float32).copy()
    for x0, y0, x1, y1 in boxes:
        F, Sx, rg = f[y0:y1, x0:x1].astype(np.float32), still[y0:y1, x0:x1], ring[y0:y1, x0:x1] > 0
        fit = Sx.copy()
        for c in range(3):  # the painting's colours as the clip shows them here and now
            a_, b_ = np.polyfit(Sx[..., c][rg], F[..., c][rg], 1)
            fit[..., c] = Sx[..., c] * np.clip(a_, .6, 1.6) + b_
        w = soft[y0:y1, x0:x1]
        g[y0:y1, x0:x1] = fit * w + F * (1 - w)
    out.append(np.clip(g + .5, 0, 255).astype(np.uint8))

def enc(args, path):
    p = subprocess.Popen([FF, "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-"] + args + [path], stdin=subprocess.PIPE)
    for f in out: p.stdin.write(f.tobytes())
    p.stdin.close(); p.wait()
enc(["-c:v", "libvpx-vp9", "-pix_fmt", "yuv420p", "-b:v", "3400k", "-row-mt", "1", "-deadline", "good", "-cpu-used", "2"], os.path.join(A, "bg.webm"))
enc(["-c:v", "libx264", "-pix_fmt", "yuv420p", "-profile:v", "high", "-b:v", "2000k", "-maxrate", "2600k", "-bufsize", "4000k", "-movflags", "+faststart"], os.path.join(A, "bg.mp4"))
i = int(np.argmax([((f.max(-1) > 200) & (mask > 0)).sum() for f in fr]))
sheet = np.concatenate([fr[i][::2, ::2], out[i][::2, ::2], np.repeat(mask[::2, ::2, None], 3, -1)], 1)
Image.fromarray(sheet).save(os.path.join(ROOT, "imagegen-out", "bg_nostars.png")); os.remove(tmp)
print("done", len(fr), "frames; check frame", i, {f: os.path.getsize(os.path.join(A, f)) // 1024 for f in ("bg.webm", "bg.mp4")})
