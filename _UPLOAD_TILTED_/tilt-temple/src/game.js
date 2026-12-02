{
const $ = s => document.querySelector(s);
const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
// optional raster art, filled in by tools/build.js from assets/ (keys: sym_<id>, bg_desktop, bg_mobile, board_cell)
const ASSETS = /*ASSETS*/{};
const symMarkup = id => ASSETS["sym_" + id] ? `<img src="${ASSETS["sym_" + id]}" alt="" draggable="false">` : `<svg viewBox="0 0 100 100" aria-hidden="true"><use href="#s-${id}"/></svg>`;
const N = 7, TIDE = 8, ANCH = 9, CAP = 10000;
const A_P = .15, A_MAX = 4, A_START = 2;
const IDS = ["mask", "kraken", "horse", "shell", "pearl", "coral", "star", "glass", "tide"];
const NAMES = { mask: "Meereskönig", kraken: "Kraken", horse: "Jade-Seepferd", shell: "Nautilus", pearl: "Perlmuschel", coral: "Rote Koralle", star: "Seestern", glass: "Meerglas", tide: "Gezeitenstein" };
const COL = { mask: "#f4c24a", kraken: "#c27af2", horse: "#4fd08a", shell: "#ffa64a", pearl: "#ff8fb0", coral: "#ff6a5e", star: "#ffc23a", glass: "#5ee8ff", tide: "#46e6d2" };
const WEIGHT = [3, 3.6, 4.2, 5, 6.5, 6.5, 7, 7, .204];
const PAYS = [[6, 9, 15, 24, 45, 120, 300], [4.5, 7.5, 12, 18, 36, 90, 225], [3, 5.4, 9, 15, 30, 75, 180], [2.4, 4.2, 7.2, 12, 24, 60, 150],
  [1.2, 2.1, 3.6, 6, 12, 30, 75], [.9, 1.5, 3, 4.8, 9, 24, 60], [.75, 1.2, 2.4, 3.9, 7.5, 18, 45], [.6, 1.05, 1.8, 3, 6, 15, 36]];
const BETS = [.2, .5, 1, 2, 5, 10, 20];
const TOT = WEIGHT.reduce((a, b) => a + b, 0);
const drawSym = () => { let x = Math.random() * TOT; for (let i = 0; i < WEIGHT.length; i++) { if ((x -= WEIGHT[i]) < 0) return i; } return 0; };
const bucket = n => n <= 8 ? n - 5 : n <= 10 ? 4 : n <= 13 ? 5 : 6;
const tier = i => i === TIDE ? "tide" : i <= 1 ? "hi" : i <= 3 ? "mid" : "lo";
const rnd = n => Math.floor(Math.random() * n);
const eur = v => v.toLocaleString("de-DE", { style: "currency", currency: "EUR" });
let betIdx = 2, bet = 1, balance = 1000, busy = false, auto = false, turbo = false, maxHit = false;
let g = [], els = [], inFS = false, fsLeft = 0, fsMult = 1, fsTilts = 0, fsTotal = 0, anchors = [];
const D = ms => RM ? 0 : ms * (turbo ? .5 : 1);
const sleep = ms => new Promise(r => setTimeout(r, D(ms)));
const BUY_N = 178, BUY_S = 250;
/*KRAKEN_JS*/

// ---------- sound: everything is synthesised live with Web Audio, no files ----------
const SND = (() => {
  let ctx = null, out = null, nb = null, on = true;
  const init = () => {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try { ctx = new AC(); } catch (e) { return; }
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4;
    out = ctx.createGain(); out.gain.value = on ? .6 : 0; out.connect(comp); comp.connect(ctx.destination);
    nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = nb.getChannelData(0); let b = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = (b + .02 * w) / 1.02; d[i] = w * .45 + b * 3; }
  };
  const live = () => ctx && on && ctx.state === "running";
  const T = s => ctx.currentTime + (s || 0);
  const env = (g, t0, a, dur, vol) => { g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + a); g.gain.exponentialRampToValueAtTime(.0001, t0 + dur); };
  function tone(f, o = {}) {
    if (!live()) return;
    const t0 = T(o.t), dur = o.dur || .3, os = ctx.createOscillator(), g = ctx.createGain();
    os.type = o.type || "sine"; os.frequency.setValueAtTime(f, t0);
    if (o.to) os.frequency.exponentialRampToValueAtTime(o.to, t0 + dur);
    if (o.det) os.detune.value = o.det;
    env(g, t0, o.a || .005, dur, o.vol || .15); os.connect(g); g.connect(o.dest || out); os.start(t0); os.stop(t0 + dur + .05);
  }
  function noise(o = {}) {
    if (!live()) return;
    const t0 = T(o.t), dur = o.dur || .4, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = nb; s.loop = true; f.type = o.type || "lowpass"; f.frequency.setValueAtTime(o.f || 800, t0);
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t0 + dur);
    f.Q.value = o.q || .7; env(g, t0, o.a || .01, dur, o.vol || .15);
    s.connect(f); f.connect(g); g.connect(out); s.start(t0, Math.random() * 1.5); s.stop(t0 + dur + .05);
  }
  const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28];
  const nf = st => 392 * 2 ** (st / 12);
  return {
    init, setOn(v) { on = v; if (out) out.gain.value = v ? .6 : 0; },
    spin() { noise({ type: "bandpass", f: 300, to: 1800, q: 1.2, dur: .35, a: .08, vol: .12 }); tone(220, { to: 440, type: "triangle", dur: .2, vol: .05 }); },
    land(t) { tone(150, { to: 70, type: "triangle", dur: .13, vol: .09, t }); noise({ f: 1400, dur: .05, vol: .03, t }); },
    tide() { [0, 4, 7, 12].forEach((s, i) => tone(nf(12 + s), { t: i * .05, dur: .55, vol: .06 })); tone(nf(24), { t: .2, dur: .9, vol: .035 }); },
    win(n, m) { const b = Math.min(m - 1, 6); for (let i = 0; i < 4 + Math.min(n, 4); i++) tone(nf(PENTA[Math.min(i + b, 12)]), { t: i * .065, dur: .38, vol: .09, type: "triangle" }); tone(180, { to: 720, dur: .25, vol: .06 }); },
    pop(n) { for (let i = 0; i < Math.min(n, 9); i++) tone(500 + Math.random() * 700, { to: 1500 + Math.random() * 900, t: i * .025, dur: .07, vol: .05 }); },
    grind(dur) { noise({ f: 160, to: 420, q: 2, dur, a: .15, vol: .24 }); noise({ type: "bandpass", f: 900, to: 550, q: 3, dur: dur * .9, a: .2, vol: .05 }); tone(55, { to: 44, type: "sawtooth", dur, a: .2, vol: .035 }); },
    thud() { tone(90, { to: 38, dur: .45, vol: .35 }); noise({ f: 300, to: 80, dur: .35, vol: .18 }); },
    crunch() { noise({ type: "highpass", f: 1500, dur: .14, vol: .13 }); tone(130, { to: 55, type: "triangle", dur: .1, vol: .08 }); },
    sweep() { noise({ type: "bandpass", f: 2200, to: 500, q: .8, dur: .5, a: .1, vol: .035 }); },
    clang() { [220, 557, 1031, 1663, 2390].forEach((f, i) => tone(f, { dur: 1.6 - i * .22, vol: .11 / (i * .6 + 1), a: .002 })); tone(70, { to: 40, dur: .4, vol: .3 }); },
    chime() { [0, 7, 12].forEach((s, i) => tone(nf(7 + s), { t: i * .07, dur: .65, vol: .06 })); },
    tick(m) { tone(nf(Math.min(m, 24)), { dur: .14, vol: .05, type: "triangle" }); },
    rev() { [0, 4, 7, 12, 16].forEach((s, i) => tone(nf(s + 5), { t: i * .06, dur: .95, vol: .06, type: "triangle" })); },
    choir(dur = 3.2) {
      if (!live()) return;
      const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1100; lp.connect(out);
      [146.8, 174.6, 220, 293.7, 349.2].forEach(f => [-9, 9].forEach(det => tone(f, { type: "sawtooth", dur, a: 1, vol: .024, det, dest: lp })));
      tone(73.4, { dur, a: .6, vol: .14 });
    },
    fanfare(big) { (big ? [0, 4, 7, 12, 7, 12, 16, 19, 24] : [0, 4, 7, 12]).forEach((s, i) => tone(nf(s), { t: i * .09, dur: .55, vol: .09, type: "triangle" })); },
    count(p) { tone(nf(2 + p * 22), { dur: .05, vol: .028, type: "triangle" }); },
    tier(i) { tone(110 / (1 + i * .0), { to: 55, dur: .5, vol: .3 }); [0, 4, 7, 12, 16].forEach((s, k) => tone(nf(s + i * 3), { t: k * .07, dur: .7, vol: .08, type: "triangle" })); noise({ type: "highpass", f: 3000, dur: .5, a: .02, vol: .05 }); },
    coin() { tone(988, { dur: .09, vol: .07, type: "triangle" }); tone(1319, { t: .08, dur: .35, vol: .07, type: "triangle" }); },
    drone() {
      if (!live()) return () => {};
      const t0 = T(), g = ctx.createGain(), lp = ctx.createBiquadFilter(), os = [ctx.createOscillator(), ctx.createOscillator()];
      lp.type = "lowpass"; lp.frequency.setValueAtTime(260, t0); lp.frequency.exponentialRampToValueAtTime(1600, t0 + 4);
      g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(.07, t0 + .6);
      os.forEach((o, i) => { o.type = "sawtooth"; o.frequency.setValueAtTime(i ? 165 : 110, t0); o.frequency.exponentialRampToValueAtTime(i ? 247 : 165, t0 + 4); o.connect(lp); o.start(t0); });
      lp.connect(g); g.connect(out);
      const beat = setInterval(() => tone(62, { to: 40, dur: .22, vol: .28 }), 480);
      return () => { clearInterval(beat); const t = T(); g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(Math.max(g.gain.value, .0002), t); g.gain.exponentialRampToValueAtTime(.0001, t + .3); os.forEach(o => o.stop(t + .35)); };
    }
  };
})();
addEventListener("pointerdown", SND.init); addEventListener("keydown", SND.init);

const stage = $("#stage"), slab = $("#slab"), gridEl = $("#grid"), floats = $("#floats"), whirl = $("#whirl"), boardEl = $("#board");
const scene = $("#scene"), jelly = $("#jelly"), sweepEl = $("#sweep");
const msg = $("#msg"), winEl = $("#win"), balEl = $("#bal"), betEl = $("#bet"), multEl = $("#mult");
const gems = [...document.querySelectorAll(".gem")], fsBox = $("#fsbox"), fsLeftEl = $("#fsleft"), fsWinEl = $("#fswin"), fsAncEl = $("#fsanc");
const spinBtn = $("#spin"), autoBtn = $("#auto"), turboBtn = $("#turbo"), betMinus = $("#betMinus"), betPlus = $("#betPlus");
const tCascade = $("#tCascade"), tBonus = $("#tBonus"), tBig = $("#tBig"), bannerEl = $("#banner");

const cells = [], aslots = [];
for (let r = 0; r < N; r++) {
  cells.push([]); aslots.push([]);
  for (let c = 0; c < N; c++) {
    const d = document.createElement("div"); d.className = "cell"; gridEl.appendChild(d); cells[r].push(d);
    const s = document.createElement("div"); s.className = "aslot"; $("#agrid").appendChild(s); aslots[r].push(s);
  }
}

function makeSym(i) {
  const d = document.createElement("div");
  d.className = "sym " + tier(i);
  d.innerHTML = symMarkup(IDS[i]);
  d.firstChild.style.animationDelay = (-Math.random() * 5).toFixed(2) + "s";
  return d;
}
function fresh(force) {
  const out = [];
  for (let r = 0; r < N; r++) { out.push([]); for (let c = 0; c < N; c++) out[r].push(drawSym()); }
  if (force === "bonus") {
    for (const row of out) for (let c = 0; c < N; c++) if (row[c] === TIDE) row[c] = 7;
    const spots = new Set(); while (spots.size < 3) spots.add(rnd(N * N));
    spots.forEach(k => { out[Math.floor(k / N)][k % N] = TIDE; });
  }
  if (force === "cascade") {
    const path = [[1 + rnd(5), 1 + rnd(5)]], has = (y, x) => path.some(p => p[0] === y && p[1] === x);
    let guard = 0;
    while (path.length < 7 && guard++ < 400) {
      const [y, x] = path[rnd(path.length)], [dy, dx] = [[1, 0], [-1, 0], [0, 1], [0, -1]][rnd(4)];
      if (y + dy >= 0 && y + dy < N && x + dx >= 0 && x + dx < N && !has(y + dy, x + dx)) path.push([y + dy, x + dx]);
    }
    path.forEach(([y, x]) => { out[y][x] = 0; });
  }
  for (const a of anchors) out[a.r][a.c] = ANCH;
  return out;
}
function clusters() {
  const seen = Array.from({ length: N }, () => Array(N).fill(false)), out = [];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    const id = g[r][c]; if (id < 0 || id >= TIDE || seen[r][c]) continue;
    const list = [], st = [[r, c]]; seen[r][c] = true;
    while (st.length) {
      const [y, x] = st.pop(); list.push([y, x]);
      for (const [dy, dx] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ny = y + dy, nx = x + dx;
        if (ny >= 0 && ny < N && nx >= 0 && nx < N && !seen[ny][nx] && g[ny][nx] === id) { seen[ny][nx] = true; st.push([ny, nx]); }
      }
    }
    if (list.length >= 5) out.push({ id, cells: list });
  }
  return out;
}
const say = t => { msg.textContent = t; };
const updBal = () => { balEl.textContent = eur(balance); };
const updWin = v => { winEl.textContent = eur(v); };
const updBet = () => { bet = BETS[betIdx]; betEl.textContent = eur(bet); betMinus.disabled = busy || inFS || betIdx === 0; betPlus.disabled = busy || inFS || betIdx === BETS.length - 1; };
const updFS = () => { fsLeftEl.textContent = fsLeft; fsWinEl.textContent = eur(fsTotal); fsAncEl.textContent = anchors.length; };
const pop = (el, s = 1.4, ms = 420) => { if (!RM) el.animate([{ transform: "scale(1)" }, { transform: `scale(${s})`, offset: .35 }, { transform: "scale(1)" }], { duration: ms, easing: "ease-out" }); };
function setMult(m, p) { multEl.textContent = "×" + m; if (p) { pop(multEl); SND.tick(m); } }
const setGems = n => gems.forEach((el, i) => el.classList.toggle("on", i < n));
function pitch() { return cells[1][0].getBoundingClientRect().top - cells[0][0].getBoundingClientRect().top; }
const DROP = h => [{ transform: `translateY(${h}px)` }, { transform: "translateY(0) scale(1,1.06)", offset: .66 }, { transform: "translateY(-7%)", offset: .8 }, { transform: "translateY(0) scale(1.06,.92)", offset: .92 }, { transform: "none" }];
const EASE = "cubic-bezier(.45,0,.8,.5)";

// ---------- particles ----------
const fxC = $("#fx"), fctx = fxC.getContext("2d"), ambC = $("#amb"), actx = ambC.getContext("2d");
let SW = 0, SH = 0, parts = [], fxRun = false;
function sizeCanvases() {
  const r = stage.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 1.5);
  SW = r.width; SH = r.height;
  for (const [cv, cx] of [[fxC, fctx], [ambC, actx]]) { cv.width = Math.round(SW * d); cv.height = Math.round(SH * d); cx.setTransform(d, 0, 0, d, 0, 0); }
}
function at(el) { const s = stage.getBoundingClientRect(), b = el.getBoundingClientRect(); return [b.left - s.left + b.width / 2, b.top - s.top + b.height / 2, b.width]; }
const kick = () => { if (!fxRun) { fxRun = true; requestAnimationFrame(fxTick); } };
function burstAt(x, y, w, color, n = 14, kind) {
  if (RM) return;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, sp = (.6 + Math.random() * 2.2) * w / 60;
    const k = kind || (Math.random() < .6 ? "bubble" : "dot");
    parts.push({ x, y, vx: Math.cos(a) * sp * (k === "sand" ? 1.4 : 1), vy: k === "sand" ? -Math.abs(Math.sin(a) * sp) * .6 : Math.sin(a) * sp - w / 80, r: (2 + Math.random() * 4) * w / 70, life: 1, k, color });
  }
  kick();
}
function sand() {
  if (RM) return;
  const s = stage.getBoundingClientRect(), b = slab.getBoundingClientRect();
  for (let i = 0; i < 34; i++) parts.push({ x: b.left - s.left + Math.random() * b.width, y: b.top - s.top + Math.random() * 6, vx: (Math.random() - .5) * .5, vy: Math.random() * .6, r: 1 + Math.random() * 1.8, life: 1, k: "grain", color: Math.random() < .5 ? "#d8c48e" : "#a99a6c" });
  kick();
}
function fxTick() {
  fctx.clearRect(0, 0, SW, SH);
  parts = parts.filter(p => p.life > 0);
  for (const p of parts) {
    p.x += p.vx; p.y += p.vy;
    if (p.k === "coin" || p.k === "pearl") { p.vy += .1; p.rot += p.vr; if (p.y > SH + 40) p.life = 0; }
    else if (p.k === "grain") { p.vy += .09; p.life -= .011; }
    else if (p.k === "sand") { p.vx *= .93; p.vy += .05; p.life -= .025; }
    else { p.vx *= .95; p.vy = p.vy * .95 - (p.k === "bubble" ? .06 : 0); p.life -= .022; }
    fctx.globalAlpha = Math.max(0, p.life);
    if (p.k === "coin") {
      const sx = Math.abs(Math.cos(p.rot)) * .85 + .15;
      fctx.fillStyle = "#b8791e"; fctx.beginPath(); fctx.ellipse(p.x, p.y, p.r * sx, p.r, 0, 0, 6.283); fctx.fill();
      fctx.fillStyle = "#f6c94e"; fctx.beginPath(); fctx.ellipse(p.x, p.y, p.r * sx * .8, p.r * .8, 0, 0, 6.283); fctx.fill();
      fctx.fillStyle = "#fff2b0"; fctx.beginPath(); fctx.ellipse(p.x - p.r * sx * .25, p.y - p.r * .3, p.r * sx * .25, p.r * .22, 0, 0, 6.283); fctx.fill();
    } else if (p.k === "pearl") {
      fctx.fillStyle = "#f3d7e6"; fctx.beginPath(); fctx.arc(p.x, p.y, p.r * .75, 0, 6.283); fctx.fill();
      fctx.fillStyle = "#fff"; fctx.beginPath(); fctx.arc(p.x - p.r * .25, p.y - p.r * .25, p.r * .22, 0, 6.283); fctx.fill();
    } else if (p.k === "bubble") { fctx.strokeStyle = "#dcfff8"; fctx.lineWidth = 1.5; fctx.beginPath(); fctx.arc(p.x, p.y, p.r, 0, 6.283); fctx.stroke(); }
    else { fctx.fillStyle = p.color; fctx.beginPath(); fctx.arc(p.x, p.y, p.k === "grain" ? p.r : p.r * .6, 0, 6.283); fctx.fill(); }
  }
  fctx.globalAlpha = 1;
  if (parts.length) requestAnimationFrame(fxTick); else { fxRun = false; fctx.clearRect(0, 0, SW, SH); }
}
function coinAt(x, y, up) {
  const r = (7 + Math.random() * 7) * Math.max(SW, 760) / 1240, k = Math.random() < .75 ? "coin" : "pearl";
  parts.push(up ? { x, y, vx: (x < SW / 2 ? 1 : -1) * (2 + Math.random() * 5) * SW / 1240, vy: (-11 - Math.random() * 7) * Math.sqrt(SH / 700), r, rot: Math.random() * 6, vr: .1 + Math.random() * .2, life: 1, k }
               : { x, y, vx: (Math.random() - .5) * 1.6, vy: 1.5 + Math.random() * 3, r, rot: Math.random() * 6, vr: .08 + Math.random() * .2, life: 1, k });
}
let rainLevel = 0, rainLoop = false;
function rain(level) {
  rainLevel = RM ? 0 : level;
  if (!rainLevel || rainLoop) return;
  rainLoop = true;
  const loop = () => {
    if (!rainLevel) { rainLoop = false; return; }
    for (let i = 0; i < 3; i++) if (Math.random() < .22 * rainLevel) coinAt(Math.random() * SW, -30);
    kick(); requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
function fountain(n) { if (RM) return; for (let i = 0; i < n; i++) { const left = i % 2 === 0; coinAt(left ? SW * (.04 + Math.random() * .12) : SW * (.84 + Math.random() * .12), SH + 20, true); } kick(); }
// ambient bubbles; in free spins they turn into glowing plankton
const amb = Array.from({ length: 34 }, () => ({ x: Math.random(), y: Math.random(), r: 1.5 + Math.random() * 4, v: .015 + Math.random() * .035, ph: Math.random() * 6, speck: Math.random() < .45 }));
let ambLast = performance.now();
function ambTick(now) {
  const dt = Math.min(.05, (now - ambLast) / 1000); ambLast = now;
  if (!document.hidden && SW) {
    actx.clearRect(0, 0, SW, SH);
    for (const b of amb) {
      b.y -= b.v * dt * (b.speck ? .4 : 1); b.ph += dt;
      if (b.y < -.05) { b.y = 1.05; b.x = Math.random(); }
      const x = (b.x + Math.sin(b.ph * .8) * .006) * SW, y = b.y * SH, r = b.r * SW / 1240;
      if (b.speck) { actx.fillStyle = inFS ? `rgba(140,255,235,${.45 + .4 * Math.sin(b.ph * 2) ** 2})` : "rgba(200,255,245,.35)"; actx.beginPath(); actx.arc(x, y, r * (inFS ? .7 : .45), 0, 6.283); actx.fill(); }
      else { actx.strokeStyle = inFS ? "rgba(150,255,240,.3)" : "rgba(220,255,248,.45)"; actx.lineWidth = 1.2; actx.beginPath(); actx.arc(x, y, r, 0, 6.283); actx.stroke();
        actx.fillStyle = "rgba(255,255,255,.5)"; actx.beginPath(); actx.arc(x - r * .35, y - r * .35, r * .25, 0, 6.283); actx.fill(); }
    }
  }
  if (!RM) requestAnimationFrame(ambTick);
}
new ResizeObserver(sizeCanvases).observe(stage);

// ---------- anchors ----------
function anchorEl(v) {
  const d = document.createElement("div"); d.className = "anchor";
  d.innerHTML = `${symMarkup("anchor")}<b>×${v}</b>`;
  return d;
}
const touching = list => anchors.filter(a => list.some(([y, x]) => Math.abs(y - a.r) + Math.abs(x - a.c) === 1));
async function dropAnchor() {
  const free = [];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (!anchors.some(a => a.r === r && a.c === c)) free.push([r, c]);
  const [r, c] = free[rnd(free.length)];
  const a = { r, c, v: A_START, el: anchorEl(A_START) };
  anchors.push(a); aslots[r][c].appendChild(a.el); updFS();
  say(anchors.length === 1 ? "Ein Anker sinkt herab" : `Noch ein Anker! Jetzt ${anchors.length}`);
  if (RM) return;
  const P = pitch();
  await a.el.animate([{ transform: `translateY(${-(r + 2.5) * P}px) rotate(-30deg)`, opacity: 0 }, { opacity: 1, offset: .25 }, { transform: "translateY(0) rotate(6deg) scale(1.1,.88)", offset: .72 }, { transform: "translateY(-6%) rotate(-2deg)", offset: .86 }, { transform: "none" }], { duration: D(1000), easing: "cubic-bezier(.35,.5,.45,1)" }).finished;
  SND.clang(); KR.react("flinch");
  const [x, y, w] = at(a.el); burstAt(x, y + w * .3, w, "#d8c48e", 22, "sand"); burstAt(x, y, w, COL.tide, 10);
  stage.animate([{ transform: "none" }, { transform: "translateY(.4%)" }, { transform: "none" }], { duration: D(260) });
  await sleep(250);
}
function growAnchors() {
  if (anchors.length) SND.chime();
  for (const a of anchors) { a.v++; a.el.querySelector("b").textContent = "×" + a.v; pop(a.el, 1.25, 500); const [x, y, w] = at(a.el); burstAt(x, y, w, COL.mask, 8); }
}
async function clearAnchors() {
  const gone = anchors; anchors = [];
  await Promise.all(gone.map(a => RM ? null : a.el.animate([{ transform: "none", opacity: 1 }, { transform: "translateY(-160%) rotate(20deg)", opacity: 0 }], { duration: 700, easing: "ease-in", fill: "forwards" }).finished));
  for (const a of gone) {
    a.el.remove();
    let id = drawSym(); if (id === TIDE) id = 7; const el = makeSym(id);
    g[a.r][a.c] = id; els[a.r][a.c] = el; cells[a.r][a.c].replaceChildren(el);
    if (!RM) el.animate(DROP(-pitch() * 1.5), { duration: 380, easing: EASE });
  }
}

// ---------- board motion ----------
function renderAll() {
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    if (g[r][c] === ANCH) { els[r][c] = null; cells[r][c].replaceChildren(); continue; }
    const el = makeSym(g[r][c]); els[r][c] = el; cells[r][c].replaceChildren(el);
  }
}
async function dropOut() {
  const a = [];
  if (!RM) {
    const P = pitch();
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      const el = els[r][c]; if (!el) continue;
      a.push(el.animate([{ transform: "none" }, { transform: `translateY(${(N - r + .6) * P}px)` }], { duration: D(250 + (N - r) * 18), delay: D(c * 28 + (N - 1 - r) * 12), easing: "cubic-bezier(.55,0,1,.6)", fill: "forwards" }).finished);
    }
  }
  await Promise.all(a);
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { cells[r][c].replaceChildren(); els[r][c] = null; }
}
// columns drop left to right; once two tide stones are down, the rest slow down and the god's eyes flicker
async function dropIn() {
  const P = pitch(), a = [];
  let k = -1;
  for (let c = 0, acc = 0; c < N; c++) { if (acc >= 2) { k = c; break; } for (let r = 0; r < N; r++) if (g[r][c] === TIDE) acc++; }
  if (RM) k = -1;
  const extra = c => k >= 0 && c >= k ? (c - k + 1) * 560 : 0, slow = c => k >= 0 && c >= k ? 1.6 : 1;
  for (let c = 0; c < N; c++) SND.land(D(c * 70 + extra(c) + 470 * slow(c)) / 1000);
  let stopDrone = null, shake = null, timer = 0, prevMood = "idle";
  const lit = [];
  if (k >= 0) timer = setTimeout(() => {
    stage.classList.add("tease"); stopDrone = SND.drone(); prevMood = KR.mood; KR.mood("tense"); say("Zwei Gezeitensteine … noch einer?");
    for (let r = 0; r < N; r++) for (let c = 0; c < k; c++) if (g[r][c] === TIDE) { cells[r][c].classList.add("win"); cells[r][c].style.setProperty("--wc", COL.tide); lit.push(cells[r][c]); }
    shake = slab.animate([{ transform: "none" }, { transform: "translate(-.35%,.2%)" }, { transform: "translate(.35%,-.2%)" }, { transform: "none" }], { duration: 170, iterations: Infinity });
  }, D((k - 1) * 70 + 560));
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    const id = g[r][c];
    if (id === ANCH) { els[r][c] = null; continue; }
    const el = makeSym(id); els[r][c] = el; cells[r][c].replaceChildren(el);
    if (RM) continue;
    a.push(el.animate(DROP(-(r + 1.4) * P), { duration: D((330 + r * 24) * slow(c)), delay: D(c * 70 + (N - 1 - r) * 38 + extra(c)), easing: EASE, fill: "backwards" }).finished
      .then(() => { if (id === TIDE) { const [x, y, w] = at(el); burstAt(x, y, w, COL.tide, 18); pop(el, 1.3, 380); SND.tide(); } }));
  }
  await Promise.all(a);
  if (k >= 0) {
    clearTimeout(timer); shake?.cancel(); stopDrone?.(); if (stage.classList.contains("tease")) KR.mood(prevMood); stage.classList.remove("tease");
    lit.forEach(cl => cl.classList.remove("win"));
  }
}
function floatText(list, html, color) {
  const f = floats.getBoundingClientRect();
  let sx = 0, sy = 0;
  for (const [r, c] of list) { const b = cells[r][c].getBoundingClientRect(); sx += b.left + b.width / 2; sy += b.top + b.height / 2; }
  const d = document.createElement("div"); d.className = "float"; d.innerHTML = html; d.style.setProperty("--fc", color);
  d.style.left = (sx / list.length - f.left) + "px"; d.style.top = (sy / list.length - f.top) + "px";
  floats.appendChild(d);
  d.animate([{ opacity: 0, transform: "translate(-50%,-20%) scale(.6)" }, { opacity: 1, transform: "translate(-50%,-50%) scale(1.1)", offset: .2 }, { opacity: 1, transform: "translate(-50%,-80%) scale(1)", offset: .8 }, { opacity: 0, transform: "translate(-50%,-110%)" }], { duration: RM ? 1800 : D(1900), fill: "forwards" });
  setTimeout(() => d.remove(), 2300);
}
function showWins(cl, mult) {
  gridEl.classList.add("dim"); SND.win(cl.length, mult); KR.react("win");
  let sum = 0;
  for (const k of cl) {
    const touch = touching(k.cells), af = touch.reduce((s, a) => s + a.v, 0);
    const base = PAYS[k.id][bucket(k.cells.length)] * bet, v = base * mult * (af || 1), col = COL[IDS[k.id]];
    sum += v;
    for (const [r, c] of k.cells) {
      cells[r][c].classList.add("win"); cells[r][c].style.setProperty("--wc", col);
      if (!RM) els[r][c].animate([{ transform: "scale(1)" }, { transform: "scale(1.18)", offset: .3 }, { transform: "scale(1.08)" }], { duration: D(520), fill: "forwards" });
    }
    for (const a of touch) { a.el.classList.add("hot"); pop(a.el, 1.2, 520); }
    floatText(k.cells, `${eur(base)}${mult > 1 ? ` <em>×${mult}</em>` : ""}${af ? ` ${symMarkup("anchor")}<em>×${af}</em>` : ""}`, af ? COL.tide : col);
  }
  return sum;
}
async function burst(cl) {
  const a = []; SND.pop(cl.reduce((s, k) => s + k.cells.length, 0));
  for (const k of cl) for (const [r, c] of k.cells) {
    const el = els[r][c]; if (!el) continue;
    const [x, y, w] = at(el); burstAt(x, y, w, COL[IDS[k.id]], 8);
    if (!RM) a.push(el.animate([{ transform: "scale(1.08)", opacity: 1 }, { transform: "scale(1.35)", opacity: 1, offset: .3 }, { transform: "scale(0)", opacity: 0 }], { duration: D(330), fill: "forwards" }).finished);
  }
  await Promise.all(a);
  for (const k of cl) for (const [r, c] of k.cells) { g[r][c] = -1; els[r][c] = null; cells[r][c].replaceChildren(); }
  for (const row of cells) for (const cell of row) cell.classList.remove("win");
  for (const an of anchors) an.el.classList.remove("hot");
  gridEl.classList.remove("dim");
}
// rotate the data 90° clockwise; anchors stay where they are and crush whatever turns into them
function reorder() {
  const ng = [], ne = [];
  for (let r = 0; r < N; r++) {
    ng.push([]); ne.push([]);
    for (let c = 0; c < N; c++) { let v = g[N - 1 - c][r], e = els[N - 1 - c][r]; if (v === ANCH) { v = -1; e = null; } ng[r].push(v); ne[r].push(e); }
  }
  const crushed = [];
  for (const a of anchors) { if (ne[a.r][a.c]) crushed.push({ el: ne[a.r][a.c], r: a.r, c: a.c }); ng[a.r][a.c] = ANCH; ne[a.r][a.c] = null; }
  g = ng; els = ne;
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const el = els[r][c]; if (el) cells[r][c].replaceChildren(el); else cells[r][c].replaceChildren(); }
  for (const x of crushed) cells[x.r][x.c].replaceChildren(x.el);
  return crushed;
}
function thud() {
  SND.thud();
  if (RM) return;
  stage.animate([{ transform: "none" }, { transform: "translate(0,.5%)" }, { transform: "translate(-.3%,-.2%)" }, { transform: "translate(.2%,.1%)" }, { transform: "none" }], { duration: D(380) });
  const [x, y, w] = at(boardEl);
  for (let i = 0; i < 4; i++) burstAt(x + (i % 2 ? 1 : -1) * w * .46, y + (i < 2 ? -1 : 1) * w * .46, w / 7, COL.tide, 6);
  sand();
}
async function tiltBoard() {
  if (RM) { reorder().forEach(x => x.el.remove()); return; }
  whirl.classList.remove("on"); void whirl.offsetWidth; whirl.classList.add("on");
  const dur = D(760), ease = "cubic-bezier(.65,0,.35,1)";
  SND.grind((dur + 150) / 1000); KR.react("tilt");
  for (const el of [scene, jelly]) el.animate([{ transform: "none" }, { transform: "rotate(1.4deg) scale(1.06)", offset: .5 }, { transform: "none" }], { duration: dur + D(200), easing: ease });
  const a = slab.animate([{ transform: "rotate(0deg) scale(1)" }, { transform: "rotate(45deg) scale(.7)", offset: .5 }, { transform: "rotate(90deg) scale(1)" }], { duration: dur, easing: ease, fill: "forwards" });
  await a.finished;
  const crushed = reorder();
  const anims = [];
  for (const row of els) for (const el of row) if (el) anims.push(el.animate([{ transform: "rotate(90deg)" }, { transform: "rotate(90deg)", offset: .12 }, { transform: "rotate(-10deg) scale(1.05)", offset: .7 }, { transform: "none" }], { duration: D(420), easing: "ease-out" }).finished);
  for (const x of crushed) anims.push(x.el.animate([{ transform: "rotate(90deg)", opacity: 1 }, { transform: "rotate(60deg) scale(1.1,.5)", opacity: 1, offset: .35 }, { transform: "rotate(40deg) scale(0)", opacity: 0 }], { duration: D(420), easing: "ease-in", fill: "forwards" }).finished
    .then(() => { const [px, py, w] = at(cells[x.r][x.c]); burstAt(px, py, w, "#d8c48e", 12, "sand"); x.el.remove(); }));
  a.cancel();
  thud();
  if (crushed.length) SND.crunch();
  if (crushed.length) say(crushed.length > 1 ? `${crushed.length} Symbole zerschellen an den Ankern` : "Ein Symbol zerschellt am Anker");
  await Promise.all(anims);
}
// gravity flows around anchors: each column's free cells fill from the bottom, skipping anchor cells
async function gravity() {
  const P = pitch(), a = [];
  SND.sweep();
  if (!RM) sweepEl.animate([{ transform: "translateY(-120%)" }, { transform: "translateY(220%)" }], { duration: D(620), easing: "ease-in" });
  for (let c = 0; c < N; c++) {
    const slots = [], stack = [];
    for (let r = N - 1; r >= 0; r--) { if (g[r][c] === ANCH) continue; slots.push(r); if (g[r][c] >= 0) stack.push({ id: g[r][c], el: els[r][c], from: r }); }
    const fresh = slots.length - stack.length;
    slots.forEach((r, i) => {
      if (i < stack.length) {
        const s = stack[i]; g[r][c] = s.id; els[r][c] = s.el;
        if (r !== s.from) { cells[r][c].replaceChildren(s.el); if (!RM) a.push(s.el.animate(DROP(-(r - s.from) * P), { duration: D(240 + Math.min(r - s.from, 6) * 55), delay: D(c * 35), easing: EASE, fill: "backwards" }).finished); }
      } else {
        const k = i - stack.length, start = -(fresh - k), id = drawSym(), el = makeSym(id);
        g[r][c] = id; els[r][c] = el; cells[r][c].replaceChildren(el);
        if (!RM) a.push(el.animate(DROP(-(r - start + .4) * P), { duration: D(240 + Math.min(r - start, 7) * 50), delay: D(c * 35 + 80), easing: EASE, fill: "backwards" }).finished
          .then(() => { if (id === TIDE) { const [x, y, w] = at(el); burstAt(x, y, w, COL.tide, 18); } }));
      }
    });
  }
  await Promise.all(a);
}
async function banner(title, sub, hold = 1700) {
  $("#bTitle").textContent = title; $("#bSub").textContent = sub;
  bannerEl.hidden = false;
  if (!RM) await bannerEl.animate([{ opacity: 0, transform: "scale(1.15)" }, { opacity: 1, transform: "scale(1)" }], { duration: 360, easing: "ease-out" }).finished;
  const [x, y, w] = at(boardEl); burstAt(x, y, w / 3, COL.mask, 30);
  await new Promise(r => setTimeout(r, RM ? 900 : hold * (turbo ? .6 : 1)));
  if (!RM) await bannerEl.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260 }).finished;
  bannerEl.hidden = true;
}
// ---------- big win: count up, with the title climbing through the tiers ----------
const TIERS = [[20, "Großer Gewinn"], [50, "Gewaltiger Gewinn"], [150, "Epischer Gewinn"], [500, "Legendärer Gewinn"]];
let bwSkip = null;
async function bigWin(amount, sub, isMax) {
  const bw = $("#bigwin"), tEl = $("#bwT"), vEl = $("#bwV"), moodBefore = KR.mood;
  KR.mood("party");
  const kEl = $("#kraken"), hold = document.createElement("div");
  hold.className = "kraken"; kEl.replaceWith(hold); bw.appendChild(kEl);
  const marks = TIERS.filter(([x]) => amount >= x * bet);
  if (!marks.length) marks.push(TIERS[0]);
  const pts = [0, ...marks.slice(1).map(([x]) => x * bet), amount];
  let tier = 0;
  const setTier = i => { tEl.textContent = marks[i][1]; bw.className = "bigwin t" + Math.min(i, 3); rain(i + 1); };
  const upTo = i => { while (tier < i) { tier++; setTier(tier); pop(tEl, 1.3, 520); SND.tier(tier); fountain(26); } };
  setTier(0); vEl.textContent = eur(0); $("#bwS").textContent = sub || "";
  bw.hidden = false; SND.tier(0); fountain(20);
  if (!RM) bw.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
  let skip = false; bwSkip = () => { skip = true; }; bw.onclick = () => bwSkip?.();
  const segDur = RM ? 0 : D(1500), total = segDur * (pts.length - 1), t0 = performance.now();
  await new Promise(res => {
    let last = 0;
    const step = now => {
      const el = skip ? total : now - t0;
      if (el >= total) { upTo(marks.length - 1); vEl.textContent = eur(amount); return res(); }
      const i = Math.floor(el / segDur), f = (el - i * segDur) / segDur, e = f < .5 ? 2 * f * f : 1 - (-2 * f + 2) ** 2 / 2;
      upTo(i); vEl.textContent = eur(pts[i] + (pts[i + 1] - pts[i]) * e);
      if (now - last > 75) { last = now; SND.count(el / total); }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
  if (isMax) { tEl.textContent = "Max Win"; bw.className = "bigwin t3"; pop(tEl, 1.35, 600); }
  pop(vEl, 1.18, 500); SND.fanfare(true); fountain(40);
  await new Promise(res => { const tm = setTimeout(res, RM ? 900 : 2200 * (turbo ? .6 : 1)); bwSkip = () => { clearTimeout(tm); res(); }; });
  bwSkip = null; rain(0); KR.mood(moodBefore);
  hold.replaceWith(kEl);
  if (!RM) await bw.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300 }).finished;
  bw.hidden = true;
}
function revCheck() {
  if (fsTilts % 4 === 0) {
    fsLeft++; updFS(); setGems(4); growAnchors(); SND.rev();
    say(anchors.length ? "Volle Umdrehung! +1 Freispiel, alle Anker +1" : "Volle Umdrehung! +1 Freispiel");
    pop(fsBox, 1.12, 500);
    setTimeout(() => { if (inFS) setGems(fsTilts % 4); }, D(900));
  } else setGems(fsTilts % 4);
}

// ---------- one spin (with all its cascades) ----------
async function spinOnce(force, free, spawn) {
  let mult = free ? fsMult : 1, win = 0, tilts = 0;
  setMult(mult); if (!free) setGems(0);
  floats.replaceChildren();
  if (free) { say("Der Tempel kippt zum Auftakt"); await tiltBoard(); fsMult = ++mult; fsTilts++; setMult(mult, true); revCheck(); await sleep(150); }
  await dropOut();
  if (spawn) await dropAnchor();
  g = fresh(force); await dropIn();
  const already = free ? fsTotal : 0;
  for (;;) {
    const cl = clusters(); if (!cl.length) break;
    win += showWins(cl, mult);
    if (already + win >= CAP * bet) { win = CAP * bet - already; maxHit = true; }
    updWin(already + win);
    say(cl.length > 1 ? `${cl.length} Gruppen${mult > 1 ? " · ×" + mult : ""}` : `${cl[0].cells.length}× ${NAMES[IDS[cl[0].id]]}${mult > 1 ? " · ×" + mult : ""}`);
    await sleep(850);
    if (maxHit) break;
    await burst(cl);
    say("Der Tempel kippt!");
    await tiltBoard(); mult++; tilts++; setMult(mult, true);
    if (free) { fsMult = mult; fsTilts++; revCheck(); } else setGems((tilts - 1) % 4 + 1);
    await gravity(); await sleep(120);
  }
  let tides = 0; for (const row of g) for (const v of row) if (v === TIDE) tides++;
  return { win, tides, tilts };
}
function lock(on) { spinBtn.disabled = on; tCascade.disabled = on; tBonus.disabled = on; tBig.disabled = on; buyBtn.disabled = on; updBet(); }
async function freeSpins(n, sup) {
  inFS = true; fsLeft = n >= 5 ? 15 : n === 4 ? 12 : 10; fsMult = sup ? 3 : 1; fsTilts = 0; fsTotal = 0; anchors = [];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (g[r][c] === TIDE) { cells[r][c].classList.add("win"); cells[r][c].style.setProperty("--wc", COL.tide); const [x, y, w] = at(els[r][c]); burstAt(x, y, w, COL.tide, 20); }
  await sleep(900);
  for (const row of cells) for (const cell of row) cell.classList.remove("win");
  stage.classList.add("fs"); KR.setFS(true); KR.mood("spin"); fsBox.hidden = false; updFS(); updBet(); setGems(0);
  SND.choir();
  await banner("Der Tempel erwacht", sup ? `Super-Bonus · ${fsLeft} Freispiele · 2 Anker · Start ×3` : `${fsLeft} Freispiele · Anker der Tiefe`, 2200);
  setMult(fsMult);
  if (sup) { await dropAnchor(); await dropAnchor(); }
  let first = !sup;
  while (fsLeft > 0 && !maxHit) {
    fsLeft--; updFS();
    const spawn = anchors.length < A_MAX && (first || Math.random() < A_P); first = false;
    const r = await spinOnce(null, true, spawn);
    fsTotal += r.win; balance += r.win; updBal(); updFS();
    if (r.tides >= 3 && !maxHit) { fsLeft += 5; updFS(); SND.rev(); await banner("+5 Freispiele", "Drei Gezeitensteine", 1300); }
    await sleep(450);
  }
  const top = anchors.reduce((m, a) => Math.max(m, a.v), 0);
  const sub = `Freispiele · Multiplikator ×${fsMult}${top ? ` · stärkster Anker ×${top}` : ""}`;
  if (maxHit || fsTotal >= TIERS[0][0] * bet) await bigWin(fsTotal, sub, maxHit);
  else { SND.fanfare(false); await banner("Bonus beendet", `${eur(fsTotal)} gewonnen · ${sub}`, 2400); }
  say(`Freispiele: ${eur(fsTotal)} gewonnen`);
  await clearAnchors();
  inFS = false; stage.classList.remove("fs"); KR.setFS(false); fsBox.hidden = true; setMult(1); setGems(0); updBet();
}
async function play(force) {
  if (busy) return;
  if (balance < bet) { say("Guthaben reicht nicht für diesen Einsatz"); auto = false; autoBtn.setAttribute("aria-pressed", "false"); return; }
  busy = true; maxHit = false; lock(true);
  balance -= bet; updBal(); updWin(0); spinBtn.classList.add("turning"); SND.spin(); KR.mood("spin");
  const r = await spinOnce(force, false, false);
  balance += r.win; updBal(); spinBtn.classList.remove("turning");
  if (maxHit || r.win >= TIERS[0][0] * bet) await bigWin(r.win, maxHit ? `${CAP.toLocaleString("de-DE")}× Einsatz` : r.tilts ? `${r.tilts}× gekippt · bis Multiplikator ×${r.tilts + 1}` : "In einem einzigen Spin", maxHit);
  if (r.win > 0) say(r.tilts > 1 ? `${r.tilts}× gekippt · Gewinn ${eur(r.win)}` : `Gewinn ${eur(r.win)}`);
  else if (r.tides < 3) { say(r.tides === 2 ? "Zwei Gezeitensteine … knapp!" : "Kein Gewinn, der Tempel ruht"); KR.react("meh"); }
  if (r.tides >= 3 && !maxHit) await freeSpins(r.tides);
  KR.mood("idle");
  busy = false; lock(false);
}
// ---------- bonus buy ----------
const shop = $("#shop"), buyBtn = $("#buyBtn"), buyN = $("#buyN"), buyS = $("#buyS");
function openShop() {
  if (busy) return;
  $("#priceN").textContent = eur(BUY_N * bet); $("#priceS").textContent = eur(BUY_S * bet);
  buyN.disabled = balance < BUY_N * bet; buyS.disabled = balance < BUY_S * bet;
  shop.hidden = false; (buyN.disabled ? $("#shopX") : buyN).focus();
}
function closeShop() { shop.hidden = true; }
async function buy(sup) {
  closeShop();
  const price = (sup ? BUY_S : BUY_N) * bet;
  if (busy) return;
  if (balance < price) { say("Guthaben reicht nicht für den Bonus"); return; }
  auto = false; autoBtn.setAttribute("aria-pressed", "false");
  busy = true; maxHit = false; lock(true);
  balance -= price; updBal(); updWin(0); SND.coin(); KR.react("win"); setGems(0); setMult(1); floats.replaceChildren();
  say(sup ? "Super-Bonus gekauft" : "Bonus gekauft");
  await dropOut(); g = fresh("bonus"); await dropIn();
  await freeSpins(3, sup);
  KR.mood("idle");
  busy = false; lock(false);
}
buyBtn.addEventListener("click", openShop);
buyN.addEventListener("click", () => buy(false));
buyS.addEventListener("click", () => buy(true));
$("#shopX").addEventListener("click", closeShop);
shop.addEventListener("click", e => { if (e.target === shop) closeShop(); });
const sndBtn = $("#snd");
sndBtn.addEventListener("click", () => { const v = sndBtn.getAttribute("aria-pressed") !== "true"; sndBtn.setAttribute("aria-pressed", String(v)); SND.setOn(v); });

async function autoLoop() { while (auto) { await play(); if (!auto) break; await sleep(450); } }

spinBtn.addEventListener("click", () => play());
tCascade.addEventListener("click", () => { stage.scrollIntoView({ block: "nearest", behavior: RM ? "auto" : "smooth" }); play("cascade"); });
tBonus.addEventListener("click", () => { stage.scrollIntoView({ block: "nearest", behavior: RM ? "auto" : "smooth" }); play("bonus"); });
tBig.addEventListener("click", async () => { if (busy) return; stage.scrollIntoView({ block: "nearest", behavior: RM ? "auto" : "smooth" }); busy = true; lock(true); await bigWin((520 + Math.random() * 300) * bet, "Vorschau · ohne Auswirkung aufs Guthaben"); busy = false; lock(false); });
betMinus.addEventListener("click", () => { if (!busy && betIdx > 0) { betIdx--; updBet(); } });
betPlus.addEventListener("click", () => { if (!busy && betIdx < BETS.length - 1) { betIdx++; updBet(); } });
autoBtn.addEventListener("click", () => { auto = !auto; autoBtn.setAttribute("aria-pressed", String(auto)); if (auto) { say("Autoplay an · tippen zum Stoppen"); if (!busy) autoLoop(); else (async () => { while (busy) await new Promise(r => setTimeout(r, 200)); autoLoop(); })(); } else say("Autoplay aus"); });
turboBtn.addEventListener("click", () => { turbo = !turbo; turboBtn.setAttribute("aria-pressed", String(turbo)); });
addEventListener("keydown", e => {
  if (bwSkip && (e.code === "Space" || e.key === "Enter" || e.key === "Escape")) { e.preventDefault(); bwSkip(); return; }
  if (e.key === "Escape" && !shop.hidden) { closeShop(); buyBtn.focus(); return; }
  if (e.code === "Space" && shop.hidden && !e.target.closest("button")) { e.preventDefault(); play(); }
});

// ---------- paytable ----------
$("#pt").innerHTML = PAYS.map((p, i) => `<tr class="${i < 2 ? "hi" : ""}"><td>${symMarkup(IDS[i])}${NAMES[IDS[i]]}</td>${p.map(v => `<td>${v.toLocaleString("de-DE")}×</td>`).join("")}</tr>`).join("")
  + `<tr><td>${symMarkup("tide")}${NAMES.tide}</td><td colspan="7">3 / 4 / 5+ irgendwo → 10 / 12 / 15 Freispiele</td></tr>`;

// ---------- raster assets (only when assets/ provided them) ----------
function applyAssets() {
  for (const u of document.querySelectorAll('svg > use[href^="#s-"]')) {
    const id = u.getAttribute("href").slice(3), svg = u.parentNode;
    if (ASSETS["sym_" + id] && !svg.closest("#artSprite")) svg.outerHTML = symMarkup(id);
  }
  if (ASSETS.bg_desktop || ASSETS.bg_mobile) {
    stage.classList.add("has-bg");
    stage.style.setProperty("--bg-d", `url("${ASSETS.bg_desktop || ASSETS.bg_mobile}")`);
    stage.style.setProperty("--bg-m", `url("${ASSETS.bg_mobile || ASSETS.bg_desktop}")`);
  }
  if (ASSETS.board_cell) { stage.classList.add("has-cell"); stage.style.setProperty("--cell", `url("${ASSETS.board_cell}")`); }
}

// ---------- boot ----------
function start(saved) {
  if (saved && typeof saved.balance === "number") balance = saved.balance;
  if (saved && Number.isInteger(saved.betIdx)) betIdx = Math.max(0, Math.min(BETS.length - 1, saved.betIdx));
  g = fresh(); for (const row of g) for (let c = 0; c < N; c++) if (row[c] === TIDE) row[c] = 3;
  g[2][1] = TIDE;
  for (let r = 0; r < N; r++) els.push(Array(N).fill(null));
  applyAssets(); renderAll(); updBal(); updBet(); updWin(0); setMult(1);
  sizeCanvases(); requestAnimationFrame(ambTick);
}
window.claude?.hot?.snapshot?.(() => ({ balance, betIdx }));
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
}
