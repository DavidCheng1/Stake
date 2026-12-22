r"""Spring Loaded sounds and music from ElevenLabs: generate takes and finish them into the game.

    math-sdk\env\Scripts\python.exe springloaded\audio.py sfx [name ...] [--yes]     sound effects
    math-sdk\env\Scripts\python.exe springloaded\audio.py music [name ...] [--yes]   songs (seamless loops)
    math-sdk\env\Scripts\python.exe springloaded\audio.py apply <name> <take>        use another take of a sound

The spec is springloaded/audio.json. Each request's raw take is kept in audio-src/springloaded/takes/<name>-NN.mp3
(with its prompt in takes.json); the newest take is finished into the game at once:
  sounds  -> springloaded-web/assets/sfx/<name>.mp3: leading silence cut, a short fade-out, peaks at -1 dBFS;
  songs   -> springloaded-web/assets/music-<name>.mp3: the last 3 s crossfaded into the start (equal power), so it loops
             without a seam, at -1 dBFS.
Without --yes it prints what it would request and the credits left. Uses tools/elevenlabs_sfx.py's helpers (API key from
ELEVENLABS_API_KEY) and math-sdk's environment (numpy, miniaudio, lameenc)."""
import datetime
import json
import os
import sys

import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
from elevenlabs_sfx import API, SR, api_key, credits_left, decode, request, write_mp3  # noqa: E402
import urllib.request  # noqa: E402

SPEC = os.path.join(ROOT, "springloaded", "audio.json")
TAKES = os.path.join(ROOT, "audio-src", "springloaded", "takes")
WEB = os.path.join(ROOT, "springloaded-web", "assets")


def spec():
    with open(SPEC, encoding="utf-8") as f:
        return json.load(f)


def log():
    p = os.path.join(TAKES, "takes.json")
    try:
        with open(p, encoding="utf-8") as f:
            return json.load(f)
    except FileNotFoundError:
        return {}


def save_log(data):
    with open(os.path.join(TAKES, "takes.json"), "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2)


def next_take(name):
    n = 1
    while os.path.exists(os.path.join(TAKES, f"{name}-{n:02d}.mp3")):
        n += 1
    return n


def finish_sfx(src, dst):
    a = decode(src)
    m = np.abs(a).max(0)
    start = int(np.argmax(m > 0.004))  # cut the silence before the sound
    a = a[:, max(0, start - int(SR * .003)):]
    fade = min(int(SR * .08), a.shape[1] // 4)
    a[:, -fade:] *= np.linspace(1, 0, fade)
    a *= 10 ** (-1 / 20) / max(1e-6, np.abs(a).max())
    write_mp3(a, dst)


def finish_loop(src, dst, xf=3.0):
    a = decode(src)
    n = int(SR * xf)
    head, tail = a[:, :n], a[:, -n:]
    t = np.linspace(0, np.pi / 2, n)
    a = np.concatenate([tail * np.cos(t) + head * np.sin(t), a[:, n:-n]], axis=1)  # the end flows into the start
    a *= 10 ** (-1 / 20) / max(1e-6, np.abs(a).max())
    write_mp3(a, dst)


def generate(kind, names, yes):
    s = spec()
    d = s["defaults"]
    items = [x for x in (s["sounds"] if kind == "sfx" else s["music"]) if not names or x["name"] in names]
    secs = sum(x.get("duration_s", x.get("length_ms", 0) / 1000) for x in items)
    print(f"{len(items)} {kind} request(s), {secs:.0f} s of audio; credits left: {credits_left()}")
    if not yes:
        print("run again with --yes to generate")
        return
    os.makedirs(TAKES, exist_ok=True)
    os.makedirs(os.path.join(WEB, "sfx"), exist_ok=True)
    lg = log()
    for x in items:
        n = next_take(x["name"])
        raw = os.path.join(TAKES, f"{x['name']}-{n:02d}.mp3")
        if kind == "sfx":
            body = {"text": f"{x['prompt']}. {d['style']}", "duration_seconds": x["duration_s"],
                    "prompt_influence": x.get("prompt_influence", d["prompt_influence"]), "model_id": d["model_id"]}
            audio = request("/sound-generation", body, "?output_format=" + d["output_format"])
        else:
            body = {"prompt": x["prompt"], "music_length_ms": x["length_ms"], "model_id": "music_v2_5", "force_instrumental": True}
            req = urllib.request.Request(API + "/music?output_format=" + d["output_format"], data=json.dumps(body).encode(),
                                         method="POST", headers={"xi-api-key": api_key(), "Content-Type": "application/json"})
            with urllib.request.urlopen(req, timeout=900) as r:  # a song takes minutes
                audio = r.read()
        with open(raw, "wb") as f:
            f.write(audio)
        lg.setdefault(x["name"], []).append({"take": n, "prompt": body.get("text") or body.get("prompt"),
                                             "date": datetime.datetime.now().isoformat(timespec="seconds")})
        dst = os.path.join(WEB, "sfx", x["name"] + ".mp3") if kind == "sfx" else os.path.join(WEB, f"music-{x['name']}.mp3")
        (finish_sfx if kind == "sfx" else finish_loop)(raw, dst)
        print(f"{x['name']}: take {n:02d} -> {os.path.relpath(dst, ROOT)}")
    save_log(lg)
    print("credits left:", credits_left())


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if not args:
        sys.exit(__doc__)
    if args[0] in ("sfx", "music"):
        generate(args[0], args[1:], "--yes" in sys.argv)
    elif args[0] == "apply" and len(args) == 3:
        name, take = args[1], int(args[2])
        raw = os.path.join(TAKES, f"{name}-{take:02d}.mp3")
        music = name in [m["name"] for m in spec()["music"]]
        dst = os.path.join(WEB, f"music-{name}.mp3") if music else os.path.join(WEB, "sfx", name + ".mp3")
        (finish_loop if music else finish_sfx)(raw, dst)
        print(f"{name}: take {take:02d} -> {os.path.relpath(dst, ROOT)}")
    else:
        sys.exit(__doc__)
