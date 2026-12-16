/* The big pictures around the reels: start screen, bonus page, bonus start (a lotus window builds itself out of flying pieces and
   opens again) and the total win with Lian. Its own part, so another game can use it with other art: pictures in assets/scene
   (made by flower-dynasty/build_scenes.py), look in scenes.css. Scenes.use(...) gives it what it needs from the game. */
const Scenes = (() => {
  const DIR = "assets/scene/", RM = matchMedia("(prefers-reduced-motion: reduce)").matches, rand = (a, b) => a + Math.random() * (b - a), later = ms => new Promise(r => setTimeout(r, ms)), $1 = (e, s) => e.querySelector(s);
  let g, size = [1920, 1080, 1], port = false; const all = [];
  function make(id, html, cls = "") {
    const e = document.createElement("div"); e.id = id; e.className = "sc " + cls; e.hidden = true; e.innerHTML = html; document.body.append(e); all.push(e); return e;
  }
  function fit(isPort, h, k) {
    port = isPort; size = [port ? 1080 : 1920, h, k];
    all.forEach(e => { e.classList.toggle("tall", port); const s = $1(e, ".sc-stage"); s.style.cssText = `width:${size[0]}px;height:${h}px;transform:translate(-50%,-50%) scale(${k})`; });
  }
  // petals that keep falling behind or in front of a scene
  const drift = (n, big = 1) => RM ? "" : `<div class="sc-petals">${Array.from({ length: n }, () => `<i style="left:${rand(-4, 100).toFixed(1)}%;--s:${(rand(3, 6.4) * big).toFixed(1)}vmin;--t:${rand(9, 17).toFixed(1)}s;--d:-${rand(0, 17).toFixed(1)}s;--x:${Math.round(rand(-160, 220))}px;--r:${Math.round(rand(-500, 500))}deg"></i>`).join("")}</div>`;

  // ---------- panels: the same tall frames on the start screen and on the bonus page; on phones they lie on their side ----------
  const panel = (key, art, name, text, foot = "") => `<div class="panel ${key}"><i class="pn-bg"></i><div class="pn-art">${art}</div><div class="pn-txt"><b>${name}</b><p>${text}</p>${foot}</div></div>`;
  const pic = n => `<img src="assets/sym/${n}.webp" alt="" draggable="false">`, HER = `<div class="pn-her"><img src="assets/lian.webp" alt="" draggable="false"></div>`;
  const ART = { lantern: `<i class="pn-glow"></i><span class="swing">${pic("bonus")}</span>`, lotus: `<i class="pn-glow"></i><span class="bloom">${pic("lotus1")}${pic("lotus2")}${pic("lotus3")}</span>`, full: `<i class="pn-glow"></i><span class="breath">${pic("lotus3")}</span>`, her: HER };
  const live = (page, lian) => page.querySelectorAll(".pn-her:not(.live)").forEach(h => { if (!lian) return; const c = document.createElement("canvas"); h.append(c); h.classList.add("live"); lian.show(c, [96, -42, 400, 560]); });

  const intro = make("intro", `<div class="sc-back"></div>${drift(12)}<div class="sc-stage">
    <img class="pg-logo" src="assets/ui/logo.webp" alt="Flower Dynasty" draggable="false">
    <div class="panels">${panel("rose", ART.lotus, "Lotuses bloom", "A lotus is wild. Every win it joins opens it one stage, it stays in place and the reels spin again.")}${panel("violet", HER, "Lian steps in", "After full bloom she fills the whole reel as a wild, starting at ×5.")}${panel("amber", ART.lantern, "Lantern Festival", "3 lanterns start 8 free spins. Every lotus stays until the end.")}</div>
    <p class="go">Press anywhere to continue</p></div>`, "page"); intro.hidden = false;

  const shop = make("shop", `<div class="sc-back"><i></i></div>${drift(8)}<div class="sc-stage"></div>`, "page"); shop.setAttribute("role", "dialog"); shop.setAttribute("aria-modal", "true"); shop.setAttribute("aria-label", "Bonus");
  /* o = { offers: [{ key, art, name, text, price, button, on, pick }], bet, less, more (undefined = not possible), top, ask: { text, yes, go } } */
  function openShop(o) {
    const T = g.text, s = $1(shop, ".sc-stage"), list = o.ask ? o.offers.filter(x => x.key === o.ask.key) : o.offers;
    s.innerHTML = `<h2>${T("Bonus")}</h2><p class="pg-top">${T(o.top)}</p><button class="sc-x" aria-label="${T("Close")}"><img src="assets/ui/close.webp" alt=""></button>
      <div class="panels${o.ask ? " one" : ""}">${list.map(x => panel(`${x.look}${x.on ? " on" : ""}`, ART[x.art], T(x.name), o.ask ? o.ask.text : T(x.text), o.ask ? `<div class="pn-row"><button class="pn-btn yes">${o.ask.yes}</button><button class="pn-btn plain no">${T("Cancel")}</button></div>`
        : `<div class="pn-foot"><strong>${x.price}</strong><button class="pn-btn">${T(x.button)}</button></div>`)).join("")}</div>
      ${o.ask ? "" : `<div class="pg-bet"><button class="less" aria-label="${T("Lower bet")}">−</button><span><small>${T("Bet")}</small><b>${o.bet}</b></span><button class="more" aria-label="${T("Raise bet")}">+</button></div>`}`;
    const fresh = shop.hidden; shop.hidden = false; shop.classList.toggle("fresh", fresh); shop.classList.toggle("asking", !!o.ask); live(shop, g.lian()); $1(s, ".sc-x").onclick = () => o.ask ? o.back() : closeShop();
    if (o.ask) { $1(s, ".yes").onclick = () => { closeShop(); o.ask.go(); }; $1(s, ".no").onclick = o.back; $1(s, ".yes").focus({ preventScroll: true }); return; }
    s.querySelectorAll(".panel").forEach((p, i) => { p.onclick = () => list[i].pick(); });
    for (const k of ["less", "more"]) { const b = $1(s, "." + k); b.disabled = !o[k]; b.onclick = o[k]; } if (fresh) $1(s, ".sc-x").focus({ preventScroll: true });
  }
  const closeShop = () => { shop.hidden = true; $1(shop, ".sc-stage").innerHTML = ""; };

  // ---------- the lotus window, taken apart: a disc, 8 lotuses, 8 outer petals and 8 pairs of leaves. Measures in pixels of the 1254 x 1254 art ----------
  const MID = [627.5, 594], DEG = Math.PI / 180, at = (r, a) => [MID[0] + r * Math.sin(a), MID[1] - r * Math.cos(a)];
  const rim = a => { const t = Math.abs(a) / (22.5 * DEG) % 2; return 446 - 48 * (t > 1 ? 2 - t : t); };
  const arc = (r, a, b, n = 10) => Array.from({ length: n + 1 }, (_, i) => { const x = a + (b - a) * i / n; return at(r(x), x); });
  const LEAF = [[398, 98], [447, 104], [480, 150], [520, 128], [566, 140], [532, 184], [494, 240], [468, 254], [446, 238], [416, 190]].map(([x, y]) => [x - MID[0], y - MID[1]]);
  const PIECES = [{ pts: arc(() => 258, 0, 360 * DEG, 48), ring: 0 }];
  for (let k = 0; k < 8; k++) {
    const a = k * 45 * DEG, w = 23 * DEG, o = 20 * DEG; PIECES.push({ pts: [...arc(x => rim(x) + 8, a - w, a + w), ...arc(() => 248, a + w, a - w)], ring: 1, k }, { pts: [...arc(() => 620, a - o, a + o), ...arc(x => rim(x) - 12, a + o, a - o)], ring: 2, k });
    const turn = ([x, y], n) => n ? turn([-y, x], n - 1) : [x, y], q = k >> 1; PIECES.push({ pts: LEAF.map(([x, y]) => turn([k % 2 ? x : -x, y], q)).map(([x, y]) => [x + MID[0], y + MID[1]]), ring: 3, k });
  }
  const pieces = PIECES.map(({ pts, ring, k = 0 }) => {
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x = Math.max(0, Math.min(...xs)), y = Math.max(0, Math.min(...ys)), w = Math.min(1254, Math.max(...xs)) - x, h = Math.min(1254, Math.max(...ys)) - y, pc = v => (v * 100).toFixed(2) + "%";
    return { ring, k, mid: [(x + w / 2) / 1254, (y + h / 2) / 1254], html: `<i class="sc-piece" style="left:${pc(x / 1254)};top:${pc(y / 1254)};width:${pc(w / 1254)};height:${pc(h / 1254)};background-size:${pc(1254 / w)} ${pc(1254 / h)};background-position:${pc(x / (1254 - w))} ${pc(y / (1254 - h))};clip-path:polygon(${pts.map(([a, b]) => `${pc((a - x) / w)} ${pc((b - y) / h)}`).join(",")})"></i>` };
  });
  const gate = make("gate", `<div class="sc-dim"></div><div class="sc-stage"><i class="sc-rays"></i><div class="sc-win">${pieces.map(p => p.html).join("")}</div><div class="sc-num"><b></b><small></small></div><div class="sc-plate"><b></b><small></small></div><p class="go"></p></div><i class="sc-flash"></i>${drift(14, 1.3)}`);
  const win = $1(gate, ".sc-win"), parts = [...win.children];

  // from = [[x, y]] places on the screen where the pieces come from (the lanterns); cover() runs while nothing behind can be seen
  async function bonusStart({ from = [], count, word, name, sub, hint, cover, hold = 7000 }) {
    const [num, plate, go] = [".sc-num", ".sc-plate", ".go"].map(s => $1(gate, s)), quick = g.turbo() ? .6 : 1;
    num.firstChild.textContent = count; num.lastChild.textContent = word; plate.firstChild.textContent = name; plate.lastChild.textContent = sub; go.textContent = hint; gate.classList.remove("built", "open"); gate.hidden = false; g.unskip();
    const box = win.getBoundingClientRect(), k = box.width / win.offsetWidth, W = win.offsetWidth; if (!from.length) from = [[0, .1], [1, .25], [.02, .9], [.98, .85]].map(([x, y]) => [x * innerWidth, y * innerHeight]);
    const start = [0, 320, 760, 1420], step = [0, 75, 80, 45], len = [700, 640, 680, 420]; let live = true;
    const fly = RM ? [] : parts.map((e, i) => {
      const p = pieces[i], s = from[(i * 3 + p.ring) % from.length], dx = (s[0] - box.left) / k - p.mid[0] * W, dy = (s[1] - box.top) / k - p.mid[1] * W, delay = (start[p.ring] + p.k * step[p.ring]) * quick, a = Math.atan2(p.mid[1] - .474, p.mid[0] - .5);
      setTimeout(() => { if (live && !gate.hidden) g.sound.play("stop", .22, .9 + i * .03); }, delay + len[p.ring] * quick * .8);
      if (p.ring === 3) return e.animate([{ scale: 0, rotate: "-50deg", opacity: 0 }, { scale: 1.2, rotate: "6deg", opacity: 1, offset: .65 }, { scale: 1, rotate: "0deg", opacity: 1 }], { duration: len[3] * quick, delay, fill: "backwards", easing: "ease-out" });
      return e.animate([{ translate: `${dx}px ${dy}px`, rotate: "-230deg", scale: .1, opacity: 0, filter: "brightness(2.2)" }, { opacity: 1, offset: .18 }, { translate: `${Math.cos(a - .7) * 260 + dx * .16}px ${Math.sin(a - .7) * 260 + dy * .16}px`, rotate: "-70deg", scale: .85, filter: "brightness(1.3)", offset: .6 }, { translate: "0 0", rotate: "0deg", scale: 1, opacity: 1, filter: "brightness(1)" }], { duration: len[p.ring] * quick, delay, fill: "backwards", easing: "cubic-bezier(.35, 0, .25, 1)" });
    });
    setTimeout(cover, RM ? 0 : 500 * quick); if (fly.length) await Promise.race([Promise.all(fly.map(a => a.finished.catch(() => {}))), g.wait(6000)]); live = false; fly.forEach(a => a.finish()); g.unskip();
    gate.classList.add("built"); g.sound.play("start", .9); await later(RM ? 0 : 350); await g.wait(g.turbo() ? Math.min(hold, 1600) : hold); g.unskip();
    // it opens like a flower: every piece glides outwards past the camera
    gate.classList.add("open"); g.sound.play("lotus", .7, .9);
    if (!RM) await Promise.race([later(1100), Promise.all(parts.map((e, i) => { const p = pieces[i], x = p.mid[0] - .5, y = p.mid[1] - .474; return e.animate([{ translate: "0 0", scale: 1, opacity: 1 }, { translate: `${x * 2300}px ${y * 2300}px`, scale: p.ring ? 1.9 : 3, rotate: `${p.ring ? 35 : 0}deg`, opacity: 0 }], { duration: 760, delay: [0, 110, 60, 20][p.ring], fill: "both", easing: "cubic-bezier(.45, 0, .8, .6)" }).finished.catch(() => {}); }))]);
    else await later(200);
    gate.hidden = true; parts.forEach(e => e.getAnimations().forEach(a => a.cancel()));
  }

  // ---------- the total of a bonus: Lian on her lotus ----------
  const sum = make("total", `<div class="sc-scene"><i></i></div>${drift(16, 1.2)}<div class="sc-stage"><div class="sc-sum"><small></small><b></b><span></span></div></div>`);
  async function total({ top, amount, sub, ms, hold, cover }) {
    const [a, b, c] = $1(sum, ".sc-sum").children; a.textContent = top; c.textContent = sub; g.fit(b, port ? 940 : 1000, port ? 150 : 128, g.money(amount)); b.textContent = g.money(ms ? 0 : amount); sum.classList.remove("out", "end"); sum.hidden = false; g.sound.duck(true); g.unskip(); setTimeout(cover, 450);
    if (ms) { g.sound.play("winbig", .8); await later(350); await g.count(b, amount, ms); g.unskip(); } b.textContent = g.money(amount); sum.classList.add("end"); await g.wait(hold); sum.classList.add("out"); await later(RM ? 0 : 380); sum.hidden = true; g.sound.duck(false); g.unskip();
  }
  return { fit, use(o) { g = o; }, live, intro, openShop, closeShop, shopOpen: () => !shop.hidden, bonusStart, total, el: [gate, sum] };
})();
