"""Let Codex listen to sounds (GPT-6.3 Astra hears audio). Runs on the ChatGPT plan, no extra cost per use; the files go to OpenAI.
    python flower-dynasty/ear.py "question" file.mp3 [file2.mp3 ...]
The model only gets neutral names (sound 1, sound 2 ...), works in an empty folder and may not run commands, so it has to judge by ear."""
import glob, json, os, queue, shutil, subprocess, sys, tempfile, threading, time
from pathlib import Path

MODEL = "gpt-6.3-astra"


def program():  # the newest Codex that came with the VS Code extension or the app
    found = [*glob.glob(os.path.expanduser("~/.vscode/extensions/openai.chatgpt-*/bin/windows-x86_64/codex.exe")), *glob.glob(os.path.expandvars("%LOCALAPPDATA%/OpenAI/Codex/bin/*/codex.exe"))]
    return shutil.which("codex") or max(found, key=os.path.getmtime)


def listen(question, files, model=MODEL, effort="medium", timeout=400):
    box = Path(tempfile.mkdtemp(prefix="ear-")); q = queue.Queue(); n = [0]; text = []; used = []
    p = subprocess.Popen([program(), "app-server"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True, encoding="utf-8", cwd=box)
    threading.Thread(target=lambda: [q.put(json.loads(l)) for l in p.stdout if l.strip().startswith("{")] + [q.put(None)], daemon=True).start()
    def send(method, params=None, note=False):
        m = dict(method=method, params=params or {});
        if not note: n[0] += 1; m["id"] = n[0]
        p.stdin.write(json.dumps(m) + "\n"); p.stdin.flush(); return n[0]
    def until(test):
        end = time.time() + timeout
        while time.time() < end:
            m = q.get(timeout=max(1, end - time.time()))
            if m is None: raise RuntimeError("Codex stopped")
            if "id" in m and "method" in m: p.stdin.write(json.dumps(dict(id=m["id"], error=dict(code=-32000, message="not allowed"))) + "\n"); p.stdin.flush(); continue  # no commands, no files
            it = (m.get("params") or {}).get("item") or {}
            if m.get("method") == "item/completed": used.append(it.get("type")); it.get("type") == "agentMessage" and text.append(it["text"])
            if m.get("method") == "error": raise RuntimeError(json.dumps(m["params"])[:500])
            if test(m): return m
        raise TimeoutError
    def ask(method, params):
        i = send(method, params); r = until(lambda m: m.get("id") == i and "method" not in m)
        if "error" in r: raise RuntimeError(f"{method}: {json.dumps(r['error'])[:600]}")
        return r["result"]
    try:
        ask("initialize", dict(clientInfo=dict(name="ear", title="ear", version="1"), capabilities=dict(experimentalApi=True))); send("initialized", note=True)
        t = ask("thread/start", dict(model=model, cwd=str(box), sandbox="read-only", approvalPolicy="never", ephemeral=True))["thread"]["id"]; inp = [dict(type="text", text=question + "\n\nJudge only by listening. Do not run commands, do not open files.", text_elements=[])]
        for i, f in enumerate(files, 1):
            c = box / f"sound-{i}.wav"; subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(f), "-ar", "24000", "-ac", "1", str(c)], check=True); inp += [dict(type="text", text=f"Sound {i}:", text_elements=[]), dict(type="localAudio", path=str(c))]
        ask("turn/start", dict(threadId=t, input=inp, effort=effort)); end = until(lambda m: m.get("method") == "turn/completed")["params"]["turn"]
        if end.get("status") != "completed": raise RuntimeError(json.dumps(end.get("error"))[:600])
        return "\n".join(text), sorted(set(used))
    finally:
        p.kill(); p.wait(); shutil.rmtree(box, ignore_errors=True)


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8"); a, kinds = listen(sys.argv[1], sys.argv[2:]); print(a); print("\n(steps:", ", ".join(k for k in kinds if k), ")")
