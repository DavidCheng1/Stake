"""Retime Kling clips into one cartoon clip from their own drawings: Kling is asked for slow, steady motion (its fast
motion turns to mush) and draws on twos (a new drawing every even frame), so the timing is set here, drawing by drawing:
fast where the action snaps, held where it lands. No frame is blended or invented. Writes a near-lossless 24 fps mp4
for tools/video/alpha.py.

  retime.py out.mp4 A=clip1.mp4 B=clip2.mp4 -- "A:0x3 A:16,22,28 A:40-58/6 B:38,44,52,64x2 A:120-0/8"

A token is SRC:frames; frames: a list (16,22), a range with a step (40-58/6, also backwards: 120-0/8), any item xN
held N frames. Prints the output frame at which each marked item (suffixed with !) lands, for the game's timings."""
import re, subprocess, sys
import numpy as np, imageio_ffmpeg

FF = imageio_ffmpeg.get_ffmpeg_exe()


def load(p):
    pr = subprocess.run([FF, "-i", p], capture_output=True, text=True).stderr
    w, h = map(int, re.search(r", (\d+)x(\d+)[, ]", pr).groups())
    raw = subprocess.run([FF, "-v", "error", "-i", p, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(-1, h, w, 3)


def items(spec):
    for tok in spec.split():
        src, fr = tok.split(":")
        for it in fr.split(","):
            mark = "!" in it; it = it.replace("!", "")
            it, _, n = it.partition("x"); n = int(n or 1)
            m = re.fullmatch(r"(\d+)-(\d+)/(\d+)", it)
            if m:
                a, b, s = map(int, m.groups()); seq = list(range(a, b + 1, s)) if b >= a else list(range(a, b - 1, -s))
                if seq[-1] != b: seq.append(b)
            else:
                seq = [int(it)]
            for k, f in enumerate(seq):
                yield src, f, n, mark and k == 0


def main():
    out, rest = sys.argv[1], sys.argv[2:]
    cut = rest.index("--"); clips = dict(a.split("=", 1) for a in rest[:cut]); spec = " ".join(rest[cut + 1:])
    frames = {k: load(v) for k, v in clips.items()}
    seq = []
    for src, f, n, mark in items(spec):
        f = min(f, len(frames[src]) - 1)
        if mark: print(f"mark {src}:{f} at output frame {len(seq)} = {len(seq) / 24:.3f}s")
        seq += [frames[src][f]] * n
    h, w = seq[0].shape[:2]
    p = subprocess.Popen([FF, "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{w}x{h}", "-r", "24", "-i", "-",
                          "-c:v", "libx264", "-crf", "4", "-preset", "fast", "-pix_fmt", "yuv444p", out], stdin=subprocess.PIPE)
    for fr in seq: p.stdin.write(np.ascontiguousarray(fr).tobytes())
    p.stdin.close(); p.wait()
    print(f"{out}: {len(seq)} frames, {len(seq) / 24:.2f}s")


if __name__ == "__main__":
    main()
