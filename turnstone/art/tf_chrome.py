"""Turnstone Forge, chrome rework: one flat material for the UI. Dark iron panels with a brass edge, solid brass buttons
with a hard bottom edge; no gradient fills, no glow halos on static UI, no gradient text, no loader glint. Gameplay
feedback (heat marks, win highlight, tease beams, the boosted bet, eye flights, overload) keeps its light."""
import re, sys
P = r"C:\Users\DAJABS\Github\Stake\turnstone-web\style.css"
s = open(P, encoding="utf-8").read()
n0 = s.count("gradient(")

# ---- A. glow halos out of the static chrome and the titles (box-shadow / text-shadow items "0 0 <blur>px [spread] colour")
CHROME = {".sock.on", ".fs-box", ".fs-box b", ".fs-pips i.on", ".bonus-btn", ".bonus-ribbon", ".dash-bar", ".stat small", ".stat.win span",
          ".bet-line", ".spin", ".auto-left", '.rbtn[aria-pressed="true"]', ".menu, .auto-menu, .bonus-in, .confirm-in, .dlg-in", ".auto-menu h3",
          '.am-grid button[aria-pressed="true"]', ".am-start", ".dlg h2", ".rules h3", ".offer", ".offer:hover", ".offer-tag", ".offer h3", ".price",
          ".offer .go", '.offer .go[aria-pressed="true"]', ".confirm-in h3", ".cf-cost", ".cf-yes", ".intro-go", ".fsi-title", ".fsi-spins",
          ".fsi-extra", ".fsi-go", ".eye-box", ".bw-amt", '.bigwin[data-tier="legendary"] .bw-amt', ".bw-maxx", ".maxwin b", ".fs-banner h2",
          ".fs-banner p", ".bw-title.text::after", ".f-gauge b", ".f-heat span", ".mark span", ".card"}
GLOW = re.compile(r"(?<![\d.\w-])0 0 [1-9]\d*px(?: -?\d+px)? (?:rgb\((?:[^()]|\([^()]*\))*\)|#[0-9a-fA-F]{3,8})")
def strip_shadow(val):
    items, depth, cur = [], 0, ""
    for ch in val:
        depth += (ch == "(") - (ch == ")")
        if ch == "," and depth == 0: items.append(cur.strip()); cur = ""
        else: cur += ch
    items.append(cur.strip())
    keep = [i for i in items if not GLOW.fullmatch(i)]
    return ", ".join(keep) if keep else "none"
def fix_rule(m):
    sel, body = m.group(1), m.group(2)
    if sel.strip().split("\n")[-1].strip() not in CHROME: return m.group(0)
    body = re.sub(r"((?:box|text)-shadow:\s*)([^;}]+)", lambda k: k.group(1) + strip_shadow(k.group(2)), body)
    return sel + "{" + body + "}"
s = re.sub(r"([^{}]+)\{([^{}]*)\}", fix_rule, s)

# ---- B. flat fills instead of gradients
R = [
  # gauge windows: no glass glint, flat lit / molten
  ("background: radial-gradient(60% 40% at 34% 24%, rgb(255 255 255 / .38), transparent 70%); }", "background: none; }"),
  (".sock.lit { color: #ffe2b0; background: radial-gradient(circle, rgb(var(--magma) / .55), rgb(120 30 0 / .5) 75%); }", ".sock.lit { color: #ffe2b0; background: rgb(150 46 8 / .62); }"),
  ("background: radial-gradient(circle at 50% 45%, #fff6c8 0, rgb(var(--gold)) 32%, rgb(var(--magma)) 70%, #8a2a04);\n  -webkit-text-stroke: 1.2px #5a1a02;", "background: #f59a2c; box-shadow: inset 0 -5px 0 #b8501a;\n  -webkit-text-stroke: 1.2px #5a1a02;"),
  # the panels: dark iron, brass edge
  ("background: linear-gradient(rgb(40 18 10 / .88), rgb(18 8 6 / .9)); box-shadow: 0 0 0 3px #1a0e08, 0 0 0 7px #b07a32", "background: rgb(30 18 13 / .94); box-shadow: 0 0 0 3px #1a0e08, 0 0 0 7px #b07a32"),
  (".menu, .auto-menu, .bonus-in, .confirm-in, .dlg-in { background: linear-gradient(170deg, #3a1c10, #140806 70%);", ".menu, .auto-menu, .bonus-in, .confirm-in, .dlg-in { background: #1e120d;"),
  ("background: linear-gradient(180deg, rgb(40 22 18 / .62), rgb(14 8 8 / .74)); border: 2px solid rgb(224 166 74 / .45);", "background: rgb(22 13 10 / .84); border: 2px solid rgb(192 138 62 / .7);"),
  # pips, ribbons, pills, badges
  (".fs-pips i.on { background: linear-gradient(#fff2b0, rgb(var(--gold)) 40%, rgb(var(--magma)));", ".fs-pips i.on { background: #ffb43c;"),
  ("background: linear-gradient(#b8401a, #6a1a04);", "background: #9a3412;"),
  ("background: linear-gradient(#b8401a, #5a1404);", "background: #8f2e0e;"),
  ("background: linear-gradient(#ff8a2a, #b8401a);", "background: #c2481a;"),
  # the bonus square, the spin button's underlay
  ("border: 4px solid #e0a64a; background: radial-gradient(circle at 50% 35%, #ffd27a, #e07a1a 55%, #8a2c08);", "border: 4px solid #e0a64a; background: #d9822b;"),
  ("border: 9px solid #1a0e08; background: radial-gradient(circle at 50% 30%, #fff1c2, #f3b24a 50%, #b0601a);", "border: 9px solid #1a0e08; background: #e0902a;"),
  ("border-radius: 50%; overflow: hidden; background: radial-gradient(circle at 50% 40%, #ffd36a, #f07a1a 45%, #7a1e04 80%); }", "border-radius: 50%; overflow: hidden; background: #c0601a; }"),
  ("background: radial-gradient(circle at 50% 45%, transparent 48%, rgb(50 10 0 / .38) 88%), radial-gradient(70% 40% at 45% 18%, rgb(255 240 200 / .3), transparent 70%);\n", ""),
  # slider thumb, buttons
  ("background: radial-gradient(circle at 40% 35%, #fff1c2, #f0a03a);", "background: #f2b24a;"),
  ("background: linear-gradient(#ffd27a, #f08a1a);", "background: #f2b24a;"),
  ("background: linear-gradient(#fff1c2, #f0a03a);", "background: #f2b24a;"),
  ("background: linear-gradient(#e8fbff, #4ac8e8);", "background: #7fd6ec;"),
  # the offers: the scrim stays (the art fades into the card), the coloured haze goes; flat tags
  (", radial-gradient(120% 50% at 50% 100%, rgb(var(--oc) / .22), transparent 70%); }", "; }"),
  ("color: #1a0a04; background: linear-gradient(180deg, #fff, rgb(var(--oc)) 70%);", "color: #1a0a04; background: rgb(var(--oc));"),
  ("background: linear-gradient(#fff6c8, #ffb24a 70%);", "background: #ffc45a;"),
  # overlays: flat dims
  ("background: radial-gradient(ellipse at 50% 40%, rgb(40 14 6 / .72), rgb(8 3 2 / .94)); }", "background: rgb(14 6 4 / .88); }"),
  ("background: radial-gradient(ellipse 70% 60% at 50% 45%, rgb(50 16 4 / .72), rgb(8 3 1 / .93)); animation: dimIn", "background: rgb(14 6 4 / .86); animation: dimIn"),
  # feature card gauge disc, the eye sockets, the max plaque
  ("background: radial-gradient(circle at 50% 45%, #fff6c8 0, rgb(var(--gold)) 32%, rgb(var(--magma)) 70%, #8a2a04); box-shadow: 0 0 0 7px #6a4418", "background: #f59a2c; box-shadow: inset 0 -8px 0 #b8501a, 0 0 0 7px #6a4418"),
  ("background: radial-gradient(circle at 50% 40%, #2a1a10, #0c0604); box-shadow: inset 0 3px 6px #000", "background: #140c08; box-shadow: inset 0 3px 6px #000"),
  ("background: url(assets/sym/eye.webp) center / 118% no-repeat, radial-gradient(circle, #10303a, #05090c);", "background: url(assets/sym/eye.webp) center / 118% no-repeat, #0c2830;"),
  ("color: #2a0c02; background: linear-gradient(#fffbe0, #ffd24a 45%, #ff9a1a);", "color: #2a0c02; background: #ffc83a;"),
  ("animation: maxxIn .7s cubic-bezier(.3, 1.6, .5, 1) both, maxxGlow 1s .7s ease-in-out infinite alternate; }", "animation: maxxIn .7s cubic-bezier(.3, 1.6, .5, 1) both; }"),
  ("@keyframes maxxGlow { to { box-shadow: 0 0 0 4px #3a1004, 0 8px 0 #3a1004, 0 0 90px rgb(255 230 140); } }\n", ""),
  # "+1" over the Forgemaster: solid letters, no gradient text, no flickering glow
  ("filter: drop-shadow(0 6px 0 #2a0300) drop-shadow(0 0 26px rgb(255 50 0)) drop-shadow(0 0 50px rgb(255 120 0 / .7)); animation: hpFlicker .16s steps(2) infinite alternate; }", "filter: drop-shadow(0 6px 0 #2a0300); }"),
  ("background: linear-gradient(#fff7b0, #ffcf3a 28%, #ff6a10 55%, #e01800 78%, #8a0400); -webkit-background-clip: text; background-clip: text; color: transparent; }", "color: #ffc23a; }"),
  ("@keyframes hpFlicker { to { filter: drop-shadow(0 6px 0 #2a0300) drop-shadow(0 0 34px rgb(255 70 0)) drop-shadow(0 0 60px rgb(255 150 0 / .8)); } }\n", ""),
  # feature cards on the free-spin intro: no glow around the card and its picture
  ("filter: drop-shadow(0 16px 26px rgb(0 0 0 / .7)) drop-shadow(0 0 22px rgb(var(--magma) / .35)); animation: fcardIn", "filter: drop-shadow(0 16px 26px rgb(0 0 0 / .7)); animation: fcardIn"),
  (".fpic img { width: 108px; height: 108px; filter: drop-shadow(0 0 12px rgb(var(--magma) / .7)); }", ".fpic img { width: 108px; height: 108px; filter: drop-shadow(0 5px 4px rgb(0 0 0 / .6)); }"),
  # the portrait offers: the scrim only
  ("#140806 52%), radial-gradient(60% 90% at 100% 50%, rgb(var(--oc)", "#140806 52%), radial-gradient(60% 90% at 100% 50%, rgb(var(--oc)"),
]
miss = []
for a, b in R:
    if a not in s: miss.append(a[:90]); continue
    s = s.replace(a, b)
# the portrait offer tint: drop the radial part whatever its tail
s = re.sub(r"(\.port \.offer::before \{ background: linear-gradient\([^;]*?52%\)), radial-gradient\([^;]*?\)\)?(?:, transparent[^;]*?\))?;", r"\1;", s)
# the studio intro: the logo rises and drifts; no glint, no twinkling stars, no pulsing glow (read as "AI shines")
s = s.rstrip() + "\n\n/* chrome rework: the studio intro without its glint, twinkles and glow */\n.ld-shine, .ld-spark, .ld-glow { display: none !important; }\n"
open(P, "w", encoding="utf-8").write(s)
print("gradients", n0, "->", s.count("gradient("))
print("missed:", *miss, sep="\n  ")
