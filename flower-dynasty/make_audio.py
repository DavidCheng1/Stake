"""Flower Dynasty: the game's music and sound effects, synthesized here with numpy. Free, local, nothing to license.
    python flower-dynasty/make_audio.py           (needs ffmpeg on PATH)

Music: two songs with the same five notes (C D F G A), so every sound effect fits both:
    music-base   72 BPM   song()      guzheng, bamboo flute, soft strings, a distant drum and gong
    music-bonus 126 BPM   festival()  its own tune: big drums, cymbals, running pipa, high flute and erhu, a calm middle, a drum break
Every note wraps around the end of the loop, and the file runs LAP seconds past it, so the game can loop
[LAP/2, LAP/2 + length] without a gap, whatever silence MP3 adds. The lengths are printed and used in game.js."""
import os
import subprocess
import sys

import numpy as np

SR, LAP = 44100, .5
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "flower-dynasty-web", "assets")
rng = np.random.default_rng(88)
STEP = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}
axis = lambda sec: np.arange(int(sec * SR)) / SR


def hz(name):  # "Bb3" -> frequency
    s = STEP[name[0]] + (name[1:2] == "#") - (name[1:2] == "b")
    return 440 * 2 ** ((s - 9) / 12 + int(name[-1]) - 4)


def band(x, lo, hi):  # smooth band-pass
    f = np.fft.rfftfreq(len(x), 1 / SR); X = np.fft.rfft(x)
    return np.fft.irfft(X / np.sqrt(1 + (f / hi) ** 6) / np.sqrt(1 + (lo / np.maximum(f, 1e-3)) ** 6), len(x))


# ---------------------------------------------------------------- instruments (mono, about -1..1)
def zheng(f, sec=2.6, bright=1.0, bend=0.0):
    """Plucked silk/steel string: harmonics that die faster the higher they are; `bend` presses the string up (semitones)."""
    t = axis(sec); o = np.zeros_like(t)
    fr = f * 2 ** (bend / 12 * np.clip((t - .12) / .14, 0, 1)) * (1 + .0025 * np.sin(2 * np.pi * 5.2 * t) * np.clip(t - .3, 0, 1))
    ph = 2 * np.pi * np.cumsum(fr) / SR
    for k in range(1, 22):
        if f * k > 11000: break
        a = abs(np.sin(np.pi * k * .13)) / k ** (1.25 / bright)
        o += a * np.sin(ph * k * np.sqrt(1 + .00012 * k * k)) * np.exp(-t * (1.1 + .55 * k) * (f / 330) ** .35)
    o += band(rng.standard_normal(len(t)), 1500, 6000) * np.exp(-t * 180) * .25  # the nail
    return o * np.minimum(t / .0015, 1) * np.minimum((sec - t) / .05, 1)


def flute(f, sec, f0=None):
    """Bamboo flute: soft start, breath, vibrato that arrives late, slides in from f0."""
    t = axis(sec + .18)
    g = (f0 or f * 2 ** (-.6 / 12)); fr = f + (g - f) * np.exp(-t / .035)
    fr = fr * (1 + .007 * np.clip((t - .35) / .5, 0, 1) * np.sin(2 * np.pi * 4.8 * t))
    ph = 2 * np.pi * np.cumsum(fr) / SR
    e = np.minimum(t / .07, 1) * np.clip((sec + .18 - t) / .2, 0, 1) * (1 + .08 * np.sin(2 * np.pi * 4.8 * t + 1))
    tone = np.sin(ph) + .32 * np.sin(2 * ph) + .13 * np.sin(3 * ph) + .04 * np.sin(4 * ph)
    return (tone * .75 + band(rng.standard_normal(len(t)), f * .9, f * 3.5) * .22 * (1 + 2 * np.exp(-t * 18))) * e


def erhu(f, sec, f0=None):
    """Two-string fiddle: bowed saw with a nasal body, deep vibrato, long slides."""
    t = axis(sec + .12)
    fr = f + ((f0 or f * 2 ** (-1 / 12)) - f) * np.exp(-t / .05)
    ph = 2 * np.pi * np.cumsum(fr * (1 + .011 * np.clip((t - .15) / .3, 0, 1) * np.sin(2 * np.pi * 5.8 * t))) / SR
    o = sum(np.sin(k * ph) / k * (1 + 1.3 * np.exp(-((f * k - 1150) / 450) ** 2)) / (1 + (f * k / 3200) ** 4) for k in range(1, 18))
    return .5 * o * np.minimum(t / .05, 1) * np.clip((sec + .12 - t) / .13, 0, 1)


def strings(fs, sec):
    t = axis(sec + 1.6); o = np.zeros_like(t)
    for f in fs:
        for d in (-.004, .0005, .0042):
            p = rng.uniform(0, 6.28)
            o += sum(np.sin(2 * np.pi * f * (1 + d) * k * t + p * k) / k ** 1.9 for k in range(1, 8))
    return o / len(fs) / 3 * np.minimum(t / 1.4, 1) * np.clip((sec + 1.6 - t) / 1.6, 0, 1)


def drum(f=62, sec=1.1, hit=.5):
    t = axis(sec)
    o = np.sin(2 * np.pi * np.cumsum(f * (1 + 1.1 * np.exp(-t * 38))) / SR) * np.exp(-t * 5.2)
    return (o + hit * band(rng.standard_normal(len(t)), 120, 1400) * np.exp(-t * 42)) * np.minimum(t / .002, 1) * np.minimum((sec - t) / .05, 1)


def wood(f=900, sec=.16):
    t = axis(sec); return (np.sin(2 * np.pi * f * t) + .5 * np.sin(2 * np.pi * f * 2.63 * t)) * np.exp(-t * 48) * np.minimum(t / .0008, 1)


def gong(f=98, sec=6.0):
    t = axis(sec); o = np.zeros_like(t)
    for r, a, d in ((1, 1, .5), (1.48, .6, .7), (2.02, .7, .8), (2.76, .5, 1.1), (3.71, .35, 1.6), (5.1, .25, 2.2), (6.8, .16, 3)):
        o += a * np.sin(2 * np.pi * f * r * t * (1 - .004 * np.exp(-t * 3)) + .6 * np.sin(2 * np.pi * (.5 + r * .3) * t)) * np.exp(-t * d)
    return o / 2.2 * np.minimum(t / .02, 1) * np.minimum((sec - t) / .3, 1)


def bell(f, sec=1.8):
    t = axis(sec); return sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t * d) for r, a, d in ((1, 1, 2.4), (2.76, .35, 4.5), (5.4, .12, 8))) * np.minimum(t / .002, 1)


# ---------------------------------------------------------------- mixing
class Mix:
    """A stereo bar of tape. wrap=True: notes running over the end continue at the start."""
    def __init__(self, sec, wrap):
        self.n, self.wrap = int(round(sec * SR)), wrap
        self.dry, self.wet = np.zeros((2, self.n)), np.zeros((2, self.n))

    def add(self, x, at, vol=1.0, pan=0.0, wet=.3):
        i = int(round(at * SR)); idx = np.arange(i, i + len(x))
        if self.wrap: idx %= self.n
        else: x = x[:max(0, self.n - i)]; idx = idx[:len(x)]
        a = (pan + 1) * np.pi / 4
        for c, g in enumerate((np.cos(a), np.sin(a))):
            np.add.at(self.dry[c], idx, x * vol * g); np.add.at(self.wet[c], idx, x * vol * g * wet)

    def out(self, room=2.4, rms=None, peak=.89):
        t = axis(min(room * 1.5, self.n / SR if self.wrap else 9)); o = self.dry.copy()
        for c in (0, 1):
            ir = band(rng.standard_normal(len(t)), 180, 4200) * np.exp(-t * 6.9 / room) * np.minimum(t / .012, 1); ir /= np.sqrt((ir ** 2).sum())
            size = self.n if self.wrap else self.n + len(ir)
            o[c] += np.fft.irfft(np.fft.rfft(self.wet[c], size) * np.fft.rfft(ir, size), size)[:self.n]
        o = o - o.mean(axis=1, keepdims=True)
        if rms: o = np.tanh(o * rms / np.sqrt((o ** 2).mean()) * 1.0)
        return o * min(1, peak / np.abs(o).max()) if rms else o * peak / np.abs(o).max()


def write(name, x, kbps):
    p = os.path.join(OUT, name + ".mp3"); os.makedirs(os.path.dirname(p), exist_ok=True)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", "-b:a", f"{kbps}k", p],
                   input=x.T.astype("<f4").tobytes(), check=True)
    print(f"{name:14s} {x.shape[1] / SR:7.3f} s  peak {np.abs(x).max():.2f}  rms {20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9):6.1f} dB  {os.path.getsize(p) // 1024} KB")


# ---------------------------------------------------------------- the tune: (beat, note, beats)
TUNE = [(0, "A4", 1.5), (1.5, "C5", .5), (2, "D5", 2), (4, "F5", 1.5), (5.5, "D5", .5), (6, "C5", 1), (7, "A4", 1),
        (8, "D5", 3), (11, "C5", .5), (11.5, "A4", .5), (12, "G4", 1.5), (13.5, "A4", .5), (14, "F4", 1.8),
        (16, "A4", 1.5), (17.5, "C5", .5), (18, "D5", 1), (19, "F5", 1), (20, "G5", 2.5), (22.5, "F5", .5), (23, "D5", 1),
        (24, "C5", 1), (25, "D5", .5), (25.5, "C5", .5), (26, "G4", 1), (27, "A4", 1), (28, "G4", 3),
        (32, "A5", 2), (34, "G5", .5), (34.5, "F5", .5), (35, "D5", 1), (36, "F5", 1.5), (37.5, "G5", .5), (38, "A5", 1.8),
        (40, "C6", 1.5), (41.5, "A5", .5), (42, "G5", 2), (44, "F5", 1), (45, "G5", .5), (45.5, "F5", .5), (46, "D5", 1.8),
        (48, "C5", 1), (49, "D5", 1), (50, "F5", 1), (51, "D5", 1), (52, "C5", 1), (53, "A4", .5), (53.5, "G4", .5), (54, "A4", 1.8),
        (56, "D5", 4.5)]
# two bars each: strings, and the guzheng's broken chord (low to high)
CHORDS = [("D3 A3 F4", "D3 A3 D4 F4 A4 D5"), ("Bb2 F3 D4", "Bb2 F3 D4 F4 A4 D5"), ("F3 C4 A4", "F3 C4 F4 A4 C5 F5"), ("C3 G3 E4", "C3 G3 C4 D4 G4 C5"),
          ("D3 A3 F4", "D3 A3 D4 F4 A4 D5"), ("G3 D4 Bb4", "G2 D3 G3 D4 G4 C5"), ("A2 E3 C4", "A2 A3 C4 D4 A4 C5"), ("D3 A3 F4", "D3 A3 D4 F4 A4 D5")]
PENTA = [n + str(o) for o in (3, 4, 5, 6) for n in "CDFGA"]


def song(name, bpm, lively):
    b = 60 / bpm; m = Mix(64 * b, True)
    for i, (pad, arp) in enumerate(CHORDS):
        at, fs = i * 8 * b, [hz(x) for x in arp.split()]
        m.add(strings([hz(x) for x in pad.split()], 8 * b), at, .30 if not lively else .24, 0, .5)
        if lively:
            for s in range(32):  # running sixteenths, accents off the beat
                k = (0, 2, 4, 3, 5, 3, 4, 2)[s % 8]; acc = 1 if s % 8 in (0, 3, 6) else .6
                m.add(zheng(fs[k], 1.1, 1.05), at + s * b / 4 + rng.normal(0, .003), .17 * acc, -.35, .2)
            for s in (0, 1.5, 2, 3.5, 4, 5.5, 6, 7):  # bass
                m.add(zheng(hz(arp.split()[0]) / (1 if hz(arp.split()[0]) < 100 else 2), .8, .6), at + s * b, .5, 0, .08)
        else:
            for s in range(16):
                if s in (7, 15) and i % 2: continue  # room to breathe
                k = (0, 2, 3, 4, 5, 4, 3, 2, 1, 2, 3, 5, 4, 3, 2, 3)[s]
                m.add(zheng(fs[k], 2.8, .9), at + s * b / 2 + rng.normal(0, .008), (.30 if s % 8 == 0 else .19) * rng.uniform(.85, 1.1), -.3 + .08 * k, .35)
    last = None
    for at, note, d in TUNE:
        f = hz(note); slide = hz(last) if last and d >= 1 and rng.random() < .45 else None
        if lively:
            m.add(erhu(f, d * b * .96, slide), at * b, .26, .18, .35)
            m.add(zheng(f * 2 if f < 600 else f, 1.0), at * b, .20, .4, .3)
        elif at < 32 or at >= 48: m.add(flute(f, d * b * .96, slide), at * b, .27, .2, .55)
        else:  # the middle: the guzheng answers, the flute floats above it
            m.add(zheng(f, 2.6, 1.15, .0 if d < 1.5 else .0), at * b, .42, .1, .4); m.add(flute(f, d * b * .96, slide), at * b, .15, .3, .7)
        last = note
    for j in range(12):  # the sweep over the strings that leads back to the start
        m.add(zheng(hz(PENTA[6 + j]), 2, 1.1), (61.6 + j * .17) * b, .10 + .012 * j, -.5 + j * .09, .5)
    if lively:
        for bar in range(16):
            o = bar * 4 * b
            for s, v in ((0, 1), (1.5, .55), (2.5, .8), (3, .5)): m.add(drum(56, 1.0), o + s * b, .62 * v, 0, .18)
            for s in (1, 3): m.add(drum(140, .4, 1.1), o + s * b, .26, .25, .25)
            for s in range(8): m.add(wood(1250 if s % 2 else 950), o + s * b / 2, .05 + .04 * (s % 2), .5, .2)
            if bar % 4 == 3: [m.add(drum(90 + 8 * s, .5), o + (3 + s / 4) * b, .3 + .07 * s, -.3 + .2 * s, .2) for s in range(4)]
        for bar in (0, 8): m.add(gong(98, 5), bar * 4 * b, .22, 0, .4)
    else:
        for bar in range(16): m.add(drum(52, 1.6, .15), bar * 4 * b, .34, 0, .5); bar % 2 and m.add(drum(58, 1.2, .1), (bar * 4 + 3.5) * b, .16, 0, .5)
        m.add(gong(73.4, 8), 0, .17, -.1, .6); m.add(gong(98, 6), 32 * b, .10, .2, .6)
        for at, n in ((7, "D6"), (15, "A5"), (30, "C6"), (31, "D6"), (47, "A5"), (60, "D6")): m.add(bell(hz(n)), at * b, .05, .6, .8)
    x = m.out(2.8 if not lively else 1.8, rms=.13 if not lively else .16)
    write(name, np.concatenate([x[:, -int(LAP / 2 * SR):], x, x[:, :int(LAP / 2 * SR)]], axis=1), 128)
    print(f"  loop length for game.js: {m.n / SR:.5f}")


# ---------------------------------------------------------------- the festival: 32 bars, A (the tune) B (calm) A2 (everybody) C (drums call, strings answer)
def cymbal(sec=.5, lo=3200):
    t = axis(sec); o = band(rng.standard_normal(len(t)), lo, 12000); o += .35 * sum(np.sin(2 * np.pi * f * t + i) for i, f in enumerate((3127, 4211, 5386, 6733, 8219)))
    return o * np.exp(-t * 7 / sec) * np.minimum(t / .001, 1) * np.minimum((sec - t) / .03, 1)


def luo(sec=.9):  # the small opera gong: its tone bends up
    t = axis(sec); f = 560 * (1 + .16 * (1 - np.exp(-t * 9))); p = 2 * np.pi * np.cumsum(f) / SR
    return (np.sin(p) + .5 * np.sin(1.51 * p) + .3 * np.sin(2.43 * p) + .15 * np.sin(3.9 * p)) * np.exp(-t * 5) * np.minimum(t / .002, 1) * np.minimum((sec - t) / .05, 1)


A = [(0, "D5", .5), (.5, "F5", .5), (1, "G5", .5), (1.5, "A5", 1), (2.5, "G5", .5), (3, "F5", .5), (3.5, "G5", .5), (4, "A5", 1.5), (5.5, "C6", .5), (6, "A5", 1), (7, "G5", 1),
     (8, "F5", .5), (8.5, "G5", .5), (9, "A5", .5), (9.5, "C6", 1), (10.5, "A5", .5), (11, "G5", .5), (11.5, "F5", .5), (12, "G5", 2.5), (14.5, "F5", .5), (15, "D5", .5), (15.5, "C5", .5),
     (16, "D5", .5), (16.5, "F5", .5), (17, "G5", .5), (17.5, "A5", 1), (18.5, "C6", .5), (19, "D6", 1), (20, "C6", 1), (21, "A5", .5), (21.5, "G5", .5), (22, "A5", 1.5), (23.5, "G5", .5),
     (24, "F5", .5), (24.5, "G5", .5), (25, "A5", .5), (25.5, "G5", .5), (26, "F5", .5), (26.5, "D5", .5), (27, "C5", 1), (28, "D5", 3.2)]
B = [(0, "A5", 3), (3, "C6", 1), (4, "G5", 3), (7, "A5", 1), (8, "F5", 1.5), (9.5, "G5", .5), (10, "A5", 1), (11, "C6", 1), (12, "D6", 3.5), (16, "D6", 1.5), (17.5, "C6", .5), (18, "A5", 2), (20, "C6", 1.5), (21.5, "A5", .5), (22, "G5", 2),
     (24, "A5", 1), (25, "G5", 1), (26, "F5", 1), (27, "D5", 1), (28, "C5", 1.5), (29.5, "D5", .5), (30, "G5", 1.5)]
CALL = [(4, "A5 G5 F5 D5 F5 G5 A5 C6"), (12, "D6 C6 A5 G5 A5 G5 F5 D5"), (20, "F5 G5 A5 C6 D6 C6 A5 G5")]  # eighths, the answer of the strings
CH = {"Dm": ("D3", "D4 F4 A4 D5"), "Bb": ("Bb2", "D4 F4 Bb4 D5"), "F": ("F2", "C4 F4 A4 C5"), "C": ("C3", "C4 G4 C5 D5"), "Gm": ("G2", "D4 G4 Bb4 D5"), "Am": ("A2", "C4 E4 A4 C5")}
PLAN = "Dm Bb F C Dm Bb C Dm  F C Dm Bb Gm F C C  Dm Bb F C Dm Bb C Dm  Dm Dm Bb Bb F F C Am".split()


def festival(name, bpm=126):
    b = 60 / bpm; m = Mix(128 * b, True); low = lambda n: hz(n) if hz(n) < 130 else hz(n) / 2
    for bar, c in enumerate(PLAN):
        o, part, fs = bar * 4 * b, bar // 8, [hz(x) for x in CH[c][1].split()]; bass = low(CH[c][0])
        if part in (0, 2):  # running pipa, a bar up and a bar down, accents off the beat
            for s in range(16): k = (0, 1, 2, 3, 2, 1, 2, 3, 1, 2, 3, 2, 1, 2, 3, 2)[s]; m.add(zheng(fs[k], .7, 1.2), o + s * b / 4 + rng.normal(0, .002), .15 * (1.25 if s % 8 in (0, 3, 6) else .7), -.4, .15)
        if part == 1:  # calm: long chords and slow broken strings
            m.add(strings([bass * 2] + fs[:3], 4 * b), o, .34, 0, .5); [m.add(zheng(fs[(0, 1, 2, 3, 2, 3, 1, 2)[s]] , 2.2, .95), o + s * b / 2, .2, -.35 + .08 * s, .4) for s in range(8)]
        else: m.add(strings([bass * 2, fs[1], fs[2]], 4 * b), o, .15, 0, .4)
        for s, v in (((0, 1), (2, .8), (3.5, .6)) if part == 1 else ((0, 1), (.75, .6), (1.5, .8), (2, .9), (2.75, .6), (3.5, .7))): m.add(zheng(bass, .8, .6), o + s * b, .34 * v, 0, .06)
        # drums: bar drum on the heavy beats, a smaller one between, wood and cymbals on top
        if part == 1:
            m.add(drum(54, 1.3, .2), o, .38, 0, .35); m.add(drum(62, 1, .3), o + 2.5 * b, .26, .1, .3); [m.add(wood(1250 if s % 2 else 950), o + (s + .5) * b, .05, .5, .25) for s in range(4)]
        elif part == 3 and bar % 2 == 0 and bar < 30:  # the drums call
            for s, f, v in ((0, 54, 1), (.5, 54, .6), (.75, 54, .6), (1, 78, .9), (1.5, 78, .6), (2, 54, 1), (2.25, 66, .5), (2.5, 78, .7), (2.75, 92, .7), (3, 54, 1), (3.5, 54, .9)): m.add(drum(f, .8, .8), o + s * b, .5 * v, (f - 66) / 60, .22)
            m.add(luo(), o, .16, .35, .35); m.add(luo(.5), o + 3 * b, .12, .35, .3)
        else:
            for s, v in ((0, 1), (.75, .45), (1.5, .6), (2, .85), (2.75, .5)): m.add(drum(58, .8), o + s * b, .42 * v, 0, .16)
            for s in (1, 3): m.add(drum(150, .35, 1.2), o + s * b, .27, .25, .2); m.add(cymbal(.28), o + s * b, .10, -.25, .25)
            for s in range(16): m.add(wood(1350 if s % 4 == 2 else 1000, .1), o + s * b / 4, .022 + .035 * (s % 4 == 2), .5, .15)
            if bar % 4 == 3: [m.add(drum(84 + 9 * s, .5), o + (3 + s / 4) * b, .3 + .08 * s, -.3 + .2 * s, .2) for s in range(4)]
        if bar in (0, 16): m.add(gong(98, 5), o, .22, 0, .4); m.add(cymbal(1.6, 2500), o, .20, .2, .4)
        if bar in (4, 20, 24): m.add(cymbal(1.1, 2600), o, .13, -.2, .35)
    last = None
    for start, tune in ((0, A), (32, B), (64, A)):
        for at, n, d in tune:
            f, t = hz(n), (start + at) * b; slide = hz(last) if last and d >= 1 and rng.random() < .5 else None; last = n
            if start == 0: m.add(flute(f, d * b * .92, slide), t, .25, .18, .35); m.add(zheng(f, 1.0, 1.15), t, .28, -.1, .25)
            elif start == 32: m.add(erhu(f / 2 if at < 16 else f, d * b * .97, slide / (2 if at < 16 else 1) if slide else None), t, .30, .12, .45); at >= 16 and m.add(flute(f, d * b * .95), t, .11, .35, .5)
            else: m.add(erhu(f, d * b * .94, slide), t, .22, .25, .3); m.add(flute(f * 2, d * b * .9), t, .10, -.3, .35); m.add(zheng(f, 1.0, 1.2), t, .30, -.05, .25); m.add(zheng(f * 2, .8, 1.1), t, .12, .4, .3)
    for at, notes in CALL:
        for i, n in enumerate(notes.split()):  # two strings strokes for every note, the way a pipa trembles
            for r in (0, .25): m.add(zheng(hz(n), .9, 1.25), (96 + at + i / 2 + r) * b, .34 if not r else .2, -.1 + .05 * i, .25)
            m.add(erhu(hz(n), .42 * b), (96 + at + i / 2) * b, .15, .3, .3)
    for i in range(16): m.add(drum(60 + 4 * i, .5, .8), (124 + i / 4) * b, .2 + .03 * i, -.4 + .05 * i, .2)  # the roll and the sweep that lead back to the start
    for j in range(14): m.add(zheng(hz(PENTA[5 + j]), 1.6, 1.15), (125.2 + j * .2) * b, .13 + .014 * j, -.5 + j * .08, .45)
    x = m.out(1.7, rms=.155); write(name, np.concatenate([x[:, -int(LAP / 2 * SR):], x, x[:, :int(LAP / 2 * SR)]], axis=1), 128); print(f"  loop length for game.js: {m.n / SR:.5f}")


ONLY = sys.argv[1:]  # e.g. `make_audio.py tier coin` writes only these
def sfx(name, sec, parts, room=1.2):
    if ONLY and name not in ONLY: return
    m = Mix(sec, False)
    for x, at, vol, pan, wet in parts: m.add(x, at, vol, pan, wet)
    x = m.out(room); x[:, -int(.04 * SR):] *= np.linspace(1, 0, int(.04 * SR)); write("sfx/" + name, x * .9, 96)


def run(notes, gap, vol=.5, up=0.0, sec=1.6): return [(zheng(hz(n), sec, 1.1), i * gap, vol + up * i, -.4 + .8 * i / max(1, len(notes) - 1), .35) for i, n in enumerate(notes)]


def whoosh(sec, lo, hi):
    t = axis(sec); x = rng.standard_normal(len(t)); k = (t / sec)[None]; a, c = band(x, lo * .6, lo * 1.6), band(x, hi * .6, hi * 1.5)
    return ((1 - k[0]) * a / np.abs(a).max() + k[0] * c / np.abs(c).max()) * np.sin(np.pi * t / sec) ** 1.5


if __name__ == "__main__":
    if not ONLY or "music-base" in ONLY: song("music-base", 72, False)
    if not ONLY or "music-bonus" in ONLY: festival("music-bonus")
    sfx("click", .18, [(wood(1500), 0, 1, 0, .1)], .3)
    sfx("spin", .5, [(whoosh(.42, 500, 2200), 0, .8, 0, .15), (wood(700), 0, .35, 0, .2)], .5)
    sfx("stop", .22, [(wood(520), 0, 1, 0, .12), (drum(120, .2, .8), 0, .6, 0, .05)], .3)
    sfx("win", 1.3, run("D5 F5 A5 D6".split(), .075, .5, .05))
    sfx("winbig", 2.4, run("A4 C5 D5 F5 G5 A5 C6 D6".split(), .06, .4, .05) + [(gong(130, 2.3), .1, .5, 0, .4), (drum(60), 0, .7, 0, .2)])
    sfx("lotus", 1.4, [(bell(hz("A5")), 0, .5, -.2, .5), (bell(hz("D6")), .09, .5, .2, .5), (zheng(hz("D5"), 1.3, 1.1, 2), 0, .45, 0, .4)])
    sfx("bonus", 1.9, [(gong(147, 1.8), 0, .8, 0, .4), (bell(hz("D6")), 0, .3, .3, .5), (drum(70), 0, .6, 0, .2)])
    sfx("tease", 2.4, [(drum(64 + i, .5, .5), .02 + 2.2 * (1 - (1 - i / 26) ** .75), .16 + .03 * i, 0, .15) for i in range(26)])
    sfx("lian", 2.4, [(whoosh(.7, 400, 3800), 0, .6, 0, .3), (gong(98, 2.3), .5, .9, 0, .4), (drum(52, 1.2, .8), .5, 1, 0, .2)] + [(a, b + .45, c, d, e) for a, b, c, d, e in run("D5 F5 G5 A5 C6 D6 F6".split(), .045, .35)])
    sfx("start", 3.4, [(gong(73.4, 3.3), 0, 1, 0, .5), (drum(50, 1.4, .8), 0, 1, 0, .25), (drum(50, 1.4, .8), .5, .8, 0, .25)] + [(a, b + .9, c, d, e) for a, b, c, d, e in run("D4 F4 G4 A4 C5 D5 F5 G5 A5 D6".split(), .07, .3, .03)])
    sfx("count", .5, [(wood(1100 + 150 * (i % 2), .1), i * .0625, .5, -.2 + .4 * (i % 2), .05) for i in range(8)], .2)
    sfx("tier", 2.4, [(drum(54, 1.2, .8), .16, 1, 0, .2), (gong(110, 2.1), .16, .55, 0, .4), (whoosh(.3, 500, 3200), 0, .35, 0, .2)] + [(bell(hz(n), 1.5), .2 + .055 * i, .26, -.5 + .2 * i, .5) for i, n in enumerate("D5 F5 A5 D6 F6 A6".split())])
    sfx("coin", .5, [(bell(2350, .45), 0, .6, -.1, .15), (bell(3520, .35), .03, .35, .1, .15)], .4)
    # the parts of the lotus window, one sound for each kind; the game plays them higher from part to part
    sfx("petal", 1.1, [(whoosh(.32, 500, 2400), 0, .5, 0, .2), (zheng(hz("D4"), 1.0, 1.0), .05, .8, 0, .35), (drum(110, .3, .6), .05, .5, 0, .1)], .9)
    sfx("glass", .9, [(bell(hz("D5"), .8), 0, .7, 0, .45), (bell(hz("A5"), .6), .02, .25, .2, .45)], .9)
    sfx("leaf", .5, [(whoosh(.26, 1400, 5200), 0, .8, 0, .25), (wood(980, .1), .09, .5, 0, .15)], .5)
    sfx("plate", 1.2, [(zheng(hz("D5"), 1.1, 1.2), 0, .8, 0, .4), (bell(hz("D6"), .8), 0, .25, 0, .4), (wood(620, .12), 0, .5, 0, .1)], .9)
    sfx("gust", 2.8, [(whoosh(2.3, 260, 1500), 0, 1, 0, .3), (whoosh(1.5, 900, 4200), .25, .45, -.3, .3), (whoosh(1.3, 1600, 6000), .7, .3, .35, .3)] + [(a, b + .55, c, d, e) for a, b, c, d, e in run("A4 C5 D5 F5 G5 A5 C6 D6 F6".split(), .07, .16, .015)])
    sfx("gem", .5, [(bell(1175, .45), 0, .6, 0, .3), (bell(3520, .3), 0, .2, 0, .3)], .6)
