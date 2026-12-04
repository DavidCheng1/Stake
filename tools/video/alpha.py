"""Turn a generated clip filmed on a flat green or magenta backdrop (Gemini Omni image_to_video) into a WebM with an
alpha channel: a character that stands over the game's background (Night Drive's main character).

    python tools/video/alpha.py <clip.mp4> <out.webm> [--size 551x980] [--loop 0.8] [--trim 0.15] [--crf 30] [--still out.webp]
        [--fps 48] [--choke 2] [--despill] [--despill-avg] [--warm .72]

Every frame is keyed like the symbol animations (tools/sprites/symanim.py key(): the backdrop colour is unmixed, so
soft edges keep their own colour), scaled to --size and encoded with ffmpeg as VP9 with alpha (yuva420p), every frame
at an even rate. --loop closes the clip into a seamless loop: its last LOOP seconds are crossfaded into its first ones.
--trim drops seconds at the end (models often stall there). --still writes the first frame, keyed, as WebP.
Browsers without VP9 alpha (Safari) show the still instead (the page keeps it under the video).
--fps draws in-between frames first (ffmpeg minterpolate, motion compensated, on the clip as filmed, backdrop and all):
the models film at 24 fps, which looks choppy next to a 60 fps page. --choke pulls the matte in by that many pixels of
the clip (the soft edge of the key is a dark rim of backdrop and compression around the character's own outline).
--despill pulls green down to red everywhere (a character without green: fire keyed off green turns lime otherwise).
--feather fades the alpha out over the outer N pixels of the output (left, right and bottom; the top too when given
as N,top): a hammer or a burst of sparks that leaves the filmed frame is cut by a hard straight line otherwise.
"""

import argparse
import os
import subprocess
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(os.path.dirname(HERE), "sprites"))
from loop import ffmpeg  # noqa: E402
import symanim  # noqa: E402


def bleed(im):
    """The colours of the edge spread into the fully transparent pixels around it. VP9 codes colour and alpha apart and
    smears colour a few pixels (half-size chroma, blocks): with black around the character, that black would show as a
    dark rim on its edge."""
    import cv2
    arr = np.asarray(im).astype(np.float32)
    a = arr[..., 3:] / 255
    fill = arr[..., :3].copy()
    for sigma in (2, 6, 18):  # near pixels take the near edge's colour, far ones a wider average
        num = cv2.GaussianBlur(arr[..., :3] * a, (0, 0), sigma)
        den = cv2.GaussianBlur(a[..., 0], (0, 0), sigma)[..., None]
        est = num / np.maximum(den, 1e-4)
        hole = (a[..., 0] == 0) & (fill.sum(-1) == 0) & (den[..., 0] > 1e-3)
        fill[hole] = est[hole]
    arr[..., :3] = np.where(a > 0, arr[..., :3], fill)
    return Image.fromarray(np.clip(arr + .5, 0, 255).astype(np.uint8), "RGBA")


def main():
    p = argparse.ArgumentParser()
    p.add_argument("clip")
    p.add_argument("out")
    p.add_argument("--size", default="551x980")
    p.add_argument("--loop", type=float, default=0)
    p.add_argument("--trim", type=float, default=0.15)
    p.add_argument("--crf", type=int, default=30)
    p.add_argument("--still")
    p.add_argument("--fps", type=float, default=0, help="interpolate to this frame rate first (e.g. 48)")
    p.add_argument("--choke", type=int, default=0, help="pull the matte in by this many clip pixels")
    p.add_argument("--despill", action="store_true", help="green never above red (characters without green)")
    p.add_argument("--despill-avg", action="store_true", help="green never above the average of red and blue (characters "
                   "without green or yellow-green: motion blur and fire mixed with the green backdrop read olive "
                   "otherwise; grey smoke and white steam stay as they are). Key every clip of one character the "
                   "same way, or their colours jump where they cut to each other")
    p.add_argument("--warm", type=float, default=0, help="in see-through fire (strong red, little blue) green at most "
                   "this times red (e.g. .72): a fire trail keyed off green keeps a yellow-green fringe that reads "
                   "olive or lime over a dark background; this turns it orange. Grey smoke and white steam stay as they are")
    p.add_argument("--feather", default="", help="fade alpha out over the outer N output pixels (N or N,top)")
    a = p.parse_args()
    W, H = (int(v) for v in a.size.split("x"))
    import cv2
    import tempfile
    if a.fps:
        tmp = os.path.join(tempfile.mkdtemp(prefix="alpha-"), "interp.mp4")
        subprocess.run([ffmpeg(), "-hide_banner", "-loglevel", "error", "-y", "-i", a.clip, "-an", "-vf",
                        f"minterpolate=fps={a.fps:g}:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1",
                        "-c:v", "libx264", "-crf", "8", "-preset", "fast", "-pix_fmt", "yuv444p", tmp], check=True)
        a.clip = tmp
    kern = None
    if a.choke:
        kern = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * a.choke + 1, 2 * a.choke + 1))
    cap = cv2.VideoCapture(a.clip); fps = round(cap.get(cv2.CAP_PROP_FPS) or 24); n = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    keep = max(2, n - round(a.trim * fps)) if a.trim else n
    out = []  # keyed and scaled frames, 8-bit RGBA, one at a time (full-size float frames would need gigabytes)
    while len(out) < keep:
        ok, f = cap.read()
        if not ok:
            break
        rgb = cv2.cvtColor(f, cv2.COLOR_BGR2RGB).astype(np.float32)
        kf = symanim.key(rgb)
        if kern is not None:  # the matte pulled in: the dark rim of the key goes, the character's own outline stays
            kf[..., 3] = cv2.erode(kf[..., 3], kern)
            kf[kf[..., 3] == 0, :3] = 0
        if a.despill:
            kf[..., 1] = np.minimum(kf[..., 1], kf[..., 0])
        if a.despill_avg:
            kf[..., 1] = np.minimum(kf[..., 1], ((kf[..., 0].astype(np.uint16) + kf[..., 2]) // 2).astype(np.uint8))
        if a.warm:
            r, b = kf[..., 0].astype(np.float32), kf[..., 2].astype(np.float32)
            fire = (kf[..., 3] < 250) & (r > 110) & (b < r * .6)
            kf[..., 1] = np.where(fire, np.minimum(kf[..., 1], (r * a.warm).astype(np.uint8)), kf[..., 1])
        out.append(Image.fromarray(kf, "RGBA").resize((W, H), Image.LANCZOS))
    if a.loop:
        k = round(a.loop * fps)
        body = out[:len(out) - k]
        for i in range(k):  # premultiplied crossfade of the end into the start
            w = (i + 1) / (k + 1)
            A = np.asarray(out[len(out) - k + i], np.float32) / 255; B = np.asarray(body[i], np.float32) / 255
            pa, pb = A[..., :3] * A[..., 3:], B[..., :3] * B[..., 3:]
            al = A[..., 3:] * (1 - w) + B[..., 3:] * w
            m = np.concatenate([(pa * (1 - w) + pb * w) / np.maximum(al, 1e-6), al], -1)
            body[i] = Image.fromarray((np.clip(m, 0, 1) * 255 + .5).astype(np.uint8), "RGBA")
        out = body
    if a.feather:
        n = int(a.feather.split(",")[0]); top = "top" in a.feather
        ramp = lambda k: np.clip((np.arange(k) + .5) / n, 0, 1)
        fx = np.minimum(ramp(W), ramp(W)[::-1]); fy = ramp(H)[::-1] if not top else np.minimum(ramp(H), ramp(H)[::-1])
        f = (fy[:, None] * fx[None, :]).astype(np.float32)
        for i, im in enumerate(out):
            arr = np.asarray(im).copy(); arr[..., 3] = (arr[..., 3] * f + .5).astype(np.uint8); out[i] = Image.fromarray(arr, "RGBA")
    if a.still:
        out[0].save(a.still, quality=90, method=6)
    out = [bleed(im) for im in out]
    enc = subprocess.Popen([ffmpeg(), "-hide_banner", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba",
                            "-s", f"{W}x{H}", "-framerate", str(fps), "-i", "-", "-an", "-c:v", "libvpx-vp9",
                            "-pix_fmt", "yuva420p", "-auto-alt-ref", "0", "-crf", str(a.crf), "-b:v", "0", "-row-mt", "1",
                            "-deadline", "good", "-cpu-used", "1", a.out], stdin=subprocess.PIPE)
    for im in out:
        enc.stdin.write(im.tobytes())
    enc.stdin.close()
    enc.wait()
    print(f"{a.out}: {len(out)} frames, {len(out) / fps:.2f} s, {os.path.getsize(a.out) // 1024} KB")


if __name__ == "__main__":
    main()
