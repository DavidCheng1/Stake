import asyncio, json, sys, os, pathlib
W = pathlib.Path(__file__).resolve().parent / "work"; os.chdir(W)
from playwright.async_api import async_playwright
ORDER = json.load(open("order.json"))
async def main(only_poster):
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={"width":1024,"height":1024}, device_scale_factor=2)
        await pg.goto((W / "poster.html").as_uri()); await pg.wait_for_timeout(300)
        await pg.screenshot(path="kraken_poster.png")
        if not only_poster:
            for k in ["background"] + ORDER:
                await pg.goto((W / f"layer_{k}.html").as_uri()); await pg.wait_for_timeout(50)
                await pg.screenshot(path=f"parts/{k}.png", omit_background=True)
        await b.close()
asyncio.run(main(len(sys.argv) > 1))
