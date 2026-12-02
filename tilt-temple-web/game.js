"use strict";
// Turnstone Forge (alpha prototype). A 7x7 forge board with cluster pays (5+ touching) and the Turn: after every win the
// winners burst, the whole board turns 90 degrees clockwise as one block, everything falls toward the new floor and new
// symbols drop in; each turn raises the multiplier on the magma gauge (x1 x2 x3 x5 x10).
// Free spins "The Forge Awakens" (3+ Forge Eyes): the gauge never cools; Molten Wilds: a wild in a win stays for one more
// win; Heat Marks: every cell that bursts glows hotter (x2 x3 x4 x5), turning with the board, and cools a step each free
// spin; Forge Strike every full turn (4 turns): +2 spins and up to 5 of one low symbol forged into wilds; Eruption: now and
// then lava orbs rain onto the board as wilds. Max win 10,000x the bet. Win screens: Big, Mega, Epic, Legendary.
// Local random play: no RGS and no balanced math yet.

const $ = id => document.getElementById(id);
const N = 7, PAD = 50.225, CS = 719.55 / N; // the painted board at 820 px: frame bands 50.225 px, cells 102.793 px
const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
let turbo = false;
const T = ms => (RM ? .5 : turbo ? .55 : 1) * ms;
const sleep = ms => new Promise(r => setTimeout(r, T(ms)));
const money = v => v.toLocaleString("en", { style: "currency", currency: "EUR" });
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// Apple devices decode H.264 in hardware and cannot play VP9 with alpha: they get the MP4 background and the animated
// WebP of the Forgemaster (the lessons of Ghost Duels' iPhone 12 review)
const UA = navigator.userAgent;
const APPLE = /iP(hone|ad|od)/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1) || (/Safari\//.test(UA) && !/Chrom(e|ium)|Android|Edg\//.test(UA));

// ---------- Stage: 1920x1080 scaled to the window ----------
const game = $("game");
function fit() { const s = Math.min(innerWidth / 1920, innerHeight / 1080); game.style.transform = `translate(-50%, -50%) scale(${s})`; }
fit(); addEventListener("resize", fit);

// ---------- The living cave, its embers and the Forgemaster ----------
const bgv = $("bgv");
if (!RM) { bgv.src = `assets/bg.${APPLE ? "mp4" : "webm"}`; bgv.addEventListener("playing", () => bgv.classList.add("on"), { once: true }); bgv.play().catch(() => {}); }
if (!RM) $("embers").append(...Array.from({ length: 34 }, (_, i) => {
  const e = document.createElement("i"), s = 3 + Math.random() * 6;
  e.style.cssText = `left:${Math.random() * 100}%;width:${s}px;height:${s}px;--dx:${(Math.random() - .5) * 260}px;` +
    `animation-duration:${6 + Math.random() * 7}s;animation-delay:${-Math.random() * 13}s`;
  if (i % 2) e.className = "fs-only"; // half of them only in the free spins: the forge runs hotter
  return e;
}));
const hero = $("hero"), heroIdle = $("heroIdle"), heroStrike = $("heroStrike"), heroImg = hero.querySelector("img");
if (!RM && APPLE) heroImg.src = "assets/fm-idle.webp";
else if (!RM) {
  heroIdle.src = "assets/fm-idle.webm"; heroStrike.preload = "auto"; heroStrike.src = "assets/fm-strike.webm";
  heroIdle.addEventListener("canplay", () => heroIdle.play().then(() => { hero.classList.add("has-vid"); heroIdle.classList.add("on"); }, () => {}), { once: true });
}
// the strike: the clip takes over from the idle while it plays (Apple and reduced motion: a bounce); resolves on impact
function strike() {
  return new Promise(res => {
    const bounce = () => { hero.classList.remove("bounce"); void hero.offsetWidth; hero.classList.add("bounce"); setTimeout(res, T(700)); };
    if (!hero.classList.contains("has-vid") || heroStrike.error) return bounce();
    heroStrike.currentTime = 0;
    heroStrike.play().then(() => { heroStrike.classList.add("on"); heroIdle.classList.remove("on"); }, bounce);
    heroStrike.onended = () => { heroIdle.classList.add("on"); heroStrike.classList.remove("on"); };
    setTimeout(res, 1650); // the hammer lands about 1.7 s into the clip
  });
}

// ---------- Symbols: weight, pay of a 5-cluster in x bet (pictures: assets/sym/<id>.webp) ----------
// lows: five turnstones (rune stones); highs: anvil and sword, gauntlet, crown, lava salamander; the Forge Eye scatter;
// the Lava Orb wild
const SYMS = {
  fire: { w: 30, pay: .10, low: true }, frost: { w: 28, pay: .10, low: true }, violet: { w: 26, pay: .15, low: true },
  gold: { w: 24, pay: .20, low: true }, jade: { w: 22, pay: .25, low: true },
  anvil: { w: 10, pay: .40 }, gauntlet: { w: 8, pay: .50 }, crown: { w: 6, pay: .75 }, salamander: { w: 5, pay: 1.0 },
  eye: { w: 1.5, pay: 0 }, wild: { w: 3.2, pay: 0 },
};
const PAYING = Object.keys(SYMS).filter(k => SYMS[k].pay > 0), LOWS = Object.keys(SYMS).filter(k => SYMS[k].low);
const STEPS = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 15]; // a cluster of 5, 6, ... 15+ pays this many times its 5-pay
const BASE_LADDER = [1, 2, 3, 5, 10], FS_LADDER = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25];
const MAX_WIN = 10000; // x the bet: a round stops there
const TOTAL_W = Object.values(SYMS).reduce((a, s) => a + s.w, 0);
function randomSym() { let x = Math.random() * TOTAL_W; for (const [k, s] of Object.entries(SYMS)) { x -= s.w; if (x < 0) return k; } return "fire"; }
const symUrl = id => `assets/sym/${id}.webp`;
Object.keys(SYMS).forEach(id => { new Image().src = symUrl(id); });

// ---------- Board state: grid[r][c] = { id, el, art, img, r, c } or null ----------
const wrap = $("wrap"), boardEl = $("board"), symsEl = $("syms"), marksEl = $("marks"), fxEl = $("fx");
let grid = Array.from({ length: N }, () => Array(N).fill(null)), boardAngle = 0;
// a picture that failed to load (a busy server refusing a connection) is asked for once more
function retryImg(img) { img.onerror = () => { if (img.dataset.retry) return; img.dataset.retry = 1; setTimeout(() => { img.src = img.src.split("?")[0] + "?r=" + Date.now(); }, 250); }; }
function makeSym(id, r, c, yFrom) {
  const el = document.createElement("div"); el.className = "sym " + id;
  const art = document.createElement("div"); art.className = "art";
  const img = new Image(); retryImg(img); img.src = symUrl(id); img.alt = ""; img.draggable = false; art.appendChild(img);
  el.appendChild(art); symsEl.appendChild(el);
  const s = { id, el, art, img, r, c }; place(s, r, c, yFrom); return s;
}
function place(s, r, c, y = r * CS) { s.r = r; s.c = c; s.el.style.transform = `translate(${c * CS}px, ${y}px)`; }
function setId(s, id) { s.id = id; s.el.className = "sym " + id; s.img.dataset.retry = ""; s.img.src = symUrl(id); }

// ---------- HUD ----------
const BETS = [.2, .5, 1, 2, 5, 10, 20, 50, 100];
let betIdx = 2, balance = 1000, busy = false, forceFs = false, forceWin = false;
const bet = () => BETS[betIdx];
const fs = { on: false, left: 0, total: 0, strikes: 0 };
let tilts = 0; // turns in this spin (base) or in this bonus (free spins)
function hud() {
  $("bal").textContent = money(balance); $("bet").textContent = money(bet());
  $("betLine").style.setProperty("--p", betIdx / (BETS.length - 1));
  const lock = busy || fs.on;
  $("betMinus").disabled = lock || betIdx === 0; $("betPlus").disabled = lock || betIdx === BETS.length - 1;
  $("spin").disabled = lock; $("spin").classList.toggle("go", busy); $("bonusBtn").disabled = $("tiltBtn").disabled = lock;
  $("fsBox").hidden = !fs.on; $("fsLeft").textContent = fs.left; $("fsTot").textContent = money(fs.total);
  drawPips();
  if (fs.on) game.classList.add("fs-mode");
}
const say = t => { $("msg").textContent = t; };
const ladder = () => fs.on ? FS_LADDER : BASE_LADDER;
const mult = () => { const l = ladder(); return l[Math.min(tilts, l.length - 1)]; };
// the gauge: five sockets from the bottom (x1 by the crucible) up; the reached ones glow, the current one blazes
const SOCKET_Y = [.7724, .6276, .4829, .3382, .1908]; // centres in the painted gauge, bottom to top
function drawGauge(bump) {
  const l = ladder(), i = Math.min(tilts, l.length - 1), from = Math.max(0, Math.min(i - 2, l.length - 5));
  $("gSockets").replaceChildren(...l.slice(from, from + 5).map((m, k) => {
    const d = document.createElement("div"); d.className = "sock" + (from + k < i ? " lit" : "") + (from + k === i ? " on" + (bump ? " bump" : "") : "");
    d.style.top = SOCKET_Y[k] * 100 + "%"; d.textContent = "×" + m; return d;
  }));
}
// the four turns to the next Forge Strike (free spins)
function drawPips(all) { const n = all ? 4 : tilts % 4; [...$("fsPips").children].forEach((p, i) => p.classList.toggle("on", i < n)); }
function bumpSpins() { const b = $("fsLeft"); b.classList.remove("bump"); void b.offsetWidth; b.classList.add("bump"); }

// ---------- Heat Marks (free spins): kept in the board's own cells, so they turn with it ----------
const HEAT = [1, 2, 3, 4, 5], marks = new Map(), markEls = new Map(); // board cell -> level 1..4
const turns = () => ((boardAngle / 90) % 4 + 4) % 4;
// a cell on screen -> the board's own cell under it (the board has turned clockwise `turns()` times)
function boardCell(r, c) { for (let k = 0; k < turns(); k++) [r, c] = [N - 1 - c, r]; return r * N + c; }
const heatAt = (r, c) => HEAT[marks.get(boardCell(r, c)) || 0];
function heat(r, c) {
  const k = boardCell(r, c), lv = Math.min(4, (marks.get(k) || 0) + 1); marks.set(k, lv);
  let d = markEls.get(k);
  if (!d) {
    d = document.createElement("div"); d.style.left = (k % N) * CS + "px"; d.style.top = Math.floor(k / N) * CS + "px";
    const sp = document.createElement("span"); sp.style.transform = `rotate(${-boardAngle}deg)`; d.appendChild(sp);
    marksEl.appendChild(d); markEls.set(k, d);
  }
  d.className = "mark l" + lv; d.firstChild.textContent = "×" + HEAT[lv];
  void d.offsetWidth; d.classList.add("pop");
}
// after a turn the badges right themselves (their layer turned with the board)
function uprightMarks() { markEls.forEach(d => { d.firstChild.style.transform = `rotate(${-boardAngle}deg)`; }); }
function clearMarks() { marks.clear(); markEls.forEach(d => d.remove()); markEls.clear(); }
// each free spin the marks cool a step (x5 -> x4 ... x2 -> gone): the board stays alive instead of filling up
function coolMarks() {
  [...marks].forEach(([k, lv]) => {
    const d = markEls.get(k);
    if (lv > 1) { marks.set(k, lv - 1); d.className = "mark l" + (lv - 1); d.firstChild.textContent = "×" + HEAT[lv - 1]; return; }
    marks.delete(k); markEls.delete(k);
    d.animate([{ opacity: 1 }, { opacity: 0, filter: "blur(6px)" }], { duration: T(450) }).finished.then(() => d.remove());
  });
}

// ---------- Clusters: 5+ touching (wilds join any symbol) ----------
function findClusters() {
  const out = [];
  for (const id of PAYING) {
    const seen = new Set();
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      if (grid[r][c]?.id !== id || seen.has(r * N + c)) continue;
      const cells = [], stack = [[r, c]], local = new Set([r * N + c]);
      while (stack.length) {
        const [y, x] = stack.pop(); cells.push([y, x]); if (grid[y][x].id === id) seen.add(y * N + x);
        for (const [dy, dx] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const ny = y + dy, nx = x + dx, k = ny * N + nx;
          if (ny < 0 || nx < 0 || ny >= N || nx >= N || local.has(k)) continue;
          const s = grid[ny][nx]; if (s && (s.id === id || s.id === "wild")) { local.add(k); stack.push([ny, nx]); }
        }
      }
      if (cells.length >= 5) {
        const hot = fs.on ? Math.max(...cells.map(([y, x]) => heatAt(y, x))) : 1; // the hottest Heat Mark under it
        out.push({ id, cells, hot, pay: SYMS[id].pay * STEPS[Math.min(cells.length, 15) - 5] * hot });
      }
    }
  }
  return out;
}

// ---------- Effects ----------
const center = (r, c) => [PAD + c * CS + CS / 2, PAD + r * CS + CS / 2];
function sparks(x, y, n = 10, spread = 1, host = fxEl) {
  if (RM) return;
  for (let i = 0; i < n; i++) {
    const s = document.createElement("div"); s.className = "spark"; s.style.left = x - 6 + "px"; s.style.top = y - 6 + "px"; host.appendChild(s);
    const a = Math.random() * Math.PI * 2, d = (40 + Math.random() * 70) * spread;
    s.animate([{ transform: "translate(0,0) scale(1)", opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d + 30}px) scale(.3)`, opacity: 0 }],
      { duration: T(520 + Math.random() * 300), easing: "cubic-bezier(.2,.7,.4,1)" }).finished.then(() => s.remove());
  }
}
function floatText(text, x, y, big) {
  const f = document.createElement("div"); f.className = "float" + (big ? " big" : ""); f.innerHTML = text; f.style.left = x + "px"; f.style.top = y + "px";
  fxEl.appendChild(f);
  f.animate([{ opacity: 0, transform: "scale(.6)" }, { opacity: 1, transform: "scale(1.1)", offset: .2 }, { opacity: 1, transform: "scale(1)", offset: .75 }, { opacity: 0, transform: "translateY(-40px)" }],
    { duration: T(big ? 1600 : 1300), easing: "ease-out" }).finished.then(() => f.remove());
}
function shake(px = 8, dur = 300) {
  if (RM) return;
  const k = [0, 1, 2, 3, 4, 5, 6].map(i => ({ translate: i === 6 ? "0 0" : `${(Math.random() - .5) * px * 2}px ${(Math.random() - .5) * px * 2}px` }));
  [game.querySelector(".bg"), bgv, wrap].forEach(e => e.animate(k, { duration: dur }));
}
function flash(strength = .8) { if (!RM) $("flash").animate([{ opacity: strength }, { opacity: 0 }], { duration: T(600), easing: "ease-out" }); }
// a ring of heat rolling out from a point of the board (the hammer's impact)
function shockwave(x, y, host = fxEl) {
  if (RM) return;
  const w = document.createElement("div"); w.className = "wave"; w.style.left = x + "px"; w.style.top = y + "px"; host.appendChild(w);
  w.animate([{ transform: "translate(-50%,-50%) scale(.1)", opacity: 1 }, { transform: "translate(-50%,-50%) scale(1)", opacity: 0 }],
    { duration: T(700), easing: "cubic-bezier(.2,.7,.3,1)" }).finished.then(() => w.remove());
}
function pulseLogo() { const l = $("logo"); l.classList.remove("hit"); void l.offsetWidth; l.classList.add("hit"); }

// the old board drops away, a new one falls in column by column
async function newBoard() {
  const old = grid.flat().filter(Boolean);
  old.forEach(s => s.el.animate([{ transform: s.el.style.transform }, { transform: `translate(${s.c * CS}px, ${820 + s.r * 20}px)` }],
    { duration: T(380), easing: "cubic-bezier(.5,0,1,.6)", delay: T(s.c * 30) }).finished.then(() => s.el.remove()));
  await sleep(old.length ? 420 : 0);
  grid = Array.from({ length: N }, () => Array(N).fill(null));
  const ids = Array.from({ length: N }, () => Array.from({ length: N }, randomSym));
  if (forceWin) { const id = pick(LOWS), r0 = 2 + Math.floor(Math.random() * 3); [[r0, 1], [r0, 2], [r0, 3], [r0 + 1, 3], [r0 + 1, 4], [r0 + 2, 4]].forEach(([r, c]) => { ids[r][c] = id; }); forceWin = false; }
  if (forceFs) { const spots = new Set(); while (spots.size < 3) spots.add(Math.floor(Math.random() * N * N)); spots.forEach(k => { ids[Math.floor(k / N)][k % N] = "eye"; }); forceFs = false; }
  const falls = [];
  for (let c = 0; c < N; c++) for (let r = N - 1; r >= 0; r--) {
    const s = grid[r][c] = makeSym(ids[r][c], r, c, r * CS - 780);
    falls.push(fall(s, r * CS - 780, r, c * 55 + (N - 1 - r) * 18));
  }
  await Promise.all(falls);
}
// a symbol falls to row r (and rights itself if the turn left it on its side)
function fall(s, yFrom, r, delay = 0, rot = 0) {
  const y = r * CS, dist = Math.abs(y - yFrom), dur = T(240 + Math.sqrt(dist) * 14);
  s.r = r;
  const a = s.el.animate([{ transform: `translate(${s.c * CS}px, ${yFrom}px)` }, { transform: `translate(${s.c * CS}px, ${y}px)`, offset: .82, easing: "ease-out" },
    { transform: `translate(${s.c * CS}px, ${y - Math.min(14, dist * .05)}px)`, offset: .91, easing: "ease-in" }, { transform: `translate(${s.c * CS}px, ${y}px)` }],
    { duration: dist ? dur : 1, delay: T(delay), easing: "cubic-bezier(.55,0,1,.45)", fill: "backwards" });
  s.el.style.transform = `translate(${s.c * CS}px, ${y}px)`;
  if (rot) {
    s.art.style.transform = "";
    s.art.animate([{ transform: `rotate(${rot}deg)` }, { transform: `rotate(${-rot * .1}deg)`, offset: .72 }, { transform: "rotate(0deg)" }],
      { duration: T(560), delay: T(delay), easing: "cubic-bezier(.35,.75,.4,1)", fill: "backwards" });
  }
  return a.finished;
}

// the winners glow, their pay floats up, then they burst in magma (in the free spins wilds stay: Molten Wilds; every
// burst cell heats up: Heat Marks)
async function showWins(clusters, total, m) {
  const cells = new Set();
  clusters.forEach(cl => cl.cells.forEach(([r, c]) => { cells.add(grid[r][c]); }));
  cells.forEach(s => s.el.classList.add("win"));
  clusters.forEach(cl => {
    const [x, y] = cl.cells.reduce(([a, b], [r, c]) => { const [cx, cy] = center(r, c); return [a + cx / cl.cells.length, b + cy / cl.cells.length]; }, [0, 0]);
    floatText(money(cl.pay * bet() * m) + (cl.hot > 1 ? `<small>heat ×${cl.hot}</small>` : ""), x, y);
  });
  $("win").textContent = money((fs.on ? fs.total : 0) + spinWin);
  say(m > 1 ? `Win ${money(total)} (×${m})` : `Win ${money(total)}`);
  await sleep(900);
  cells.forEach(s => {
    s.el.classList.remove("win");
    if (fs.on) heat(s.r, s.c);
    if (fs.on && s.id === "wild" && !s.el.classList.contains("molten")) { s.el.classList.add("molten"); return; } // stays for one more win
    const [x, y] = center(s.r, s.c); sparks(x, y, 7);
    s.el.animate([{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(1.25)", filter: "brightness(3)" }], { duration: T(260), fill: "forwards", composite: "add" }).finished.then(() => s.el.remove());
    grid[s.r][s.c] = null;
  });
  shake(5);
  await sleep(320);
}

// THE TURN: the whole board winds up, turns 90 degrees clockwise as one block (lifted while it turns, its shadow
// dropping away) and is set down hard
async function tilt() {
  const dur = T(900);
  const from = boardAngle; boardAngle += 90;
  const keys = (a, b) => [{ transform: `rotate(${a}deg)`, easing: "ease-out" }, { transform: `rotate(${a - 4}deg)`, offset: .16, easing: "cubic-bezier(.45,0,.3,1)" },
    { transform: `rotate(${b + 4}deg)`, offset: .76, easing: "ease-in-out" }, { transform: `rotate(${b - 1.2}deg)`, offset: .89, easing: "ease-out" }, { transform: `rotate(${b}deg)` }];
  const opts = { duration: dur, fill: "forwards" };
  wrap.animate([{ scale: 1 }, { scale: .87, offset: .3, easing: "ease-in-out" }, { scale: .875, offset: .72, easing: "ease-in" }, { scale: 1.015, offset: .86 }, { scale: 1 }],
    { duration: dur, easing: "ease-in-out" });
  $("bShadow").animate([{ transform: "none", opacity: 1 }, { transform: "translateY(36px) scale(1.06)", opacity: .55, offset: .3 }, { transform: "translateY(36px) scale(1.06)", opacity: .55, offset: .72 },
    { transform: "none", opacity: 1, offset: .86 }], { duration: dur, easing: "ease-in-out" });
  const ab = boardEl.animate(keys(from, boardAngle), opts), am = marksEl.animate(keys(from, boardAngle), opts), as = symsEl.animate(keys(0, 90), opts);
  await ab.finished;
  // the turned symbols move to their new cells (on their sides), the layer goes back to 0 in the same frame
  const ng = Array.from({ length: N }, () => Array(N).fill(null));
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const s = grid[r][c]; if (s) { ng[c][N - 1 - r] = s; place(s, c, N - 1 - r); s.art.style.transform = "rotate(90deg)"; } }
  grid = ng;
  boardEl.style.transform = marksEl.style.transform = `rotate(${boardAngle}deg)`; ab.cancel(); am.cancel(); as.cancel();
  uprightMarks();
  shake(10); pulseLogo();
  tilts++; drawGauge(true); drawPips();
  if (mult() > 1) floatText("×" + mult(), 410, 410, true);
}

// everything falls toward the new floor and rights itself, new symbols drop in from the new top
async function settle() {
  const falls = [];
  for (let c = 0; c < N; c++) {
    let w = N - 1;
    for (let r = N - 1; r >= 0; r--) {
      const s = grid[r][c]; if (!s) continue;
      grid[r][c] = null; grid[w][c] = s;
      falls.push(fall(s, r * CS, w, (N - 1 - w) * 12, 90)); w--;
    }
    for (let r = w, k = 0; r >= 0; r--, k++) {
      const s = grid[r][c] = makeSym(randomSym(), r, c, (r - (w + 1)) * CS - 40);
      falls.push(fall(s, (r - (w + 1)) * CS - 40, r, 160 + c * 30 + k * 30));
    }
  }
  await Promise.all(falls);
  await sleep(120);
}

// FORGE STRIKE (free spins, every full turn): the Forgemaster's hammer lands, a shockwave rolls over the board, +2 spins,
// and every symbol of one low kind is hammered into a wild, one after the other
async function forgeStrike() {
  say("Forge Strike!"); drawPips(true); $("fsPips").classList.add("ready");
  await strike();
  $("fsPips").classList.remove("ready");
  flash(.9); shake(18, 520); shockwave(820, 470); pulseLogo();
  const present = LOWS.filter(id => grid.flat().some(s => s?.id === id));
  const id = present.length ? pick(present) : null;
  fs.left += 2; fs.strikes++; hud(); bumpSpins();
  floatText("+2 SPINS", 410, 300, true);
  const hits = id ? grid.flat().filter(s => s?.id === id).sort((a, b) => b.c - a.c || a.r - b.r).slice(0, 5) : []; // from his side, up to 5
  for (const s of hits) {
    const [x, y] = center(s.r, s.c);
    s.el.classList.add("struck"); sparks(x, y, 12, 1.1); shockwave(x, y);
    await sleep(110);
    setId(s, "wild"); s.el.classList.add("forged");
  }
  drawPips();
  await sleep(700);
}

// ERUPTION (free spins, now and then at the start of a spin): the cave rumbles and lava orbs rain onto the board as wilds
async function eruption() {
  say("Eruption!");
  game.classList.add("erupt"); shake(14, 900); flash(.45);
  await sleep(450);
  const spots = shuffle(grid.flat().filter(s => s && s.id !== "eye" && s.id !== "wild")).slice(0, 2 + Math.floor(Math.random() * 3));
  await Promise.all(spots.map((s, i) => lavaDrop(s, i * 230)));
  game.classList.remove("erupt");
  await sleep(250);
}
function lavaDrop(s, delay) {
  return new Promise(res => setTimeout(() => {
    const [x, y] = center(s.r, s.c), sx = (Math.random() - .5) * 360;
    const orb = document.createElement("div"); orb.className = "orb"; orb.style.left = x + "px"; orb.style.top = y + "px";
    const im = new Image(); im.src = symUrl("wild"); im.alt = ""; orb.appendChild(im); fxEl.appendChild(orb);
    orb.animate([{ transform: `translate(${sx}px, -950px) scale(.55) rotate(-120deg)`, opacity: 0 }, { opacity: 1, offset: .15 },
      { transform: "translate(0, 0) scale(1) rotate(0deg)" }], { duration: T(680), easing: "cubic-bezier(.5,0,.9,.55)" }).finished.then(() => {
      orb.remove(); setId(s, "wild"); s.el.classList.add("forged"); sparks(x, y, 14, 1.2); shockwave(x, y); shake(6, 200); res();
    });
  }, T(delay)));
}

// ---------- A spin ----------
let spinWin = 0;
async function spin() {
  if (busy) return;
  if (!fs.on) {
    if (balance < bet()) { say("Not enough balance"); return; }
    balance -= bet(); tilts = 0; drawGauge();
  }
  busy = true; hud(); say(fs.on ? `Free spin, ${fs.left} left` : "Good luck!");
  if (fs.on) coolMarks();
  await newBoard();
  if (fs.on && Math.random() < .2) await eruption();
  spinWin = 0;
  let struckAt = fs.on ? tilts : -1;
  const cap = MAX_WIN * bet() - (fs.on ? fs.total : 0);
  let maxed = false;
  for (let guard = 0; guard < 60; guard++) {
    const cl = findClusters(); if (!cl.length) break;
    const m = mult(); let total = cl.reduce((a, x) => a + x.pay, 0) * bet() * m;
    if (spinWin + total >= cap) { total = cap - spinWin; maxed = true; }
    spinWin += total;
    if (maxed) { await showWins(cl, total, m); say("Max win!"); break; }
    await showWins(cl, total, m);
    await tilt();
    await settle();
    if (fs.on && tilts % 4 === 0 && tilts !== struckAt) { struckAt = tilts; await forgeStrike(); }
  }
  const eyes = maxed ? [] : grid.flat().filter(s => s?.id === "eye");
  if (fs.on) fs.total += spinWin; else balance += spinWin;
  if (maxed && fs.on) fs.left = 0; // the bonus ends at the max win
  $("win").textContent = money(fs.on ? fs.total : spinWin);
  hud();
  say(maxed ? `Max win ${money(MAX_WIN * bet())}!` : spinWin ? `Win ${money(spinWin)}` : fs.on ? "No win" : "Press Spin");
  if (!fs.on && spinWin >= TIERS[0].x * bet()) await winScreen(spinWin);
  if (eyes.length >= 3) {
    eyes.forEach(s => s.el.classList.add("win")); await sleep(1100); eyes.forEach(s => s.el.classList.remove("win"));
    const n = { 3: 8, 4: 10 }[eyes.length] ?? 12;
    if (fs.on) { fs.left += 5; hud(); bumpSpins(); await overlay("+5 Free spins", `${eyes.length} Forge Eyes`); }
    else await startFs(n);
  }
  busy = false; hud();
  if (fs.on) { if (fs.left > 0) { fs.left--; hud(); await sleep(350); spin(); } else endFs(); }
}

// ---------- Screens ----------
function overlay(title, text, btn = "Continue", feats) {
  $("ovTitle").textContent = title; $("ovText").textContent = text; $("ovGo").textContent = btn;
  $("ovFeats").replaceChildren(...(feats || []).map(([icon, name, txt], i) => {
    const d = document.createElement("div"); d.className = "feat"; d.style.animationDelay = .35 + i * .12 + "s";
    d.innerHTML = `<i class="fi ${icon}"></i><b>${name}</b><span>${txt}</span>`; return d;
  }));
  $("overlay").hidden = false; $("ovGo").focus();
  return new Promise(res => $("ovGo").addEventListener("click", () => { $("overlay").hidden = true; res(); }, { once: true }));
}

// win screens: the amount counts up; each tier it passes slams in with the hammer (Big 15x, Mega 40x, Epic 100x,
// Legendary 400x the bet); a click jumps to the end, a second one (or 3 s) closes. The bonus total uses it too.
const TIERS = [{ x: 15, name: "Big Win", cls: "t1" }, { x: 40, name: "Mega Win", cls: "t2" }, { x: 100, name: "Epic Win", cls: "t3" }, { x: 400, name: "Legendary Win", cls: "t4" }];
function winScreen(amount, title, sub = "") {
  return new Promise(res => {
    const el = $("bigwin"), tEl = $("bwTitle"), aEl = $("bwAmt"), fx = $("bwFx"), b = bet();
    const reached = TIERS.filter(t => amount >= t.x * b);
    const steps = reached.length ? reached : [{ name: title || "Win", cls: "t0", x: 0 }];
    const ends = steps.map((t, i) => i + 1 < steps.length ? steps[i + 1].x * b : amount); // count to the next tier, then to the amount
    let i = 0, from = 0, t0 = performance.now(), done = false, closing = false, coinT = 0, closeT = 0;
    const seg = T(RM ? 400 : 1800);
    $("bwSub").textContent = sub; el.hidden = false; el.classList.remove("out");
    const setTier = k => {
      tEl.textContent = tEl.dataset.t = steps[k].name; el.dataset.tier = steps[k].cls;
      tEl.classList.remove("slam"); void tEl.offsetWidth; tEl.classList.add("slam");
      if (!RM) { shake(k ? 16 : 10, 420); flash(k ? .8 : .5); burst(14 + k * 8); }
      if (k) strike();
    };
    const burst = n => { // molten coins (the gold turnstone) burst up from the plate and fall away
      for (let j = 0; j < n; j++) {
        const c = document.createElement("img"); c.src = symUrl("gold"); c.alt = ""; c.className = "coin"; fx.appendChild(c);
        const dx = (Math.random() - .5) * 1500, up = 300 + Math.random() * 420, sz = .45 + Math.random() * .6, rot = (Math.random() - .5) * 900;
        c.animate([{ transform: `translate(-50%, -50%) translate(0, 0) scale(${sz}) rotate(0deg)`, opacity: 1 },
          { transform: `translate(-50%, -50%) translate(${dx * .55}px, ${-up}px) scale(${sz}) rotate(${rot * .5}deg)`, offset: .4, easing: "ease-in" },
          { transform: `translate(-50%, -50%) translate(${dx}px, 700px) scale(${sz}) rotate(${rot}deg)`, opacity: .9 }],
          { duration: T(1500 + Math.random() * 700), easing: "cubic-bezier(.2,.6,.5,1)" }).finished.then(() => c.remove());
      }
    };
    const finish = () => {
      if (done) return; done = true; i = steps.length - 1;
      aEl.textContent = money(amount); aEl.classList.add("final");
      closeT = setTimeout(close, T(3200));
    };
    const close = () => {
      if (closing) return; closing = true; clearTimeout(closeT); clearInterval(coinT);
      el.classList.add("out"); setTimeout(() => { el.hidden = true; aEl.classList.remove("final"); fx.replaceChildren(); el.onclick = null; res(); }, 380);
    };
    el.onclick = () => { if (!done) { if (i < steps.length - 1) { i = steps.length - 1; setTier(i); } finish(); } else close(); };
    setTier(0);
    if (!RM) coinT = setInterval(() => { if (!done) burst(1); }, 90);
    const tick = now => {
      if (done) return;
      const p = Math.min(1, (now - t0) / seg), e = 1 - Math.pow(1 - p, 2.4);
      aEl.textContent = money(from + (ends[i] - from) * e);
      if (p >= 1) { if (i + 1 < steps.length) { from = ends[i]; i++; t0 = now; setTier(i); } else return finish(); }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

// the way in: the Forgemaster strikes, the forge heats up, the whole board makes a full turn, then the intro
async function startFs(n) {
  say("The forge awakens!");
  const s = strike();
  await sleep(1400); flash(1); shake(18, 600); pulseLogo();
  game.classList.add("fs-mode");
  if (!RM) await wrap.animate([{ rotate: "0deg", scale: 1 }, { rotate: "200deg", scale: .8, offset: .5 }, { rotate: "372deg", scale: 1.04, offset: .85 }, { rotate: "360deg", scale: 1 }],
    { duration: T(1500), easing: "cubic-bezier(.5,0,.2,1)" }).finished;
  await s;
  await overlay("The Forge Awakens", `${n} free spins`, "Start", [
    ["f-gauge", "Ever-hot gauge", "The multiplier climbs with every turn and never cools"],
    ["f-wild", "Molten Wilds", "A wild in a win stays molten for one more win"],
    ["f-heat", "Heat Marks", "Every burst heats its cell up to ×5; the marks turn with the board"],
    ["f-strike", "Forge Strike", "Every full turn: +2 spins and up to 5 symbols forged into wilds"],
    ["f-erupt", "Eruption", "Now and then lava orbs rain onto the board as wilds"],
  ]);
  fs.on = true; fs.left = n; fs.total = 0; fs.strikes = 0; tilts = 0; clearMarks(); drawGauge(); hud();
}
async function endFs() {
  const total = fs.total; balance += total; fs.on = false; hud();
  await winScreen(total, "Bonus Win", `Bonus win · ${fs.strikes} Forge Strike${fs.strikes === 1 ? "" : "s"}`);
  game.classList.remove("fs-mode"); clearMarks();
  tilts = 0; drawGauge(); $("win").textContent = money(total); hud(); say("Press Spin");
}

// ---------- Controls ----------
$("spin").addEventListener("click", () => spin());
$("betMinus").addEventListener("click", () => { if (!busy && betIdx > 0) { betIdx--; hud(); } });
$("betPlus").addEventListener("click", () => { if (!busy && betIdx < BETS.length - 1) { betIdx++; hud(); } });
$("turbo").addEventListener("click", () => { turbo = !turbo; $("turbo").setAttribute("aria-pressed", turbo); });
$("tiltBtn").addEventListener("click", () => { if (busy || fs.on) return; forceWin = true; spin(); });
$("bonusBtn").addEventListener("click", () => { if (busy || fs.on) return; forceFs = true; spin(); });
$("menuBtn").addEventListener("click", () => say("Menu, rules and sound come with the next build"));
addEventListener("keydown", e => {
  if (e.code !== "Space" || e.repeat) return;
  if (!$("bigwin").hidden) { e.preventDefault(); $("bigwin").click(); return; }
  if ($("overlay").hidden) { e.preventDefault(); if (!fs.on) spin(); }
});

// a first board, already standing
for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { let id = randomSym(); while (id === "eye") id = randomSym(); grid[r][c] = makeSym(id, r, c); }
drawGauge(); hud();
