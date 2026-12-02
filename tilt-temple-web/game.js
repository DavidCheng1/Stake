"use strict";
// Turnstone Forge (working title, was Tilt Temple), alpha prototype. A 7x7 forge board with cluster pays (5+ touching) and
// the Turn: after every win the winners burst, the whole board turns 90 degrees clockwise as one block, everything falls
// toward the new floor and new symbols drop in; each turn raises the multiplier on the magma gauge (x1 x2 x3 x5 x10).
// Free spins (3+ Forge Eyes): the multiplier keeps climbing for the whole bonus, Molten Wilds stay on the board for the
// whole spin, and every full turn (4 turns) brings the Forgemaster's Forge Strike: +2 spins and one low symbol forged
// into wilds. Local random play: no RGS and no balanced math yet. Art: Gemini (tilt-temple/prompts).

const $ = id => document.getElementById(id);
const N = 7, PAD = 50.225, CS = 719.55 / N; // the painted board at 820 px: frame bands 50.225 px, cells 102.793 px
const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
let turbo = false;
const T = ms => (RM ? .5 : turbo ? .55 : 1) * ms;
const sleep = ms => new Promise(r => setTimeout(r, T(ms)));
const money = v => v.toLocaleString("en", { style: "currency", currency: "EUR" });
const pick = a => a[Math.floor(Math.random() * a.length)];
// Apple devices decode H.264 in hardware and cannot play VP9 with alpha: they get the MP4 background and the animated
// WebP of the Forgemaster (the lessons of Ghost Duels' iPhone 12 review)
const UA = navigator.userAgent;
const APPLE = /iP(hone|ad|od)/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1) || (/Safari\//.test(UA) && !/Chrom(e|ium)|Android|Edg\//.test(UA));

// ---------- Stage: 1920x1080 scaled to the window ----------
const game = $("game");
function fit() { const s = Math.min(innerWidth / 1920, innerHeight / 1080); game.style.transform = `translate(-50%, -50%) scale(${s})`; }
fit(); addEventListener("resize", fit);

// ---------- The living cave and the Forgemaster ----------
const bgv = $("bgv");
if (!RM) { bgv.src = `assets/bg.${APPLE ? "mp4" : "webm"}`; bgv.addEventListener("playing", () => bgv.classList.add("on"), { once: true }); bgv.play().catch(() => {}); }
const hero = $("hero"), heroIdle = $("heroIdle"), heroStrike = $("heroStrike"), heroImg = hero.querySelector("img");
if (!RM && APPLE) heroImg.src = "assets/fm-idle.webp";
else if (!RM) {
  heroIdle.src = "assets/fm-idle.webm"; heroStrike.preload = "auto"; heroStrike.src = "assets/fm-strike.webm";
  heroIdle.addEventListener("canplay", () => heroIdle.play().then(() => { hero.classList.add("has-vid"); heroIdle.classList.add("on"); }, () => {}), { once: true });
}
// the strike: the clip takes over from the idle while it plays (Apple and reduced motion: a bounce)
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
const SYMS = {
  ruby:  { w: 30, pay: .10, low: true }, ice: { w: 28, pay: .10, low: true }, amethyst: { w: 26, pay: .15, low: true },
  gold:  { w: 24, pay: .20, low: true }, jade: { w: 22, pay: .25, low: true },
  gear:  { w: 10, pay: .40 }, hammer: { w: 8, pay: .50 }, mask: { w: 6, pay: .75 }, crown: { w: 5, pay: 1.0 },
  eye:   { w: 1.5, pay: 0 }, wild: { w: 3.2, pay: 0 },
};
const PAYING = Object.keys(SYMS).filter(k => SYMS[k].pay > 0), LOWS = Object.keys(SYMS).filter(k => SYMS[k].low);
const STEPS = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 15]; // a cluster of 5, 6, ... 15+ pays this many times its 5-pay
const BASE_LADDER = [1, 2, 3, 5, 10], FS_LADDER = [1, 2, 3, 5, 10, 15, 20, 30, 50, 100];
const TOTAL_W = Object.values(SYMS).reduce((a, s) => a + s.w, 0);
function randomSym() { let x = Math.random() * TOTAL_W; for (const [k, s] of Object.entries(SYMS)) { x -= s.w; if (x < 0) return k; } return "ruby"; }
Object.keys(SYMS).forEach(id => { new Image().src = `assets/sym/${id}.webp`; });

// ---------- Board state: grid[r][c] = { id, el, art, img, r, c } or null ----------
const wrap = $("wrap"), boardEl = $("board"), symsEl = $("syms"), fxEl = $("fx");
let grid = Array.from({ length: N }, () => Array(N).fill(null)), boardAngle = 0;
function makeSym(id, r, c, yFrom) {
  const el = document.createElement("div"); el.className = "sym " + id;
  const art = document.createElement("div"); art.className = "art";
  const img = new Image(); img.src = `assets/sym/${id}.webp`; img.alt = ""; img.draggable = false; art.appendChild(img);
  el.appendChild(art); symsEl.appendChild(el);
  const s = { id, el, art, img, r, c }; place(s, r, c, yFrom); return s;
}
function place(s, r, c, y = r * CS) { s.r = r; s.c = c; s.el.style.transform = `translate(${c * CS}px, ${y}px)`; }
function setId(s, id) { s.id = id; s.el.className = "sym " + id; s.img.src = `assets/sym/${id}.webp`; }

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
  game.classList.toggle("fs-mode", fs.on);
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
      if (cells.length >= 5) out.push({ id, cells, pay: SYMS[id].pay * STEPS[Math.min(cells.length, 15) - 5] });
    }
  }
  return out;
}

// ---------- Effects ----------
const center = (r, c) => [PAD + c * CS + CS / 2, PAD + r * CS + CS / 2];
function sparks(x, y, n = 10, spread = 1) {
  if (RM) return;
  for (let i = 0; i < n; i++) {
    const s = document.createElement("div"); s.className = "spark"; s.style.left = x - 6 + "px"; s.style.top = y - 6 + "px"; fxEl.appendChild(s);
    const a = Math.random() * Math.PI * 2, d = (40 + Math.random() * 70) * spread;
    s.animate([{ transform: "translate(0,0) scale(1)", opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d + 30}px) scale(.3)`, opacity: 0 }],
      { duration: T(520 + Math.random() * 300), easing: "cubic-bezier(.2,.7,.4,1)" }).finished.then(() => s.remove());
  }
}
function floatText(text, x, y, big) {
  const f = document.createElement("div"); f.className = "float" + (big ? " big" : ""); f.textContent = text; f.style.left = x + "px"; f.style.top = y + "px";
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
    { transform: `translate(${s.c * CS}px, ${y - Math.min(14, dist * .05)}px)`, offset: .91 }, { transform: `translate(${s.c * CS}px, ${y}px)` }],
    { duration: dist ? dur : 1, delay: T(delay), easing: "cubic-bezier(.55,0,1,.45)", fill: "backwards" });
  s.el.style.transform = `translate(${s.c * CS}px, ${y}px)`;
  if (rot) {
    s.art.style.transform = "";
    s.art.animate([{ transform: `rotate(${rot}deg)` }, { transform: `rotate(${-rot * .12}deg)`, offset: .7 }, { transform: "rotate(0deg)" }],
      { duration: T(520), delay: T(delay), easing: "cubic-bezier(.3,.8,.4,1)", fill: "backwards" });
  }
  return a.finished;
}

// the winners glow, their pay floats up, then they burst in magma (in the free spins wilds stay: Molten Wilds)
async function showWins(clusters, total, m) {
  const cells = new Set();
  clusters.forEach(cl => cl.cells.forEach(([r, c]) => { cells.add(grid[r][c]); }));
  cells.forEach(s => s.el.classList.add("win"));
  clusters.forEach(cl => {
    const [x, y] = cl.cells.reduce(([a, b], [r, c]) => { const [cx, cy] = center(r, c); return [a + cx / cl.cells.length, b + cy / cl.cells.length]; }, [0, 0]);
    floatText(money(cl.pay * bet() * m), x, y);
  });
  $("win").textContent = money((fs.on ? fs.total : 0) + spinWin);
  say(m > 1 ? `Win ${money(total)} (×${m})` : `Win ${money(total)}`);
  await sleep(900);
  cells.forEach(s => {
    s.el.classList.remove("win");
    if (fs.on && s.id === "wild") { s.el.classList.add("molten"); return; }
    const [x, y] = center(s.r, s.c); sparks(x, y, 7);
    s.el.animate([{ opacity: 1 }, { opacity: 0, filter: "brightness(3)" }], { duration: T(260), fill: "forwards" }).finished.then(() => s.el.remove());
    grid[s.r][s.c] = null;
  });
  shake(5);
  await sleep(320);
}

// THE TURN: the whole board turns 90 degrees clockwise as one block (lifted a little while it turns, set down hard)
async function tilt() {
  const dur = T(820);
  const from = boardAngle; boardAngle += 90;
  const keys = (a, b) => [{ transform: `rotate(${a}deg)` }, { transform: `rotate(${b + 5}deg)`, offset: .78 }, { transform: `rotate(${b - 1.5}deg)`, offset: .9 }, { transform: `rotate(${b}deg)` }];
  const opts = { duration: dur, easing: "cubic-bezier(.5,0,.25,1)", fill: "forwards" };
  wrap.animate([{ scale: 1 }, { scale: .86, offset: .3 }, { scale: .87, offset: .72 }, { scale: 1.015, offset: .86 }, { scale: 1 }], { duration: dur, easing: "ease-in-out" });
  const ab = boardEl.animate(keys(from, boardAngle), opts), as = symsEl.animate(keys(0, 90), opts);
  await ab.finished;
  // the turned symbols move to their new cells (on their sides), the layer goes back to 0 in the same frame
  const ng = Array.from({ length: N }, () => Array(N).fill(null));
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const s = grid[r][c]; if (s) { ng[c][N - 1 - r] = s; place(s, c, N - 1 - r); s.art.style.transform = "rotate(90deg)"; } }
  grid = ng;
  boardEl.style.transform = `rotate(${boardAngle}deg)`; ab.cancel(); as.cancel();
  shake(10);
  tilts++; drawGauge(true);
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

// FORGE STRIKE (free spins, every full turn): the Forgemaster's hammer lands, +2 spins, and every symbol of one low kind
// on the board is forged into a wild
async function forgeStrike() {
  say("Forge Strike!");
  await strike();
  flash(.9); shake(16, 500);
  const present = LOWS.filter(id => grid.flat().some(s => s?.id === id));
  const id = present.length ? pick(present) : null;
  fs.left += 2; fs.strikes++; hud();
  floatText("+2 SPINS", 410, 300, true);
  if (id) grid.flat().filter(s => s?.id === id).forEach((s, k) => setTimeout(() => {
    setId(s, "wild"); s.el.classList.add("forged", "molten"); const [x, y] = center(s.r, s.c); sparks(x, y, 9);
  }, T(80 * k)));
  await sleep(1100);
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
  await newBoard();
  spinWin = 0;
  let struckAt = fs.on ? tilts : -1;
  for (let guard = 0; guard < 60; guard++) {
    const cl = findClusters(); if (!cl.length) break;
    const m = mult(), total = cl.reduce((a, x) => a + x.pay, 0) * bet() * m;
    spinWin += total;
    await showWins(cl, total, m);
    await tilt();
    await settle();
    if (fs.on && tilts % 4 === 0 && tilts !== struckAt) { struckAt = tilts; await forgeStrike(); }
  }
  const eyes = grid.flat().filter(s => s?.id === "eye");
  if (fs.on) fs.total += spinWin; else balance += spinWin;
  $("win").textContent = money(fs.on ? fs.total : spinWin);
  say(spinWin ? `Win ${money(spinWin)}` : fs.on ? "No win" : "Press Spin");
  if (eyes.length >= 3) {
    eyes.forEach(s => s.el.classList.add("win")); await sleep(1100); eyes.forEach(s => s.el.classList.remove("win"));
    const n = { 3: 8, 4: 10 }[eyes.length] ?? 12;
    if (fs.on) { fs.left += 5; hud(); await overlay("+5 Free spins", `${eyes.length} Forge Eyes`); }
    else await startFs(n);
  }
  busy = false; hud();
  if (fs.on) { if (fs.left > 0) { fs.left--; hud(); await sleep(350); spin(); } else endFs(); }
}
function overlay(title, text, btn = "Continue") {
  $("ovTitle").textContent = title; $("ovText").textContent = text; $("ovGo").textContent = btn; $("overlay").hidden = false; $("ovGo").focus();
  return new Promise(res => $("ovGo").addEventListener("click", () => { $("overlay").hidden = true; res(); }, { once: true }));
}
// the way in: the Forgemaster strikes and the whole board makes a full turn in one go, then the bonus starts
async function startFs(n) {
  say("The forge awakens!");
  const s = strike();
  await sleep(1400); flash(1); shake(18, 600);
  if (!RM) await wrap.animate([{ rotate: "0deg", scale: 1 }, { rotate: "200deg", scale: .8, offset: .5 }, { rotate: "372deg", scale: 1.04, offset: .85 }, { rotate: "360deg", scale: 1 }],
    { duration: T(1500), easing: "cubic-bezier(.5,0,.2,1)" }).finished;
  await s;
  await overlay("The Forge Awakens", `${n} free spins. The magma climbs with every turn and never cools; wilds in a win stay molten; every full turn the Forgemaster strikes: +2 spins and a symbol forged into wilds.`, "Start");
  fs.on = true; fs.left = n; fs.total = 0; fs.strikes = 0; tilts = 0; drawGauge(); hud();
}
async function endFs() {
  const total = fs.total; balance += total; fs.on = false; hud();
  await overlay("Forge Cooled", `Bonus win ${money(total)}${fs.strikes ? `, ${fs.strikes} Forge Strike${fs.strikes > 1 ? "s" : ""}` : ""}`);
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
addEventListener("keydown", e => { if (e.code === "Space" && !e.repeat && $("overlay").hidden) { e.preventDefault(); if (!fs.on) spin(); } });

// a first board, already standing
for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { let id = randomSym(); while (id === "eye") id = randomSym(); grid[r][c] = makeSym(id, r, c); }
drawGauge(); hud();
