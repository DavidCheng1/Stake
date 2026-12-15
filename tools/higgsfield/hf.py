"""Pictures and videos from the Higgsfield API (Seedance, Kling, Soul, Wan, Hailuo, Flux ... one REST interface).

    py = math-sdk\\env\\Scripts\\python.exe
    py tools\\higgsfield\\hf.py models [--kind image|video] [--paths]
    py tools\\higgsfield\\hf.py run <name> <model> "<prompt>" [--start a.png] [--end b.png] [--ref x.webp ...]
           [--video v.mp4 ...] [--audio a.wav ...] [--source v.mp4] [--aspect 9:16] [--resolution 720p]
           [--duration 5] [--opt name=value ...] [--body key=value ...] [--n 1] [--matte "#ff00ff"]
           [--webhook https://...] [--timeout 30] [--again] [--yes]
    py tools\\higgsfield\\hf.py fetch <name>          wait for a name's unfinished runs and download what is done
    py tools\\higgsfield\\hf.py status <request_id>
    py tools\\higgsfield\\hf.py cancel <request_id>   only while the request is still queued
    py tools\\higgsfield\\hf.py upload <file> [--matte "#ff00ff"]

run       <model> is a catalog id (`models` lists all of them) or any API model path, e.g. bytedance/seedance-2.0/fast/
          text-to-video. A catalog model picks its path from what it is given: a prompt alone is text-to-video (or
          text-to-image), --start makes it image-to-video, --ref makes Seedance reference-to-video. Settings are
          checked against the catalog (--opt lists them when one is wrong). --body sets raw body fields that the
          catalog does not know; key=@file uploads a file and puts its URL there, key+=@file appends it to a list.
          Without --yes it only prints the requests it would send: a run spends Higgsfield credits.
          The request ids go into hf-out/<name>/runs.json at once, so `fetch` picks a run up again after a timeout or
          a closed window; finished files are downloaded as hf-out/<name>/take-01.mp4 (or .png ...). A run that is the
          same as an earlier one still pending or completed is refused unless --again (no accidental double spend).
          Ctrl+C cancels the runs still queued; a run already in progress cannot be cancelled and is charged.
--matte   flattens transparent pictures (our game art) onto a colour before upload; video models paint transparent
          areas unpredictably. Use a key colour (#ff00ff, #00ff00) to cut the result again with tools/video/alpha.py.

Key: the API key copied from https://open.higgsfield.ai/api-keys, complete and as-is, in the HF_API_KEY environment
variable (on Windows also read from the user variables without a restart). It is sent only to api.higgsfield.ai as
`Authorization: Key <key>`, never printed, logged or written to a file. Signed upload URLs are not printed either.

Standard library and pillow only (math-sdk's environment).
"""

import argparse
import datetime
import hashlib
import io
import json
import os
import random
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import catalog  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "hf-out")
API = os.environ.get("HF_API_BASE_URL", "https://api.higgsfield.ai").rstrip("/")
if not (API.startswith("https://") or API.startswith("http://127.0.0.1")):
    sys.exit("HF_API_BASE_URL must be https (or a local test server)")
TERMINAL = {"completed", "failed", "nsfw", "canceled"}
UPLOAD_TYPES = {".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp",
                ".gif": "image/gif", ".wav": "audio/wav", ".mp4": "video/mp4"}


class ApiError(RuntimeError):
    def __init__(self, status, body, correlation=None, retry_after=None):
        self.status, self.body, self.correlation, self.retry_after = status, body, correlation, retry_after
        super().__init__(f"HTTP {status}: {describe(status, body)}"
                         + (f" (X-Correlation-ID {correlation})" if correlation else ""))


def describe(status, body):
    detail = body.get("detail") if isinstance(body, dict) else body
    if isinstance(detail, dict):
        detail = detail.get("message") or json.dumps(detail)
    elif isinstance(detail, list):
        detail = "; ".join(f"{'.'.join(str(x) for x in d.get('loc', []))}: {d.get('msg')}" if isinstance(d, dict)
                           else str(d) for d in detail)
    hint = {401: "the key is missing or wrong: copy it again from https://open.higgsfield.ai/api-keys",
            403: "not enough credits on the account (or no access to this model)",
            404: "unknown model path, or a request of another account",
            422: "the model refused these inputs", 423: "the model is blocked for now",
            429: "too many requests queued", 503: "the model is not available right now"}.get(status)
    return f"{detail or ''}{' - ' + hint if hint else ''}".strip(" -")


# ---------------------------------------------------------------- key and requests

def api_key():
    key = os.environ.get("HF_API_KEY")
    if not key and os.name == "nt":
        try:
            import winreg
            with winreg.OpenKey(winreg.HKEY_CURRENT_USER, "Environment") as k:
                key = winreg.QueryValueEx(k, "HF_API_KEY")[0]
        except OSError:
            pass
    key = (key or "").strip()
    if not key:
        sys.exit("HF_API_KEY is not set. Copy your API key from https://open.higgsfield.ai/api-keys and paste it as-is, "
                 "then in PowerShell:\n  [Environment]::SetEnvironmentVariable(\"HF_API_KEY\", \"<the key as copied>\", "
                 "\"User\")")
    if any(not (0x21 <= ord(c) <= 0x7E) for c in key) or key.lower().startswith("key"):
        sys.exit("HF_API_KEY does not look like a copied Higgsfield key (spaces, odd characters or a 'Key' prefix). "
                 "Paste the key exactly as copied from https://open.higgsfield.ai/api-keys.")
    return key


def call(method, path, body=None, headers=None, query=None, timeout=60):
    """One authenticated request to api.higgsfield.ai. Returns (json, correlation id)."""
    url = API + path + ("?" + urllib.parse.urlencode(query) if query else "")
    data = None if body is None else json.dumps(body).encode()
    h = {"Authorization": "Key " + api_key(), "Accept": "application/json", "User-Agent": "hf-cli/1"}
    if data is not None:
        h["Content-Type"] = "application/json"
    h.update(headers or {})
    req = urllib.request.Request(url, data=data, method=method, headers=h)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            text = r.read().decode(errors="replace")
            return (json.loads(text) if text.strip() else None), r.headers.get("X-Correlation-ID")
    except urllib.error.HTTPError as e:
        text = e.read().decode(errors="replace")
        try:
            payload = json.loads(text)
        except ValueError:
            payload = text[:800]
        retry = e.headers.get("Retry-After")
        if retry is None and isinstance(payload, dict) and isinstance(payload.get("detail"), dict):
            retry = payload["detail"].get("retry_after_seconds")
        try:
            retry = float(retry) if retry is not None else None
        except ValueError:
            retry = None
        raise ApiError(e.code, payload, e.headers.get("X-Correlation-ID"), retry) from None


# ---------------------------------------------------------------- uploads

def file_bytes(path, matte=None):
    """(bytes, content type) of a local file, a transparent picture flattened onto `matte` when given."""
    ext = os.path.splitext(path)[1].lower()
    ctype = UPLOAD_TYPES.get(ext)
    if not ctype:
        raise SystemExit(f"{path}: Higgsfield takes PNG, JPEG, WebP, GIF, MP4 or WAV; convert it first "
                         "(videos: ffmpeg to mp4)")
    with open(path, "rb") as f:
        data = f.read()
    if ctype.startswith("image/") and ctype != "image/gif":
        from PIL import Image
        im = Image.open(io.BytesIO(data))
        has_alpha = im.mode in ("RGBA", "LA", "PA") or "transparency" in im.info
        if has_alpha and matte:
            im = im.convert("RGBA")
            flat = Image.new("RGBA", im.size, matte)
            flat.alpha_composite(im)
            buf = io.BytesIO()
            flat.convert("RGB").save(buf, "PNG")
            return buf.getvalue(), "image/png"
        if has_alpha:
            print(f"  note: {os.path.basename(path)} is transparent; --matte \"#ff00ff\" flattens it onto a key colour")
    return data, ctype


def secure_url(u):
    return isinstance(u, str) and (u.startswith("https://") or (API.startswith("http://127.0.0.1")
                                                                 and u.startswith("http://127.0.0.1")))


def has_alpha(path):
    if os.path.splitext(path)[1].lower() not in (".png", ".webp"):
        return False
    from PIL import Image
    with Image.open(path) as im:
        return im.mode in ("RGBA", "LA", "PA") or "transparency" in im.info


def upload(path, matte=None):
    """Upload a local file through a signed URL; returns its public URL (only once the PUT succeeded)."""
    data, ctype = file_bytes(path, matte)
    ticket, _ = call("POST", "/files/generate-upload-url", {"content_type": ctype})
    if not isinstance(ticket, dict):
        raise RuntimeError("unexpected upload answer from Higgsfield")
    put_url, public, headers = ticket.get("upload_url"), ticket.get("public_url"), ticket.get("upload_headers") or {}
    if not (secure_url(put_url) and secure_url(public) and isinstance(headers, dict)):
        raise RuntimeError("unexpected upload answer from Higgsfield")
    if any(k.lower() in ("authorization", "cookie") for k in headers):
        raise RuntimeError("upload answer asks for credentials; refusing")
    # the storage PUT gets exactly the returned headers: no Higgsfield key, no cookies
    req = urllib.request.Request(put_url, data=data, method="PUT", headers={k: str(v) for k, v in headers.items()})
    try:
        with urllib.request.urlopen(req, timeout=300) as r:
            if r.status >= 300:
                raise RuntimeError(f"upload of {os.path.basename(path)} failed: HTTP {r.status}")
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"upload of {os.path.basename(path)} failed: HTTP {e.code}") from None
    return public


def sha(path, matte=None):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        h.update(f.read())
    h.update(str(matte).encode())
    return h.hexdigest()[:16]


# ---------------------------------------------------------------- settings

def parse_value(field, name, raw):
    t = field["type"]
    if t == "enum":
        if raw not in field["values"]:
            raise SystemExit(f"{name}={raw}: choose one of {', '.join(field['values'])}")
        return raw
    if t == "ienum":
        try:
            v = int(raw)
        except ValueError:
            v = None
        if v not in field["values"]:
            raise SystemExit(f"{name}={raw}: choose one of {', '.join(map(str, field['values']))}")
        return v
    if t == "range":
        try:
            v = float(raw)
        except ValueError:
            raise SystemExit(f"{name}={raw}: a number from {field['min']} to {field['max']}") from None
        if not field["min"] <= v <= field["max"]:
            raise SystemExit(f"{name}={raw}: a number from {field['min']} to {field['max']}")
        step = field.get("step")
        if step:
            v = round(round(v / step) * step, 6)
        elif float(field["default"]).is_integer():
            if not v.is_integer():
                raise SystemExit(f"{name}={raw}: a whole number")
            v = int(v)
        return v
    if t == "bool":
        if raw.lower() in ("1", "true", "yes", "on"):
            return True
        if raw.lower() in ("0", "false", "no", "off"):
            return False
        raise SystemExit(f"{name}={raw}: on or off")
    return raw


def settings_for(model, opts):
    s = {k: f["default"] for k, f in model["settings"].items()}
    for name, raw in opts:
        field = model["settings"].get(name)
        if not field:
            raise SystemExit(f"{model['id']} has no setting {name!r}; it has: "
                             f"{', '.join(model['settings']) or 'none'}  (raw body fields go in --body)")
        s[name] = parse_value(field, name, raw)
    return s


def kv(items, what):
    out = []
    for it in items or []:
        if "=" not in it:
            raise SystemExit(f"{what} {it!r}: write it as name=value")
        k, v = it.split("=", 1)
        out.append((k.strip(), v))
    return out


def body_value(raw):
    """A --body value: JSON when it parses (numbers, true, lists), else the string."""
    try:
        return json.loads(raw)
    except ValueError:
        return raw


# ---------------------------------------------------------------- runs on disk

def runs_path(name):
    return os.path.join(OUT, name, "runs.json")


def load_runs(name):
    try:
        with open(runs_path(name), encoding="utf-8") as f:
            return json.load(f)
    except FileNotFoundError:
        return []


def save_runs(name, runs):
    os.makedirs(os.path.join(OUT, name), exist_ok=True)
    tmp = runs_path(name) + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(runs, f, indent=2)
    os.replace(tmp, runs_path(name))


def now():
    return datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds")


# ---------------------------------------------------------------- polling and downloads

def poll(run, deadline):
    """Ask for the status until it is terminal or the deadline passes. Backoff 2 s -> 10 s with jitter; network and
    5xx errors are retried, 401/404 stop. Updates `run` in place; returns the last status answer (or None)."""
    wait, misses, last = 2.0, 0, None
    while True:
        try:
            st, corr = call("GET", f"/requests/{urllib.parse.quote(run['request_id'])}/status", timeout=30)
            misses = 0
            last = st if isinstance(st, dict) else {}
            status = last.get("status", "unknown")
            if status != run.get("status"):
                print(f"  take {run['take']:02d}: {status}")
            run["status"] = status
            if last.get("error"):
                run["error"] = last["error"]
            if last.get("expires_at"):
                run["expires_at"] = last["expires_at"]
            if status in TERMINAL:
                return last
        except ApiError as e:
            if e.status in (401, 403, 404):
                run["error"] = str(e)
                print(f"  take {run['take']:02d}: {e}")
                return None
            misses += 1
            if e.retry_after:
                wait = max(wait, e.retry_after)
        except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
            misses += 1
            print(f"  take {run['take']:02d}: status check failed ({e}); trying again")
        if misses >= 8:
            print(f"  take {run['take']:02d}: gave up asking after {misses} failures; `fetch` tries again later")
            return None
        if time.time() > deadline:
            print(f"  take {run['take']:02d}: still {run.get('status')} at the time limit; `fetch` picks it up later")
            return None
        time.sleep(wait * random.uniform(0.85, 1.15))
        wait = min(10.0, wait * 1.5)


def outputs_of(st):
    urls = [i["url"] for i in st.get("images") or [] if isinstance(i, dict) and i.get("url")]
    for key in ("video", "audio", "zip", "mov", "jsx", "fbx", "ply"):
        v = st.get(key)
        if isinstance(v, dict) and v.get("url"):
            urls.append(v["url"])
    urls += [a["url"] for a in st.get("audios") or [] if isinstance(a, dict) and a.get("url")]
    return urls


def download(name, run, st):
    files = []
    urls = outputs_of(st)
    for i, url in enumerate(urls):
        ext = os.path.splitext(urllib.parse.urlparse(url).path)[1].lower() or ".bin"
        suffix = f"-{i + 1}" if len(urls) > 1 else ""
        dest = os.path.join(OUT, name, f"take-{run['take']:02d}{suffix}{ext}")
        # result URLs are public storage links: no Higgsfield key on these requests
        req = urllib.request.Request(url, headers={"User-Agent": "hf-cli/1"})
        with urllib.request.urlopen(req, timeout=600) as r, open(dest, "wb") as f:
            while chunk := r.read(1 << 20):
                f.write(chunk)
        files.append(os.path.relpath(dest, ROOT))
        print(f"  take {run['take']:02d}: saved {os.path.relpath(dest, ROOT)}")
    run["outputs"] = [{"url": u, "file": f} for u, f in zip(urls, files)]
    if not urls:
        print(f"  take {run['take']:02d}: completed without a file in the answer: {json.dumps(st)[:400]}")


def finish(name, runs, todo, deadline):
    """Poll the given runs one after another (each keeps its own place in the queue) and download the results."""
    for run in todo:
        st = poll(run, deadline)
        save_runs(name, runs)
        if st and run["status"] == "completed":
            try:
                download(name, run, st)
            except (urllib.error.URLError, OSError) as e:
                print(f"  take {run['take']:02d}: download failed ({e}); `fetch {name}` tries again")
        elif run.get("status") in ("failed", "nsfw", "canceled"):
            why = {"nsfw": "refused by content moderation (not charged)", "failed": "failed (not charged)",
                   "canceled": "canceled"}[run["status"]]
            print(f"  take {run['take']:02d}: {why}{': ' + str(run['error']) if run.get('error') else ''}")
        save_runs(name, runs)


def cancel_pending(name, runs, todo):
    print("\nstopping: cancelling the runs that are still queued ...")
    for run in todo:
        if run.get("status") in TERMINAL:
            continue
        try:
            call("POST", f"/requests/{urllib.parse.quote(run['request_id'])}/cancel", {}, timeout=30)
            run["status"] = "canceled"
            print(f"  take {run['take']:02d}: canceled")
        except ApiError as e:
            msg = "already running: it cannot be cancelled any more and will be charged" if e.status == 400 else str(e)
            print(f"  take {run['take']:02d}: {msg}; `fetch {name}` downloads it when done")
        except (urllib.error.URLError, OSError) as e:
            print(f"  take {run['take']:02d}: cancel did not reach Higgsfield ({e}); "
                  f"`hf.py cancel {run['request_id']}` to try again")
    save_runs(name, runs)


# ---------------------------------------------------------------- commands

def cmd_models(a):
    for m in catalog.MODELS:
        if a.kind and m["kind"] != a.kind:
            continue
        roles = " ".join(f"{r}:{n}" for r, n in m["roles"].items()) or "prompt only"
        print(f"{m['id']:24} {m['kind']:5}  {m['label']:30} [{m['source']}] inputs {roles}")
        if a.paths:
            fn, *args = m["map"]
            paths = args[0] if args and isinstance(args[0], (str, dict)) else fn
            print(f"{'':32}paths: {paths}")
            for k, f in m["settings"].items():
                vals = f.get("values") or (f"{f['min']}..{f['max']}" if f["type"] == "range" else f["type"])
                print(f"{'':32}--opt {k}={f['default']}  ({vals})")
            if m["note"]:
                print(f"{'':32}note: {m['note']}")
    print(f"\n{len(catalog.MODELS)} catalog models. Any other model path works too: "
          "hf.py run <name> <path> \"<prompt>\" --body key=value")


def plan(a):
    """What `run` would send: (model or None, path, body template, media files by role, fingerprint)."""
    files = {"start": [a.start] if a.start else [], "end": [a.end] if a.end else [], "reference": a.ref or [],
             "video": a.video or [], "audio": a.audio or [], "source": [a.source] if a.source else []}
    files = {r: v for r, v in files.items() if v}
    for r, paths in files.items():
        for p in paths:
            if not p.startswith("https://") and not os.path.isfile(p):
                raise SystemExit(f"--{r}: no such file {p}")
    opts = kv(a.opt, "--opt")
    for flag, key in ((a.aspect, "aspectRatio"), (a.resolution, "resolution"), (a.duration, "duration")):
        if flag is not None:
            opts.append((key, str(flag)))
    raw = kv(a.body, "--body")
    model = catalog.BY_ID.get(a.model)
    if model is None and "/" not in a.model:
        raise SystemExit(f"unknown model {a.model!r}: see `hf.py models`, or give an API model path")
    if model is None:
        if files or opts:
            raise SystemExit(f"{a.model} is not in the catalog, so the tool does not know its fields: give inputs as "
                             "--body image_url=@start.png, settings as --body duration=5")
        settings, path = {}, a.model.strip("/")
    else:
        for r, paths in files.items():
            cap = model["roles"].get(r, 0)
            if not cap:
                raise SystemExit(f"{model['id']} takes no --{r} (it takes: "
                                 f"{', '.join('--' + k for k in model['roles']) or 'a prompt only'})")
            if len(paths) > cap:
                raise SystemExit(f"{model['id']} takes at most {cap} --{r}")
        for r in model.get("required", []):
            if r not in files:
                raise SystemExit(f"{model['id']} needs --{r}")
        if model.get("require_prompt") and not a.prompt.strip():
            raise SystemExit(f"{model['id']} needs a prompt")
        settings, path = settings_for(model, opts), None
    finger = hashlib.sha256(json.dumps({
        "model": a.model, "prompt": a.prompt, "settings": settings, "body": raw,
        "media": {r: [p if p.startswith("https://") else sha(p, a.matte) for p in v] for r, v in files.items()},
    }, sort_keys=True).encode()).hexdigest()[:20]
    return model, settings, files, raw, path, finger


def build(a, model, settings, media_urls, raw, uploads):
    """(path, body) with uploaded URLs in place; `uploads` maps a local path to its public URL (or a placeholder)."""
    if model:
        try:
            path, body = catalog.to_request(model, a.prompt, media_urls, settings)
        except catalog.InputError as e:
            raise SystemExit(f"{model['id']}: {e}") from None
    else:
        path, body = a.model.strip("/"), ({"prompt": a.prompt} if a.prompt else {})
    for key, v in raw:
        append = key.endswith("+")
        key = key.rstrip("+")
        val = uploads[v[1:]] if v.startswith("@") else body_value(v)
        if append:
            body.setdefault(key, [])
            if not isinstance(body[key], list):
                body[key] = [body[key]]
            body[key].append(val)
        else:
            if model and key in body and key not in ("prompt",):
                print(f"  note: --body {key} replaces the value the catalog mapping set")
            body[key] = val
    return path, body


def cmd_run(a):
    model, settings, files, raw, _, finger = plan(a)
    body_files = [v[1:] for _, v in raw if v.startswith("@")]
    for p in body_files:
        if not os.path.isfile(p):
            raise SystemExit(f"--body: no such file {p}")
    local = sorted({p for v in files.values() for p in v if not p.startswith("https://")} | set(body_files))

    runs = load_runs(a.name)
    clash = [r for r in runs if r.get("fingerprint") == finger and r.get("status") not in ("failed", "nsfw", "canceled", "refused")]
    if clash and not a.again:
        ids = ", ".join(f"take {r['take']:02d} ({r.get('status')})" for r in clash)
        raise SystemExit(f"the same run is already in {a.name}: {ids}. `fetch {a.name}` to wait for it, "
                         "or --again for new takes of it")

    if not a.yes:
        placeholder = {p: f"<upload of {os.path.basename(p)}>" for p in local}
        media = {r: [placeholder.get(p, p) for p in v] for r, v in files.items()}
        path, body = build(a, model, settings, media, raw, placeholder)
        print(f"model {model['label'] + ' [' + model['source'] + ']' if model else '(not in the catalog)'}")
        if model and model["note"]:
            print(f"note  {model['note']}")
        print(f"POST {API}/{path}\n{json.dumps(body, indent=2)}")
        for p in local:
            if not a.matte and has_alpha(p):
                print(f"note  {os.path.basename(p)} is transparent; --matte \"#ff00ff\" flattens it onto a key colour")
        print(f"\n{a.n} request(s){', ' + str(len(local)) + ' upload(s)' if local else ''}. This spends Higgsfield "
              "credits (failed and refused runs are not charged). Run it again with --yes to send it.")
        return

    uploads = {}
    for p in local:
        print(f"uploading {os.path.relpath(p) if not os.path.isabs(p) else p}")
        uploads[p] = upload(p, a.matte)
    media = {r: [uploads.get(p, p) for p in v] for r, v in files.items()}
    path, body = build(a, model, settings, media, raw, uploads)
    query = {"hf_webhook": a.webhook} if a.webhook else None
    print(f"POST {API}/{path}\n{json.dumps(body, indent=2)}")

    take0 = max([r["take"] for r in runs] or [0])
    todo = []
    for i in range(a.n):
        run = {"take": take0 + i + 1, "model": a.model, "path": path, "body": body, "fingerprint": finger,
               "idempotency_key": str(uuid.uuid4()), "submitted_at": now(), "status": "submitting"}
        for attempt in range(4):
            try:
                res, corr = call("POST", "/" + path, body, {"Idempotency-Key": run["idempotency_key"]}, query,
                                 timeout=120)
                break
            except ApiError as e:
                # refused before it was queued: safe to send again with the same idempotency key
                if e.status in (429, 503) and attempt < 3:
                    pause = e.retry_after or 15 * (attempt + 1)
                    print(f"  take {run['take']:02d}: {e}; again in {pause:.0f} s")
                    time.sleep(pause)
                    continue
                run.update(status="refused", error=str(e))
                runs.append(run)
                save_runs(a.name, runs)
                raise SystemExit(f"take {run['take']:02d} not sent: {e}") from None
            except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
                # the request may or may not have arrived: never send it blindly again
                run.update(status="unknown", error=f"no answer to the submit ({e})")
                runs.append(run)
                save_runs(a.name, runs)
                raise SystemExit(f"take {run['take']:02d}: no answer from Higgsfield ({e}). It may have been queued "
                                 "anyway; check the requests on open.higgsfield.ai before sending it again.") from None
        if not isinstance(res, dict) or not res.get("request_id"):
            raise SystemExit(f"unexpected answer to the submit: {json.dumps(res)[:400]}")
        run.update(request_id=res["request_id"], status=res.get("status", "queued"), correlation_id=corr)
        runs.append(run)
        save_runs(a.name, runs)
        todo.append(run)
        print(f"  take {run['take']:02d}: {run['status']}  request {run['request_id']}")

    try:
        finish(a.name, runs, todo, time.time() + a.timeout * 60)
    except KeyboardInterrupt:
        cancel_pending(a.name, runs, todo)


def cmd_fetch(a):
    runs = load_runs(a.name)
    if not runs:
        raise SystemExit(f"no runs in {os.path.join('hf-out', a.name)}")
    todo = [r for r in runs if r.get("request_id") and (r.get("status") not in TERMINAL or
                                                        (r["status"] == "completed" and not r.get("outputs")))]
    if not todo:
        for r in runs:
            print(f"take {r['take']:02d}: {r.get('status')}  {', '.join(o['file'] for o in r.get('outputs', []))}")
        return
    try:
        finish(a.name, runs, todo, time.time() + a.timeout * 60)
    except KeyboardInterrupt:
        cancel_pending(a.name, runs, todo)


def cmd_status(a):
    st, corr = call("GET", f"/requests/{urllib.parse.quote(a.request_id)}/status", timeout=30)
    print(json.dumps(st, indent=2))


def cmd_cancel(a):
    try:
        call("POST", f"/requests/{urllib.parse.quote(a.request_id)}/cancel", {}, timeout=30)
        print("canceled (it was still queued)")
    except ApiError as e:
        if e.status == 400:
            raise SystemExit("not cancelled: it is already running (or finished); a running request is charged") \
                from None
        raise


def cmd_upload(a):
    print(upload(a.file, a.matte))


def main():
    p = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    sub = p.add_subparsers(dest="cmd", required=True)
    m = sub.add_parser("models")
    m.add_argument("--kind", choices=["image", "video"])
    m.add_argument("--paths", action="store_true", help="also paths, settings and notes")
    r = sub.add_parser("run")
    r.add_argument("name", help="folder under hf-out/")
    r.add_argument("model", help="catalog id or API model path")
    r.add_argument("prompt", nargs="?", default="")
    r.add_argument("--start"), r.add_argument("--end"), r.add_argument("--source")
    r.add_argument("--ref", nargs="+"), r.add_argument("--video", nargs="+"), r.add_argument("--audio", nargs="+")
    r.add_argument("--aspect"), r.add_argument("--resolution"), r.add_argument("--duration")
    r.add_argument("--opt", nargs="+", help="catalog settings, name=value")
    r.add_argument("--body", nargs="+", help="raw body fields, key=value / key=@file / key+=@file")
    r.add_argument("--n", type=int, default=1, help="how many takes (separate requests)")
    r.add_argument("--matte", help="flatten transparent pictures onto this colour before upload")
    r.add_argument("--webhook", help="https URL Higgsfield calls when done (polling continues anyway)")
    r.add_argument("--timeout", type=float, default=30, help="minutes to wait before handing over to fetch")
    r.add_argument("--again", action="store_true", help="allow a run that matches an earlier one")
    r.add_argument("--yes", action="store_true", help="send it (spends credits)")
    f = sub.add_parser("fetch")
    f.add_argument("name")
    f.add_argument("--timeout", type=float, default=30)
    s = sub.add_parser("status")
    s.add_argument("request_id")
    c = sub.add_parser("cancel")
    c.add_argument("request_id")
    u = sub.add_parser("upload")
    u.add_argument("file")
    u.add_argument("--matte")
    a = p.parse_args()
    if a.cmd == "run":
        if not 1 <= a.n <= 8:
            raise SystemExit("--n: 1 to 8 takes per run")
        if a.webhook and not a.webhook.startswith("https://"):
            raise SystemExit("--webhook must be an https URL")
    try:
        {"models": cmd_models, "run": cmd_run, "fetch": cmd_fetch, "status": cmd_status, "cancel": cmd_cancel,
         "upload": cmd_upload}[a.cmd](a)
    except (ApiError, RuntimeError) as e:
        raise SystemExit(str(e)) from None


if __name__ == "__main__":
    main()
