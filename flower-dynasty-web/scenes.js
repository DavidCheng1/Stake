/* The big pictures around the reels: start screen, bonus page, bonus start (a lotus window builds itself out of flying pieces and
   opens again) and the total win. Its own part, so another game can use it with other art: pictures in assets/scene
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
  const ART = { lantern: `<i class="pn-glow"></i><span class="swing">${pic("bonus")}</span>`, lotus: `<i class="pn-glow"></i><span class="bloom">${pic("lotus1")}${pic("lotus2")}${pic("lotus3")}</span>`, full: `<i class="pn-glow"></i><span class="breath">${pic("lotus3")}</span>`, her: HER, gate: `<i class="pn-glow"></i><span class="pn-gate"><img src="assets/scene/gate-door.webp" alt="" draggable="false"><img src="assets/scene/gate-ring.webp" alt="" draggable="false"></span>`, dance: `<i class="pn-glow"></i><span class="pn-dance">${[1, 2, 3].map(n => `<img src="assets/reel/${n}/still.webp" alt="" draggable="false">`).join("")}</span>` };
  const live = (page, lian) => page.querySelectorAll(".pn-her:not(.live)").forEach(h => { if (!lian) return; const c = document.createElement("canvas"); h.append(c); h.classList.add("live"); lian.show(c, [96, -42, 400, 560]); });

  const intro = make("intro", `<div class="sc-back"></div>${drift(12)}<div class="sc-stage">
    <img class="pg-logo" src="assets/ui/logo.webp" alt="Flower Dynasty" draggable="false">
    <div class="panels">${panel("rose", ART.lotus, "Lotuses bloom", "A lotus is wild. Every win it joins opens it one stage, it stays in place and the reels spin again.")}${panel("violet", HER, "Lian steps in", "She fills a whole reel as a wild, ×5 or more. What she holds is her gift: bud, petal or fan.")}${panel("amber", ART.lantern, "Lantern Festival", "3 lanterns start 8 free spins. Every lotus stays until the end.")}</div>
    <p class="go">Press anywhere to continue</p></div>`, "page"); intro.hidden = false;

  const shop = make("shop", `<div class="sc-back"><i></i></div>${drift(8)}<div class="sc-stage"></div>`, "page"); shop.setAttribute("role", "dialog"); shop.setAttribute("aria-modal", "true"); shop.setAttribute("aria-label", "Bonus");
  /* o = { offers: [{ key, art, name, text, price, button, on, pick }], bet, less, more (undefined = not possible), top, ask: { text, yes, go } } */
  function openShop(o) {
    const T = g.text, s = $1(shop, ".sc-stage"), list = o.ask ? o.offers.filter(x => x.key === o.ask.key) : o.offers;
    s.innerHTML = `<h2>${T("Bonus")}</h2><p class="pg-top">${T(o.top)}</p><button class="sc-x" aria-label="${T("Close")}"><img src="assets/ui/close.webp" alt=""></button>
      <div class="panels${o.ask ? " one" : list.length > 3 ? " many" : ""}">${list.map(x => panel(`${x.look}${x.on ? " on" : ""}`, ART[x.art], T(x.name), o.ask ? o.ask.text : T(x.text), o.ask ? `<div class="pn-row"><button class="pn-btn yes">${o.ask.yes}</button><button class="pn-btn plain no">${T("Cancel")}</button></div>`
        : `<div class="pn-foot"><strong>${x.price}</strong><button class="pn-btn">${T(x.button)}</button></div>`)).join("")}</div>
      ${o.ask ? "" : `<div class="pg-bet"><button class="less" aria-label="${T("Lower bet")}">−</button><span><small>${T("Bet")}</small><b>${o.bet}</b></span><button class="more" aria-label="${T("Raise bet")}">+</button></div>`}`;
    const fresh = shop.hidden; shop.hidden = false; shop.classList.toggle("fresh", fresh); shop.classList.toggle("asking", !!o.ask); live(shop, g.lian()); $1(s, ".sc-x").onclick = () => o.ask ? o.back() : closeShop();
    const tiny = document.body.classList.contains("tiny"), many = list.length > 3, amounts = [[".many .panel:not(:last-child) .pn-foot strong, .pn-foot strong", many ? (port ? [186, 44] : tiny ? [300, 66] : [280, 42]) : port ? [300, 52] : tiny ? [490, 66] : [346, 44]], [".pg-bet b", port ? [430, 58] : tiny ? [560, 62] : [330, 44]]];
    for (const [q, how] of amounts) s.querySelectorAll(q).forEach(e => g.fit(e, ...how)); // long amounts (pesos, rupiah) get smaller letters instead of pushing the button away
    if (o.ask) { $1(s, ".yes").onclick = () => { closeShop(); o.ask.go(); }; $1(s, ".no").onclick = o.back; $1(s, ".yes").focus({ preventScroll: true }); return; }
    s.querySelectorAll(".panel").forEach((p, i) => { p.onclick = () => list[i].pick(); });
    for (const k of ["less", "more"]) { const b = $1(s, "." + k); b.disabled = !o[k]; b.onclick = o[k]; } if (fresh) $1(s, ".sc-x").focus({ preventScroll: true });
  }
  const closeShop = () => { shop.hidden = true; $1(shop, ".sc-stage").innerHTML = ""; };

  // ---------- the lotus window: 41 whole parts of six kinds, from back to front. Sizes and places in pixels of a window 1254 wide, the same as PARTS in build_scenes.py ----------
  // size, distance from the middle, first angle, how many | when the kind begins, time between two parts, time of one part (ms) | its sound, volume and first pitch
  const KINDS = {
    petal: { w: 393, h: 328, r: 455, a: 0, n: 8, at: 0, step: 95, ms: 720, play: ["petal", .5, .75] }, leaf: { w: 249, h: 151, r: 500, a: 22.5, n: 8, at: 1250, step: 55, ms: 460, play: ["leaf", .4, .9] },
    slim: { w: 118, h: 280, r: 340, a: 22.5, n: 8, at: 900, step: 55, ms: 480, play: ["glass", .26, .75] }, lotus: { w: 236, h: 233, r: 345, a: 0, n: 8, at: 1650, step: 85, ms: 480, play: ["plate", .5, 1] },
    gem: { w: 63, h: 67, r: 452, a: 22.5, n: 8, at: 2350, step: 35, ms: 300, play: ["gem", .2, 1] }, disc: { w: 510, h: 497, r: 0, a: 0, n: 1, at: 2700, step: 0, ms: 520 } };
  const SCALE = [1, 1.189, 1.335, 1.498, 1.782, 2, 2.378, 2.67]; // the notes of the music (D minor pentatonic), so the parts play along
  const pieces = Object.entries(KINDS).flatMap(([kind, d]) => Array.from({ length: d.n }, (_, k) => {
    const deg = d.a + k * 360 / d.n, x = Math.sin(deg * Math.PI / 180) * d.r / 1254, y = -Math.cos(deg * Math.PI / 180) * d.r / 1254, pc = v => (v * 100).toFixed(2) + "%";
    return { kind, d, k, x, y, html: `<img class="sc-part" src="${DIR}w-${kind}.webp" alt="" draggable="false" style="left:${pc(.5 + x - d.w / 2508)};top:${pc(.5 + y - d.h / 2508)};width:${pc(d.w / 1254)};transform:rotate(${deg}deg)">` };
  }));
  // how a part of each kind comes to its place (W = width of the window, dx, dy = the way to the lantern it comes from)
  const LAND = [{ scale: 1.1, filter: "brightness(1.7)", offset: .8 }, { scale: 1, filter: "brightness(1)" }];
  const COME = {
    petal: (p, W, dx, dy) => [{ translate: `${dx}px ${dy}px`, rotate: "-200deg", scale: .12, opacity: 0, filter: "brightness(2)" }, { opacity: 1, offset: .15 }, { translate: `${p.x * W * .45 + dx * .12}px ${p.y * W * .45 + dy * .12}px`, rotate: "-36deg", scale: .95, offset: .56 }, { translate: "0 0", rotate: "0deg", ...LAND[0], opacity: 1 }, { translate: "0 0", rotate: "0deg", ...LAND[1], opacity: 1 }],
    slim: (p, W) => [{ translate: `${-p.x * W}px ${-p.y * W}px`, scale: .1, opacity: 0, filter: "brightness(2)" }, { opacity: 1, offset: .3 }, { translate: `${p.x * W * .05}px ${p.y * W * .05}px`, ...LAND[0] }, { translate: "0 0", opacity: 1, ...LAND[1] }],
    leaf: () => [{ scale: 0, rotate: "-70deg", opacity: 0 }, { scale: 1.16, rotate: "7deg", opacity: 1, filter: "brightness(1.5)", offset: .62 }, { scale: 1, rotate: "0deg", opacity: 1, filter: "brightness(1)" }],
    lotus: () => [{ rotate: "y 200deg", scale: .2, opacity: 0, filter: "brightness(1.8)" }, { opacity: 1, offset: .2 }, { rotate: "y 0deg", ...LAND[0] }, { rotate: "y 0deg", opacity: 1, ...LAND[1] }],
    gem: () => [{ scale: 0, opacity: 0, filter: "brightness(3)" }, { scale: 2.1, opacity: 1, offset: .55 }, { scale: 1, opacity: 1, filter: "brightness(1)" }],
    disc: () => [{ scale: 3.4, rotate: "-40deg", opacity: 0, easing: "cubic-bezier(.5, 0, .9, .6)" }, { opacity: 1, offset: .45 }, { scale: 1, rotate: "0deg", opacity: 1 }] };
  const gate = make("gate", `<div class="sc-dim"></div><div class="sc-stage"><i class="sc-rays"></i><div class="sc-win">${pieces.map(p => p.html).join("")}</div><div class="sc-num"><b></b><small></small></div><div class="sc-plate"><b></b><small></small></div><p class="go"></p></div><i class="sc-flash"></i>${drift(14, 1.3)}`);
  const win = $1(gate, ".sc-win"), parts = [...win.children];

  // the heroine's flower leaves her hand, climbs in an arc to the middle of the window, opens on the way (six steps in assets/win/lotus.webp) and waits there, glowing, until the centre falls in
  // seed = { x, y, w, img }: place and width on the screen, and the picture it has in her hand
  function fly(seed, x, y, w, ms) {
    const e = document.createElement("div"), k = seed.w / w, up = Math.min(seed.y, y) - innerHeight * .07; e.className = "sc-fly"; e.style.cssText = `left:${x}px;top:${y}px;width:${w}px`;
    e.innerHTML = `<div><i class="glow"></i><img src="${seed.img}" alt="">${[2, 3, 4, 5].map(n => `<i class="step" style="background-position:${n % 3 * 50}% ${n > 2 ? 100 : 0}%"></i>`).join("")}</div>`; gate.append(e); const [inner] = e.children, steps = [...inner.children].slice(1), o = { duration: ms, fill: "both" };
    e.animate([{ translate: `${seed.x - x}px 0` }, { translate: "0 0" }], { ...o, easing: "cubic-bezier(.45, 0, .35, 1)" });
    inner.animate([{ translate: `0 ${seed.y - y}px`, scale: k, rotate: "0deg", easing: "cubic-bezier(.2, .7, .4, 1)" }, { translate: `0 ${up - y}px`, scale: k + (1 - k) * .4, rotate: "-9deg", offset: .5, easing: "cubic-bezier(.5, 0, .6, 1)" }, { translate: "0 0", scale: 1, rotate: "0deg" }], o);
    steps.forEach((s, i) => { const at = i * .2, next = i < steps.length - 1 ? [{ opacity: 1, offset: Math.min(.98, at + .26) }, { opacity: 0 }] : [{ opacity: 1 }]; s.animate([{ opacity: i ? 0 : 1 }, { opacity: i ? 0 : 1, offset: at }, { opacity: 1, offset: at + .1 }, ...next], o); });
    for (let i = 0; i < 16; i++) setTimeout(() => { if (!e.isConnected) return; const b = inner.getBoundingClientRect(), p = document.createElement("i"), r = Math.random(); p.className = "sc-trail"; p.style.cssText = `left:${b.x + b.width * (.2 + .6 * r)}px;top:${b.y + b.height * .6}px;width:${18 + r * 22}px`; gate.append(p);
      p.animate([{ rotate: `${r * 360}deg`, opacity: 1 }, { translate: `${(r - .5) * 160 + 40}px ${120 + r * 160}px`, rotate: `${r * 900}deg`, opacity: 0 }], { duration: 1000 + r * 700, easing: "ease-out" }).finished.then(() => p.remove(), () => p.remove()); }, i * ms / 17);
    return e;
  }

  // from = [[x, y]] places on the screen where the pieces come from (the lanterns); cover() runs while the petals of the gust hide the reels
  async function bonusStart({ from = [], seed, count, word, name, sub, hint, cover, hold = 7000 }) {
    const [num, plate, go] = [".sc-num", ".sc-plate", ".go"].map(s => $1(gate, s)), quick = g.turbo() ? .6 : 1;
    num.firstChild.textContent = count; num.lastChild.textContent = word; plate.firstChild.textContent = name; plate.lastChild.textContent = sub; go.textContent = hint; gate.classList.remove("built", "open"); gate.hidden = false; g.unskip();
    const box = win.getBoundingClientRect(), k = box.width / win.offsetWidth, W = win.offsetWidth; if (!from.length) from = [[0, .1], [1, .25], [.02, .9], [.98, .85]].map(([x, y]) => [x * innerWidth, y * innerHeight]);
    let live = true; const lead = seed && !RM ? 900 * quick : 0, flower = lead ? fly(seed, box.x + box.width / 2, box.y + box.height / 2, box.width * .42, lead * 1.12) : null;
    const come = RM ? [] : parts.map((e, i) => {
      const p = pieces[i], { at, step, ms, play } = p.d, s = from[p.k % from.length], delay = lead + (at + p.k * step) * quick;
      if (play) setTimeout(() => { if (live && !gate.hidden) g.sound.play(play[0], play[1], play[2] * SCALE[p.k]); }, delay + ms * quick * .66);
      return e.animate(COME[p.kind](p, W, (s[0] - box.left) / k - (.5 + p.x) * W, (s[1] - box.top) / k - (.5 + p.y) * W), { duration: ms * quick, delay, fill: "backwards", easing: "ease-out" });
    });
    if (come.length) await Promise.race([Promise.all(come.map(a => a.finished.catch(() => {}))), g.wait(6000 + lead)]); live = false; come.forEach(a => a.finish()); g.unskip(); flower?.animate([{ opacity: 1, scale: 1 }, { opacity: 0, scale: 1.5 }], { duration: 260, fill: "forwards" }).finished.then(() => flower.remove(), () => flower.remove());
    // the middle is the last part: it falls in with the gong, and everything around it feels the blow
    gate.classList.add("built"); g.sound.play("start", .9); if (!RM) parts.forEach((e, i) => { const p = pieces[i]; if (p.d.r) e.animate([{ translate: "0 0" }, { translate: `${p.x * 62}px ${p.y * 62}px`, offset: .22 }, { translate: "0 0" }], { duration: 620, easing: "ease-out" }); }); await later(RM ? 0 : 350); await g.wait(g.turbo() ? Math.min(hold, 1600) : hold); g.unskip();
    // a strong wind takes it apart: the petals are blown away from left to right, and behind them the world is another one (g.gust)
    gate.classList.add("open"); g.sound.play("lotus", .5, .9); const ms = g.turbo() ? 1400 : 2300, wind = g.gust({ ms, cover });
    if (!RM) parts.forEach(e => { const p = pieces[parts.indexOf(e)], r = Math.random(), far = 1500 + r * 900; e.animate([{ translate: "0 0", rotate: "0deg", scale: 1, opacity: 1 }, { translate: `${18 + p.x * 40}px ${-10 - r * 14}px`, rotate: `${4 + r * 6}deg`, offset: .22 }, { opacity: 1, offset: .7 }, { translate: `${far}px ${p.y * 700 + (r - .6) * 620}px`, rotate: `${p.d.r ? 160 + r * 320 : 70}deg`, scale: p.d.r ? .8 + r * .7 : 1.5, opacity: 0 }], { duration: ms * (.42 + r * .1), delay: ms * (.06 + (p.x + .5) * .16 + (p.d.r ? 0 : .06)), fill: "both", easing: "cubic-bezier(.5, 0, .8, .7)" }); });
    await Promise.race([wind, later(ms + 1500)]);
    gate.hidden = true; parts.forEach(e => e.getAnimations().forEach(a => a.cancel()));
  }

  // ---------- the total of a bonus: the lotus window turns behind the amount ----------
  const sum = make("total", `<div class="sc-scene"><i class="sc-rays"></i><i class="sc-wheel"></i><i class="sc-wheel in"></i><i class="sc-shade"></i></div>${drift(9, 1.1)}${drift(15, 1.2).replaceAll("<i ", `<i class="sc-coin" `)}<div class="sc-stage"><div class="sc-sum"><small></small><b></b><span></span></div></div>`);
  async function total({ top, amount, sub, ms, hold, cover, after }) {
    const [a, b, c] = $1(sum, ".sc-sum").children; a.textContent = top; c.textContent = sub; g.fit(b, port ? 940 : 1000, port ? 150 : 128, g.money(amount)); b.textContent = g.money(ms ? 0 : amount); sum.classList.remove("out", "end"); sum.hidden = false; g.sound.duck(true); g.unskip(); setTimeout(cover, 450);
    if (ms) { g.sound.play("winbig", .8); await later(350); await g.count(b, amount, ms); g.unskip(); } b.textContent = g.money(amount); sum.classList.add("end"); await g.wait(hold); sum.classList.add("out"); const back = after?.(); await later(RM ? 0 : 380); sum.hidden = true; g.sound.duck(false); g.unskip(); await back;
  }
  return { fit, use(o) { g = o; }, live, intro, openShop, closeShop, shopOpen: () => !shop.hidden, bonusStart, total, el: [gate, sum] };
})();
