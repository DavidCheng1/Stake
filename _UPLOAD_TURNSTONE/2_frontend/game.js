"use strict";
// Turnstone Forge. A 7x7 forge board with cluster pays (5+ touching) and the Turn: after every win the
// winners burn away, the whole board turns 90 degrees clockwise as one block, everything falls toward the new floor and
// new symbols drop in; each turn raises the multiplier on the magma gauge (x1 x2 x3 x5 x10).
// Free spins "The Forge Awakens" (3+ Forge Eyes): the gauge never cools; Molten Wilds: a wild in a win stays for one more
// win; Heat Marks: every cell that bursts glows hotter (x2 x3 x4 x5), turning with the board, and cools a step each free
// spin; Forge Strike every full turn (4 turns): +1 spin and up to 3 of one low symbol forged into wilds; Eruption: now and
// then lava orbs rain onto the board as wilds. Bonus buys: The Forge Awakens, Molten Forge, White-Hot Forge and Chance x3
// (150x, 350x, 850x; 2x per spin). Max win 50,000x the bet. Win screens: Big, Mega, Epic, Legendary, Max.
// With an rgs_url it plays the RGS's books (math-sdk/games/turnstone_forge); without one it plays locally, random, for
// quick tests: W = a guaranteed win, B = free spins (no cost).

const $ = id => document.getElementById(id);
const N = 7, PAD = 50.225, CS = 719.55 / N; // the painted board at 820 px: frame bands 50.225 px, cells 102.793 px
const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
// A browser may refuse to start a video before the player's first tap, even a muted one (Edge with autoplay set to
// block, on the Stake Engine page). A play() refused for that is started again at the first tap or key, so every clip
// the game starts early (background, logo, spin button, the Forgemaster) still comes alive.
(() => {
  const play = HTMLMediaElement.prototype.play, waiting = [];
  const go = () => waiting.splice(0).forEach(f => f());
  ["pointerdown", "keydown", "touchend"].forEach(t => addEventListener(t, go, true));
  HTMLMediaElement.prototype.play = function () {
    return play.call(this).catch(e => {
      if (!e || e.name !== "NotAllowedError") throw e;
      return new Promise((res, rej) => waiting.push(() => play.call(this).then(res, rej)));
    });
  };
})();
let turbo = false;
// the game runs 1.3x its designed speed; turbo about 3.3x
const T = ms => (RM ? .5 : turbo ? .3 : 1 / 1.3) * ms;
const sleep = ms => new Promise(r => setTimeout(r, T(ms)));
const money = v => RGS.formatMoney(v), balanceText = v => RGS.formatBalance(v);
// a big amount in the win font: the currency symbol in its own span (Luckiest Guy has no currency signs)
const bigMoney = v => money(v).replace(/^([^\d\s.,-]+)|([^\d\s.,-]+)$/g, m => `<span class="cur">${m}</span>`);
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// Apple devices decode H.264 in hardware and cannot play VP9 with alpha: they get MP4s, animated WebPs and stills
// (the lessons of Ghost Duels' iPhone 12 review)
const UA = navigator.userAgent;
const APPLE = /iP(hone|ad|od)/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1) || (/Safari\//.test(UA) && !/Chrom(e|ium)|Android|Edg\//.test(UA));
const VEXT = APPLE ? "mp4" : "webm";

// ---------- Stage: 1920x1080 in landscape, 1080x1920 in portrait (a window taller than wide: a phone held upright),
// scaled to fit. Portrait grows with the phone (9:16 up to 9:20); the extra height (--dy) is shared out by the layout
// (style.css, "Portrait") between the top, the board and the band under it ----------
function fit() {
  const port = innerHeight > innerWidth; game.classList.toggle("port", port);
  const w = port ? 1080 : 1920, h = port ? Math.round(Math.min(2400, Math.max(1920, 1080 * innerHeight / innerWidth))) : 1080;
  game.style.width = w + "px"; game.style.height = h + "px"; game.style.setProperty("--dy", (port ? h - 1920 : 0) + "px");
  const s = Math.min(innerWidth / w, innerHeight / h); game.style.transform = `translate(-50%, -50%) scale(${s})`;
}
fit(); addEventListener("resize", fit);

// ---------- Sound: effects and two songs (base, free spins) that crossfade; music and effects volume, mute ----------
const sound = (() => {
  let ctx = null, master, musicBus, sfxBus, muted = false, cur = null, curName = null, mv = .7, sv = .8;
  try { const s = JSON.parse(localStorage.getItem("turnstoneForge.sound") || "{}"); muted = !!s.muted; if (s.sfx != null) sv = s.sfx / 100; if (s.music != null) mv = s.music / 100; } catch {}
  const buf = {}, lead = {}, span = {};
  const SFX = ["click", "spin", "land", "win", "burn", "turn", "gauge", "scatter", "wild", "strike", "forge", "eruption", "orb", "heat",
    "fsstart", "spinsplus", "tierup", "count", "bigwin", "fsend", "buy", "tease", "eyeland"];
  // MP3 puts a little silence before every sound: sounds skip it, songs loop between their first and last real sample
  function edges(d) {
    const x = d.getChannelData(0); let a = 0, b = x.length - 1;
    while (a < b && Math.abs(x[a]) < 1e-3) a++; while (b > a && Math.abs(x[b]) < 1e-3) b--;
    return [a / d.sampleRate, (b + 1) / d.sampleRate];
  }
  const load = (name, url) => fetch(url).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => ctx.decodeAudioData(b)).then(d => {
    buf[name] = d; span[name] = edges(d); lead[name] = Math.max(0, span[name][0] - .002);
    if (name === curName && !cur) start(name);
  }).catch(() => {});
  function init() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
    master = ctx.createGain(); master.gain.value = muted ? 0 : 1; master.connect(ctx.destination);
    musicBus = ctx.createGain(); musicBus.gain.value = .32 * mv; musicBus.connect(master);
    sfxBus = ctx.createGain(); sfxBus.gain.value = .75 * sv; sfxBus.connect(master);
    SFX.forEach(n => load(n, `assets/sfx/${n}.mp3`)); ["music-base", "music-fs"].forEach(n => load(n, `assets/${n}.mp3`));
  }
  function play(name, vol = 1, rate = 1, delay = 0) {
    if (!ctx || !buf[name]) return;
    const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf[name]; s.playbackRate.value = rate; g.gain.value = vol;
    s.connect(g).connect(sfxBus); s.start(ctx.currentTime + delay / 1000, lead[name] || 0);
  }
  function start(name) {
    const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf[name]; s.loop = true; g.gain.value = 0;
    [s.loopStart, s.loopEnd] = span[name];
    s.connect(g).connect(musicBus); s.start(0, s.loopStart); g.gain.linearRampToValueAtTime(1, ctx.currentTime + 1.2); cur = { s, g };
  }
  function music(name) {
    if (!ctx || name === curName) return; curName = name;
    if (cur) { const old = cur; old.g.gain.cancelScheduledValues(ctx.currentTime); old.g.gain.setValueAtTime(old.g.gain.value, ctx.currentTime); old.g.gain.linearRampToValueAtTime(0, ctx.currentTime + 1); old.s.stop(ctx.currentTime + 1.1); cur = null; }
    if (buf[name]) start(name);
  }
  const save = () => { try { localStorage.setItem("turnstoneForge.sound", JSON.stringify({ muted, sfx: Math.round(sv * 100), music: Math.round(mv * 100) })); } catch {} };
  return { init, play, music, get muted() { return muted; }, get mv() { return mv; }, get sv() { return sv; },
    toggle() { muted = !muted; if (master) master.gain.value = muted ? 0 : 1; save(); return muted; },
    setMusic(v) { mv = v; if (musicBus) musicBus.gain.value = .32 * v; save(); }, setSfx(v) { sv = v; if (sfxBus) sfxBus.gain.value = .75 * v; save(); },
    // a sound that repeats until the returned function stops it
    loop(name, vol = 1) {
      if (!ctx || !buf[name]) return () => {};
      const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf[name]; s.loop = true; [s.loopStart, s.loopEnd] = span[name]; g.gain.value = vol;
      s.connect(g).connect(sfxBus); s.start(0, s.loopStart);
      return () => { g.gain.setTargetAtTime(0, ctx.currentTime, .04); s.stop(ctx.currentTime + .3); };
    },
    duck(on) { if (musicBus) musicBus.gain.setTargetAtTime(.32 * mv * (on ? .3 : 1), ctx.currentTime, .2); } };
})();
const click = () => { sound.init(); sound.play("click", .5); };

// ---------- The living cave, its embers, the logo, the spin button's lava and the Forgemaster ----------
const bgv = $("bgv");
if (!RM) { bgv.src = `assets/bg.${VEXT}`; bgv.addEventListener("playing", () => bgv.classList.add("on"), { once: true }); bgv.play().catch(() => {}); }
if (!RM) $("embers").append(...Array.from({ length: 34 }, (_, i) => {
  const e = document.createElement("i"), s = 3 + Math.random() * 6;
  e.style.cssText = `left:${Math.random() * 100}%;width:${s}px;height:${s}px;--dx:${(Math.random() - .5) * 260}px;` +
    `animation-duration:${6 + Math.random() * 7}s;animation-delay:${-Math.random() * 13}s`;
  if (i % 2) e.className = "fs-only"; // half of them only in the free spins: the forge runs hotter
  return e;
}));
// a filmed clip over its still: shown once it plays (a missing clip or a blocked autoplay keeps the still)
function liveClip(v, src) {
  if (RM || !v) return;
  v.addEventListener("playing", () => v.parentElement.classList.add("has-vid"), { once: true });
  v.addEventListener("error", () => v.remove(), { once: true });
  v.src = src; v.play().catch(() => {});
}
liveClip($("logoVid"), APPLE ? "" : "assets/logo-loop.webm");
if (APPLE && !RM) { const im = new Image(); im.onload = () => { $("logo").querySelector("img").src = im.src; $("logo").classList.add("has-anim"); }; im.src = "assets/logo-loop.webp"; }
liveClip($("spinLava"), `assets/lava.${VEXT}`);
const teaseClip = RM ? "" : `assets/tease.${VEXT}`; // a filmed column of fire on black, screen-blended over a coming column
if (!RM) $("ignite").src = `assets/ignite.${VEXT}`; // light on black, screen-blended: no alpha needed, so Apple gets it too
const burnImg = new Image(); burnImg.src = "assets/burn.webp"; let burnOk = false; burnImg.decode().then(() => { burnOk = true; }, () => {});
const hero = $("hero"), heroIdle = $("heroIdle"), heroStrike = $("heroStrike"), heroImg = hero.querySelector("img");
const HERO_VIDS = [heroIdle, heroStrike]; // and the idle moments' clips, once they are made
// The Forgemaster's clips hand over with a layered dissolve: the incoming clip fades in on top while the outgoing one
// stays fully there under it, then the outgoing fades out under the incoming. He is never see-through (two layers
// fading at once would let the forge show through him) and there is no hard cut.
const framed = v => new Promise(res => {
  let done = false; const go = () => { if (!done) { done = true; res(); } };
  setTimeout(go, 250);
  if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(go); else requestAnimationFrame(() => requestAnimationFrame(go));
});
const heroFade = (el, a, b, ms) => RM || !ms ? Promise.resolve() :
  el.animate([{ opacity: a }, { opacity: b }], { duration: ms, easing: "ease-in-out" }).finished.catch(() => {});
let heroZ = 1, heroCut = 0;
function heroShow(v, ms = 260) {
  const my = ++heroCut, outs = HERO_VIDS.filter(x => x !== v && x.classList.contains("on"));
  v.style.zIndex = ++heroZ; v.classList.add("on");
  return Promise.all([framed(v), outs.length ? heroFade(v, 0, 1, ms) : null]).then(() => {
    if (my !== heroCut) return;
    hero.classList.add("has-vid"); // the still under the clips goes once a clip is really showing
    return Promise.all(outs.map(x => heroFade(x, 1, 0, ms * .7))).then(() => {
      if (my !== heroCut) return;
      outs.forEach(x => { x.classList.remove("on"); if (x !== heroIdle) x.pause(); });
    });
  });
}
// a video set to a moment (resolves once that frame is ready, or after 400 ms)
const heroSeek = (v, t) => new Promise(res => {
  if (Math.abs(v.currentTime - t) < .01) return res();
  const go = () => { clearTimeout(k); res(); }, k = setTimeout(go, 400);
  v.addEventListener("seeked", go, { once: true }); v.currentTime = t;
});
// Where the idle loop stands in the pose a clip begins or ends in (measured on the clips: the frame of the loop that
// differs least from the clip's first or last frame); the handovers happen there
const HERO_IN = 2.817, HERO_OUT = { twirl: .517, brow: .5, arm: 2.817, strike: .7 };
// now and then a short idle moment (filmed: he twirls the hammer, wipes his brow, flexes his mechanical arm), never the
// same one twice in a row. Each has its own clip, loaded in the background once the idle shows, so it is ready at once.
// It takes over as the loop passes the pose the moment begins in (the loop holds that frame under it), and hands back
// to the loop at the frame closest to the pose it ends in. Not on Apple devices (no VP9 alpha there)
const HERO_ACTS = ["twirl", "brow", "arm"], heroActs = {};
let heroActing = null, lastAct = "";
function heroActsLoad() {
  HERO_ACTS.forEach(n => {
    const v = document.createElement("video"); v.muted = v.playsInline = true; v.preload = "auto"; v.src = `assets/fm-act-${n}.webm`; v.dataset.act = n;
    hero.appendChild(v); heroActs[n] = v; HERO_VIDS.push(v);
  });
}
if (!RM && APPLE) heroImg.src = "assets/fm-idle.webp";
else if (!RM) {
  heroIdle.src = "assets/fm-idle.webm"; heroStrike.preload = "auto"; heroStrike.src = "assets/fm-strike.webm";
  heroIdle.addEventListener("canplay", () => heroIdle.play().then(() => { heroShow(heroIdle); setTimeout(heroActsLoad, 3000); }, () => {}), { once: true });
}
function heroAct() {
  if (RM || APPLE || !hero.classList.contains("has-vid") || heroActing || heroStrike.classList.contains("on") || document.hidden || heroIdle.paused) return;
  const ready = HERO_ACTS.filter(n => n !== lastAct && heroActs[n] && heroActs[n].readyState >= 4);
  if (!ready.length) return;
  const name = pick(ready), v = heroActs[name]; lastAct = name; heroActing = v;
  v.currentTime = 0;
  const end = () => { if (heroActing === v) heroActEnd(); };
  v.onended = v.onerror = end;
  let last = heroIdle.currentTime;
  const wait = () => {
    if (heroActing !== v) return;
    const t = heroIdle.currentTime;
    if (!(last < HERO_IN && t >= HERO_IN)) { last = t; requestAnimationFrame(wait); return; } // not there yet
    heroIdle.pause(); // the loop holds the matching pose under the moment while it fades in (a late frame is set back)
    heroSeek(heroIdle, HERO_IN).then(() => heroActing === v && v.play()).then(() => heroActing === v ? heroShow(v) : v.pause(), end);
  };
  requestAnimationFrame(wait);
}
// the moment is over (or failed): the loop comes back at the frame closest to the pose the moment ended in
function heroActEnd() {
  const v = heroActing; heroActing = null;
  const shown = v && v.classList.contains("on");
  const back = () => { heroIdle.play().catch(() => {}); if (!heroIdle.classList.contains("on") || shown) heroShow(heroIdle); };
  if (shown) heroSeek(heroIdle, HERO_OUT[v.dataset.act] ?? 0).then(back); else back();
}
setInterval(() => { if (Math.random() < .55) heroAct(); }, 6500);
// the strike: the clip takes over while it plays (Apple and reduced motion: a bounce); resolves on impact
function strike() {
  return new Promise(res => {
    const bounce = () => { if (heroActing) heroActEnd(); hero.classList.remove("bounce"); void hero.offsetWidth; hero.classList.add("bounce"); setTimeout(res, T(700)); };
    if (!hero.classList.contains("has-vid") || heroStrike.error) return bounce();
    heroActing = null; // a moment playing (or about to) gives way: the strike's cut hides and stops it
    heroStrike.currentTime = 0;
    heroStrike.play().then(() => heroShow(heroStrike, 140), bounce);
    heroStrike.onended = () => heroSeek(heroIdle, HERO_OUT.strike).then(() => { heroIdle.play().catch(() => {}); heroShow(heroIdle); });
    setTimeout(res, 1650); // the hammer lands about 1.7 s into the clip
  });
}

// ---------- Symbols: weight, pay of a 5-cluster in x bet (pictures: assets/sym/<id>.webp) ----------
const SYMS = {
  fire: { w: 30, pay: .5, low: true }, frost: { w: 28, pay: .6, low: true }, violet: { w: 26, pay: .8, low: true },
  gold: { w: 24, pay: 1.0, low: true }, jade: { w: 22, pay: 1.4, low: true },
  anvil: { w: 10, pay: 2.0 }, gauntlet: { w: 8, pay: 2.8 }, crown: { w: 6, pay: 4.0 }, salamander: { w: 5, pay: 5.5 },
  eye: { w: 1.5, pay: 0 }, wild: { w: 3.2, pay: 0 },
};
const NAMES = { fire: "Fire Turnstone", frost: "Frost Turnstone", violet: "Violet Turnstone", gold: "Gold Turnstone", jade: "Jade Turnstone",
  anvil: "Sword and Anvil", gauntlet: "Forge Gauntlet", crown: "Molten Crown", salamander: "Lava Salamander", eye: "Forge Eye", wild: "Lava Orb" };
const PAYING = Object.keys(SYMS).filter(k => SYMS[k].pay > 0), LOWS = Object.keys(SYMS).filter(k => SYMS[k].low);
const STEPS = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 15]; // a cluster of 5, 6, ... 15+ pays this many times its 5-pay
const BASE_LADDER = [1, 2, 3, 5, 10], FS_LADDER = [1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 10]; // the free spins' gauge: a step every 2 turns
const MAX_WIN = 50000; // x the bet: a round stops there
function randomSym() {
  const eyeW = boostOn && !fs.on ? 3 : 1; // Chance x3: Forge Eyes land three times as often
  const total = Object.entries(SYMS).reduce((a, [k, s]) => a + s.w * (k === "eye" ? eyeW : 1), 0);
  let x = Math.random() * total;
  for (const [k, s] of Object.entries(SYMS)) { x -= s.w * (k === "eye" ? eyeW : 1); if (x < 0) return k; }
  return "fire";
}
const symUrl = id => `assets/sym/${id}.webp`;
Object.keys(SYMS).forEach(id => { new Image().src = symUrl(id); });

// ---------- Filmed symbol animations (sprite sheets from tools/sprites/symanim.py --game tf): an idle now and then,
// the win when a symbol is in a win. A canvas over the symbol plays the sheet from its first frame (the still). ----------
const symAnim = { meta: {}, img: {} };
fetch("assets/sym-anim/anim.json").then(r => r.ok ? r.json() : {}).then(m => {
  symAnim.meta = m;
  // each sheet is decoded once, off the main thread, into an ImageBitmap the canvas draws from directly: drawn from the
  // picture itself, a sheet (up to 1470 px square) was decoded again on its first win, freezing a slow phone ~0.1 s each
  for (const id in m) for (const kind in m[id]) {
    const im = new Image(); im.src = `assets/sym-anim/${id}-${kind}.webp`;
    im.decode().then(() => window.createImageBitmap ? createImageBitmap(im).catch(() => im) : im).then(b => { symAnim.img[id + "-" + kind] = b; }, () => {});
  }
}).catch(() => {});
function playSymAnim(s, kind) {
  const m = symAnim.meta[s.id]?.[kind], im = symAnim.img[s.id + "-" + kind];
  if (RM || !m || !im) return false;
  s.art.querySelector(".sym-anim")?.remove();
  const cv = document.createElement("canvas"); cv.className = "sym-anim"; cv.width = cv.height = m.px;
  const p = m.pad * 100; cv.style.left = cv.style.top = `${-p}%`; cv.style.width = cv.style.height = `${100 + 2 * p}%`;
  s.art.appendChild(cv); s.el.classList.add("animating", "anim-" + kind);
  const g = cv.getContext("2d"), step = m.px + 2, t0 = performance.now(), rate = kind === "win" ? 1.3 / T(1) : 1;
  const len = m.n / m.fps * 1000, hold = kind === "win" ? 400 : 0; let last = -1;
  const done = () => { if (s.art.querySelector(".sym-anim") === cv) s.el.classList.remove("animating", "anim-" + kind); };
  const tick = now => {
    if (!cv.isConnected) return done();
    const t = (now - t0) * rate, pos = Math.min(m.n - 1, t / 1000 * m.fps), f = Math.floor(pos), k = pos - f, key = f + k.toFixed(2);
    if (key !== last) {
      last = key; g.clearRect(0, 0, m.px, m.px); g.globalAlpha = 1;
      g.drawImage(im, (f % m.cols) * step + 1, Math.floor(f / m.cols) * step + 1, m.px, m.px, 0, 0, m.px, m.px);
      if (k > .02 && f + 1 < m.n) { const n = f + 1; g.globalAlpha = k; g.drawImage(im, (n % m.cols) * step + 1, Math.floor(n / m.cols) * step + 1, m.px, m.px, 0, 0, m.px, m.px); g.globalAlpha = 1; }
    }
    if (t < len + hold) { requestAnimationFrame(tick); return; }
    done(); cv.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220 }).finished.then(() => cv.remove());
  };
  requestAnimationFrame(tick);
  return true;
}
// now and then a resting symbol comes alive (at most two at a time)
setInterval(() => {
  if (document.hidden || busy || autoOn || document.querySelectorAll(".anim-idle").length >= 2) return;
  const all = grid.flat().filter(s => s && !s.el.classList.contains("animating") && symAnim.img[s.id + "-idle"]);
  if (all.length) playSymAnim(pick(all), "idle");
}, 700);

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
function setId(s, id) { s.id = id; s.el.className = "sym " + id; s.art.querySelector(".sym-anim")?.remove(); s.img.dataset.retry = ""; s.img.src = symUrl(id); }

// ---------- HUD ----------
let BETS = [.2, .5, 1, 2, 5, 10, 20, 50, 100];
let betIdx = 2, balance = 1000, busy = false, forceFs = 0, forceWin = false, forceErupt = false, boostOn = false; // force*: tests and recordings
let autoOn = false, autoLeft = 0, autoChoice = 0, spaceOff = false;
const bet = () => BETS[betIdx];
const fs = { on: false, left: 0, total: 0, strikes: 0, kind: "awakens", floor: 0 };
let tilts = 0; // turns in this spin (base) or in this bonus (free spins)
const spinCost = () => bet() * (boostOn ? MODES.BOOST.cost : 1);
function hud() {
  $("bal").textContent = balanceText(balance); $("bet").textContent = money(fs.on ? bet() : spinCost()); // what a spin costs (Chance x3: 2x)
  $("betLine").style.setProperty("--p", betIdx / (BETS.length - 1));
  const lock = busy || fs.on || autoOn;
  $("betMinus").disabled = lock || betIdx === 0; $("betPlus").disabled = lock || betIdx === BETS.length - 1;
  $("spin").disabled = busy || fs.on || autoOn || RGS.replay; $("spin").classList.toggle("go", busy); $("bonusBtn").disabled = lock; // a replay never bets
  $("fsBox").hidden = !fs.on; $("fsLeft").textContent = fs.left; $("fsTot").textContent = money(fs.total);
  $("bet").parentElement.classList.toggle("boost", boostOn && !fs.on); // Chance x3 on: the bet (what a spin costs) glows light blue
  drawPips();
  if (fs.on) game.classList.add("fs-mode");
}
// no running text under the board; say(text, true) shows a notice the player must see (no balance, autoplay stopped,
// a connection problem, resuming a round) for a few seconds
let sayT = 0;
const say = (t, notice) => {
  if (!notice) return;
  const m = $("msg"); m.textContent = RGS.socialText(t); m.classList.add("on");
  clearTimeout(sayT); sayT = setTimeout(() => m.classList.remove("on"), 3200);
};
const ladder = () => fs.on ? FS_LADDER : BASE_LADDER;
const mult = () => { const l = ladder(); return l[Math.min(tilts, l.length - 1)]; };
// the gauge: five glass windows from the bottom (x1 by the crucible) up; the reached ones glow, the current one is molten
const SOCKET_Y = [.7812, .6371, .4930, .3483, .2024]; // centres of the glass windows in the painted gauge, bottom to top
function drawGauge(bump) {
  const l = ladder(), i = Math.min(tilts, l.length - 1), from = Math.max(0, Math.min(i - 2, l.length - 5));
  $("gSockets").replaceChildren(...l.slice(from, from + 5).map((m, k) => {
    const d = document.createElement("div"); d.className = "sock" + (from + k < i ? " lit" : "") + (from + k === i ? " on" + (bump ? " bump" : "") : "");
    d.style.top = SOCKET_Y[k] * 100 + "%"; d.textContent = "×" + m; return d;
  }));
}
// the four turns to the next Forge Strike (free spins)
function drawPips(all) { const n = all ? 4 : tilts % 4; [...$("fsPips").children].forEach((p, i) => p.classList.toggle("on", i < n)); }
function bumpSpins() { const b = $("fsLeft"); b.classList.remove("bump"); void b.offsetWidth; b.classList.add("bump"); sound.play("spinsplus", .8); }

// ---------- Heat Marks (free spins): kept in the board's own cells, so they turn with it ----------
const HEAT = [1, 2, 3, 4, 5], marks = new Map(), markEls = new Map(); // board cell -> level 1..4
const turns = () => ((boardAngle / 90) % 4 + 4) % 4;
// a cell on screen -> the board's own cell under it (the board has turned clockwise `turns()` times)
function boardCell(r, c) { for (let k = 0; k < turns(); k++) [r, c] = [N - 1 - c, r]; return r * N + c; }
const heatAt = (r, c) => HEAT[marks.get(boardCell(r, c)) || 0];
function setMark(k, lv, pop) {
  marks.set(k, lv);
  let d = markEls.get(k);
  if (!d) {
    d = document.createElement("div"); d.style.left = (k % N) * CS + "px"; d.style.top = Math.floor(k / N) * CS + "px";
    const sp = document.createElement("span"); sp.style.transform = `rotate(${-boardAngle}deg)`; d.appendChild(sp);
    marksEl.appendChild(d); markEls.set(k, d);
  }
  d.className = "mark l" + lv; d.firstChild.textContent = "×" + HEAT[lv];
  if (pop) { void d.offsetWidth; d.classList.add("pop"); }
}
const heat = (r, c) => { const k = boardCell(r, c); setMark(k, Math.min(4, (marks.get(k) || 0) + 1), true); };
// after a turn the badges right themselves (their layer turned with the board)
function uprightMarks() { markEls.forEach(d => { d.firstChild.style.transform = `rotate(${-boardAngle}deg)`; }); }
function clearMarks() { marks.clear(); markEls.forEach(d => d.remove()); markEls.clear(); }
// each free spin the marks cool a step (x5 -> x4 ... x2 -> gone), never below the bonus's floor (Molten and White-Hot: x2)
function coolMarks() {
  [...marks].forEach(([k, lv]) => {
    if (lv <= fs.floor) return;
    const d = markEls.get(k);
    if (lv - 1 >= Math.max(1, fs.floor)) { setMark(k, lv - 1); return; }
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
        out.push({ id, cells, hot, pay: Math.max(.1, Math.round(SYMS[id].pay * STEPS[Math.min(cells.length, 15) - 5] * hot * 10) / 10) }); // 0.1x steps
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
// a new spin: the board trembles while the old symbols drop away
function rumble() {
  if (RM) return;
  wrap.animate([0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => { const a = (1 - i / 8) * 5; return { translate: `${(Math.random() - .5) * a * 2}px ${(Math.random() - .5) * a}px`, rotate: `${(Math.random() - .5) * a * .12}deg` }; }),
    { duration: T(420), easing: "linear" });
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
// the board ignites at the start of every free spin: a filmed burst of light over it (screen-blended, it turns with
// the board), the cracks blaze
function ignite() {
  if (RM) return;
  const v = $("ignite");
  wrap.classList.remove("igniting"); void wrap.offsetWidth; wrap.classList.add("igniting");
  setTimeout(() => wrap.classList.remove("igniting"), T(1400));
  if (v && v.readyState >= 2) { v.currentTime = 0; v.playbackRate = 1 / T(1); v.play().then(() => v.classList.add("on"), () => {}); v.onended = () => v.classList.remove("on"); }
}

// ---------- Burning away: a winning symbol catches fire (a filmed flame burst over it) and burns to embers ----------
// (the flame sheet: 30 frames in one row, stepped by moving the picture, so nothing is repainted while it burns)
function burn(s) {
  const dur = T(680);
  if (!RM && burnOk) {
    const f = document.createElement("div"); f.className = "flame"; f.style.left = PAD + s.c * CS + "px"; f.style.top = PAD + s.r * CS + "px";
    const im = burnImg.cloneNode(); f.appendChild(im); fxEl.appendChild(f);
    im.animate([{ transform: "translateX(0)" }, { transform: `translateX(${-29 / 30 * 100}%)` }], { duration: dur, easing: "steps(30, jump-none)", fill: "forwards" });
    f.animate([{ opacity: 1 }, { opacity: 1, offset: .7 }, { opacity: 0 }], { duration: dur }).finished.then(() => f.remove());
  }
  s.el.classList.add("burning"); s.el.style.setProperty("--bd", T(500) + "ms");
  setTimeout(() => s.el.remove(), T(500));
}

// the old board drops away, a new one falls in column by column (each column lands with a thud)
async function newBoard(given) {
  const old = grid.flat().filter(Boolean);
  old.forEach(s => s.el.animate([{ transform: s.el.style.transform }, { transform: `translate(${s.c * CS}px, ${820 + s.r * 20}px)` }],
    { duration: T(380), easing: "cubic-bezier(.5,0,1,.6)", delay: T(s.c * 30) }).finished.then(() => s.el.remove()));
  await sleep(old.length ? 420 : 0);
  grid = Array.from({ length: N }, () => Array(N).fill(null));
  const ids = given || Array.from({ length: N }, () => Array.from({ length: N }, randomSym));
  if (forceWin && !given) { const id = pick(LOWS), r0 = 2 + Math.floor(Math.random() * 3); [[r0, 1], [r0, 2], [r0, 3], [r0 + 1, 3], [r0 + 1, 4], [r0 + 2, 4]].forEach(([r, c]) => { ids[r][c] = id; }); forceWin = false; }
  if (forceFs && !given) { // a test or a bought bonus: exactly that many Forge Eyes land
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (ids[r][c] === "eye") ids[r][c] = pick(LOWS);
    shuffle([...Array(N).keys()]).slice(0, forceFs).forEach(c => { ids[Math.floor(Math.random() * N)][c] = "eye"; }); forceFs = 0;
  }
  if (!given) for (let c = 0; c < N; c++) { // a reel shows one Forge Eye at most
    let has = false;
    for (let r = 0; r < N; r++) if (ids[r][c] === "eye") { if (has) ids[r][c] = pick(LOWS); has = true; }
  }
  // Forge Eyes: each one that lands chimes (higher with every eye). Once 2 have landed and columns are still to come,
  // the board zooms in, the rest of the forge darkens, and the coming columns land one at a time: each one lights up
  // (fire beams on its edges, flames at its foot), holds a moment, then its symbols drop in through it
  const eyesIn = c => ids.reduce((a, row) => a + (row[c] === "eye"), 0);
  let seen = 0, teaseFrom = -1;
  for (let c = 0; c < N - 1; c++) { seen += eyesIn(c); if (seen >= 2) { teaseFrom = c + 1; break; } }
  if (RM) teaseFrom = -1;
  // LAND: a symbol falling 780 px touches down ~620 ms after its delay (the fall's easing reaches the landing keyframe
  // at ~98 % of its time); HOLD: a coming column burns that long before its symbols drop (it lights when the column
  // before it touches down)
  const LAND = 620, STEP = 55, HOLD = 340, teaseAt = teaseFrom * STEP + LAND + 140;
  const colDelay = c => teaseFrom >= 0 && c >= teaseFrom ? teaseAt + (c - teaseFrom) * (HOLD + LAND) + HOLD : c * STEP;
  // the thuds, the chimes and the fire follow the symbols' own touchdowns (kept on the animation clock), so a busy
  // device that starts the animations late keeps them in step
  const falls = [], firstDown = [], colDown = []; let eyeNo = 0;
  for (let c = 0; c < N; c++) {
    const d = colDelay(c), down = [], coming = teaseFrom >= 0 && c >= teaseFrom;
    for (let r = N - 1; r >= 0; r--) {
      const s = grid[r][c] = makeSym(ids[r][c], r, c, r * CS - 780);
      if (coming) s.el.classList.add("coming"); // bright while it drops in
      const f = fall(s, r * CS - 780, r, d + (N - 1 - r) * 18); falls.push(f); down.push(f.touch);
      if (ids[r][c] === "eye") {
        const k = eyeNo++;
        f.touch.then(() => { sound.play("eyeland", .8, 1 + k * .09); s.el.classList.add("eye-land"); const [x, y] = center(r, c); sparks(x, y, 12, 1.1); shockwave(x, y); });
      }
    }
    down[0].then(() => sound.play("land", .35, 1 + (Math.random() - .5) * .1));
    firstDown.push(down[0]); colDown.push(Promise.all(down));
  }
  if (teaseFrom >= 0) tease(teaseFrom, firstDown, colDown);
  await Promise.all(falls);
}
// once the column with the second Forge Eye is down: the forge darkens, the board zooms in, a rumble builds; the next
// column lights up (under the symbols, so they are seen dropping in), its symbols drop in, it goes out with a flare as
// they touch down, and the one after it lights as the first of them lands
function tease(from, firstDown, colDown) {
  colDown[from - 1].then(() => {
    game.classList.add("teasing"); const stop = sound.loop("tease", .55); sound.duck(true);
    for (let c = from; c < N; c++) (c === from ? Promise.resolve() : firstDown[c - 1]).then(() => {
      const col = document.createElement("div"); col.className = "tease-col"; col.style.left = c * CS + "px";
      if (teaseClip) { const v = document.createElement("video"); v.muted = v.loop = v.playsInline = true; v.src = teaseClip; v.play().catch(() => {}); col.appendChild(v); }
      col.insertAdjacentHTML("beforeend", '<i class="tb l"></i><i class="tb r"></i>');
      $("under").appendChild(col);
      sound.play("burn", .4, .85 + .06 * (c - from));
      colDown[c].then(() => {
        col.classList.add("out"); setTimeout(() => col.remove(), 460);
        grid.forEach(row => row[c] && row[c].el.classList.remove("coming"));
      });
    });
    colDown[N - 1].then(() => sleep(150)).then(() => { game.classList.remove("teasing"); stop(); sound.duck(false); });
  });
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
  // .touch: resolves in the frame it touches down (the fall reaches its landing keyframe), read off the fall itself
  // every frame: a busy device starts the fall late, and only the fall knows where it is
  const done = a.finished;
  done.touch = new Promise(res => {
    const tick = () => { if (a.playState !== "running" || a.effect.getComputedTiming().progress >= .82) res(); else requestAnimationFrame(tick); };
    requestAnimationFrame(tick); done.then(res, res);
  });
  return done;
}

// the winners come alive (their filmed win) and their pay floats up, then they catch fire and burn away (in the free
// spins a wild stays molten for one more win, and every burst cell heats up: Heat Marks)
async function showWins(clusters, total, m) {
  const cells = new Set();
  clusters.forEach(cl => cl.cells.forEach(([r, c]) => { cells.add(grid[r][c]); }));
  let filmed = false;
  cells.forEach(s => { s.el.classList.add("win"); if (playSymAnim(s, "win")) filmed = true; });
  clusters.forEach(cl => {
    const [x, y] = cl.cells.reduce(([a, b], [r, c]) => { const [cx, cy] = center(r, c); return [a + cx / cl.cells.length, b + cy / cl.cells.length]; }, [0, 0]);
    floatText(money(cl.pay * bet() * m) + (cl.hot > 1 ? `<small>heat ×${cl.hot}</small>` : ""), x, y);
  });
  sound.play("win", .8, 1 + Math.min(tilts, 6) * .04);
  $("win").textContent = money((fs.on ? fs.total : 0) + spinWin);
  say(m > 1 ? `Win ${money(total)} (×${m})` : `Win ${money(total)}`);
  await sleep(filmed ? 1150 : 900);
  sound.play("burn", .8);
  if (fs.on) sound.play("heat", .5, 1, 120);
  cells.forEach(s => {
    s.el.classList.remove("win");
    if (fs.on) heat(s.r, s.c);
    if (fs.on && s.id === "wild" && !s.el.classList.contains("molten")) { s.el.classList.add("molten"); return; } // stays for one more win
    burn(s);
    grid[s.r][s.c] = null;
  });
  await sleep(560);
}

// THE TURN: the whole board winds up, turns 90 degrees clockwise as one block (lifted while it turns, its shadow
// dropping away) and is set down hard
async function tilt() {
  const dur = T(900);
  const from = boardAngle; boardAngle += 90;
  const keys = (a, b) => [{ transform: `rotate(${a}deg)`, easing: "ease-out" }, { transform: `rotate(${a - 4}deg)`, offset: .16, easing: "cubic-bezier(.45,0,.3,1)" },
    { transform: `rotate(${b + 4}deg)`, offset: .76, easing: "ease-in-out" }, { transform: `rotate(${b - 1.2}deg)`, offset: .89, easing: "ease-out" }, { transform: `rotate(${b}deg)` }];
  const opts = { duration: dur, fill: "forwards" };
  sound.play("turn", .9);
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
  sound.play("gauge", .7, 1 + Math.min(tilts, 8) * .05, 120);
  if (mult() > 1) floatText("×" + mult(), 410, 410, true);
}

// everything falls toward the new floor and rights itself, new symbols drop in from the new top
async function settle(newId) {
  const falls = [];
  for (let c = 0; c < N; c++) {
    let w = N - 1;
    for (let r = N - 1; r >= 0; r--) {
      const s = grid[r][c]; if (!s) continue;
      grid[r][c] = null; grid[w][c] = s;
      falls.push(fall(s, r * CS, w, (N - 1 - w) * 12, 90)); w--;
    }
    let eye = grid.some(row => row[c]?.id === "eye");
    for (let r = w, k = 0; r >= 0; r--, k++) {
      let id = newId ? newId(r, c) : randomSym();
      if (!newId && id === "eye") { if (eye) id = pick(LOWS); eye = true; } // a reel shows one Forge Eye at most
      const s = grid[r][c] = makeSym(id, r, c, (r - (w + 1)) * CS - 40);
      falls.push(fall(s, (r - (w + 1)) * CS - 40, r, 160 + c * 30 + k * 30));
    }
  }
  sound.play("land", .4, .9, T(300));
  await Promise.all(falls);
  await sleep(120);
}

// FORGE STRIKE (free spins, every full turn): the Forgemaster's hammer lands, a shockwave rolls over the board, +2 spins,
// and up to 5 symbols of one low kind are hammered into wilds, one after the other
async function forgeStrike() {
  say("Forge Strike!"); drawPips(true); $("fsPips").classList.add("ready");
  await strike();
  $("fsPips").classList.remove("ready");
  sound.play("strike", 1);
  flash(.9); shake(18, 520); shockwave(820, 470); pulseLogo();
  const present = LOWS.filter(id => grid.flat().some(s => s?.id === id));
  const id = present.length ? pick(present) : null;
  fs.left += 1; fs.strikes++; hud(); bumpSpins();
  heroPlus("+1");
  const hits = id ? grid.flat().filter(s => s?.id === id).sort((a, b) => b.c - a.c || a.r - b.r).slice(0, 3) : []; // from his side, up to 3
  for (const s of hits) {
    const [x, y] = center(s.r, s.c);
    s.el.classList.add("struck"); sparks(x, y, 12, 1.1); shockwave(x, y); sound.play("forge", .7, .95 + Math.random() * .1);
    await sleep(110);
    setId(s, "wild"); s.el.classList.add("forged");
  }
  drawPips();
  await sleep(700);
}

// ERUPTION (free spins, now and then at the start of a spin): the cave rumbles and lava orbs rain onto the board as wilds
async function eruption() {
  say("Eruption!"); sound.play("eruption", .9);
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
      orb.remove(); setId(s, "wild"); s.el.classList.add("forged"); sparks(x, y, 14, 1.2); shockwave(x, y); shake(6, 200); sound.play("orb", .7); res();
    });
  }, T(delay)));
}

// ---------- Forge Eyes are collected: an Eye stays where it lands until the board turns, then flies into the Eye
// counter (left of the board); the spin's Eyes (collected, and the ones left on the board at its end) start the free
// spins at 3+ (in the free spins: +5 spins). No Eye ever turns with the board, so a column never holds two ----------
let eyesGot = 0;
const eyeBox = $("eyeBox"), eyeSocks = [...$("eyeSocks").children];
function drawEyes(pop) {
  eyeBox.hidden = !eyesGot; eyeBox.classList.toggle("full", eyesGot >= 3);
  $("eyeNote").textContent = RGS.socialText(fs.on ? "3-5 Eyes: +3 to +5 spins" : "3 Eyes: free spins");
  eyeSocks.forEach((k, i) => {
    k.classList.toggle("on", i < eyesGot);
    if (pop && i === eyesGot - 1) { k.classList.remove("pop"); void k.offsetWidth; k.classList.add("pop"); }
  });
}
function resetEyes() { eyesGot = 0; eyeBox.classList.remove("fire"); drawEyes(); }
// game coordinates of an element's centre (the game is scaled to the window; its stage is 1920 or 1080 wide)
function gamePoint(el) {
  const g = game.getBoundingClientRect(), r = el.getBoundingClientRect(), k = g.width / game.offsetWidth;
  return [(r.left + r.width / 2 - g.left) / k, (r.top + r.height / 2 - g.top) / k];
}
// the Eyes leave the board one after the other and fly in an arc into their sockets, each lighting up as it arrives
async function collectEyes(list) {
  if (!list.length) return;
  eyeBox.hidden = false;
  await Promise.all(list.map((s, i) => {
    const [fx, fy] = gamePoint(s.art), k = Math.min(eyeSocks.length - 1, eyesGot + i), [tx, ty] = gamePoint(eyeSocks[k]);
    grid[s.r][s.c] = null; s.el.remove();
    const fly = document.createElement("img"); fly.src = symUrl("eye"); fly.alt = ""; fly.className = "eye-fly"; game.appendChild(fly);
    const at = (x, y, sc) => `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${sc})`;
    sound.play("eyeland", .55, 1.15 + k * .07, T(i * 140));
    return fly.animate([{ transform: at(fx, fy, 1) }, { transform: at(fx, fy - 40, 1.2), offset: .18 },
      { transform: at((fx + tx) / 2, Math.min(fy, ty) - 190, .9), offset: .55 }, { transform: at(tx, ty, .42) }],
      { duration: T(760), delay: T(i * 140), easing: "cubic-bezier(.45,.05,.55,.95)", fill: "backwards" }).finished.then(() => {
      fly.remove(); eyesGot++; drawEyes(true); sparks(tx, ty, 8, .8, game);
    });
  }));
}
// 3+ Eyes: the counter blazes before the free spins (or their +5)
async function eyesFull() {
  eyeBox.hidden = false; eyeBox.classList.add("fire"); sound.play("scatter", 1); shake(6, 300);
  await sleep(1300);
  eyeBox.classList.remove("fire");
}

// MAX WIN on the board: the forge overloads. The gauge and the board go white-hot, every symbol melts at once from the
// middle out, the Forgemaster strikes, a white flash, the cave shakes; then the Max Win screen
// molten gold erupting on black (filmed, assets/maxwin.webm / .mp4), screen-blended behind the max win: used once the
// file is there; without it a molten glow rises in CSS
// (not filmed yet: set it to `assets/maxwin.${VEXT}` once those files are in assets; no HEAD check, the Stake Engine's
// file server refuses HEAD requests)
const eruptClip = "";
async function maxOverload() {
  if (RM) return;
  game.classList.add("overload"); sound.play("eruption", 1); sound.duck(true);
  const st = strike(); shake(16, 1600);
  grid.flat().filter(Boolean).forEach(s => {
    const d = Math.hypot(s.r - 3, s.c - 3);
    setTimeout(() => { if (grid[s.r]?.[s.c] !== s) return; const [x, y] = center(s.r, s.c); burn(s); grid[s.r][s.c] = null; sparks(x, y, 5, 1); }, T(250 + d * 120));
  });
  await sleep(950); shockwave(410, 410); sound.play("strike", 1);
  await sleep(450); flash(1); shake(26, 700);
  await st; await sleep(250);
  game.classList.remove("overload"); sound.duck(false);
}

// ---------- A spin ----------
let spinWin = 0;
async function spin(fromAuto = false) {
  if (ONLINE) { if (busy || loading || RGS.replay || (autoOn && !fromAuto)) return; return playOnline(boostOn ? "BOOST" : "BASE"); }
  if (busy || (autoOn && !fromAuto && !fs.on)) return;
  if (!fs.on) {
    if (balance < spinCost()) { say("Not enough balance", true); if (autoOn) stopAuto(); return; }
    balance -= spinCost(); tilts = 0; drawGauge();
  }
  sound.init();
  busy = true; hud(); say(fs.on ? `Free spin, ${fs.left} left` : "Good luck!"); resetEyes();
  sound.play("spin", .7); rumble();
  if (fs.on) coolMarks();
  await newBoard();
  if (fs.on && (forceErupt || Math.random() < .2)) { forceErupt = false; await eruption(); }
  spinWin = 0;
  const cap = MAX_WIN * bet() - (fs.on ? fs.total : 0);
  let maxed = false;
  let struckAt = fs.on ? tilts : -1;
  for (let guard = 0; guard < 60; guard++) {
    const cl = findClusters(); if (!cl.length) break;
    const m = mult(); let total = cl.reduce((a, x) => a + x.pay, 0) * bet() * m;
    if (spinWin + total >= cap) { total = cap - spinWin; maxed = true; }
    spinWin += total;
    if (maxed) { await showWins(cl, total, m); say("Max win!"); await maxOverload(); break; }
    await showWins(cl, total, m);
    await collectEyes(grid.flat().filter(s => s?.id === "eye"));
    await tilt();
    await settle();
    if (fs.on && tilts % 4 === 0 && tilts !== struckAt) { struckAt = tilts; await forgeStrike(); }
  }
  const eyes = maxed ? [] : grid.flat().filter(s => s?.id === "eye"), eyeTotal = maxed ? 0 : eyesGot + eyes.length;
  if (fs.on) fs.total += spinWin; else balance += spinWin;
  if (maxed && fs.on) fs.left = 0; // the bonus ends at the max win
  $("win").textContent = money(fs.on ? fs.total : spinWin);
  hud();
  say(maxed ? `Max win ${money(MAX_WIN * bet())}!` : spinWin ? `Win ${money(spinWin)}` : fs.on ? "No win" : "Press Spin");
  if (!fs.on && spinWin >= TIERS[0].x * bet()) await winScreen(spinWin, "", "", maxed);
  if (eyeTotal >= 3) {
    await collectEyes(eyes); await eyesFull();
    const n = { 3: 8, 4: 10 }[eyeTotal] ?? 12;
    if (fs.on) { const add = Math.min(eyeTotal, 5); fs.left += add; hud(); bumpSpins(); await fsBanner(`+${add} Free spins`, `${eyeTotal} Forge Eyes`); }
    else await startFs(n, pendingBuy || "awakens");
  }
  pendingBuy = null;
  busy = false; hud();
  if (fs.on) { if (fs.left > 0) { fs.left--; hud(); await sleep(350); spin(true); } else endFs(maxed); }
}

// ---------- Screens ----------
// the free spins' name and spins (or a retrigger's +5) slam in over the board, hold, and fly away; no box, no button
function fsBanner(title, sub, hold = 2200) {
  const b = $("fsBanner");
  $("fbTitle").textContent = RGS.socialText(title); $("fbSub").textContent = RGS.socialText(sub);
  b.hidden = false; b.classList.remove("out", "in"); void b.offsetWidth; b.classList.add("in");
  return new Promise(res => setTimeout(() => { b.classList.add("out"); setTimeout(() => { b.hidden = true; res(); }, T(400)); }, T(hold)));
}

// win screens: the tier's filmed title (Big 15x, Mega 40x, Epic 100x, Legendary 400x, Max at the max win), the amount
// counting up, each tier slammed in with the hammer, molten coins bursting; a click jumps to the end, a second one (or
// 3 s) closes. The bonus total uses it too.
const TIERS = [{ x: 15, name: "Big Win", cls: "big" }, { x: 40, name: "Mega Win", cls: "mega" }, { x: 100, name: "Epic Win", cls: "epic" }, { x: 400, name: "Legendary Win", cls: "legendary" }];
const tierArt = {}; // which tiers have a filmed title (assets/win/<tier>.webm) and a painted one (<tier>.webp)
function setTierArt(cls, name) {
  const box = $("bwTitle"), v = $("bwVid"), im = $("bwImg");
  box.dataset.t = name; box.setAttribute("aria-label", name);
  box.classList.toggle("text", !tierArt[cls]?.img);
  im.src = tierArt[cls]?.img ? `assets/win/${cls}.webp` : "";
  v.classList.remove("on");
  if (!RM && !APPLE && tierArt[cls]?.vid) { v.src = `assets/win/${cls}.webm`; v.currentTime = 0; v.play().then(() => v.classList.add("on"), () => {}); }
}
["big", "mega", "epic", "legendary", "max"].forEach(cls => {
  const im = new Image(); im.onload = () => { (tierArt[cls] ||= {}).img = true; }; im.src = `assets/win/${cls}.webp`;
  if (!APPLE) (tierArt[cls] ||= {}).vid = true; // every tier has its clip; one that fails to load leaves the still (no HEAD check: Stake's file server refuses it)
});
// hold: it stays until a click (or Space), as at the end of the free spins; autoplay and replays still move on
function winScreen(amount, title, sub = "", maxed = false, hold = false) {
  return new Promise(res => {
    const el = $("bigwin"), tEl = $("bwTitle"), aEl = $("bwAmt"), fx = $("bwFx"), b = bet();
    let reached = TIERS.filter(t => amount >= t.x * b);
    if (maxed) reached = [...reached, { x: MAX_WIN, name: "Max Win", cls: "max" }];
    const steps = reached.length ? reached : [{ name: title || "Win", cls: "plain", x: 0 }];
    const ends = steps.map((t, i) => i + 1 < steps.length ? steps[i + 1].x * b : amount); // count to the next tier, then to the amount
    let i = 0, from = 0, t0 = performance.now(), done = false, closing = false, coinT = 0, closeT = 0;
    const seg = T(RM ? 400 : maxed ? 1300 : 1800);
    $("bwSub").textContent = sub; el.hidden = false; el.classList.remove("out");
    sound.duck(true); sound.play("bigwin", .9); const stopCount = sound.loop("count", .35);
    const setTier = k => {
      setTierArt(steps[k].cls, steps[k].name); el.dataset.tier = steps[k].cls;
      aEl.classList.remove("pop"); void aEl.offsetWidth; aEl.classList.add("pop");
      tEl.classList.remove("slam"); void tEl.offsetWidth; tEl.classList.add("slam");
      if (!RM) { shake(k ? 16 : 10, 420); flash(k ? .8 : .5); burst(14 + k * 8); }
      if (k) { strike(); sound.play("tierup", .9); }
      if (steps[k].cls === "max") maxScreen();
    };
    // the max win: a filmed eruption of molten gold fills the screen behind the title, the rays blaze, the plaque says
    // what it is, the coins pour
    const maxScreen = () => {
      el.classList.add("maxed"); sound.play("eruption", 1); sound.play("bigwin", 1, .9);
      const mx = $("bwMaxX"); mx.textContent = `${MAX_WIN.toLocaleString(RGS.lang)}× ${RGS.socialText("the bet")}`; mx.hidden = false;
      const v = $("bwErupt");
      if (eruptClip) { if (!v.src) v.src = eruptClip; v.currentTime = 0; v.play().then(() => v.classList.add("on"), () => {}); }
      if (!RM) { burst(46); flash(1); shake(24, 900); clearInterval(coinT); coinT = setInterval(() => { if (!done) burst(2); }, 70); }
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
      if (done) return; done = true; i = steps.length - 1; stopCount();
      aEl.innerHTML = bigMoney(amount); aEl.classList.remove("pop"); void aEl.offsetWidth; aEl.classList.add("final");
      if (hold && !autoOn && !RGS.replay) { el.querySelector(".bw-skip").textContent = RGS.socialText("Tap to continue"); bwHold = true; return; }
      closeT = setTimeout(close, autoOn ? (maxed ? 4000 : 1800) : T(maxed ? 7000 : 3200));
    };
    const close = () => {
      if (closing) return; closing = true; clearTimeout(closeT); clearInterval(coinT); stopCount(); sound.duck(false);
      el.classList.add("out"); setTimeout(() => {
        el.hidden = true; aEl.classList.remove("final", "pop"); fx.replaceChildren(); $("bwVid").pause(); el.onclick = null;
        el.classList.remove("maxed"); $("bwMaxX").hidden = true; $("bwErupt").pause(); $("bwErupt").classList.remove("on");
        el.querySelector(".bw-skip").textContent = RGS.socialText("Tap to skip"); bwHold = false; res();
      }, 380);
    };
    el.onclick = () => { if (!done) { if (i < steps.length - 1) { i = steps.length - 1; setTier(i); } finish(); } else close(); };
    setTier(0);
    if (!RM) coinT = setInterval(() => { if (!done) burst(1); }, 90);
    const tick = now => {
      if (done) return;
      const p = Math.min(1, (now - t0) / seg), e = 1 - Math.pow(1 - p, 2.4);
      aEl.innerHTML = bigMoney(RGS.roundMoney(from + (ends[i] - from) * e));
      if (p >= 1) { if (i + 1 < steps.length) { from = ends[i]; i++; t0 = now; setTier(i); } else return finish(); }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

// the free spins' intro: the bonus's name and spins, what a bought bonus adds, the five features on painted cards; a click
// or Space starts the free spins (in autoplay and replays it goes on by itself)
function fsIntro(name, n, kind) {
  const el = $("fsIntro"), extra = { molten: "Every cell starts at ×2", whitehot: "Every cell starts at ×2 · the gauge starts at ×5" }[kind];
  $("fsiTitle").textContent = RGS.socialText(name); $("fsiSpins").textContent = n;
  $("fsiExtra").hidden = !extra; $("fsiExtra").textContent = extra || "";
  el.hidden = false; el.classList.remove("out"); sound.play("bigwin", .55);
  return new Promise(res => {
    let done = false;
    const go = () => {
      if (done) return; done = true; click(); el.onclick = null; fsIntroGo = null; clearTimeout(t);
      el.classList.add("out"); setTimeout(() => { el.hidden = true; res(); }, 420);
    };
    const t = (autoOn || RGS.replay) ? setTimeout(go, 4000) : 0;
    setTimeout(() => { el.onclick = go; fsIntroGo = go; }, 700); // not by a stray double click
  });
}
let fsIntroGo = null, bwHold = false; // bwHold: a win screen waits for its click
// "+1": a Forge Strike's extra spin flares up above the Forgemaster in red fire
function heroPlus(text) {
  const el = document.createElement("div"); el.className = "hero-plus";
  const f = document.createElement("i"); f.className = "hp-fire";
  if (burnOk && !RM) { const im = burnImg.cloneNode(); f.appendChild(im); im.animate([{ transform: "translateX(0)" }, { transform: `translateX(${-29 / 30 * 100}%)` }], { duration: T(900), easing: "steps(30, jump-none)", fill: "forwards" }); }
  const b = document.createElement("b"); b.textContent = text; b.dataset.t = text;
  el.append(f, b); game.appendChild(el);
  el.animate([{ opacity: 0, transform: "translate(-50%, -50%) scale(.3)" }, { opacity: 1, transform: "translate(-50%, -50%) scale(1.25)", offset: .18 },
    { opacity: 1, transform: "translate(-50%, -50%) scale(1)", offset: .3 }, { opacity: 1, transform: "translate(-50%, -62%) scale(1)", offset: .8 }, { opacity: 0, transform: "translate(-50%, -80%) scale(.9)" }],
    { duration: T(1900), easing: "ease-out" }).finished.then(() => el.remove());
}

// the way in: the Forgemaster strikes, the forge heats up, the whole board makes a full turn, then the intro.
// The bought bonuses: Molten Forge (every cell at least x2 for the whole bonus), White-Hot Forge (that, and the gauge
// starts at x5)
const FS_INFO = {
  awakens: ["The Forge Awakens", 0, 0], molten: ["Molten Forge", 1, 0], whitehot: ["White-Hot Forge", 1, 8], // name, Heat Mark floor, gauge step (8 = x5)
};
async function startFs(n, kind = "awakens") {
  const [name, floor, gauge0] = FS_INFO[kind];
  say("The forge awakens!"); sound.play("fsstart", 1); sound.music("music-fs");
  const s = strike();
  await sleep(1400); flash(1); shake(18, 600); pulseLogo();
  game.classList.add("fs-mode");
  // the board catches fire and makes a full turn, then the intro shows the bonus, its spins and its features
  ignite();
  if (!RM) await wrap.animate([{ rotate: "0deg", scale: 1 }, { rotate: "200deg", scale: .8, offset: .5 }, { rotate: "372deg", scale: 1.04, offset: .85 }, { rotate: "360deg", scale: 1 }],
    { duration: T(1500), easing: "cubic-bezier(.5,0,.2,1)" }).finished;
  await s;
  await fsIntro(name, n, kind);
  fs.on = true; fs.left = n; fs.total = 0; fs.strikes = 0; fs.kind = kind; fs.floor = floor; tilts = gauge0; clearMarks();
  if (floor && !ONLINE) for (let k = 0; k < N * N; k++) setMark(k, floor, true); // online the book's heat event sets them
  drawGauge(); hud();
}
async function endFs(maxed) {
  const total = fs.total; if (!ONLINE) balance += total; fs.on = false; hud();
  sound.play("fsend", .9);
  await winScreen(total, "Bonus Win", `Bonus win · ${fs.strikes} Forge Strike${fs.strikes === 1 ? "" : "s"}`, maxed, true);
  game.classList.remove("fs-mode"); clearMarks(); fs.floor = 0; sound.music("music-base");
  tilts = 0; drawGauge(); $("win").textContent = money(total); hud(); say("Press Spin");
}

// ---------- The bonus menu: three bonuses for a price and the Chance x3 switch; each one is confirmed with its cost ----------
// costs in x the bet as in the math's release.py (every mode returns 96.00 %)
const MODES = {
  BASE: { name: "Base game", cost: 1 }, BOOST: { name: "Chance ×3", cost: 2 },
  awakens: { name: "The Forge Awakens", cost: 150, eyes: 3, spins: 8, text: "3 Forge Eyes: 8 free spins. Start it for" },
  molten: { name: "Molten Forge", cost: 350, eyes: 4, spins: 10, text: "4 Forge Eyes: 10 free spins, every cell at least ×2. Start it for" },
  whitehot: { name: "White-Hot Forge", cost: 850, eyes: 5, spins: 12, text: "5 Forge Eyes: 12 free spins, every cell at least ×2, the gauge starts at ×5. Start it for" },
};
const modeCost = mode => (MODES[mode] || MODES[mode.toLowerCase()] || { cost: 1 }).cost;
let pendingBuy = null;
const bonusDlg = $("bonusDlg");
function openBonus() {
  for (const b of bonusDlg.querySelectorAll("[data-buy]")) { const k = b.dataset.buy, short = balance < MODES[k].cost * bet(); b.disabled = short; b.textContent = RGS.socialText(short ? "Not enough balance" : "Get"); }
  ["awakens", "molten", "whitehot"].forEach(k => { $("cost-" + k).textContent = money(MODES[k].cost * bet()); });
  $("cost-boost").textContent = money(MODES.BOOST.cost * bet());
  $("boostToggle").setAttribute("aria-pressed", boostOn); $("boostToggle").textContent = boostOn ? "Turn off" : "Turn on";
  bonusDlg.hidden = false;
}
const closeBonus = () => { bonusDlg.hidden = true; };
function ask(title, text, cost, yes = "Confirm") {
  const T_ = RGS.socialText, dlg = $("confirm"); $("cfTitle").textContent = T_(title); $("cfText").textContent = T_(text); $("cfCost").textContent = cost; $("cfYes").textContent = T_(yes); dlg.hidden = false;
  setTimeout(() => $("cfNo").focus(), 30);
  return new Promise(res => {
    const done = v => { dlg.hidden = true; $("cfYes").onclick = $("cfNo").onclick = dlg.onclick = null; click(); res(v); };
    $("cfYes").onclick = () => done(true); $("cfNo").onclick = () => done(false); dlg.onclick = e => { if (e.target === dlg) done(false); };
  });
}
async function buy(kind) {
  const cost = MODES[kind].cost * bet();
  if (busy || autoOn || fs.on || balance < cost) return;
  if (ONLINE) { sound.play("buy", .9); return playOnline(kind.toUpperCase()); }
  balance -= cost; hud(); sound.play("buy", .9);
  // the bought round: the Forge Eyes land (tilts reset, no stake for the spin itself)
  pendingBuy = kind; forceFs = MODES[kind].eyes; balance += spinCost(); spin();
}
$("bonusBtn").addEventListener("click", () => { if (busy || autoOn || fs.on) return; click(); openBonus(); });
$("bonusClose").addEventListener("click", () => { click(); closeBonus(); });
bonusDlg.addEventListener("click", e => { if (e.target === bonusDlg) closeBonus(); });
for (const b of bonusDlg.querySelectorAll("[data-buy]")) b.addEventListener("click", async () => {
  const kind = b.dataset.buy, cost = MODES[kind].cost * bet(); click();
  if (busy || autoOn || balance < cost) return;
  if (!await ask(MODES[kind].name, MODES[kind].text, money(cost))) return;
  closeBonus(); buy(kind);
});
function setBoost(on) { boostOn = on; hud(); $("boostToggle").setAttribute("aria-pressed", on); $("boostToggle").textContent = on ? "Turn off" : "Turn on"; say(on ? `Chance ×3 on: ${money(spinCost())} per spin` : "Chance ×3 off", true); }
$("boostToggle").addEventListener("click", async () => {
  click();
  if (busy || autoOn) return;
  if (boostOn) { setBoost(false); return; }
  if (!await ask("Chance ×3", `Forge Eyes land 3× as often, so the free spins start more often. While it is on, every spin is ${MODES.BOOST.cost}× the bet:`, `${money(MODES.BOOST.cost * bet())} per spin`, "Turn on")) return;
  setBoost(true); closeBonus();
});

// ---------- Game info: rules, the pay table at the current bet, modes, controls ----------
function paytable() {
  $("paytable").replaceChildren(...PAYING.slice().reverse().map(id => {
    const d = document.createElement("div"); d.className = "pt";
    const row = (lbl, k) => `<b>${lbl}</b> ${money(SYMS[id].pay * STEPS[k] * bet())}`;
    d.innerHTML = `<img src="${symUrl(id)}" alt=""><div><i class="pt-name">${NAMES[id]}</i>${row("15+", 10)}<br>${row("10", 5)}<br>${row("7", 2)}<br>${row("5", 0)}</div>`; return d;
  }));
  $("modesTable").tBodies[0].replaceChildren(...[MODES.BASE, MODES.BOOST, MODES.awakens, MODES.molten, MODES.whitehot].map(m => {
    const tr = document.createElement("tr");
    [m.name, `${m.cost}× ${RGS.socialText("the bet")}`, `${(96).toLocaleString(RGS.lang, { minimumFractionDigits: 2 })} %`, `${MAX_WIN.toLocaleString(RGS.lang)}×`].forEach(t => { tr.insertCell().textContent = t; });
    return tr;
  }));
  ["awakens", "molten", "whitehot"].forEach(k => { $("rc-" + k).textContent = MODES[k].cost; }); $("rc-boost").textContent = MODES.BOOST.cost;
}
$("infoBtn").addEventListener("click", () => { click(); closeMenu(); paytable(); $("info").hidden = false; });
$("infoClose").addEventListener("click", () => { click(); $("info").hidden = true; });
$("info").addEventListener("click", e => { if (e.target === $("info")) $("info").hidden = true; });

// ---------- The menu (bottom left): game info, music and effects volume, sound on or off ----------
const menu = $("menu");
function closeMenu() { menu.hidden = true; $("menuBtn").setAttribute("aria-expanded", false); }
$("menuBtn").addEventListener("click", () => { click(); const open = menu.hidden; menu.hidden = !open; $("menuBtn").setAttribute("aria-expanded", open); });
document.addEventListener("pointerdown", e => { if (!menu.hidden && !menu.contains(e.target) && !$("menuBtn").contains(e.target)) closeMenu(); });
$("musicVol").value = Math.round(sound.mv * 100); $("sfxVol").value = Math.round(sound.sv * 100);
for (const [id, set] of [["musicVol", v => sound.setMusic(v)], ["sfxVol", v => sound.setSfx(v)]]) {
  const el = $(id), upd = () => { el.style.setProperty("--v", el.value + "%"); set(el.value / 100); };
  el.addEventListener("input", upd); el.addEventListener("change", click); upd();
}
const showMute = () => { $("muteBtn").setAttribute("aria-pressed", sound.muted); $("muteText").textContent = sound.muted ? "Sound off" : "Sound on"; };
$("muteBtn").addEventListener("click", () => { sound.init(); sound.toggle(); showMute(); }); showMute();

// ---------- Autoplay: pick a number of spins, then Start; the button shows the spins left and stops the run ----------
const autoBtn = $("autoBtn"), autoMenu = $("autoMenu");
function showAuto() { $("autoLeft").hidden = !autoOn; $("autoLeft").textContent = autoLeft === Infinity ? "∞" : autoLeft; autoBtn.setAttribute("aria-pressed", autoOn); }
function stopAuto(msg) { autoOn = false; autoLeft = 0; showAuto(); hud(); if (msg) say(msg, true); }
async function runAuto() {
  autoOn = true; autoLeft = autoChoice; showAuto(); hud();
  while (autoOn && autoLeft > 0) {
    if (balance < spinCost()) { stopAuto("Not enough balance"); break; }
    await spin(true);
    while (fs.on || busy) await new Promise(r => setTimeout(r, 300)); // a bonus plays out first
    if (autoLeft !== Infinity) autoLeft--; showAuto();
    if (autoLeft <= 0) { stopAuto("Autoplay ended"); break; }
    await sleep(350);
  }
}
autoBtn.addEventListener("click", () => {
  click();
  if (autoOn) { stopAuto("Autoplay stopped"); return; }
  if (busy || fs.on) return;
  closeMenu(); const open = autoMenu.hidden; autoMenu.hidden = !open; autoBtn.setAttribute("aria-expanded", open);
});
autoMenu.querySelectorAll("[data-n]").forEach(b => b.addEventListener("click", () => {
  click(); autoChoice = Number(b.dataset.n);
  autoMenu.querySelectorAll("[data-n]").forEach(x => x.setAttribute("aria-pressed", x === b)); $("amStart").disabled = false;
}));
$("amStart").addEventListener("click", () => { click(); autoMenu.hidden = true; autoBtn.setAttribute("aria-expanded", false); runAuto(); });
$("amClose").addEventListener("click", () => { click(); autoMenu.hidden = true; autoBtn.setAttribute("aria-expanded", false); });

// ---------- The intro: the logo, three cards, a tap anywhere (it also starts the sound) ----------
let introOpen = true, introDoneRes;
const introDone = new Promise(r => { introDoneRes = r; });
function closeIntro() {
  if (!introOpen) return; introOpen = false; introDoneRes();
  sound.init(); sound.music("music-base"); sound.play("click", .5);
  $("intro").classList.add("out"); setTimeout(() => { $("intro").hidden = true; }, 500);
}
$("intro").addEventListener("click", closeIntro);

// ---------- Controls ----------
$("spin").addEventListener("click", () => spin());
$("betMinus").addEventListener("click", () => { if (!busy && !autoOn && !fs.on && betIdx > 0) { betIdx--; hud(); click(); } });
$("betPlus").addEventListener("click", () => { if (!busy && !autoOn && !fs.on && betIdx < BETS.length - 1) { betIdx++; hud(); click(); } });
$("turbo").addEventListener("click", () => { turbo = !turbo; $("turbo").setAttribute("aria-pressed", turbo); click(); });
// Space: closes the intro, skips a win screen, continues an overlay, stops autoplay, otherwise spins (not while a menu
// or dialog is open). Tests: W a guaranteed win, B free spins (no cost)
addEventListener("keydown", e => {
  if (e.repeat) return;
  if (!ONLINE && e.code === "KeyW" && !busy && !fs.on && !autoOn && !introOpen) { forceWin = true; spin(); return; }
  if (!ONLINE && e.code === "KeyB" && !busy && !fs.on && !autoOn && !introOpen) { forceFs = 3; balance += spinCost(); spin(); return; }
  if (e.code !== "Space") return;
  e.preventDefault();
  if (spaceOff) return;
  if (introOpen) return closeIntro();
  if (!$("bigwin").hidden) return $("bigwin").click();
  if (fsIntroGo) return fsIntroGo();
  if (autoOn) return stopAuto("Autoplay stopped");
  if ([$("confirm"), bonusDlg, $("info"), autoMenu, menu].some(d => !d.hidden)) return;
  if (!fs.on) spin();
});

// idle: every few seconds a ripple of heat runs diagonally over the resting board, each symbol hops a little as it passes
setInterval(() => {
  if (document.hidden || busy || autoOn || fs.on || RM || introOpen) return;
  grid.flat().forEach(s => {
    if (!s || s.el.classList.contains("animating")) return;
    s.art.animate([{ transform: "none" }, { transform: "translateY(-6%) scale(1.07)", offset: .45 }, { transform: "none" }],
      { duration: 560, delay: (s.r + s.c) * 65, easing: "ease-in-out" });
  });
  boardEl.querySelector(".b-glow").animate([{ opacity: .1 }, { opacity: .8 }, { opacity: .1 }], { duration: 1400, easing: "ease-in-out" });
}, 7000);


// ---------- Stake Engine rounds: with an rgs_url the game plays the RGS's books (math-sdk/games/turnstone_forge),
// event by event; without one it plays locally (the same rules, random, for quick tests) ----------
const ONLINE = !!new URLSearchParams(location.search).get("rgs_url");
let loading = ONLINE;
const SYM = { H1: "salamander", H2: "crown", H3: "gauntlet", H4: "anvil", L1: "jade", L2: "gold", L3: "violet", L4: "frost", L5: "fire", W: "wild", S: "eye" };
const nm = s => SYM[typeof s === "string" ? s : s.name];
const idsOf = board => Array.from({ length: N }, (_, r) => Array.from({ length: N }, (_, c) => nm(board[c][r]))); // book board[reel][row] -> ids[row][col]
const cellOf = p => grid[p.row]?.[p.reel];
const ev$ = { cur: 0, tot: 0, total: 0, before: 0, maxed: false, fs: false };

// winInfo: the winners glow and come alive, their pays float up (the turn event burns them)
async function evWins(ev) {
  const cells = new Set(), b = bet();
  ev.wins.forEach(w => w.positions.forEach(p => { const s = cellOf(p); if (s) cells.add(s); }));
  let filmed = false;
  cells.forEach(s => { s.el.classList.add("win"); if (playSymAnim(s, "win")) filmed = true; });
  ev.wins.forEach(w => {
    const n = w.positions.length, [x, y] = w.positions.reduce(([a, c], p) => { const [cx, cy] = center(p.row, p.reel); return [a + cx / n, c + cy / n]; }, [0, 0]);
    const hot = w.meta?.clusterMult || 1;
    floatText(money(w.win / 100 * b) + (fs.on && hot > 1 ? `<small>heat ×${hot}</small>` : ""), x, y);
  });
  const m = ev.wins[0]?.meta?.globalMult || 1, total = ev.totalWin / 100 * b;
  sound.play("win", .8, 1 + Math.min(tilts, 6) * .04);
  say(m > 1 ? `Win ${money(total)} (×${m})` : `Win ${money(total)}`);
  await sleep(filmed ? 1150 : 900);
  cells.forEach(s => s.el.classList.remove("win"));
}
// turn: the winners burn (molten wilds stay), the board turns, everything falls and the book's new symbols drop in
async function evTurn(ev) {
  sound.play("burn", .8); if (fs.on) sound.play("heat", .5, 1, 120);
  ev.molten.forEach(p => cellOf(p)?.el.classList.add("molten"));
  ev.exploding.forEach(p => { const s = cellOf(p); if (s) { burn(s); grid[p.row][p.reel] = null; } });
  await sleep(560);
  await collectEyes((ev.eyes || []).map(cellOf).filter(Boolean));
  if (ev.eyeCount != null && ev.eyeCount !== eyesGot) { eyesGot = ev.eyeCount; drawEyes(); }
  await tilt();
  tilts = ev.turns; drawGauge(); drawPips();
  await settle((r, c) => nm(ev.board[c][r]));
}
// heat: the book's Heat Marks (where they are now and their level); new or hotter ones pop, cooled-off ones fade
function evHeat(list, floor = 0) {
  const next = new Map(list.map(m => [boardCell(m.row, m.reel), m.level]));
  if (floor) for (let k = 0; k < N * N; k++) if (!next.has(k)) next.set(k, floor); // the marks not listed are at the bonus's floor
  [...marks.keys()].forEach(k => {
    if (next.has(k)) return;
    const d = markEls.get(k); marks.delete(k); markEls.delete(k);
    d.animate([{ opacity: 1 }, { opacity: 0, filter: "blur(6px)" }], { duration: T(450) }).finished.then(() => d.remove());
  });
  next.forEach((lv, k) => { const old = marks.get(k) || 0; if (lv !== old) setMark(k, lv, lv > old); });
}
async function evStrike(ev) {
  say("Forge Strike!"); drawPips(true); $("fsPips").classList.add("ready");
  await strike();
  $("fsPips").classList.remove("ready");
  sound.play("strike", 1); flash(.9); shake(18, 520); shockwave(820, 470); pulseLogo();
  ev$.tot = ev.totalSpins; fs.left = ev$.tot - ev$.cur; fs.strikes++; hud(); bumpSpins();
  heroPlus(`+${ev.spinsAdded}`);
  for (const p of ev.positions) {
    const s = cellOf(p); if (!s) continue;
    const [x, y] = center(p.row, p.reel);
    s.el.classList.add("struck"); sparks(x, y, 12, 1.1); shockwave(x, y); sound.play("forge", .7, .95 + Math.random() * .1);
    await sleep(110);
    setId(s, "wild"); s.el.classList.add("forged");
  }
  drawPips();
  await sleep(700);
}
async function evEruption(positions) {
  say("Eruption!"); sound.play("eruption", .9);
  game.classList.add("erupt"); shake(14, 900); flash(.45);
  await sleep(450);
  await Promise.all(positions.map((p, i) => cellOf(p) && lavaDrop(cellOf(p), i * 230)));
  game.classList.remove("erupt");
  await sleep(250);
}
// Plays a round's events in order: the boards, wins, turns and features, the free spins, the win screens
async function playEvents(events, mode = "BASE") {
  const b = bet(), kind = { AWAKENS: "awakens", MOLTEN: "molten", WHITEHOT: "whitehot" }[mode] || "awakens";
  Object.assign(ev$, { cur: 0, tot: 0, total: 0, before: 0, maxed: false, fs: false });
  let final = 0;
  for (const ev of events) {
    switch (ev.type) {
      case "reveal":
        if (ev.gameType === "freegame") say(`Free spin, ${fs.left} left`); else { tilts = 0; drawGauge(); }
        resetEyes();
        sound.play("spin", .7); rumble();
        await newBoard(idsOf(ev.board));
        break;
      case "winInfo": await evWins(ev); break;
      case "updateTumbleWin": $("win").textContent = money(ev$.total + ev.amount / 100 * b); break;
      case "turn": await evTurn(ev); break;
      case "heat": evHeat(ev.marks, ev.floor || 0); break;
      case "gauge": tilts = ev.turns; drawGauge(true); break;
      case "forgeStrike": await evStrike(ev); break;
      case "eruption": await evEruption(ev.positions); break;
      case "freeSpinTrigger": {
        await collectEyes(ev.positions.map(cellOf).filter(Boolean));
        if (ev.eyes != null) { eyesGot = ev.eyes; drawEyes(); }
        await eyesFull();
        ev$.fs = true; ev$.before = ev$.total; ev$.tot = ev.totalFs;
        await startFs(ev.totalFs, kind);
        break;
      }
      case "freeSpinRetrigger": {
        const add = ev.totalFs - ev$.tot;
        await collectEyes(ev.positions.map(cellOf).filter(Boolean));
        if (ev.eyes != null) { eyesGot = ev.eyes; drawEyes(); }
        await eyesFull();
        ev$.tot = ev.totalFs; fs.left = ev$.tot - ev$.cur; hud(); bumpSpins();
        await fsBanner(`+${add} Free spins`, `${eyesGot} Forge Eyes`);
        break;
      }
      case "updateFreeSpin": ev$.cur = ev.amount; ev$.tot = ev.total; fs.left = ev$.tot - ev$.cur; hud(); break;
      case "setTotalWin":
        ev$.total = ev.amount / 100 * b; $("win").textContent = money(ev$.total);
        if (fs.on) { fs.total = ev$.total - ev$.before; hud(); }
        break;
      case "wincap": ev$.maxed = true; say(`Max win ${money(MAX_WIN * b)}!`); await maxOverload(); break;
      case "freeSpinEnd": fs.total = ev.amount / 100 * b; await endFs(ev$.maxed); break;
      case "finalWin": final = ev.amount / 100 * b; break;
    }
  }
  $("win").textContent = money(final);
  say(ev$.maxed ? `Max win ${money(final)}!` : final ? `Win ${money(final)}` : "Press Spin");
  if (!ev$.fs && final >= TIERS[0].x * b) await winScreen(final, "", "", ev$.maxed);
}
// A round: play debits the bet (times the mode's cost) on the RGS and returns the round's book; end-round credits a win
// (a round paying 0x is closed by the RGS already) [221, 222]
async function playOnline(mode) {
  const cost = bet() * modeCost(mode);
  if (balance < cost) { say("Not enough balance", true); if (autoOn) stopAuto(); return; }
  busy = true; hud(); $("win").textContent = money(0); say("Good luck!"); sound.init();
  const t0 = performance.now();
  try {
    const res = await RGS.play(bet(), mode);
    balance = res.balance; hud();
    await runRound(res.round, mode);
    const wait = RGS.minimumRoundDuration - (performance.now() - t0);
    if (wait > 0) await new Promise(r => setTimeout(r, wait));
  } catch (err) {
    console.error(err); if (autoOn) stopAuto(); say(RGS.errorText(err), true);
  } finally {
    busy = false; hud();
  }
}
async function runRound(round, mode) {
  await playEvents(round.state, (round.mode || mode || "BASE").toUpperCase());
  if (round.active) { const end = await RGS.endRound(); balance = end.balance; }
  hud();
}
function showError(text) { $("errText").textContent = text; $("errDlg").hidden = false; $("errReload").focus(); }
$("errReload").addEventListener("click", () => location.reload());
// Replay: a panel shows the round as Stake asks for it (mode, base bet, cost multiplier, total bet cost, payout
// multiplier, total win) before it starts; afterwards it offers to watch it again [171-174]
async function replayLoop(round) {
  const mode = (round.mode || "BASE").toUpperCase(), name = (MODES[mode] || MODES[mode.toLowerCase()] || MODES.BASE).name;
  const T_ = RGS.socialText, x = v => `${v.toLocaleString(RGS.lang, { maximumFractionDigits: 2 })}×`;
  const cost = round.cost || 1, pm = Number(round.payoutMultiplier) || 0, total = round.amount * cost;
  const rows = [["Mode", name], [RGS.social ? "Base play" : "Base bet", money(round.amount)], [RGS.social ? "Play multiplier" : "Cost multiplier", x(cost)],
    [RGS.social ? "Total play amount" : "Total bet cost", money(total)], [RGS.social ? "Win multiplier" : "Payout multiplier", x(pm)], ["Total win", money(round.amount * pm)]];
  $("replayInfo").replaceChildren(...rows.map(([k, v]) => { const row = document.createElement("div"), dt = document.createElement("dt"), dd = document.createElement("dd");
    row.className = "rp-row"; dt.textContent = T_(k); dd.textContent = v; row.append(dt, dd); return row; }));
  betIdx = 0; BETS = [round.amount]; hud(); say("Replay", true);
  for (let first = true; ; first = false) {
    $("replayGo").textContent = first ? "Start replay" : "Replay again";
    $("replayDlg").hidden = false; $("replayGo").focus();
    await new Promise(res => $("replayGo").addEventListener("click", res, { once: true }));
    $("replayDlg").hidden = true; sound.init(); busy = true; hud();
    await playEvents(round.state, mode);
    busy = false; hud(); say("Replay finished", true);
  }
}
// Start: authenticate (or load a replay), apply the bet levels and the jurisdiction, resume an open round [181, 187, 242]
async function boot() {
  if (!ONLINE) { LOADER.ready(); return; }
  busy = true; hud(); say("Loading…");
  let s;
  try { s = await RGS.init(); } catch (err) { console.error(err); LOADER.ready(); say(RGS.errorText(err), true); showError(RGS.errorText(err)); return; }
  LOADER.ready();
  try {
    balance = s.balance; BETS = s.betLevels; betIdx = Math.max(0, BETS.indexOf(s.defaultBet));
    const j = s.jurisdiction || {};
    if (j.socialCasino && !RGS.social) { const u = new URL(location.href); u.searchParams.set("social", "true"); location.replace(u); return; }
    applyJurisdiction(j);
    loading = false; busy = false; hud(); $("win").textContent = money(0);
    if (RGS.replay) { closeIntro(); autoBtn.hidden = $("bonusBtn").hidden = $("turbo").hidden = true; return await replayLoop(s.round); }
    await introDone;
    if (s.round) {
      if (s.round.amount) { if (!BETS.includes(s.round.amount)) BETS = [...BETS, s.round.amount].sort((a, b) => a - b); betIdx = BETS.indexOf(s.round.amount); }
      busy = true; hud(); say("Resuming your round", true);
      await runRound(s.round, s.round.mode);
      busy = false; hud();
    } else say("Press Spin");
  } catch (err) { console.error(err); busy = false; hud(); say(RGS.errorText(err), true); }
}

// ---------- Stake Engine: social wording (Stake.us), jurisdiction switches ----------
function applyJurisdiction(j = {}) {
  if (j.disabledAutoplay) autoBtn.hidden = true;
  if (j.disabledTurbo) { turbo = false; $("turbo").hidden = true; }
  if (j.disabledBuyFeature) { $("bonusBtn").hidden = true; setBoost(false); }
  if (j.disabledSpacebar) spaceOff = true;
}
if (RGS.social) {
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) n.nodeValue = RGS.socialText(n.nodeValue);
  document.querySelectorAll("[aria-label]").forEach(el => el.setAttribute("aria-label", RGS.socialText(el.getAttribute("aria-label"))));
  document.title = RGS.socialText(document.title);
}
applyJurisdiction(RGS.jurisdiction);

// a first board, already standing
for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { let id = randomSym(); while (id === "eye") id = randomSym(); grid[r][c] = makeSym(id, r, c); }
drawGauge(); hud(); $("win").textContent = money(0);
// the loader waits for the first screen's pictures and the fonts
LOADER.track(["assets/bg.webp", "assets/logo.webp", "assets/board.webp", "assets/gauge.webp", "assets/forgemaster.webp", "assets/dais.webp", "assets/studio-ink.webp",
  ...Object.keys(SYMS).map(symUrl)]);
if (!RM) LOADER.trackMedia([bgv, $("spinLava"), APPLE ? null : $("logoVid"), APPLE ? null : heroIdle]); // the loops start with the game
LOADER.onGesture(() => sound.init());
boot();
