"""Headless smoke test: loads dist/index.html on desktop + phone, plays a forced cascade,
a bought super bonus and the big-win preview, fails on any page error, saves screenshots.
Setup once:  pip install playwright && python -m playwright install chromium
Run:         python tools/test/smoke.py            (after: node tools/build.js)"""
import asyncio, pathlib, sys
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / "tools/test/out"; OUT.mkdir(parents=True, exist_ok=True)
URL = (ROOT / "dist/index.html").as_uri()

async def idle(pg, limit=240):
    for _ in range(limit * 2):
        if not await pg.evaluate("document.getElementById('spin').disabled"): return
        await pg.wait_for_timeout(500)
    raise RuntimeError("game stayed busy")

async def main():
    errs = []
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={"width": 1280, "height": 900})
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(1200)
        clip = {"x": 0, "y": 0, "width": 1280, "height": 760}
        await pg.screenshot(path=OUT / "desktop_idle.png", clip=clip)
        await pg.click("#turbo")
        await pg.click("#tCascade"); await pg.wait_for_timeout(2600)
        await pg.screenshot(path=OUT / "desktop_cascade.png", clip=clip); await idle(pg)
        await pg.click("#buyBtn"); await pg.wait_for_timeout(300)
        await pg.screenshot(path=OUT / "desktop_shop.png", clip=clip)
        await pg.click("#buyS"); await pg.wait_for_timeout(9000)
        await pg.screenshot(path=OUT / "desktop_freespins.png", clip=clip); await idle(pg)
        await pg.click("#tBig"); await pg.wait_for_timeout(3000)
        await pg.screenshot(path=OUT / "desktop_bigwin.png", clip=clip); await idle(pg)
        m = await b.new_page(viewport={"width": 400, "height": 900})
        m.on("pageerror", lambda e: errs.append(str(e)))
        await m.goto(URL); await m.wait_for_timeout(1000)
        await m.screenshot(path=OUT / "phone_idle.png")
        if await m.evaluate("document.documentElement.scrollWidth") > 400: errs.append("horizontal overflow on phone")
        await b.close()
    print("screenshots in", OUT)
    if errs: print("FAILED:", *errs, sep="\n  "); sys.exit(1)
    print("OK")
asyncio.run(main())
