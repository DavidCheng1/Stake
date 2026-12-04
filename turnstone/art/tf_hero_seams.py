"""Turnstone Forge: the Forgemaster's clips join the idle loop with no visible fade.

Every idle moment (and the strike) is filmed from the same first frame as the idle loop, and ends near that pose, but
never exactly: a dissolve between the two showed him doubled for a moment. Here the joins are made inside the clips:
- the head: a moment's first HEAD frames blend out of the loop's first frames (the loop's start is where it takes
  over), so it begins on exactly the frame the loop shows;
- the tail: its last TAIL frames blend into loop frames o .. o+TAIL-1, where the end of the moment and the loop agree
  best (searched), so its last frame is a frame of the loop. The game cuts back to the loop at (o+TAIL)/60 s: the next
  frame, a hard cut between matching pictures.
Premultiplied blends, eased. Reads the keyed clips as committed in f1d6642 (re-runnable) and prints HERO_OUT."""
import os, subprocess, sys
import numpy as np, imageio_ffmpeg
from PIL import Image

ROOT = r"C:\Users\DAJABS\Github\Stake"; A = os.path.join(ROOT, "turnstone-web", "assets"); FF = imageio_ffmpeg.get_ffmpeg_exe()
sys.path.insert(0, os.path.join(ROOT, "tools", "video")); sys.path.insert(0, os.path.join(ROOT, "tools", "sprites"))
from alpha import bleed  # noqa: E402
W, H, FPS, HEAD, TAIL = 540, 960, 60, 24, 36

def dec(name):
    src = subprocess.run(["git", "-C", ROOT, "show", f"f1d6642:turnstone-web/assets/{name}"], capture_output=True, check=True).stdout
    raw = subprocess.run([FF, "-v", "error", "-c:v", "libvpx-vp9", "-f", "webm", "-i", "-", "-f", "rawvideo", "-pix_fmt", "rgba", "-"],
                         input=src, capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(-1, H, W, 4)

def mix(a, b, w):
    """premultiplied blend of two RGBA frames, w = weight of b"""
    A_, B_ = a.astype(np.float32) / 255, b.astype(np.float32) / 255
    al = A_[..., 3:] * (1 - w) + B_[..., 3:] * w
    c = (A_[..., :3] * A_[..., 3:] * (1 - w) + B_[..., :3] * B_[..., 3:] * w) / np.maximum(al, 1e-6)
    return (np.clip(np.concatenate([c, al], -1), 0, 1) * 255 + .5).astype(np.uint8)

ease = lambda x: x * x * (3 - 2 * x)
small = lambda f: (f[..., ::4, ::4, :3].astype(np.float32) * f[..., ::4, ::4, 3:] / 255)
idle = dec("fm-idle.webm"); I = small(idle); N = len(idle)
out_t = {}
for name, head in [("act-twirl", True), ("act-brow", True), ("act-arm", True), ("strike", False)]:
    c = dec(f"fm-{name}.webm"); C = small(c); n = len(c)
    # the tail: where (end e, loop offset o) the clip's last TAIL frames and the loop's frames o.. agree best
    best = None
    for e in range(n - 90, n + 1, 2):
        for o in range(0, N - TAIL - 1, 3):
            d = float(np.abs(C[e - TAIL:e] - I[o:o + TAIL]).mean())
            if best is None or d < best[0]: best = (d, e, o)
    d, e, o = best
    fr = list(c[:e])
    for i in range(TAIL):
        fr[e - TAIL + i] = mix(c[e - TAIL + i], idle[o + i], ease((i + 1) / TAIL))
    if head:
        for i in range(HEAD):
            fr[i] = mix(idle[i], c[i], ease(i / HEAD))
    out_t[name.replace("act-", "")] = round((o + TAIL) / FPS, 3)
    p = subprocess.Popen([FF, "-hide_banner", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", f"{W}x{H}",
                          "-framerate", str(FPS), "-i", "-", "-an", "-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p", "-auto-alt-ref", "0",
                          "-crf", "30", "-b:v", "0", "-row-mt", "1", "-deadline", "good", "-cpu-used", "1",
                          os.path.join(A, f"fm-{name}.webm")], stdin=subprocess.PIPE)
    for f in fr: p.stdin.write(bleed(Image.fromarray(f, "RGBA")).tobytes())
    p.stdin.close(); p.wait()
    print(f"{name}: {n} -> {len(fr)} frames ({len(fr) / FPS:.2f} s); tail into loop frames {o}..{o + TAIL - 1} (diff {d:.2f}); back at {(o + TAIL) / FPS:.3f} s")
print("HERO_OUT =", out_t)
