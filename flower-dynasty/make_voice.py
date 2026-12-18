"""Lian's voice from ElevenLabs. Costs credits: only run `generate` with the user's OK.
    python flower-dynasty/make_voice.py generate tts|sfx [name ...] [--takes 3]   raw takes into flower-dynasty/voice/ (needs ELEVENLABS_API_KEY, prints the credits used)
    python flower-dynasty/make_voice.py judge                                     measures every take: length, pitch, bursts, noise. Numbers say nothing about character: let ear.py listen
    python flower-dynasty/make_voice.py build                                     every take: cut, soft fade, same loudness, a small hall -> voice/done/ (listen at /prompts/voice.html); the PICKs also -> assets/sfx/
Needs numpy and ffmpeg."""
import json, os, subprocess, sys, urllib.error, urllib.request
from pathlib import Path
import numpy as np

HERE = Path(__file__).resolve().parent; RAW = HERE / "voice"; OUT = HERE.parent / "flower-dynasty-web" / "assets" / "sfx"; SR = 44100
VOICE = "pFZP5JQG7iQjIQuC4Bku"  # Lily, one of ElevenLabs' standard voices: a warm, velvety grown woman
WHO = "A mature, elegant woman in her early forties with a deep, husky, velvety contralto voice, "
END = " Slow and relaxed, warm, teasing, completely sure of herself, never girlish, never shrill. Breathy and intimate, very close to the microphone, clear dry studio voice recording, one single voice, no music, no background noise, no echo."
SOUNDS = {  # tts: text with stage directions for Eleven v3 (the key needs the right text_to_speech); sfx: prompt and seconds for Sound Effects
    # Round 1 had "closed lips": a dull hum that disappears under the music and on phones. Round 2 was clear but young and high. Round 3: the deep, mature voice the user asked for
    "laugh1": dict(tts="[low, sultry chuckle] Mmh, heh heh... heh.", sfx=(WHO + "gives a low throaty chuckle with slightly open lips, \"heh, heh, heh\", three slow falling syllables." + END, 1.6)),
    "laugh2": dict(tts="[low and teasing] Mmm... [soft low laugh]", sfx=(WHO + "breathes a low, pleased \"mmm\" that melts into a soft, deep, smoky little laugh, \"ha-ha\"." + END, 1.7)),
    "hello": dict(tts="[low, warm, teasing] Oh? Hello, dear.", sfx=(WHO + "says a low, slow, amused \"Oh?\" with a smile, as if someone interesting had just walked in." + END, 1.1)),
}
PICK = {"lian-hello": "hello-r3-4"}  # sound of the game (VOICE in game.js): take. The laughs are out of the game, the user found them corny. Chosen blind by ear with ear.py (GPT-6.3 Astra hears audio): best for the role, and one and the same voice. Scores: voice/jury.json


def api(path, body=None):
    r = urllib.request.Request("https://api.elevenlabs.io/v1" + path, None if body is None else json.dumps(body).encode(), {"xi-api-key": os.environ["ELEVENLABS_API_KEY"], "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(r, timeout=120) as a: return a.read()
    except urllib.error.HTTPError as e: sys.exit(f"ElevenLabs said no: {e.code} {e.read()[:300].decode(errors='replace')}")


def used(): return json.loads(api("/user/subscription"))["character_count"]


def generate(kind, names, takes):
    RAW.mkdir(exist_ok=True); before = used()
    for n in names or SOUNDS:
        have = len(list(RAW.glob(f"{n}-{kind}-*.mp3")))
        for i in range(have + 1, have + takes + 1):
            if kind == "tts": data = api(f"/text-to-speech/{VOICE}?output_format=mp3_44100_128", dict(text=SOUNDS[n]["tts"], model_id="eleven_v3", voice_settings=dict(stability=.5 if i % 2 else 0.0), seed=1000 + i))
            else: data = api("/sound-generation?output_format=mp3_44100_128", dict(text=SOUNDS[n]["sfx"][0], duration_seconds=SOUNDS[n]["sfx"][1], prompt_influence=.6))
            (RAW / f"{n}-{kind}-{i}.mp3").write_bytes(data); print(f"{n}-{kind}-{i}.mp3", len(data) // 1024, "KB")
    print("credits used:", used() - before)


def load(p): return np.frombuffer(subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(p), "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"], capture_output=True, check=True).stdout, "<f4").astype(float)


def envelope(x, ms=12): k = int(SR * ms / 1000); return np.sqrt(np.convolve(x ** 2, np.ones(k) / k, "same"))


def bounds(x): e = envelope(x); on = np.flatnonzero(e > e.max() * .04); return max(0, on[0] / SR - .02), min(len(x) / SR, on[-1] / SR + .06)


def pitch(x):  # (middle, lowest, highest) voice pitch in Hz and the share of the sound that has a clear tone
    f, e, w = [], envelope(x), int(.046 * SR)
    for a in range(0, len(x) - w, w // 3):
        if e[a + w // 2] < e.max() * .12: continue
        s = x[a:a + w] * np.hanning(w); c = np.fft.irfft(np.abs(np.fft.rfft(s, 4 * w)) ** 2)[:w]; lo, hi = SR // 700, SR // 90; k = lo + int(np.argmax(c[lo:hi])); f.append(SR / k if c[k] > .45 * c[0] else 0)
    f = np.array(f or [0]); v = f[f > 0]; return (*np.percentile(v, [50, 10, 90]).round(), round(len(v) / len(f), 2)) if len(v) else (0, 0, 0, 0)


def judge():
    for p in sorted(RAW.glob("*.mp3")):
        x = load(p); a, b = bounds(x); s = x[int(a * SR):int(b * SR)]; e = envelope(s, 30); on = e > e.max() * .3; bursts = int((np.diff(on.astype(int)) == 1).sum() + on[0]); F = np.abs(np.fft.rfft(s)) ** 2; hz = np.fft.rfftfreq(len(s), 1 / SR)
        m, lo, hi, tone = pitch(s); print(f"{p.stem:14s} {len(x) / SR:5.2f} s, sound {a:.2f}-{b:.2f} = {b - a:4.2f} s | pitch {m:4.0f} ({lo:.0f}-{hi:.0f}) Hz, tone {tone:.0%} | bursts {bursts} | above 5 kHz {F[hz > 5000].sum() / F.sum():.1%} below 120 Hz {F[hz < 120].sum() / F.sum():.1%} | peak {np.abs(x).max():.2f}")


def finish(x):
    """One take as it sounds in the game: no silence, no rumble, soft ends, the same loudness for all, and a little of the hall around the reels."""
    a, b = bounds(x); x = np.concatenate([x[int(a * SR):int(b * SR)], np.zeros(int(.5 * SR))]); F = np.fft.rfft(x); hz = np.fft.rfftfreq(len(x), 1 / SR); x = np.fft.irfft(F / np.sqrt(1 + (90 / np.maximum(hz, 1)) ** 6), len(x))
    n = int((b - a) * SR); i, o = int(.008 * SR), int(.07 * SR); x[:i] *= np.linspace(0, 1, i); x[n - o:n] *= np.linspace(1, 0, o) ** 1.5; x[n:] = 0
    rng = np.random.default_rng(5); t = np.arange(int(.5 * SR)) / SR; y = []
    for _ in range(2):
        h = rng.standard_normal(len(t)) * np.exp(-t * 11) * (t > .012); H = np.fft.rfft(h, 2 * len(x)); f = np.fft.rfftfreq(2 * len(x), 1 / SR); h = np.fft.irfft(np.fft.rfft(x, 2 * len(x)) * H * np.exp(-f / 3800) * (f > 220), 2 * len(x))[:len(x)]; y.append(x + h * .2 * np.sqrt((x ** 2).mean() / ((h ** 2).mean() + 1e-12)))
    y = np.array(y); e = envelope(y.mean(0), 50); y *= 10 ** (-17 / 20) / np.sqrt((e[e > e.max() * .25] ** 2).mean()); y *= min(1, .89 / np.abs(y).max()); o = int(.12 * SR); y[:, -o:] *= np.linspace(1, 0, o); return y


def build():
    (RAW / "done").mkdir(exist_ok=True)
    for p in sorted(RAW.glob("*.mp3")):
        if p.stem not in json.loads((RAW / "jury.json").read_text(encoding="utf-8")): continue
        y = finish(load(p)); to = [RAW / "done" / p.name] + [OUT / f"{g}.mp3" for g, t in PICK.items() if t == p.stem]
        for f in to: subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", "-b:a", "96k", str(f)], input=y.T.astype("<f4").tobytes(), check=True)
        print(f"{p.stem:14s} {y.shape[1] / SR:.2f} s  peak {np.abs(y).max():.2f}", *[f.name for f in to[1:]])
    (RAW / "takes.json").write_text(json.dumps(dict(takes=sorted(json.loads((RAW / "jury.json").read_text(encoding="utf-8")).items(), key=lambda x: -x[1]["score"]), pick=PICK)), encoding="utf-8")


if __name__ == "__main__":
    a = sys.argv[1:]; takes = int(a[a.index("--takes") + 1]) if "--takes" in a else 3; a = a[:a.index("--takes")] if "--takes" in a else a
    if a[:1] == ["generate"]: generate(a[1], a[2:], takes)
    elif a[:1] == ["judge"]: judge()
    elif a[:1] == ["build"]: build()
    else: print(__doc__)
