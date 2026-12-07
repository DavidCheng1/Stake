r"""Turn a song into a seamless loop by looping a section of it, not the whole song from its start.

    D:\GhostDuels\audio-tools\venv\Scripts\python.exe tools\audio_section_loop.py <in.mp3> <out.mp3> [--min 24] [--max 64]
        [--bpm 96] [--fade 0.12]

tools/audio_loop.py loops [0, E): the song's end must sound like its start, which a generated song that develops
(new instruments, a second theme) rarely does, so its seam stays audible. This finds a section [A, B) instead: the
pair of points whose next 4 seconds sound most alike (24-band spectrum, so drums and chords both match), with B - A
between --min and --max seconds (and, with --bpm, a whole number of bars of 4 beats, +-60 ms), A after the first 1.5
seconds; then the samples around B are lined up with A by waveform. The output is that section only, its first
--fade seconds crossfaded with what follows B, so it loops from its own start like the songs the game already plays
(sound.start trims digital silence and loops the buffer). Needs numpy, miniaudio and lameenc (the audio-tools
environment on D:).
"""

import argparse
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from elevenlabs_sfx import SR, decode, write_mp3  # noqa: E402

HOP, WIN, BANDS = 0.05, 4.0, 24


def features(x):
    mono = x.mean(0); n = int(HOP * SR); f = 2048
    frames = np.lib.stride_tricks.sliding_window_view(np.pad(mono, (0, f)), f)[::n]
    spec = np.abs(np.fft.rfft(frames * np.hanning(f), axis=1))
    edges = np.geomspace(40, 16000, BANDS + 1) / (SR / 2) * (f // 2)
    b = np.stack([spec[:, int(edges[i]):max(int(edges[i]) + 1, int(edges[i + 1]))].mean(1) for i in range(BANDS)], 1)
    return np.log1p(b * 50)


def main():
    p = argparse.ArgumentParser()
    p.add_argument("src"); p.add_argument("out")
    p.add_argument("--min", type=float, default=24); p.add_argument("--max", type=float, default=64)
    p.add_argument("--bpm", type=float); p.add_argument("--fade", type=float, default=.12)
    a = p.parse_args()
    x = decode(a.src); F = features(x); w = int(WIN / HOP)
    starts = np.arange(int(1.5 / HOP), len(F) - w - 1, 2)
    W = np.stack([F[t:t + w].ravel() for t in starts]); W -= W.mean(1, keepdims=True); W /= np.linalg.norm(W, axis=1, keepdims=True) + 1e-9
    S = W @ W.T
    best = (-9, 0, 0)
    for i, ta in enumerate(starts):
        for j in range(i + 1, len(starts)):
            d = (starts[j] - ta) * HOP
            if d < a.min: continue
            if d > a.max: break
            if a.bpm:
                bar = 240 / a.bpm
                if abs(d - round(d / bar) * bar) > .06: continue
            if S[i, j] > best[0]: best = (S[i, j], ta, starts[j])
    sim, ta, tb = best
    A, B = int(ta * HOP * SR), int(tb * HOP * SR)
    # line B up with A by waveform (+-25 ms)
    k = int(.025 * SR); seg = x[:, A:A + 2048].mean(0)
    cands = [(np.dot(seg, x[:, B + o:B + o + 2048].mean(0)), o) for o in range(-k, k + 1, 4)]
    B += max(cands)[1]
    out = x[:, A:B].copy(); fl = int(a.fade * SR); r = np.linspace(0, 1, fl)
    out[:, :fl] = out[:, :fl] * r + x[:, B:B + fl] * (1 - r)
    write_mp3(np.clip(out, -1, 1), a.out)
    print(f"{os.path.basename(a.src)}: section {A / SR:.3f}-{B / SR:.3f} s ({(B - A) / SR:.2f} s), similarity {sim:.3f} -> {a.out}")


if __name__ == "__main__":
    main()
