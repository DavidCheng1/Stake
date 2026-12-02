# Exports the kraken face markup + tentacle data from gen.py into src/kraken/ (then run node tools/build.js).
import json, re, importlib.util, os
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, "..", "..", "src", "kraken")
spec = importlib.util.spec_from_file_location("gen", os.path.join(HERE, "gen.py")); gen = importlib.util.module_from_spec(spec); spec.loader.exec_module(gen)
P, INK = gen.P, gen.INK
def pre(s):
    s = re.sub(r'id="', 'id="kr-', s)
    return s.replace('url(#c', 'url(#kr-c')
def eyeid(side, cx, cy, rx, ry):
    return f'''<g id="kr-lid-{side}"><g clip-path="url(#kr-cEye{side})"><path id="kr-lidf-{side}" fill="{P["base"]}"/></g><path id="kr-lidl-{side}" fill="none" stroke="{INK}" stroke-width="10" stroke-linecap="round"/></g>'''
wow = f'''<g id="kr-wow" visibility="hidden"><defs><clipPath id="kr-cWow"><ellipse cx="524" cy="512" rx="40" ry="46"/></clipPath></defs>
<ellipse cx="524" cy="512" rx="49" ry="55" fill="{INK}"/><ellipse cx="524" cy="512" rx="40" ry="46" fill="#3b0d3f"/>
<g clip-path="url(#kr-cWow)"><ellipse cx="524" cy="556" rx="34" ry="22" fill="#ff6f9e"/></g></g>'''
head = "\n".join(pre(gen.parts[k]) for k in ["head", "blush", "eye_white_l", "eye_white_r"])
svg = f'''<svg class="kr-svg" viewBox="-51 -51 1126 1126" aria-hidden="true"><g id="kr-headg">
{head}
<g id="kr-pl">{pre(gen.parts["pupil_l"])}</g><g id="kr-pr">{pre(gen.parts["pupil_r"])}</g>
{eyeid("l", 422, 372, 76, 88)}{eyeid("r", 606, 366, 72, 84)}
<g id="kr-brows">{pre(gen.parts["brow_l"])}{pre(gen.parts["brow_r"])}</g>
<g id="kr-grin">{pre(gen.parts["mouth"])}</g>{wow}
<g id="kr-crownw">{pre(gen.parts["crown"])}</g>
</g></svg>'''
T = {k: {"pts": v[0], "w": v[1], "side": v[2], "back": v[3] is gen.PB} for k, v in gen.T.items()}
order = ["tentacle_back_l", "tentacle_back_r", "tentacle_c", "tentacle_l_2", "tentacle_r_1", "tentacle_l_1", "tentacle_raised", "tentacle_coin"]
data = {"T": [dict(name=k, **T[k]) for k in order], "P": gen.P, "PB": gen.PB}
open(os.path.join(OUT, "kraken_markup.html"), "w").write(f'<div class="kraken" id="kraken" aria-hidden="true"><canvas class="kr-c" id="krC"></canvas>{svg}</div>')
open(os.path.join(OUT, "kraken_data.json"), "w").write(json.dumps(data, separators=(",", ":")))
print("ok", len(svg))
