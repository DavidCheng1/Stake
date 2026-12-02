# Procedural comic kraken: thick ink outlines, flat colour + hard cel shade, every part in its own group for rigging.
import math, json, os
# all intermediate files go to tools/kraken/work/
os.makedirs(os.path.join(os.path.dirname(os.path.abspath(__file__)), "work", "parts"), exist_ok=True)
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), "work"))
INK = "#160a26"
P = dict(base="#a05cf0", shade="#6c35c4", light="#d7b3ff", spot="#8746dc")
PB = dict(base="#7440c8", shade="#4f2596", light="#a37ae8", spot="#5d30ad")
SUCK, HOLE = "#ffc2dc", "#e0709c"
GOLD, GOLDS, GOLDL = "#ffcc3d", "#e08f16", "#fff0a6"
OUT = 16  # ink underlay width -> 8px visible outline at 1024

def catmull(pts, n=24):
    out = []
    P_ = [pts[0]] + pts + [pts[-1]]
    for i in range(1, len(P_) - 2):
        p0, p1, p2, p3 = P_[i - 1], P_[i], P_[i + 1], P_[i + 2]
        for k in range(n):
            t = k / n; t2, t3 = t * t, t * t * t
            out.append(tuple(.5 * ((2 * p1[j]) + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3) for j in (0, 1)))
    out.append(tuple(pts[-1]))
    return out

def frame(pts):
    L = [0]
    for i in range(1, len(pts)): L.append(L[-1] + math.dist(pts[i], pts[i - 1]))
    tot = L[-1]; res = []
    for i, p in enumerate(pts):
        a = pts[max(i - 1, 0)]; b = pts[min(i + 1, len(pts) - 1)]
        dx, dy = b[0] - a[0], b[1] - a[1]; d = math.hypot(dx, dy) or 1
        res.append((p, (-dy / d, dx / d), L[i] / tot))
    return res, tot

def poly(points):
    return "M" + " L".join(f"{x:.1f} {y:.1f}" for x, y in points) + " Z"

def tentacle(name, pts, w0, side, pal, suck=True, light=True):
    sp = catmull(pts); fr, tot = frame(sp)
    wid = lambda t: w0 * (1 - t) ** .85 + 7
    left = [(p[0] + n[0] * wid(t) / 2, p[1] + n[1] * wid(t) / 2) for p, n, t in fr]
    right = [(p[0] - n[0] * wid(t) / 2, p[1] - n[1] * wid(t) / 2) for p, n, t in fr]
    # rounded tip
    p, n, t = fr[-1]; r = wid(1) / 2; a0 = math.atan2(n[1], n[0])
    cap = [(p[0] + r * math.cos(a0 - k * math.pi / 8), p[1] + r * math.sin(a0 - k * math.pi / 8)) for k in range(9)]
    outline = poly(left + cap[1:-1] + right[::-1])
    s = side
    shade_edge = [(p[0] + s * n[0] * wid(t) / 2, p[1] + s * n[1] * wid(t) / 2) for p, n, t in fr]
    shade_in = [(p[0] + s * n[0] * wid(t) * .08, p[1] + s * n[1] * wid(t) * .08) for p, n, t in fr]
    g = [f'<g id="{name}">',
         f'<path d="{outline}" fill="{INK}" stroke="{INK}" stroke-width="{OUT}" stroke-linejoin="round"/>',
         f'<path d="{outline}" fill="{pal["base"]}"/>',
         f'<path d="{poly(shade_edge + shade_in[::-1])}" fill="{pal["shade"]}"/>']
    if light:
        hl = [(p[0] - s * n[0] * wid(t) * .26, p[1] - s * n[1] * wid(t) * .26) for p, n, t in fr if .04 < t < .62]
        g.append(f'<path d="M' + " L".join(f"{x:.1f} {y:.1f}" for x, y in hl) + f'" fill="none" stroke="{pal["light"]}" stroke-width="{max(w0 * .13, 5):.1f}" stroke-linecap="round" stroke-linejoin="round"/>')
    if suck:
        dist = tot * .2
        while dist < tot * .86:
            t = dist / tot; i = min(range(len(fr)), key=lambda k: abs(fr[k][2] - t)); p, n, _ = fr[i]
            w = wid(t); rr = w * .2
            if rr < 4: break
            cx, cy = p[0] + s * n[0] * w * .3, p[1] + s * n[1] * w * .3
            g.append(f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{rr + 3:.1f}" fill="{INK}"/><circle cx="{cx:.1f}" cy="{cy:.1f}" r="{rr:.1f}" fill="{SUCK}"/><circle cx="{cx + rr * .12:.1f}" cy="{cy + rr * .12:.1f}" r="{rr * .45:.1f}" fill="{HOLE}"/>')
            dist += rr * 2.7 + 6
    g.append("</g>")
    return "\n".join(g)

T = {
 "tentacle_back_l": ([(470, 540), (430, 690), (370, 830), (330, 930), (365, 975), (400, 955), (392, 925), (370, 935)], 70, 1, PB),
 "tentacle_back_r": ([(565, 540), (625, 700), (700, 830), (760, 905), (735, 960), (700, 950), (705, 920), (728, 928)], 70, -1, PB),
 "tentacle_c":      ([(512, 545), (520, 690), (500, 820), (470, 905), (505, 960), (552, 950), (556, 910), (530, 905), (522, 925)], 84, -1, P),
 "tentacle_l_2":    ([(455, 540), (400, 670), (320, 780), (240, 840), (180, 815), (172, 770), (205, 755), (220, 785)], 84, 1, P),
 "tentacle_r_1":    ([(560, 545), (620, 670), (710, 760), (810, 790), (870, 755), (868, 705), (835, 700), (830, 730)], 84, -1, P),
 "tentacle_l_1":    ([(420, 525), (330, 590), (215, 620), (120, 590), (85, 530), (112, 492), (150, 505), (142, 540)], 80, 1, P),
 "tentacle_raised": ([(390, 470), (300, 430), (232, 345), (215, 250), (250, 185), (295, 190), (300, 230), (268, 240)], 76, 1, P),
 "tentacle_coin":   ([(600, 515), (705, 560), (800, 540), (860, 488), (880, 430), (915, 405), (962, 410), (978, 445), (955, 470), (930, 455)], 80, -1, P),
}
ORDER = ["tentacle_back_l", "tentacle_back_r", "tentacle_c", "tentacle_l_2", "tentacle_r_1", "tentacle_l_1", "tentacle_raised", "coin", "tentacle_coin",
         "head", "blush", "eye_white_l", "eye_white_r", "pupil_l", "pupil_r", "eyelid_l", "eyelid_r", "brow_l", "brow_r", "mouth", "crown"]

HEAD = "M512 112 C690 112 772 248 760 384 C752 474 700 548 622 566 C560 580 464 580 402 566 C324 548 272 474 264 384 C252 248 334 112 512 112 Z"
parts = {}
for k, (pts, w, s, pal) in T.items(): parts[k] = tentacle(k, pts, w, s, pal)

parts["coin"] = f'''<g id="coin">
<circle cx="936" cy="330" r="78" fill="{INK}"/><circle cx="936" cy="330" r="70" fill="{GOLD}"/>
<path d="M936 260 A70 70 0 0 1 936 400 A52 70 0 0 0 936 260 Z" fill="{GOLDS}"/>
<circle cx="936" cy="330" r="48" fill="none" stroke="{GOLDS}" stroke-width="7"/>
<g fill="none" stroke="{GOLDS}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"><path d="M936 304 V362 M918 316 H954 M906 344 C910 360 922 366 936 366 C950 366 962 360 966 344"/></g>
<circle cx="936" cy="296" r="7" fill="none" stroke="{GOLDS}" stroke-width="6"/>
<path d="M884 318 A54 54 0 0 1 914 282" fill="none" stroke="{GOLDL}" stroke-width="9" stroke-linecap="round"/>
<g fill="#fff" stroke="{INK}" stroke-width="5" stroke-linejoin="round"><path d="M1000 228 L1008 248 L1028 256 L1008 264 L1000 284 L992 264 L972 256 L992 248 Z"/><path d="M858 236 L863 248 L875 253 L863 258 L858 270 L853 258 L841 253 L853 248 Z"/></g>
</g>'''

parts["head"] = f'''<g id="head">
<defs><clipPath id="cHead"><path d="{HEAD}"/></clipPath></defs>
<path d="{HEAD}" fill="{INK}" stroke="{INK}" stroke-width="{OUT + 2}" stroke-linejoin="round"/>
<g clip-path="url(#cHead)">
<rect x="240" y="90" width="560" height="520" fill="{P["shade"]}"/>
<ellipse cx="478" cy="318" rx="292" ry="262" fill="{P["base"]}"/>
<g fill="{P["spot"]}"><ellipse cx="660" cy="230" rx="30" ry="24"/><ellipse cx="700" cy="300" rx="18" ry="15"/><ellipse cx="612" cy="176" rx="15" ry="12"/><ellipse cx="330" cy="420" rx="16" ry="13"/><ellipse cx="720" cy="420" rx="22" ry="17" fill="{P["shade"]}"/></g>
<ellipse cx="380" cy="215" rx="78" ry="40" transform="rotate(-38 380 215)" fill="{P["light"]}"/>
<ellipse cx="340" cy="290" rx="14" ry="26" transform="rotate(-20 340 290)" fill="{P["light"]}"/>
<ellipse cx="405" cy="190" rx="20" ry="11" transform="rotate(-38 405 190)" fill="#fff"/>
<path d="M300 520 C380 560 640 562 724 520" fill="none" stroke="{P["shade"]}" stroke-width="14" stroke-linecap="round" opacity=".8"/>
</g></g>'''

parts["blush"] = f'<g id="blush" fill="#ff7fc0"><ellipse cx="342" cy="470" rx="34" ry="18"/><ellipse cx="690" cy="465" rx="30" ry="16"/></g>'

def eye(side, cx, cy, rx, ry):
    return f'''<g id="eye_white_{side}">
<defs><clipPath id="cEye{side}"><ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}"/></clipPath></defs>
<ellipse cx="{cx}" cy="{cy}" rx="{rx + 9}" ry="{ry + 9}" fill="{INK}"/>
<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="#fffaf0"/>
<g clip-path="url(#cEye{side})"><ellipse cx="{cx - 10}" cy="{cy - 14}" rx="{rx}" ry="{ry}" fill="none" stroke="#d6cbe8" stroke-width="22"/></g>
</g>'''
def pupil(side, cx, cy):
    return f'''<g id="pupil_{side}">
<circle cx="{cx}" cy="{cy}" r="43" fill="{INK}"/><circle cx="{cx}" cy="{cy}" r="37" fill="#ffcf33"/>
<path d="M{cx - 37} {cy} A37 37 0 0 0 {cx + 37} {cy} A37 26 0 0 1 {cx - 37} {cy} Z" fill="#ec9a12"/>
<circle cx="{cx + 2}" cy="{cy + 2}" r="22" fill="{INK}"/>
<circle cx="{cx - 12}" cy="{cy - 13}" r="10" fill="#fff"/><circle cx="{cx + 12}" cy="{cy + 12}" r="4.5" fill="#fff"/>
</g>'''
def lid(side, cx, cy, rx, ry, drop, tilt):
    # upper lid covering the top of the eye; animators scale it down for a blink
    top = cy - ry - 10
    y1, y2 = cy - ry + drop + tilt, cy - ry + drop - tilt
    return f'''<g id="eyelid_{side}">
<g clip-path="url(#cEye{side})"><path d="M{cx - rx - 12} {top} H{cx + rx + 12} V{y2} Q{cx} {cy - ry + drop + 22} {cx - rx - 12} {y1} Z" fill="{P["base"]}"/></g>
<path d="M{cx - rx + 4} {y1 + 2} Q{cx} {cy - ry + drop + 24} {cx + rx - 4} {y2 + 2}" fill="none" stroke="{INK}" stroke-width="10" stroke-linecap="round"/>
</g>'''
parts["eye_white_l"] = eye("l", 422, 372, 76, 88); parts["eye_white_r"] = eye("r", 606, 366, 72, 84)
parts["pupil_l"] = pupil("l", 444, 370); parts["pupil_r"] = pupil("r", 628, 362)
parts["eyelid_l"] = lid("l", 422, 372, 76, 88, 52, 8); parts["eyelid_r"] = lid("r", 606, 366, 72, 84, 30, -6)
parts["brow_l"] = f'<g id="brow_l"><path d="M338 262 C368 236 430 228 478 252 L472 268 C428 252 376 258 346 280 Z" fill="{INK}" stroke="{INK}" stroke-width="8" stroke-linejoin="round"/></g>'
parts["brow_r"] = f'<g id="brow_r"><path d="M548 236 C588 206 646 204 690 232 L682 250 C644 232 594 236 556 256 Z" fill="{INK}" stroke="{INK}" stroke-width="8" stroke-linejoin="round"/></g>'
MOUTH = "M430 476 C470 488 560 490 618 466 C624 470 626 478 620 486 C600 536 556 556 516 552 C472 548 444 520 430 476 Z"
parts["mouth"] = f'''<g id="mouth">
<defs><clipPath id="cMouth"><path d="{MOUTH}"/></clipPath></defs>
<path d="{MOUTH}" fill="{INK}" stroke="{INK}" stroke-width="{OUT}" stroke-linejoin="round"/>
<path d="{MOUTH}" fill="#3b0d3f"/>
<g clip-path="url(#cMouth)">
<ellipse cx="530" cy="560" rx="62" ry="36" fill="#ff6f9e"/><path d="M530 530 V552" stroke="#d9487a" stroke-width="6" stroke-linecap="round"/>
<path d="M420 460 C470 478 560 482 630 456 L630 500 C560 512 470 512 420 494 Z" fill="#fffaf0"/>
<path d="M500 480 V505 M540 480 V505" stroke="#d6cbe8" stroke-width="5"/>
</g>
<path d="M418 470 C424 462 432 462 436 470 M612 460 C618 452 628 454 630 462" fill="none" stroke="{INK}" stroke-width="8" stroke-linecap="round"/>
</g>'''
parts["crown"] = f'''<g id="crown" transform="rotate(17 600 118)">
<path d="M528 152 L538 86 L572 118 L600 50 L628 118 L662 86 L672 152 Z" fill="{INK}" stroke="{INK}" stroke-width="{OUT}" stroke-linejoin="round"/>
<path d="M528 152 L538 86 L572 118 L600 50 L628 118 L662 86 L672 152 Z" fill="{GOLD}"/>
<path d="M600 50 L628 118 L662 86 L672 152 L600 152 Z" fill="{GOLDS}"/>
<path d="M546 104 L556 132 M586 92 L596 126" stroke="{GOLDL}" stroke-width="7" stroke-linecap="round"/>
<rect x="520" y="134" width="160" height="30" rx="8" fill="{INK}" stroke="{INK}" stroke-width="8"/>
<rect x="524" y="138" width="152" height="22" rx="6" fill="{GOLDS}"/>
<g stroke="{INK}" stroke-width="5"><circle cx="538" cy="84" r="10" fill="{GOLD}"/><circle cx="600" cy="47" r="11" fill="{GOLD}"/><circle cx="662" cy="84" r="10" fill="{GOLD}"/>
<circle cx="600" cy="149" r="12" fill="#39e0c8"/><circle cx="556" cy="149" r="8" fill="#ff4f6d"/><circle cx="644" cy="149" r="8" fill="#ff4f6d"/></g>
<circle cx="596" cy="145" r="3.5" fill="#fff"/>
</g>'''

BG = f'''<g id="background">
<defs>
<radialGradient id="bgR" cx=".5" cy=".45" r=".75"><stop offset="0" stop-color="#1fc6c0"/><stop offset=".55" stop-color="#0b6b80"/><stop offset="1" stop-color="#062a45"/></radialGradient>
<radialGradient id="bgM" cx=".5" cy=".45" r=".7"><stop offset=".35" stop-color="#000"/><stop offset="1" stop-color="#fff"/></radialGradient>
<mask id="mDots"><rect width="1024" height="1024" fill="url(#bgM)"/></mask>
<pattern id="dots" width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><circle cx="9" cy="9" r="4.2" fill="#04223a"/></pattern>
</defs>
<rect width="1024" height="1024" fill="url(#bgR)"/>
<g fill="#5ff0e0" opacity=".16">{"".join(f'<path d="M512 470 L{512 + 1500 * math.cos(math.radians(a)):.0f} {470 + 1500 * math.sin(math.radians(a)):.0f} L{512 + 1500 * math.cos(math.radians(a + 7.5)):.0f} {470 + 1500 * math.sin(math.radians(a + 7.5)):.0f} Z"/>' for a in range(0, 360, 15))}</g>
<rect width="1024" height="1024" fill="url(#dots)" mask="url(#mDots)" opacity=".5"/>
<path d="{poly([(512 + (430 if k % 2 == 0 else 330) * math.cos(math.radians(k * 11.25 - 90)), 400 + (400 if k % 2 == 0 else 310) * math.sin(math.radians(k * 11.25 - 90))) for k in range(32)])}" fill="{INK}" stroke="{INK}" stroke-width="16" stroke-linejoin="round"/>
<path d="{poly([(512 + (430 if k % 2 == 0 else 330) * math.cos(math.radians(k * 11.25 - 90)), 400 + (400 if k % 2 == 0 else 310) * math.sin(math.radians(k * 11.25 - 90))) for k in range(32)])}" fill="#ffb02e"/>
<path d="{poly([(512 + (330 if k % 2 == 0 else 262) * math.cos(math.radians(k * 11.25 - 84)), 400 + (305 if k % 2 == 0 else 240) * math.sin(math.radians(k * 11.25 - 84))) for k in range(32)])}" fill="#ffd84a"/>
<ellipse cx="520" cy="985" rx="380" ry="34" fill="#04182a" opacity=".45"/>
<g fill="none" stroke="{INK}" stroke-width="6">{"".join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="#bff7f0" fill-opacity=".35"/>' for x, y, r in [(90, 160, 22), (140, 90, 12), (950, 170, 18), (985, 250, 10), (70, 760, 16), (960, 640, 24), (920, 720, 11), (120, 880, 9)])}</g>
<g fill="#fff">{"".join(f'<circle cx="{x - r * .35:.0f}" cy="{y - r * .35:.0f}" r="{r * .28:.0f}"/>' for x, y, r in [(90, 160, 22), (140, 90, 12), (950, 170, 18), (985, 250, 10), (70, 760, 16), (960, 640, 24), (920, 720, 11), (120, 880, 9)])}</g>
</g>'''

body = "\n".join(parts[k] for k in ORDER)
def page(inner, bg=True):
    return f'''<!DOCTYPE html><html><head><style>html,body{{margin:0;background:transparent}}svg{{display:block}}</style></head><body>
<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">{BG if bg else ""}{inner}</svg></body></html>'''
open("poster.html", "w").write(page(body))
open("kraken.svg", "w").write(f'<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">{BG}{body}</svg>')
# one page per layer (all parts present so clip-path defs resolve, only one visible)
for k in ORDER:
    vis = "\n".join(parts[j] if j == k else parts[j].replace(f'<g id="{j}"', f'<g id="{j}" visibility="hidden"', 1) for j in ORDER)
    open(f"layer_{k}.html", "w").write(page(vis, bg=False))
open("layer_background.html", "w").write(page("", bg=True))
json.dump(ORDER, open("order.json", "w"))
print("ok", len(ORDER))
