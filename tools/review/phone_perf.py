"""Phone smoothness check: plays a game as the Stake Engine team's test phone sees it (iPhone 12 size, 390 x 844 at
DPR 3, an iPhone's user agent, so the game takes its Apple path) with the CPU slowed 4x, and reports frame times for
the idle game, a few base spins and a free spins round, plus the browser's memory.

    python tools/review/phone_perf.py                       Turnstone Forge, full animation (?lite=0)
    python tools/review/phone_perf.py --lite 1              the same in light mode
    python tools/review/phone_perf.py --web other-web --publish math/publish_files --tag before

Runs its own mock RGS (port 8095 by default), never the one the user plays on. Headless Chrome/Edge draws with the CPU
(no phone GPU), so the numbers compare versions of the game with each other; they are not the phone's own frame rate.
Needs websocket-client (tools/review/cdp.py) and zstandard (tools/mock_rgs.py).
"""

import argparse
import json
import os
import statistics
import subprocess
import sys
import threading
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cdp import Browser  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
IPHONE = ("Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) "
          "Version/18.6 Mobile/15E148 Safari/604.1")
# every frame's interval, from the first script on: window.__ft (ms), window.__ftOn switches recording
FRAMES = """(() => { window.__ft = []; window.__ftOn = false; let last = 0;
  const f = t => { if (last && window.__ftOn) window.__ft.push(t - last); last = t; requestAnimationFrame(f); };
  requestAnimationFrame(f); })();"""


def stats(ft):
    if not ft:
        return {"frames": 0}
    s = sorted(ft)
    return {"frames": len(s), "median": round(statistics.median(s), 1), "p95": round(s[int(len(s) * .95) - 1], 1),
            "max": round(s[-1], 1), "over33": round(100 * sum(x > 33.4 for x in s) / len(s), 1),
            "over50": round(100 * sum(x > 50 for x in s) / len(s), 1)}


def memory_mb(profile):
    """Working set of every browser process started with this profile (renderer, GPU and the rest), in MB."""
    ps = ("Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*" + profile.replace("'", "''") +
          "*' } | Measure-Object -Property WorkingSetSize -Sum | Select-Object -ExpandProperty Sum")
    try:
        out = subprocess.run(["powershell", "-NoProfile", "-Command", ps], capture_output=True, text=True, timeout=60).stdout.strip()
        return round(float(out) / 2 ** 20) if out else None
    except Exception:
        return None


class TracingBrowser(Browser):
    """Browser that also collects a performance trace (Tracing.dataCollected) while one is running."""
    trace, trace_done = None, False

    def _handle(self, m):
        meth = m.get("method")
        if meth == "Tracing.dataCollected":
            self.trace.extend(m["params"]["value"])
        elif meth == "Tracing.tracingComplete":
            self.trace_done = True
        else:
            super()._handle(m)


# the work itself, not the tasks that hold it
LEAVES = {"Paint", "PaintImage", "PrePaint", "Layerize", "UpdateLayoutTree", "Layout", "FunctionCall", "FireAnimationFrame",
          "TimerFire", "EventDispatch", "RunMicrotasks", "Decode Image", "ImageDecodeTask", "Decode LazyPixelRef", "RasterTask",
          "Blink.Animate.UpdateTime", "UpdateLayer", "CompositeLayers", "HitTest", "ParseHTML", "EvaluateScript",
          "GPUTask", "Commit", "ScheduleStyleRecalculation", "InvalidateLayout", "Canvas2DLayerBridge::FlushRecording",
          "DrawFrame", "ImageUploadTask", "TileManager::FlushAndIssueSignals", "ProxyImpl::ScheduledActionDraw"}
TRACE_CATS = "devtools.timeline,disabled-by-default-devtools.timeline,blink,cc,gpu,disabled-by-default-devtools.timeline.frame"


def trace_summary(events, top=14):
    """Where the time went: total duration (ms) of each kind of event on each thread, the largest first. Events nest
    (a FunctionCall holds its Layout), so the totals overlap; they show what is heavy, not a sum."""
    names = {(e["pid"], e["tid"]): e["args"]["name"] for e in events if e.get("ph") == "M" and e.get("name") == "thread_name"}
    tot, cnt = {}, {}
    for e in events:
        if e.get("ph") != "X" or "dur" not in e:
            continue
        th = names.get((e["pid"], e["tid"]), "?")
        if not any(k in th for k in ("CrRendererMain", "Compositor", "Raster", "ImageDecode", "VizCompositor", "CrGpuMain")):
            continue
        if e["name"] not in LEAVES:
            continue
        k = f"{th.split('/')[0][:22]:22} {e['name']}"
        tot[k] = tot.get(k, 0) + e["dur"] / 1000; cnt[k] = cnt.get(k, 0) + 1
    rows = sorted(tot.items(), key=lambda x: -x[1])[:top]
    return [f"{v:9.0f} ms {cnt[k]:6}x  {k}" for k, v in rows]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--web", default="turnstone-web")
    ap.add_argument("--publish", default="_UPLOAD_TURNSTONE/1_math")
    ap.add_argument("--game", default="turnstone_forge")
    ap.add_argument("--port", type=int, default=8095)
    ap.add_argument("--cpu", type=float, default=4, help="CPU slowdown")
    ap.add_argument("--lite", default="0", help="?lite= value (0 full, 1 light, '' auto)")
    ap.add_argument("--spins", type=int, default=5)
    ap.add_argument("--fs-seconds", type=float, default=45)
    ap.add_argument("--only", default="", help="phases to run, e.g. spins or spins,bonus (default all)")
    ap.add_argument("--trace", action="store_true", help="also record where the time goes in the spins and the bonus")
    ap.add_argument("--tag", default="", help="name for the saved result (.review-out/phone_perf-<tag>.json)")
    a = ap.parse_args()

    rgs = subprocess.Popen([sys.executable, "-u", os.path.join(ROOT, "tools", "mock_rgs.py"), "--port", str(a.port), "--books", "3000",
                            "--scan", "20000", "--web", os.path.join(ROOT, a.web), "--publish", os.path.join(ROOT, a.publish),
                            "--game", a.game], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    try:
        for line in rgs.stdout:  # wait for its links
            if line.startswith("Play:"):
                break
        # then keep reading what it prints, so a full pipe never stalls the server
        threading.Thread(target=lambda: [None for _ in rgs.stdout], daemon=True).start()
        base = f"http://127.0.0.1:{a.port}"
        lite = f"&lite={a.lite}" if a.lite != "" else ""
        res = {"web": a.web, "cpu": a.cpu, "lite": a.lite}
        with TracingBrowser(width=390, height=844) as b:
            b.send("Emulation.setUserAgentOverride", userAgent=IPHONE, platform="iPhone")
            b.send("Emulation.setDeviceMetricsOverride", width=390, height=844, deviceScaleFactor=3, mobile=True)
            b.send("Emulation.setTouchEmulationEnabled", enabled=True, maxTouchPoints=5)
            b.send("Emulation.setCPUThrottlingRate", rate=a.cpu)
            b.send("Performance.enable")
            b.init_script(FRAMES)

            def phase(name, run, trace=False):
                trace = trace and a.trace
                if trace:
                    b.trace, b.trace_done = [], False
                    b.send("Tracing.start", categories=TRACE_CATS, transferMode="ReportEvents")
                b.ev("window.__ft = []; window.__ftOn = true")
                t0 = time.time(); run(); secs = time.time() - t0
                b.ev("window.__ftOn = false")
                if trace:
                    b.send("Tracing.end")
                    for _ in range(300):
                        if b.trace_done:
                            break
                        b.pump(.2)
                    res[name + "_trace"] = trace_summary(b.trace)
                    for r in res[name + "_trace"]:
                        print("   " + r, flush=True)
                ft = b.ev("window.__ft") or []
                st = stats(ft); st["seconds"] = round(secs, 1)
                m = {x["name"]: x["value"] for x in b.send("Performance.getMetrics")["metrics"]}
                st["js_heap_mb"] = round(m.get("JSHeapUsedSize", 0) / 2 ** 20)
                st["mem_mb"] = memory_mb(b.profile)
                res[name] = st
                print(f"{name:8} {json.dumps(st)}", flush=True)

            def spinning():
                return b.ev("document.getElementById('spin').classList.contains('go')")

            def spins(n):
                for _ in range(n):
                    b.click("#spin", touch=True)
                    b.wait_for("document.getElementById('spin').classList.contains('go')", 5)
                    b.wait_for("!document.getElementById('spin').classList.contains('go')", 60)
                    b.pump(.6)

            # load: from navigation until the loading screen has gone
            b.ev("window.__ftOn = true")
            t0 = time.time()
            b.open(f"{base}/?sessionID=perf&lang=en&rgs_url={base}{lite}", wait=1)
            b.wait_for("!document.getElementById('loader')", 90)
            res["load_seconds"] = round(time.time() - t0, 1)
            print("load    ", res["load_seconds"], "s", flush=True)
            want = set(a.only.split(",")) if a.only else {"intro", "idle", "spins", "bonus"}
            if "intro" in want:
                phase("intro", lambda: b.pump(6))
            b.click("#intro", touch=True); b.pump(2)
            if "idle" in want:
                phase("idle", lambda: b.pump(10))
            if "spins" in want:
                phase("spins", lambda: spins(a.spins), trace=True)
            res["lite_class"] = b.ev("document.documentElement.className")
            # free spins: a forced bonus round, played to the end (or fs-seconds)
            if "bonus" in want:
                b.open(f"{base}/?sessionID=perf2&lang=en&rgs_url={base}/force/bonus{lite}", wait=1)
                b.wait_for("!document.getElementById('loader')", 90)
                b.pump(2); b.click("#intro", touch=True); b.pump(1.5)

                def fs_round():
                    b.click("#spin", touch=True)
                    end = time.time() + a.fs_seconds
                    while time.time() < end:
                        b.pump(1)
                        b.ev("document.querySelector('#bigwin:not([hidden]), #fsIntro:not([hidden])')?.click()")
                        if not spinning() and time.time() > end - a.fs_seconds + 8:
                            break
                phase("bonus", fs_round, trace=True)
            res["errors"] = b.errors[:10]
        out = os.path.join(ROOT, ".review-out")
        os.makedirs(out, exist_ok=True)
        p = os.path.join(out, f"phone_perf-{a.tag or 'last'}.json")
        json.dump(res, open(p, "w"), indent=1)
        print("saved", p)
    finally:
        rgs.kill()


if __name__ == "__main__":
    main()
