"use strict";
// Spring Loaded. A 6x5 toy shelf, pay anywhere: 8 or more of a toy anywhere pay, the winners go poof in a puff of snow
// and new toys tumble in. Every tumble turns the crank of the Jack's box one notch (the four lamps on the box); on the
// 4th notch the Jack pops out and his sign multiplies the spin's whole win (x2 x3 x5 x10 x25; pops add up). The wind-up
// key springs up over its whole reel as an expanding wild; every key reel in a win winds the crank two extra notches.
// Presents start the free spins: 3 Wound Up (10 spins), 4 Super Wound Up (10 spins, the Jack out at x10), 5+ Midnight
// Wound Up (15 spins, x10, the crank turning twice a spin); every free spin turns the crank by itself, the crank and the
// Jack's multiplier carry over; 3+ presents: +5 spins. Bonus buys: Wound Up 90x, Super Wound Up 150x, Mystery Present 50x
// (one spin that may start any of the three, mostly none), Chance x3 (2x per spin). Max win 25,000x the bet.
// With an rgs_url it plays the RGS's books (math-sdk/games/spring_loaded); without one it plays a local stand-in book
// (the same events, random, not the real math) for quick tests: W = a guaranteed win, B = free spins (no cost).
const $ = id => document.getElementById(id);
const COLS = 6, ROWS = 5, CS = 124;
const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
// A browser may refuse to start a video before the player's first tap, even a muted one. A play() refused for that is
// started again at the first tap or key, so the characters' loops still come alive.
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
const T = ms => (RM ? .33 : turbo ? .233 : .58) * ms; // the game's pace: 1.5x quicker than at first, turbo 1.5x quicker again
const CLIP = () => turbo ? 2 : 1.35; // the characters' clips keep up with it (a little less, so they never look rushed)
const sleep = ms => new Promise(r => setTimeout(r, T(ms)));
const money = v => RGS.formatMoney(v), balanceText = v => RGS.formatBalance(v);
const bigMoney = v => money(v).replace(/^([^\d\s.,-]+)|([^\d\s.,-]+)$/g, m => `<span class="cur">${m}</span>`);
const pick = a => a[Math.floor(Math.random() * a.length)];
// Apple devices cannot play VP9 with alpha: the characters stay stills there and move with CSS
const UA = navigator.userAgent;
const APPLE = /iP(hone|ad|od)/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1) || (/Safari\//.test(UA) && !/Chrom(e|ium)|Android|Edg\//.test(UA));
// the transparent VP9 clips play in every Chromium browser (also when its DevTools pretend to be an iPhone: the user agent
// says iPhone, the engine is still Chromium, which navigator.userAgentData gives away); real Apple browsers (WebKit: no
// VP9 alpha) keep the stills. ?video=0 / ?video=1 overrides it for testing
const VFLAG = new URLSearchParams(location.search).get("video");
const VIDEO = VFLAG === "1" || (VFLAG !== "0" && !RM && (!APPLE || "userAgentData" in navigator));
const game = $("game");

// ---------- Stage: 1920x1080 in landscape, 1080x1920 (up to 2400) in portrait, scaled to fit ----------
function fit() {
  const port = innerHeight > innerWidth; game.classList.toggle("port", port);
  const w = port ? 1080 : 1920, h = port ? Math.round(Math.min(2400, Math.max(1920, 1080 * innerHeight / innerWidth))) : 1080;
  game.style.width = w + "px"; game.style.height = h + "px"; game.style.setProperty("--dy", (port ? h - 1920 : 0) + "px");
  const s = Math.min(innerWidth / w, innerHeight / h); game.style.transform = `translate(-50%, -50%) scale(${s})`;
  // upright the background (1080x1920) covers a taller stage: it grows by h/1920 and is centred (its sides cropped), so
  // the characters' places on its props (--bgs, --bgx) follow it
  const bs = port ? h / 1920 : 1; game.style.setProperty("--bgs", bs); game.style.setProperty("--bgx", (1080 - 1080 * bs) / 2 + "px");
  const bg = port ? "assets/bg-port.webp" : "assets/bg-land.webp"; if (!$("bg").src.endsWith(bg)) $("bg").src = bg;
  const bgf = port ? "assets/bg-port-fs.webp" : "assets/bg-land-fs.webp"; if (!$("bgFs").src.endsWith(bgf)) $("bgFs").src = bgf;
  // the rooms' loops follow the orientation; each plays only while its room is on screen
  if (VIDEO && !RM) [["bgV", port ? "assets/bg-port.webm" : "assets/bg-land.webm"], ["bgFsV", port ? "assets/bg-port-fs.webm" : "assets/bg-land-fs.webm"]].forEach(([id, src]) => {
    const v = $(id); if (v.src.endsWith(src)) return;
    v.classList.remove("on"); v.src = src; v.onplaying = () => v.classList.add("on"); v.onerror = () => v.classList.remove("on");
    if (id === "bgV" || game.classList.contains("fs-bg")) v.play().catch(() => {}); // the midnight loop waits for the bonus
  });
}
fit(); addEventListener("resize", fit);

// ---------- Sound: effects and two songs (base, free spins) that crossfade; music and effects volume, mute ----------
const sound = (() => {
  let ctx = null, master, musicBus, sfxBus, muted = false, cur = null, curName = null, mv = .7, sv = .8;
  try { const s = JSON.parse(localStorage.getItem("springLoaded.sound") || "{}"); muted = !!s.muted; if (s.sfx != null) sv = s.sfx / 100; if (s.music != null) mv = s.music / 100; } catch {}
  const buf = {}, lead = {}, span = {};
  const SFX = ["click", "spin", "land", "win", "poof", "tumble", "crank", "notch", "pop", "key", "scatter", "fsstart", "spinsplus", "tierup", "count", "bigwin", "fsend", "buy", "jackwin", "nut", "tease",
    "jack_giggle", "jack_laugh", "jack_whee", "jack_hmm", "nut_hmph", "nut_harrumph", "nut_ho", "nut_chuckle", "key_land", "present_land"];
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
  const save = () => { try { localStorage.setItem("springLoaded.sound", JSON.stringify({ muted, sfx: Math.round(sv * 100), music: Math.round(mv * 100) })); } catch {} };
  return { init, play, music, get muted() { return muted; }, get mv() { return mv; }, get sv() { return sv; },
    toggle() { muted = !muted; if (master) master.gain.value = muted ? 0 : 1; save(); return muted; },
    setMusic(v) { mv = v; if (musicBus) musicBus.gain.value = .32 * v; save(); }, setSfx(v) { sv = v; if (sfxBus) sfxBus.gain.value = .75 * v; save(); },
    loop(name, vol = 1) {
      if (!ctx || !buf[name]) return () => {};
      const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf[name]; s.loop = true; [s.loopStart, s.loopEnd] = span[name]; g.gain.value = vol;
      s.connect(g).connect(sfxBus); s.start(0, s.loopStart);
      return () => { g.gain.setTargetAtTime(0, ctx.currentTime, .04); s.stop(ctx.currentTime + .3); };
    },
    duck(on) { if (musicBus) musicBus.gain.setTargetAtTime(.32 * mv * (on ? .3 : 1), ctx.currentTime, .2); } };
})();
const click = () => { sound.init(); sound.play("click", .5); };
// the characters' voices: one at a time each, never two lines on top of each other
const voiceAt = { jack: 0, nut: 0 };
function voice(who, name, vol = .9, delay = 0) {
  const now = performance.now(); if (now < voiceAt[who]) return; voiceAt[who] = now + 900 + delay;
  sound.play(name, vol, 1, delay);
}

// ---------- the room: snow falls outside, past the shop window (only in its opening; never indoors) ----------
if (!RM) for (let i = 0; i < 26; i++) {
  const f = document.createElement("i"), s = 3 + Math.random() * 6;
  f.style.cssText = `left:${Math.random() * 100}%;--s:${s}px;--t:${5 + Math.random() * 5}s;--d:${-Math.random() * 10}s;--x:${(Math.random() - .5) * 60}px;opacity:${.35 + s / 16}`;
  $("snow").appendChild(f);
}

// ---------- the characters: a filmed loop over its still; Apple devices keep the still and move with CSS ----------
function liveClip(v, src, show = v.loop) { // show: an idle loop, playing from the start
  if (!VIDEO) return;
  v.src = src; v.preload = "auto";
  if (show) v.play().then(() => v.classList.add("on"), () => {});
}
const jackIdle = $("jackIdle"), jackPopV = $("jackPop"), nutIdle = $("nutIdle"), nutCrackV = $("nutCrack");
// a loop the browser paused on its own (power saving, autoplay held back at a busy start) is started again, and shown if
// none of that character's other clips is on
if (VIDEO) setInterval(() => {
  if (document.hidden) return;
  [[jackIdle, ["jackPop", "jackHold", "jackDown"]], [nutIdle, ["nutCrack", "nutJump"]], [$("bgV"), []]].forEach(([v, others]) => {
    if (!v.src || !v.paused) return;
    v.play().then(() => { if (!others.some(id => $(id).classList.contains("on"))) v.classList.add("on"); }, () => {});
  });
}, 2000);
liveClip(jackIdle, "assets/jack-rattle.webm"); liveClip(jackPopV, "assets/jack-pop.webm");
liveClip(nutIdle, "assets/nut-idle.webm"); liveClip(nutCrackV, "assets/nut-crack.webm");
const jackPunchV = $("jackPunch"); liveClip(jackPunchV, "assets/jack-punch.webm");
const FRAME_BUMP = true;
// the logo hops now and then: its clip plays over the still logo, then rests a few seconds
const logoHopV = $("logoHop"); liveClip(logoHopV, "assets/logo-hop.webm", false);
if (VIDEO && !RM) (async () => {
  for (;;) {
    await new Promise(r => setTimeout(r, 4500 + Math.random() * 3000));
    if (document.hidden) continue;
    await clipOn(logoHopV, []); $("logo").classList.add("hopping");
    await clipEnd(logoHopV, 3500);
    $("logo").classList.remove("hopping"); logoHopV.classList.remove("on");
  }
})();
const jackHoldV = $("jackHold"), jackDownV = $("jackDown"), nutJumpV = $("nutJump"), frameBumpV = $("frameBump");
liveClip(frameBumpV, "assets/frame-bump.webm", false);
function frameBump() { // the frame's filmed bump as the toys drop away (not on Apple devices: no video there)
  if (!FRAME_BUMP || !VIDEO || RM || frameBumpV.readyState < 2) return;
  const wrap = frameBumpV.parentElement;
  clipOn(frameBumpV, [], CLIP()).then(() => { wrap.classList.add("bumping"); return clipEnd(frameBumpV, 1200); })
    .then(() => { frameBumpV.classList.remove("on"); wrap.classList.remove("bumping"); });
}
liveClip(jackHoldV, "assets/jack-hold.webm", false);
liveClip(jackDownV, "assets/jack-down.webm"); liveClip(nutJumpV, "assets/nut-startle.webm");
// one filmed clip of a character after the other: start it from its first frame, show it once that frame is up, hide the others
async function clipOn(v, others, rate = 1) {
  v.pause(); v.currentTime = 0;
  await new Promise(r => { if (!v.seeking) return r(); const t = setTimeout(r, 400); v.addEventListener("seeked", () => { clearTimeout(t); r(); }, { once: true }); });
  v.playbackRate = rate; await Promise.race([v.play().catch(() => {}), new Promise(r => setTimeout(r, 3000))]);
  v.classList.add("on"); others.forEach(o => o.classList.remove("on"));
}
// the clips that play now and then are buffered at the start (browsers only preload a few videos by themselves): each
// plays a moment, unseen and muted, and goes back to its first frame
function warmClips() {
  if (!VIDEO) return;
  [jackPopV, jackHoldV, jackDownV, jackPunchV, nutCrackV, nutJumpV, frameBumpV, logoHopV].forEach(v => {
    if (v.classList.contains("on")) return;
    v.play().then(() => setTimeout(() => { if (!v.classList.contains("on")) { v.pause(); v.currentTime = 0; } }, 120)).catch(() => {});
  });
}
const clipEnd = (v, ms) => new Promise(r => { const t = setTimeout(r, ms); v.onended = () => { clearTimeout(t); r(); }; });
const lampEls = [...document.querySelectorAll(".lamp")];
let notchNow = 0, jackNow = 0;
function lamps(n) { notchNow = n; lampEls.forEach((l, i) => l.classList.toggle("on", i < n)); }
// the box gets restless: the rattle loop runs faster with every notch (Apple: the box shakes)
function nerves() {} // the tease no longer shakes the characters or speeds their loops up: they keep their own filmed motion
let bubbleT = 0;
function bubble(text, ms = 1300) {
  const b = $("bubble"); b.textContent = RGS.socialText(text); b.classList.add("on");
  clearTimeout(bubbleT); bubbleT = setTimeout(() => b.classList.remove("on"), T(ms));
}
// the pop: the filmed clip from the moment the lid gives (1.7 s in), the sign carries the number; then he is back in
// his box with a hard cut to the rattle loop
// game coordinates of an element's centre (the stage is scaled to the window)
function gamePoint(el, fx = .5, fy = .5) {
  const g = game.getBoundingClientRect(), r = el.getBoundingClientRect(), k = g.width / game.offsetWidth;
  return [(r.left + r.width * fx - g.left) / k, (r.top + r.height * fy - g.top) / k];
}
// the multiplier leaves the sign in an arc and lands on the plaque above the board
async function flyNumber(fromEl, v) { // the multiplier goes from the sign onto the plaque above the board (no code-made flight)
  const px = $("plaqueX"); px.textContent = "×" + v; px.hidden = false; sound.play("jackwin", .55, 1.2);
}
// THE POP (Kling 3.0 Pro, retimed from its own drawings with springloaded/anim/retime.py, in-betweens to 48 fps): from the
// closed box of the idle loop the lid opens (POP_LID), he springs out with his sign (POP_UP) and settles; then his hold loop
// (he bobs, the sign stays put, the multiplier on it), and the down clip takes him back into his box
const POP_LID = .042, POP_UP = .583, PEEK = [1.3, 2.15]; // PEEK: the idle loop's lid is up, the eyes look out
let jackBack = Promise.resolve(); // the down clip, while it plays; the next pop or punch waits for it
function idleShut() { // the idle's lid shut: wait its peek out; the pop and the punch start on the closed box
  const it = jackIdle.currentTime;
  return jackIdle.classList.contains("on") && it > PEEK[0] && it < PEEK[1] ? new Promise(r => setTimeout(r, (PEEK[1] - it) * 1000)) : Promise.resolve();
}
async function jackPop(v) {
  $("sign").textContent = "×" + v;
  const s = $("sign");
  if (VIDEO && jackPopV.readyState >= 2) {
    await jackBack; await idleShut();
    const rate = CLIP();
    await clipOn(jackPopV, [jackIdle, jackHoldV, jackDownV], rate);
    sound.play("pop", .55, 1, POP_LID / rate * 1000); voice("jack", "jack_whee", .5, POP_UP / rate * 1000);
    setTimeout(nutStartle, POP_UP / rate * 1000); // the Nutcracker jumps as the Jack springs out
    await clipEnd(jackPopV, 2600);
    await clipOn(jackHoldV, [jackPopV]); // (no readiness check: the browser may not have buffered it; clipOn waits for its frame)
  } else sound.play("pop", .55);
  if (!VIDEO) nutStartle(); bubble(pick(["POP!", "BOING!", "Surprise!", "Ta-da!"]));
  if (VIDEO) s.classList.add("on"); else bubble(`×${v}!`, 1500);
  voice("jack", "jack_giggle", .5, 200);
  await sleep(1150); // he shows his sign a moment
  await flyNumber(VIDEO ? s : $("jack"), v);
  s.classList.remove("on");
  if (VIDEO) jackBack = (async () => { // back into his box (not awaited: the round goes on while he sinks back)
    await clipOn(jackDownV, [jackHoldV, jackPopV], CLIP()); await clipEnd(jackDownV, 2600); // he sinks back, the lid shuts
    jackIdle.classList.add("on"); [jackDownV, jackHoldV, jackPopV].forEach(o => { o.classList.remove("on"); o.pause(); });
  })();
}
// the Nutcracker jumps when the Jack pops out (his filmed startle; on Apple devices he keeps still)
async function nutStartle() {
  if (!VIDEO || nutJumpV.classList.contains("on") || nutCrackV.classList.contains("on")) return;
  await clipOn(nutJumpV, [nutIdle], CLIP()); await clipEnd(nutJumpV, 2600);
  nutIdle.classList.add("on"); nutJumpV.classList.remove("on");
}
// the walnut: a big win or the start of Wound Up; the crack clip plays once, then the idle loop is back
const NUT_BITE = 875; // ms into the crack clip at its own speed
async function nutCrack() {
  sound.play("nut", .9, 1, VIDEO ? NUT_BITE / CLIP() : 0); // the bite in the crack clip
  if (VIDEO && nutCrackV.readyState >= 2) {
    await clipOn(nutCrackV, [nutIdle, nutJumpV], CLIP()); await clipEnd(nutCrackV, 3000);
    nutIdle.classList.add("on"); nutCrackV.classList.remove("on");
  }
}
function plaque(m, bump) {
  jackNow = m; const p = $("plaque"); $("plaqueX").hidden = !(m > 0); $("plaqueX").textContent = "×" + m;
  if (bump && m > 0 && !RM) { p.classList.remove("bump"); void p.offsetWidth; p.classList.add("bump"); }
}

// ---------- Symbols ----------
const SYM = { H1: "teddy", H2: "horse", H3: "mouse", H4: "train", L1: "A", L2: "K", L3: "Q", L4: "J", W: "key", S: "present" };
const NAMES = { teddy: "Teddy", horse: "Rocking horse", mouse: "Wind-up mouse", train: "Toy train", A: "A block", K: "K block", Q: "Q block", J: "J block", key: "Wind-up key", present: "Present" };
const PAYS = { H1: [1.6, 4, 8, 32], H2: [1.2, 2.4, 4.8, 20], H3: [.8, 2, 4, 12], H4: [.6, 1.6, 3.2, 10], L1: [.4, .8, 2, 6.4], L2: [.3, .6, 1.6, 4.8], L3: [.2, .5, 1.2, 4], L4: [.2, .4, 1, 3.2] }; // x the bet for 8-9, 10-11, 12-14, 15+
const TIER_N = [8, 10, 12, 15];
const MAX_WIN = 25000;
const LOWS = ["A", "K", "Q", "J"], HIGHS = ["teddy", "horse", "mouse", "train"];
const symUrl = id => `assets/sym-${id}.webp`; // (a landed present: sym-present-lit.webp, see lightPresent)
const nm = s => SYM[typeof s === "string" ? s : s.name];
const idsOf = board => Array.from({ length: ROWS }, (_, r) => Array.from({ length: COLS }, (_, c) => nm(board[c][r]))); // book board[reel][row] -> ids[row][col]

// ---------- Board: grid[r][c] = { id, el, art, img, r, c } ----------
const symsEl = $("syms"), keysEl = $("keys"), fxEl = $("fx");
let grid = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
const keyCols = new Map(); // column -> its key column element
function retryImg(img) { img.onerror = () => { if (img.dataset.retry) return; img.dataset.retry = 1; setTimeout(() => { img.src = img.src.split("?")[0] + "?r=" + Date.now(); }, 250); }; }
function makeSym(id, r, c, yFrom) {
  const el = document.createElement("div"), art = document.createElement("div"), img = document.createElement("img");
  img.alt = ""; img.draggable = false; retryImg(img); art.className = "art"; art.appendChild(img); el.appendChild(art);
  const s = { el, art, img, r, c }; setId(s, id);
  place(s, r, c, yFrom ?? r * CS); symsEl.appendChild(el); return s;
}
function place(s, r, c, y = r * CS) { s.r = r; s.c = c; s.el.style.transform = `translate(${c * CS}px, ${y}px)`; }
function setId(s, id) {
  s.id = id; s.img.dataset.retry = ""; s.img.src = symUrl(id);
  s.el.className = "sym " + id + (LOWS.includes(id) ? " low" : HIGHS.includes(id) ? " hi" : "") + (id === "present" ? " scatter" : "") + (id === "key" && keyCols.has(s.c) ? " wildcell" : "");
  const anim = s.art.querySelector(".anim");
  if (ANIMS.includes(id) && !anim) { const a = document.createElement("i"); a.className = "anim"; s.art.appendChild(a); } else if (!ANIMS.includes(id) && anim) anim.remove();
}
const ANIMS = ["teddy", "horse", "mouse", "train", "present", "key"]; // the toys with a hand-drawn celebration (9 drawings)
// the highs' idles: now and then one of them at rest plays its small hand-drawn idle (a blink, a twitch) once
if (!RM) setInterval(() => {
  if (document.hidden) return;
  const rest = grid.flat().filter(s => s && HIGHS.includes(s.id) && !s.el.classList.contains("win") && !s.el.classList.contains("landing") && !s.el.classList.contains("idling"));
  if (!rest.length) return;
  const s = pick(rest); s.el.classList.add("idling"); setTimeout(() => s.el.classList.remove("idling"), 1560);
}, 900);
const center = (r, c) => [c * CS + CS / 2, r * CS + CS / 2];
const cellOf = p => grid[p.row]?.[p.reel];

// ---------- HUD ----------
let BETS = [.2, .5, 1, 2, 5, 10, 20, 50, 100];
let betIdx = 2, balance = 1000, busy = false, boostOn = false, forceKind = null, forceWin = false;
let autoOn = false, autoLeft = 0, autoChoice = 0, spaceOff = false;
const bet = () => BETS[betIdx];
const fs = { on: false, left: 0, total: 0, pops: 0, name: "" };
// every mode as the math publishes it (tools/release/sync_frontend.py rewrites rtp and maxWin from the math's stats)
const MODES = {
  BASE: { mode: "BASE", cost: 1, rtp: 96.00, maxWin: 25000, name: "Base game" },
  BOOST: { mode: "BOOST", cost: 2, rtp: 96.00, maxWin: 25000, name: "Chance ×3" },
  woundup: { mode: "WOUNDUP", cost: 90, rtp: 96.00, maxWin: 25000, name: "Wound Up", text: "3 presents: 10 free spins; the crank and the Jack's multiplier carry over. Start it for" },
  superwound: { mode: "SUPERWOUND", cost: 150, rtp: 96.00, maxWin: 25000, name: "Super Wound Up", text: "4 presents: 10 free spins, and the Jack starts at ×10. Start it for" },
  mystery: { mode: "MYSTERY", cost: 50, rtp: 96.00, maxWin: 25000, name: "Mystery Present", text: "One spin with a surprise inside: 3, 4 or 5 presents start Wound Up, Super Wound Up or Midnight Wound Up, but most of the time no free spins start. Unwrap it for" },
};
const BUYS = ["woundup", "superwound", "mystery"];
const modeCost = mode => (MODES[mode] || MODES[mode.toLowerCase()] || { cost: 1 }).cost;
const spinCost = () => bet() * (boostOn ? MODES.BOOST.cost : 1);
function hud() {
  $("bal").textContent = balanceText(balance); $("bet").textContent = money(fs.on ? bet() : spinCost());
  $("betLine").style.setProperty("--p", betIdx / Math.max(1, BETS.length - 1));
  const lock = busy || fs.on || autoOn;
  $("betMinus").disabled = lock || betIdx === 0; $("betPlus").disabled = lock || betIdx === BETS.length - 1;
  $("spin").disabled = busy || fs.on || autoOn || RGS.replay; $("spin").classList.toggle("go", busy); $("bonusBtn").disabled = lock;
  $("fsBox").hidden = !fs.on; $("fsLeft").textContent = fs.left; $("fsTot").textContent = money(fs.total);
  $("bet").parentElement.classList.toggle("boost", boostOn && !fs.on);
  game.classList.toggle("fs-mode", fs.on);
}
let sayT = 0;
const say = (t, notice) => {
  if (!notice) return;
  const m = $("msg"); m.textContent = RGS.socialText(t); m.classList.add("on");
  clearTimeout(sayT); sayT = setTimeout(() => m.classList.remove("on"), 3200);
};
// the presents on the board (no counter panel any more): a chime for each one more than were there, rising
let presentsShown = 0;
function drawPresents() {
  const n = grid.flat().filter(s => s?.id === "present").length;
  for (let i = presentsShown; i < n; i++) sound.play("scatter", .6, 1 + i * .06);
  presentsShown = n;
}

// ---------- Effects ----------
function floatText(html, x, y, big) {
  const el = document.createElement("div"); el.className = "ftxt"; el.innerHTML = html;
  el.style.left = x + "px"; el.style.top = y + "px"; if (big) el.style.fontSize = "96px"; fxEl.appendChild(el);
  el.animate([{ opacity: 0, transform: "translate(-50%, -50%)" }, { opacity: 1, transform: "translate(-50%, -50%)", offset: .15 },
    { opacity: 1, transform: "translate(-50%, -50%)", offset: .75 }, { opacity: 0, transform: "translate(-50%, -50%)" }],
    { duration: T(big ? 1600 : 1150), easing: "linear" }).finished.then(() => el.remove());
}
// the tumble's explosions: four hand-drawn effects animations (Gemini animation sheets of nine drawings: star flash,
// snow burst, toy burst with springs and buttons, ribbons and confetti), played on twos like 1930s effects animation;
// each cell gets one, never the one the cell before had, centred on its own cell (the toy is gone from its first drawing)
const BOOMS = [16, 16, 16, 16], BOOM_FPS = 18; // drawings per blast
let lastBoom = -1;
function burstAt(x, y, delay = 0) {
  let v = Math.floor(Math.random() * BOOMS.length); if (v === lastBoom) v = (v + 1 + Math.floor(Math.random() * (BOOMS.length - 1))) % BOOMS.length; lastBoom = v;
  const n = BOOMS[v], b = document.createElement("i"); b.className = "burst b" + (v + 1); b.style.left = x + "px"; b.style.top = y + "px"; b.style.opacity = 0;
  b.style.backgroundSize = n * 100 + "% 100%"; fxEl.appendChild(b);
  b.animate([{ opacity: 1, backgroundPosition: "0% 0" }, { opacity: 1, backgroundPosition: "100% 0" }], { duration: T(n / BOOM_FPS * 1000), delay: T(delay), easing: `steps(${n}, jump-none)`, fill: "both" }).finished.then(() => b.remove());
}
// the landings: every toy with a face (the four highs, the present, the key) plays its hand-drawn animation once as it
// lands (the present and the key with their sound); the letter blocks land still
// A PRESENT that lands turns purple (its filmed transformation: it jiggles and the purple flows up its wrapping) and
// stays purple while it is on the board, so the presents that count towards Wound Up are seen at a glance
function lightPresent(s) { s.el.classList.add("lit"); s.img.src = "assets/sym-present-lit.webp"; }
function symLand(s, at) {
  const fresh = s.id === "present" && !s.el.classList.contains("lit");
  if (s.id === "key" || fresh) sound.play(s.id === "key" ? "key_land" : "present_land", s.id === "key" ? .8 : .9, 1, at);
  if (fresh && RM) { setTimeout(() => s.el.isConnected && lightPresent(s), at); return; }
  if (RM || !ANIMS.includes(s.id)) return;
  setTimeout(() => {
    if (!s.el.isConnected) return; s.el.classList.remove("idling"); s.el.classList.add("landing");
    setTimeout(() => { s.el.classList.remove("landing"); if (fresh && s.el.isConnected && s.id === "present") lightPresent(s); }, 1560);
  }, at);
}

// ---------- the board's motion: everything eases and bounces ----------
const FALL = "cubic-bezier(.45, 0, .8, .55)";
function fall(s, yFrom, r, delay = 0, slow = 1) {
  const x = s.c * CS, to = r * CS, d = T(delay), dur = T((210 + Math.sqrt(Math.max(0, to - yFrom)) * 13) * slow);
  s.r = r; s.el.style.transform = `translate(${x}px, ${to}px)`;
  if (RM) return Promise.resolve();
  const a = s.el.animate([{ transform: `translate(${x}px, ${yFrom}px)` }, { transform: `translate(${x}px, ${to}px)` }], { duration: dur, delay: d, easing: FALL, fill: "backwards" });
  symLand(s, d + dur);
  return a.finished.catch(() => {});
}
// the old toys drop away, the new ones fall in column by column
async function newBoard(ids) {
  clearKeys(); frameBump(); presentsShown = 0;
  const old = grid.flat().filter(Boolean); grid = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  old.forEach(s => {
    if (RM) { s.el.remove(); return; }
    s.el.animate([{ transform: s.el.style.transform }, { transform: `translate(${s.c * CS}px, ${s.r * CS + 760}px)` }], { duration: T(320), delay: T(s.c * 26), easing: "cubic-bezier(.5,0,1,.6)", fill: "forwards" }).finished.then(() => s.el.remove());
  });
  await sleep(old.length ? 170 : 0);
  // THE EDGE (edge bait): once the presents that have landed are one short of Wound Up (2 of 3; in the free spins 2 of
  // the 3 for +5) and reels are still to come, the camera moves in on them, the room dims, each lights up with its frost
  // column and its toys drop in slow motion, one reel after the other, while the drums roll
  const need = 3, perCol = ids[0].map((_, c) => ids.reduce((n, row) => n + (row[c] === "present"), 0));
  let teaseAt = -1;
  for (let c = 0, got = 0; c < COLS - 1; c++) { got += perCol[c]; if (got >= need - 1 && got < need) { teaseAt = c; break; } if (got >= need) break; }
  if (RM) teaseAt = -1;
  const SLOW = 1250, SLOWMO = 1.9, startAt = c => c * 70 + (teaseAt >= 0 && c > teaseAt ? (c - teaseAt) * SLOW : 0);
  const done = [];
  for (let c = 0; c < COLS; c++) {
    const slow = teaseAt >= 0 && c > teaseAt ? SLOWMO : 1;
    for (let r = ROWS - 1; r >= 0; r--) {
      const s = makeSym(ids[r][c], r, c, -CS * (ROWS - r) - 60); grid[r][c] = s;
      done.push(fall(s, -CS * (ROWS - r) - 60, r, startAt(c) + (ROWS - 1 - r) * 22 * slow, slow));
    }
    setTimeout(() => sound.play("land", .35, .95 + c * .03), T(startAt(c) + 300));
  }
  if (teaseAt >= 0) tease(teaseAt, perCol, need, startAt);
  await Promise.all(done);
  drawPresents();
}
function tease(from, perCol, need, startAt) {
  const t = $("tease"), cols = [];
  let stopRoll = () => {}, got = perCol.slice(0, from + 1).reduce((a, b) => a + b, 0);
  const zoomOut = () => { game.classList.remove("teasing"); sound.duck(false); };
  setTimeout(() => {
    // the camera: zoom in on the middle of the reels still to come (the wrap's own portrait scale kept in the sum)
    const s = 1.1, k = game.classList.contains("port") ? 1.05 : 1, gx = 82, gy = 80;
    const px = gx + (from + 1 + COLS) / 2 * CS, py = gy + ROWS * CS / 2;
    game.style.setProperty("--tzs", s); game.style.setProperty("--tzx", (1 - s) * k * px + "px"); game.style.setProperty("--tzy", (1 - s) * k * py + "px");
    game.classList.add("teasing"); sound.duck(true);
    stopRoll = sound.loop("tease", .7); voice("jack", "jack_hmm", .6); bubble(fs.on ? "One more present!" : "One more!", 1600);
  }, T(startAt(from) + 380));
  // each reel still to come lights up with its frost column just before its toys start to drop
  for (let c = from + 1; c < COLS; c++) setTimeout(() => {
    const d = document.createElement("i"); d.className = "tcol"; d.style.left = c * CS + "px"; t.appendChild(d); cols[c] = d;
  }, T(Math.max(startAt(from) + 380, startAt(c) - 300)));
  for (let c = from + 1; c < COLS; c++) setTimeout(() => {
    cols[c]?.classList.add("done"); got += perCol[c];
    if (perCol[c] && got >= need) { stopRoll(); sound.play("scatter", 1); cols.forEach(d => d?.classList.add("done")); voice("nut", "nut_ho", .9); setTimeout(zoomOut, T(500)); }
    if (c === COLS - 1) {
      stopRoll(); setTimeout(() => { t.replaceChildren(); zoomOut(); }, T(450));
      if (got < need) { voice("nut", "nut_harrumph", .9); nutSay("Harrumph!"); }
    }
  }, T(startAt(c) + 950)); // a slow-motion reel's toys are down about this long after it starts
}
// a key springs up over its reel: one hand-drawn animation (a Gemini sheet of eight drawings: the key rising on a growing
// coiled spring, its gold base on the floor of the reel), played on twos from the drawing whose key is nearest the row it
// landed in, then held on the last drawing (the full column); the key symbol under it is hidden from the start
const WILD_FRAMES = 8, WILD_FROM = [5, 3, 1, 0, 0], WILD_FPS = 12; // first drawing for a key in row 0..4
function springCol(c, fromRow, animate = true) {
  if (keyCols.has(c)) return 0;
  const el = document.createElement("div"); el.className = "keycol"; el.style.left = c * CS + "px";
  el.innerHTML = `<i class="kc-anim"></i><b class="kc-wild"><span>${RGS.socialText("WILD")}</span></b>`;
  keysEl.appendChild(el); keyCols.set(c, el);
  const a = el.querySelector(".kc-anim"), from = WILD_FROM[fromRow] ?? 0, n = WILD_FRAMES - from, end = "100% 0";
  if (!animate || RM) { a.style.backgroundPosition = end; return 0; }
  const pos = f => (f / (WILD_FRAMES - 1) * 100) + "% 0";
  a.animate([{ backgroundPosition: pos(from) }, { backgroundPosition: end }], { duration: T(n / WILD_FPS * 1000), easing: `steps(${n}, jump-none)`, fill: "forwards" });
  return n / WILD_FPS * 1000;
}
function clearKeys() {
  keyCols.forEach(el => el.remove());
  keyCols.clear();
  grid.flat().forEach(s => s && s.el.classList.remove("wildcell"));
}
async function evExpand(ev) {
  const ids = idsOf(ev.board);
  sound.play("key", .7); bubble(pick(["Wind it up!", "Spring!", "Boing!"]), 1000);
  let longest = 0;
  for (const c of ev.reels) {
    let from = 0; for (let r = 0; r < ROWS; r++) if (grid[r][c]?.id === "key") { from = r; break; }
    longest = Math.max(longest, springCol(c, from));
    for (let r = 0; r < ROWS; r++) { const s = grid[r][c]; if (s && ids[r][c] !== s.id) setId(s, ids[r][c]); if (s && s.id === "key") s.el.classList.add("wildcell"); }
  }
  await sleep(Math.max(500, longest + 120));
}
// a win: the winners bounce on gold plates, their pays rise, the rest steps back
async function evWins(ev) {
  const b = bet(), cols = new Set();
  ev.wins.forEach(w => w.positions.forEach(p => { const s = cellOf(p); if (s) { s.el.classList.remove("idling"); s.el.classList.add("win"); if (s.id === "key") cols.add(p.reel); } }));
  cols.forEach(c => keyCols.get(c)?.classList.add("win"));
  symsEl.classList.add("showing");
  const placed = []; // the pays stand apart: one that would cover another moves down a little
  ev.wins.forEach((w, i) => {
    const toys = w.positions.filter(p => cellOf(p)?.id !== "key"), list = toys.length ? toys : w.positions, n = list.length;
    let [x, y] = list.reduce(([a, c], p) => { const [cx, cy] = center(p.row, p.reel); return [a + cx / n, c + cy / n]; }, [0, 0]);
    for (let k = 0; k < 6 && placed.some(([px, py]) => Math.abs(px - x) < 110 && Math.abs(py - y) < 56); k++) y = Math.min(CS * ROWS - 30, y + 60);
    placed.push([x, y]);
    setTimeout(() => floatText(money(w.win / 100 * b), x, y), T(i * 140));
  });
  sound.play("win", .85, 1 + Math.min(ev.wins.length, 4) * .04); lightsMode("chase", 1200);
  if (ev.totalWin / 100 >= 5 && Math.random() < .5) { voice("nut", "nut_chuckle", .8); nutSay(pick(["Splendid!", "Heh heh!", "Not bad!"])); }
  await sleep(1200); // the winners' celebrations play
}
// the tumble: the winners go poof, everything falls, new toys tumble in from the book's board
async function evTumble(ev) {
  const ids = idsOf(ev.board), gone = new Set(ev.exploding.map(p => p.row * COLS + p.reel));
  sound.play("poof", .9); lightsMode("chase", 1400);
  ev.exploding.forEach((p, i) => {
    const s = cellOf(p); if (!s) return; const [x, y] = center(p.row, p.reel);
    burstAt(x, y, i * 16); setTimeout(() => { s.el.style.visibility = "hidden"; }, T(i * 16) + 16); // the blast's first drawing covers it
  });
  // key columns whose keys went poof leave with them
  [...keyCols.keys()].forEach(c => { if (ev.exploding.some(p => p.reel === c && cellOf(p)?.id === "key")) { const el = keyCols.get(c); keyCols.delete(c); setTimeout(() => el.remove(), T(ev.exploding.length * 16 + 40)); } }); // its cells' blasts cover it
  await sleep(ev.exploding.length * 16 + 400); // the cells stay empty until their blasts are a fading ring
  symsEl.classList.remove("showing");
  grid.flat().forEach(s => s?.el.classList.remove("win"));
  sound.play("tumble", .55);
  const done = [];
  for (let c = 0; c < COLS; c++) {
    const keep = [];
    for (let r = 0; r < ROWS; r++) { const s = grid[r][c]; if (gone.has(r * COLS + c)) { s?.el.remove(); } else keep.push(s); }
    const n = ROWS - keep.length;
    keep.forEach((s, j) => { const r = n + j; grid[r][c] = s; if (s.r !== r) done.push(fall(s, s.r * CS, r, c * 30)); });
    for (let r = 0; r < n; r++) { const s = makeSym(ids[r][c], r, c, (r - n) * CS - 30); grid[r][c] = s; done.push(fall(s, (r - n) * CS - 30, r, c * 30 + (n - r) * 20)); }
    for (let r = 0; r < ROWS; r++) if (grid[r][c].id !== ids[r][c]) setId(grid[r][c], ids[r][c]);
  }
  await Promise.all(done);
  drawPresents();
}
// the crank turns a notch; the 4th pops the Jack
async function evCrank(ev) {
  sound.play("crank", .6, .95 + notchNow * .06);
  if (ev.why === "key") bubble("Wound up! +1", 800);
  if (ev.pop) {
    lamps(4); await sleep(160);
    fs.pops++;
    await jackPop(ev.pop);
    plaque(ev.jack, true); sound.play("jackwin", .7); lamps(0);
  } else {
    lamps(ev.notch); sound.play("notch", .5, 1 + ev.notch * .12); nerves(ev.notch);
    if (ev.notch === 3 && ev.why !== "key") { bubble(pick(["I can't hold it!", "Any second now!", "Gettin' itchy!"]), 900); voice("jack", "jack_hmm", .8); }
    await sleep(ev.why === "spin" ? 280 : 200);
  }
}
// the Jack's multiplier on the spin's whole win
// THE PUNCH: the spin's win stands in the middle of the board; the Jack's boxing glove shoots out of his box on its
// spring and knocks his multiplier into it; the win counts up to the new amount, the glove springs back
async function evJackWin(ev) {
  const b = bet(), hit = $("hit"), amt = $("hitAmt"), hx = $("hitX"), before = ev.winBefore / 100 * b, after = ev.winAfter / 100 * b;
  if (hit.parentElement !== game) game.appendChild(hit);
  amt.textContent = money(after); hx.textContent = "×" + ev.mult; hit.hidden = false; placeHit(hit); // measured at its widest
  amt.textContent = money(before); hx.textContent = ""; plaque(ev.mult, true);
  if (!RM) hit.animate([{ opacity: 0 }, { opacity: 1 }], { duration: T(200) });
  await sleep(420);
  voice("jack", "jack_laugh", .55);
  if (VIDEO && jackPunchV.readyState >= 2) await punchClip(hit); else await sleep(300); // on Apple devices (no filmed punch) the multiplier simply applies
  sound.play("jackwin", 1); lightsMode("flash");
  hx.textContent = "×" + ev.mult;

  const t0 = performance.now(), dur = T(700);
  await new Promise(res => { const tick = now => { const p = Math.min(1, (now - t0) / dur); amt.textContent = money(RGS.roundMoney(before + (after - before) * (1 - Math.pow(1 - p, 2.2)))); p < 1 ? requestAnimationFrame(tick) : res(); }; requestAnimationFrame(tick); });
  amt.textContent = money(after);
  $("win").textContent = money(ev$.total + after);
  if (ev.mult >= 10 || after >= 20 * b) { voice("nut", "nut_ho", .9, 300); nutCrack(); }
  await sleep(900);
  if (!RM) await hit.animate([{ opacity: 1 }, { opacity: 0 }], { duration: T(260) }).finished;
  hit.hidden = true;
}
// the filmed punch: its box laid exactly over the Jack's box (both measured in their clips: the box's left edge, width and
// foot), the win badge where the glove lands; resolves at the impact, the clip plays on (back into the box) by itself
// (Kling 3.0 Pro: box opens and he comes up in his gloves, the punch, back into the box; retimed from its own drawings)
// the clip is the part of the 1920 x 1080 film the action uses (x 160..1700, y 80..1000), coordinates in that film's pixels
const PUNCH = { boxL: .3417, boxR: .7783, boxB: .9437, vBoxL: 140, vBoxW: 256, vBoxB: 880, vW: 1540, vH: 920, hitX: 1476, hitY: 467, t0: 0, tHit: 2.29 };
function punchGeometry() {
  const [x0, y0] = gamePoint($("jack"), 0, 0), [x1, y1] = gamePoint($("jack"), 1, 1), w = x1 - x0, h = y1 - y0;
  const k = (PUNCH.boxR - PUNCH.boxL) * w / PUNCH.vBoxW, left = x0 + PUNCH.boxL * w - PUNCH.vBoxL * k, top = y0 + PUNCH.boxB * h - PUNCH.vBoxB * k;
  return { k, left, top, hx: left + PUNCH.hitX * k, hy: top + PUNCH.hitY * k };
}
function placeHit(hit) { // the badge stands where the glove will land: its left edge at the glove's front
  const g = punchGeometry(), w = hit.offsetWidth; // measured at its widest; never past the stage's right edge (the glove lands further in)
  hit.style.left = Math.min(g.hx + w / 2 - 40, game.offsetWidth - w / 2 - 16) + "px"; hit.style.top = g.hy + "px";
}
async function punchClip(hit) {
  await jackBack; await idleShut();
  const v = jackPunchV, g = punchGeometry();
  Object.assign(v.style, { left: g.left + "px", top: g.top + "px", width: PUNCH.vW * g.k + "px", height: PUNCH.vH * g.k + "px" });
  const rate = CLIP() * 1.15;
  v.currentTime = PUNCH.t0; v.playbackRate = rate; v.classList.add("on"); $("jack").style.visibility = "hidden"; v.play().catch(() => {});
  sound.play("pop", .45, 1.15, 42 / rate); // the lid; the glove's whack is the jackwin slam at the hit
  return new Promise(res => {
    let hitDone = false;
    const end = () => { v.classList.remove("on"); $("jack").style.visibility = ""; v.pause(); };
    const tick = () => { if (!hitDone && v.currentTime >= PUNCH.tHit) { hitDone = true; res(); } if (!v.ended && v.classList.contains("on")) requestAnimationFrame(tick); };
    v.onended = () => { if (!hitDone) { hitDone = true; res(); } end(); };
    setTimeout(() => { if (!hitDone) { hitDone = true; res(); } }, 3600); setTimeout(() => { if (v.classList.contains("on")) end(); }, 5200);
    requestAnimationFrame(tick);
  });
}
function punch(target) {
  const el = $("punch"), sp = $("pSpring"), gl = $("pGlove");
  const [ox, oy] = gamePoint($("jack"), .47, .72), [tx, ty] = gamePoint(target, 0, .5);
  const dx = tx - ox, dy = ty - oy, dist = Math.hypot(dx, dy) - 150, ang = Math.atan2(dy, dx);
  el.style.left = ox + "px"; el.style.top = oy + "px"; el.style.transform = `rotate(${ang}rad)`; el.hidden = false;
  sound.play("pop", .7, 1.3); sound.play("key", .5, 1.4);
  const out = [{ width: "0px" }, { width: "-30px", offset: .2 }, { width: dist + 40 + "px", offset: .62 }, { width: dist + "px" }];
  const glOut = [{ transform: "translateX(-60px) scale(.6)" }, { transform: "translateX(-90px) scale(.7)", offset: .2 }, { transform: `translateX(${dist + 40}px) scale(1.15)`, offset: .62 }, { transform: `translateX(${dist}px)` }];
  const o = { duration: T(420), easing: "cubic-bezier(.3,0,.4,1)", fill: "forwards" };
  return Promise.all([sp.animate(out.map(k => ({ ...k, width: k.width === "-30px" ? "0px" : k.width })), o).finished, gl.animate(glOut, o).finished]).then(() => {
    setTimeout(() => {
      const back = { duration: T(300), easing: "cubic-bezier(.6,0,.9,.5)", fill: "forwards" };
      sp.animate([{ width: dist + "px" }, { width: "0px" }], back); gl.animate([{ transform: `translateX(${dist}px)` }, { transform: "translateX(-60px) scale(.6)" }], back).finished.then(() => { el.hidden = true; });
    }, T(260));
  });
}
// ---------- the Christmas lights on the frame: a wire with flat bulbs; idle they twinkle, they chase on wins and
// during the tease, they all flash on the big moments ----------
const bulbs = [];
(() => {
  const svg = $("lights"), NSV = "http://www.w3.org/2000/svg", W = 909, H = 766;
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  const runs = [], add = (x, y, a) => runs[runs.length - 1].push([x, y, a]);
  runs.push([]); for (let i = 0; i < 12; i++) add(110 + i * 63, 30, i % 2 ? 12 : -12);
  runs.push([]); for (let i = 0; i < 9; i++) add(W - 30, 118 + i * 66, -90 + (i % 2 ? 12 : -12));
  runs.push([]); for (let i = 11; i >= 0; i--) add(110 + i * 63, H - 24, 180 + (i % 2 ? 12 : -12));
  runs.push([]); for (let i = 8; i >= 0; i--) add(30, 118 + i * 66, 90 + (i % 2 ? 12 : -12));
  let k = 0;
  runs.forEach(run => {
    let d = `M${run[0][0]} ${run[0][1]}`;
    for (let i = 1; i < run.length; i++) { const [x0, y0] = run[i - 1], [x1, y1] = run[i], top = Math.abs(y1 - y0) < 1; d += ` Q${(x0 + x1) / 2 + (top ? 0 : (x0 < W / 2 ? 10 : -10))} ${(y0 + y1) / 2 + (top ? 12 : 0)} ${x1} ${y1}`; }
    const w = document.createElementNS(NSV, "path"); w.setAttribute("d", d); w.setAttribute("class", "wire"); svg.appendChild(w);
    run.forEach(([x, y, a]) => {
      const g = document.createElementNS(NSV, "g"); g.setAttribute("class", `bulb c${k % 4}`); g.setAttribute("transform", `translate(${x} ${y}) rotate(${a})`);
      g.innerHTML = `<rect x="-6" y="-2" width="12" height="9" rx="2"/><ellipse cx="0" cy="17" rx="9" ry="12"/><ellipse class="hl" cx="-3" cy="12" rx="2.5" ry="4"/>`;
      svg.appendChild(g); bulbs.push(g); k++;
    });
  });
})();
let lightsT = 0, lightsTick = 0, lightsBack = 0;
function lightsMode(mode, ms = 0) {
  return; // the bulbs are painted on the hand-drawn frame now: no code-driven twinkling
  clearInterval(lightsT); clearTimeout(lightsBack);
  if (RM) { bulbs.forEach((b, i) => b.classList.toggle("on", i % 2 === 0)); return; }
  if (mode === "chase") lightsT = setInterval(() => { lightsTick++; bulbs.forEach((b, i) => b.classList.toggle("on", (i + lightsTick) % 4 < 2)); }, 90);
  else if (mode === "flash") { lightsT = setInterval(() => { lightsTick++; bulbs.forEach(b => b.classList.toggle("on", lightsTick % 2 === 0)); }, 140); ms = ms || 1600; }
  else lightsT = setInterval(() => { bulbs.forEach(b => { if (Math.random() < .18) b.classList.toggle("on"); }); }, 420);
  if (ms) lightsBack = setTimeout(() => lightsMode("idle"), ms);
}

// the Nutcracker's speech bubble
const nutBubble = (() => { const b = document.createElement("div"); b.className = "bubble nutb"; b.setAttribute("aria-hidden", "true"); game.appendChild(b); return b; })();
let nutBT = 0;
function nutSay(text, ms = 1300) { nutBubble.textContent = RGS.socialText(text); nutBubble.classList.add("on"); clearTimeout(nutBT); nutBT = setTimeout(() => nutBubble.classList.remove("on"), T(ms)); }

// ---------- Screens ----------
function fsBanner(title, sub, hold = 2000) {
  const b = $("fsBanner");
  $("fbTitle").textContent = RGS.socialText(title); $("fbSub").textContent = RGS.socialText(sub);
  b.hidden = false; b.classList.remove("out", "in"); void b.offsetWidth; b.classList.add("in");
  return new Promise(res => setTimeout(() => { b.classList.add("out"); setTimeout(() => { b.hidden = true; res(); }, T(400)); }, T(hold)));
}
// win screens: the tier's title on a cream banner (Big 15x, Mega 40x, Epic 100x, Legendary 400x, Max), the amount
// counting up, toys bursting out; a click jumps to the end, a second one (or 3 s) closes
const TIERS = [{ x: 15, name: "Big Win", cls: "big" }, { x: 40, name: "Mega Win", cls: "mega" }, { x: 100, name: "Epic Win", cls: "epic" }, { x: 400, name: "Legendary Win", cls: "legendary" }];
let bwHold = false, fsIntroGo = null;
// big text that must stay inside its painted panel: from its CSS size down until it fits
function fitText(el) {
  el.style.fontSize = ""; const cs = getComputedStyle(el); let s = parseFloat(cs.fontSize);
  const room = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), r = document.createRange();
  const k = el.getBoundingClientRect().width / el.offsetWidth || 1; // the stage is scaled: the text's own width in layout px
  const wide = () => { r.selectNodeContents(el); return r.getBoundingClientRect().width / k; };
  while (wide() > room && s > 30) { s *= .94; el.style.fontSize = s + "px"; }
}
function winScreen(amount, title, sub = "", maxed = false, hold = false) {
  return new Promise(res => {
    const el = $("bigwin"), tEl = $("bwTitle"), aEl = $("bwAmt"), fx = $("bwFx"), b = bet();
    let reached = TIERS.filter(t => amount >= t.x * b);
    if (maxed) reached = [...reached, { x: MAX_WIN, name: "Max Win", cls: "max" }];
    const steps = reached.length ? reached : [{ name: title || "Win", cls: "plain", x: 0 }];
    const ends = steps.map((t, i) => i + 1 < steps.length ? steps[i + 1].x * b : amount);
    let i = 0, from = 0, t0 = performance.now(), done = false, closing = false, coinT = 0, closeT = 0;
    const seg = T(RM ? 400 : maxed ? 1300 : 1700);
    $("bwSub").textContent = RGS.socialText(sub); el.hidden = false; el.classList.remove("out");
    aEl.innerHTML = bigMoney(amount); fitText(aEl); // sized once for the final amount, so the count-up never changes size
    sound.duck(true); sound.play("bigwin", .9); const stopCount = sound.loop("count", .3);
    const setTier = k => {
      const name = RGS.socialText(steps[k].name); tEl.setAttribute("aria-label", name); el.dataset.tier = steps[k].cls;
      $("bwWord").innerHTML = [...name.toUpperCase()].map((ch, n) => ch === " " ? '<i class="sp"></i>' : `<i style="--i:${n}">${ch.replace(/[<>&]/g, "")}</i>`).join("");
      fitText($("bwWord")); // a long name (Legendary Win, other languages) shrinks to its panel
      $("bwWord").classList.toggle("later", k > 0); // the first name waits for the sign to land, a tier-up comes at once
      aEl.classList.remove("pop"); void aEl.offsetWidth; aEl.classList.add("pop");
      tEl.classList.remove("slam"); void tEl.offsetWidth; tEl.classList.add("slam");
      el.classList.remove("jump"); void el.offsetWidth; el.classList.add("jump");
      lightsMode("flash", 2000);
      if (k) { sound.play("tierup", .9); voice("jack", pick(["jack_laugh", "jack_whee"]), .8); } else voice("nut", "nut_ho", .8, 300);
      if (steps[k].cls === "max") { const mx = $("bwMaxX"); mx.textContent = `${MAX_WIN.toLocaleString(RGS.lang)}× ${RGS.socialText("the bet")}`; mx.hidden = false; }
    };
    const burst = n => { // filmed blasts pop around the title (the tumble's four strips)
      for (let j = 0; j < n; j++) {
        const v = Math.floor(Math.random() * BOOMS.length), f = BOOMS[v], c = document.createElement("i");
        c.className = "bw-boom"; c.style.backgroundImage = `url(assets/boom${v + 1}.webp)`; c.style.backgroundSize = f * 100 + "% 100%";
        c.style.left = (Math.random() - .5) * 1300 + "px"; c.style.top = (Math.random() - .5) * 700 + "px"; c.style.opacity = 0; fx.appendChild(c);
        c.animate([{ opacity: 1, backgroundPosition: "0% 0" }, { opacity: 1, backgroundPosition: "100% 0" }], { duration: T(f / BOOM_FPS * 1000), delay: T(j * 90), easing: `steps(${f}, jump-none)`, fill: "both" }).finished.then(() => c.remove());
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
        el.hidden = true; aEl.classList.remove("final", "pop"); fx.replaceChildren(); el.onclick = null; $("bwMaxX").hidden = true;
        el.querySelector(".bw-skip").textContent = RGS.socialText("Tap to skip"); bwHold = false; res();
      }, 380);
    };
    el.onclick = () => { if (!done) { if (i < steps.length - 1) { i = steps.length - 1; setTier(i); } finish(); } else close(); };
    setTier(0);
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
// the free spins' intro: the name, the spins, what the start adds, three cards; a click (or Space) starts them
function fsIntro(n, extra) {
  const el = $("fsIntro");
  $("fsiSpins").textContent = n; $("fsiExtra").hidden = !extra; $("fsiExtra").textContent = RGS.socialText(extra || "");
  el.hidden = false; el.classList.remove("out");
  return new Promise(res => {
    let done = false;
    const go = () => {
      if (done) return; done = true; click(); el.onclick = null; fsIntroGo = null; clearTimeout(t);
      el.classList.add("out"); setTimeout(() => { el.hidden = true; res(); }, 420);
    };
    const t = (autoOn || RGS.replay) ? setTimeout(go, 4000) : 0;
    setTimeout(() => { el.onclick = go; fsIntroGo = go; }, 700);
  });
}
// the three free spins by their start: Midnight Wound Up (5+ presents), Super Wound Up (4, or bought), Wound Up (3)
const fsName = (kind, jev = {}) => jev.midnight ? "Midnight Wound Up" : kind === "superwound" || jev.jack >= 10 ? "Super Wound Up" : "Wound Up";
async function startFs(n, presents, kind, jev = {}) {
  const midnight = !!jev.midnight, name = fsName(kind, jev); fs.name = name;
  sound.play("fsstart", 1); sound.music("music-fs"); bubble(midnight ? "It's MIDNIGHT!" : "Wind me ALL the way up!", 2000); voice("jack", "jack_laugh", .9, 400);
  game.classList.add("fs-bg"); game.classList.toggle("midnight", midnight); // the room turns to midnight for the bonus
  if (VIDEO) $("bgFsV").play().catch(() => {});
  const crack = nutCrack();
  await sleep(1100);
  $("fsiTitle").textContent = RGS.socialText(name + "!");
  $("fsiCrank").textContent = RGS.socialText(midnight ? "Every free spin turns the crank twice by itself." : "Every free spin turns the crank once by itself.");
  const extra = midnight ? "The hidden bonus! The Jack starts at ×10, and the crank turns twice every spin"
    : jev.jack > 0 ? `The Jack starts at ×${jev.jack}` : kind === "superwound" ? "The Jack starts at ×10" : "";
  await fsIntro(n, extra);
  await crack;
  fs.on = true; fs.left = n; fs.total = 0; fs.pops = 0; hud();
}
async function endFs(maxed) {
  const total = fs.total, midnight = game.classList.contains("midnight"); fs.on = false; nerves(0); hud();
  game.classList.remove("fs-bg", "midnight"); if (VIDEO) setTimeout(() => $("bgFsV").pause(), 1300); // after the crossfade
  sound.play("fsend", .9); lightsMode("flash", 3000); voice("nut", "nut_ho", .9, 500);
  await winScreen(total, "Bonus Win", `${fs.name || "Wound Up"} · the Jack popped ${fs.pops} time${fs.pops === 1 ? "" : "s"}`, maxed, true);
  sound.music("music-base"); lamps(0); plaque(0); drawPresents();
  $("win").textContent = money(total); hud();
}

// ---------- the book: event by event (the RGS's, or the local stand-in's) ----------
const ev$ = { cur: 0, tot: 0, total: 0, before: 0, maxed: false, fs: false };
async function playEvents(events, mode = "BASE") {
  const b = bet(), kind = { WOUNDUP: "woundup", SUPERWOUND: "superwound", MYSTERY: "mystery" }[mode] || "natural";
  Object.assign(ev$, { cur: 0, tot: 0, total: 0, before: 0, maxed: false, fs: false });
  let final = 0;
  if (kind === "mystery") await fsBanner("Mystery Present", "3 presents start the free spins!", 1300);
  for (const ev of events) {
    switch (ev.type) {
      case "reveal":
        if (ev.gameType !== "freegame") { lamps(0); plaque(0); nerves(0); }
        sound.play("spin", .6);
        await newBoard(idsOf(ev.board));
        break;
      case "expand": await evExpand(ev); break;
      case "winInfo": await evWins(ev); break;
      case "updateTumbleWin": $("win").textContent = money(ev$.total + ev.amount / 100 * b); break;
      case "tumble": await evTumble(ev); break;
      case "crank": await evCrank(ev); break;
      case "jack": // the start of Wound Up: with a multiplier already, the Jack pops out holding it
        lamps(ev.notch); if (ev.jack > 0) { await jackPop(ev.jack); plaque(ev.jack, true); } else plaque(0); break;
      case "jackWin": await evJackWin(ev); break;
      case "freeSpinTrigger": {
        const n = grid.flat().filter(s => s?.id === "present");
        n.forEach(s => { lightPresent(s); s.el.classList.add("win"); setTimeout(() => s.el.classList.remove("win"), 1600); }); // they celebrate
        sound.play("scatter", 1); lightsMode("flash", 2600); voice("nut", "nut_ho", 1); nutSay("Ho ho!"); await sleep(900);
        ev$.fs = true; ev$.before = ev$.total; ev$.tot = ev.totalFs;
        await startFs(ev.totalFs, n.length, kind, events.find(e => e.type === "jack" && e.index > ev.index));
        break;
      }
      case "freeSpinRetrigger": {
        const add = ev.totalFs - ev$.tot; ev$.tot = ev.totalFs; fs.left = ev$.tot - ev$.cur; hud();
        const b2 = $("fsLeft"); b2.classList.remove("bump"); void b2.offsetWidth; b2.classList.add("bump"); sound.play("spinsplus", .9);
        await fsBanner(`+${add} free spins`, "More presents!");
        break;
      }
      case "updateFreeSpin": ev$.cur = ev.amount; ev$.tot = ev.total; fs.left = ev$.tot - ev$.cur; hud(); break;
      case "setTotalWin":
        ev$.total = ev.amount / 100 * b; $("win").textContent = money(ev$.total);
        if (fs.on) { fs.total = ev$.total - ev$.before; hud(); }
        break;
      case "wincap": ev$.maxed = true; say(`Max win ${money(MAX_WIN * b)}!`, true); nutCrack(); break;
      case "freeSpinEnd": fs.total = ev.amount / 100 * b; await endFs(ev$.maxed); break;
      case "finalWin": final = ev.amount / 100 * b; break;
    }
  }
  $("win").textContent = money(final);
  if (!ev$.fs && final >= TIERS[0].x * b) { nutCrack(); lightsMode("flash", 3000); voice("jack", "jack_laugh", .9); await winScreen(final, "", "", ev$.maxed); }
  else if (kind === "mystery" && !ev$.fs) { voice("nut", "nut_hmph", .8); nutSay(pick(["Empty box!", "Only tissue paper!", "Hmph. Empty!"])); }
  else if (!ev$.fs && !final && Math.random() < .18) { voice("nut", "nut_hmph", .8); nutSay(pick(["Hmph.", "Wind it again!", "Bah."])); }
  lastAct = performance.now();
}

// ---------- local stand-in book (no RGS): the same events from the same rules, random, not the real math ----------
const LOCAL = (() => {
  const W = { base: { L4: 21, L3: 20, L2: 19, L1: 18, H4: 15, H3: 14, H2: 13, H1: 12, S: 1.3, W: .75 }, boost: { S: 1.9 }, free: { S: 2.2, W: 1.4 } };
  const POPS = [[2, 40], [3, 28], [5, 18], [10, 10], [25, 4]];
  const weighted = list => { const t = list.reduce((a, x) => a + x[1], 0); let v = Math.random() * t; for (const [k, w] of list) { v -= w; if (v < 0) return k; } return list[0][0]; };
  const drawSym = (c, table) => weighted(Object.entries(table).filter(([k]) => k !== "W" || c === 2 || c === 3));
  function board(table, forceS) {
    const b = Array.from({ length: COLS }, (_, c) => { const col = []; for (let r = 0; r < ROWS; r++) { let s = drawSym(c, table); while ((s === "S" || s === "W") && col.some(x => x === "S" || x === "W")) s = drawSym(c, table); col.push(s); } return col; });
    if (forceS) { const reels = [0, 1, 2, 3, 4, 5].sort(() => Math.random() - .5).slice(0, forceS); b.forEach((col, c) => { for (let r = 0; r < ROWS; r++) if (col[r] === "S" && !reels.includes(c)) col[r] = "L4"; }); reels.forEach(c => { if (!b[c].includes("S")) b[c][Math.floor(Math.random() * ROWS)] = "S"; }); }
    if (forceWin) { forceWin = false; const sym = pick(["H1", "H2", "H3"]); let k = 0; for (let c = 0; c < COLS && k < 9; c++) for (let r = 0; r < 2 && k < 9; r++, k++) b[c][r] = sym; }
    return b;
  }
  const cl = b => b.map(col => col.map(name => ({ name })));
  function round(mode) {
    const ev = [], baseTable = { ...W.base, ...(mode === "BOOST" ? W.boost : {}) }, freeTable = { ...W.base, ...W.free };
    let notch = 0, jack = 0, total = 0, keys = new Set();
    const push = e => ev.push({ index: ev.length, ...e });
    function crank(why) { notch++; let pop = 0; if (notch >= 4) { pop = weighted(POPS); jack += pop; notch = 0; } push({ type: "crank", why, notch, pop, jack }); }
    function expand(b) { const reels = []; for (let c = 0; c < COLS; c++) if (!keys.has(c) && b[c].includes("W")) { b[c] = b[c].map(s => s === "S" ? "S" : "W"); keys.add(c); reels.push(c); } if (reels.length) push({ type: "expand", reels, board: cl(b) }); }
    function wins(b) {
      const where = {}, keyPos = [];
      b.forEach((col, c) => col.forEach((s, r) => { if (s === "W") keyPos.push({ reel: c, row: r }); else if (s !== "S") (where[s] ||= []).push({ reel: c, row: r }); }));
      const out = [];
      for (const [s, pos] of Object.entries(where)) { const n = pos.length + keyPos.length; if (n < 8) continue; const t = n >= 15 ? 3 : n >= 12 ? 2 : n >= 10 ? 1 : 0; out.push({ symbol: s, win: Math.round(PAYS[s][t] * 100), positions: pos.concat(keyPos) }); }
      return out;
    }
    function spin(b, gameType) {
      push({ type: "reveal", board: cl(b), gameType });
      expand(b); let spinWin = 0;
      for (let k = 0; k < 40; k++) {
        const w = wins(b); if (!w.length) break;
        const tw = w.reduce((a, x) => a + x.win, 0); spinWin += tw;
        push({ type: "winInfo", totalWin: tw, wins: w }); push({ type: "updateTumbleWin", amount: spinWin });
        const gone = new Set(), keyReels = new Set();
        w.forEach(x => x.positions.forEach(p => { gone.add(p.reel * 10 + p.row); if (b[p.reel][p.row] === "W") keyReels.add(p.reel); }));
        const exploding = [...gone].map(k => ({ reel: Math.floor(k / 10), row: k % 10 }));
        for (let c = 0; c < COLS; c++) { const keep = b[c].filter((_, r) => !gone.has(c * 10 + r)); const n = ROWS - keep.length; const nw = []; for (let i = 0; i < n; i++) { let s = drawSym(c, gameType === "freegame" ? freeTable : baseTable); while ((s === "S" || s === "W") && keep.concat(nw).some(x => x === "S" || x === "W")) s = "L3"; nw.push(s); } b[c] = nw.concat(keep); }
        keyReels.forEach(c => keys.delete(c));
        push({ type: "tumble", exploding, board: cl(b) });
        crank("tumble"); keyReels.forEach(() => { crank("key"); crank("key"); });
        expand(b);
      }
      if (spinWin > 0 && jack > 1) { const after = spinWin * jack; push({ type: "jackWin", winBefore: spinWin, mult: jack, winAfter: after }); spinWin = after; push({ type: "updateTumbleWin", amount: spinWin }); }
      total += spinWin;
      if (spinWin > 0) push({ type: "setWin", amount: spinWin });
      push({ type: "setTotalWin", amount: total });
      return b.flat().filter(s => s === "S").length;
    }
    const mystery = () => { const r = Math.random(); return r < .02 ? 5 : r < .105 ? 4 : r < .425 ? 3 : 0; }; // about the real odds
    const pres = spin(board(baseTable, { woundup: 3, superwound: 4, mystery: mystery() }[mode] ?? (forceKind ? 3 : 0)), "basegame");
    forceKind = null;
    if (pres >= 3) {
      const n = pres >= 5 ? 15 : 10, perSpin = pres >= 5 ? 2 : 1; let tot = n;
      push({ type: "freeSpinTrigger", totalFs: n, positions: [] });
      notch = 0; jack = pres >= 4 ? 10 : 0; push({ type: "jack", notch, jack, perSpin, midnight: pres >= 5 });
      const before = total;
      for (let i = 0; i < tot; i++) {
        push({ type: "updateFreeSpin", amount: i, total: tot }); keys = new Set(); for (let k = 0; k < perSpin; k++) crank("spin");
        if (spin(board(freeTable, 0), "freegame") >= 3) { tot += 5; push({ type: "freeSpinRetrigger", totalFs: tot, positions: [] }); }
      }
      push({ type: "freeSpinEnd", amount: total - before });
    }
    push({ type: "finalWin", amount: Math.min(total, MAX_WIN * 100) });
    return { state: ev, payout: total / 100 };
  }
  return { round };
})();

// ---------- A spin ----------
async function spin(fromAuto = false) {
  if (ONLINE) { if (busy || loading || RGS.replay || (autoOn && !fromAuto)) return; return playOnline(boostOn ? "BOOST" : "BASE"); }
  if (busy || fs.on || (autoOn && !fromAuto)) return;
  return playLocal(boostOn ? "BOOST" : "BASE");
}
async function playLocal(mode) {
  lastAct = performance.now();
  const cost = bet() * modeCost(mode);
  if (balance < cost) { say("Not enough balance", true); if (autoOn) stopAuto(); return; }
  busy = true; balance -= cost; hud(); $("win").textContent = money(0); sound.init();
  const r = LOCAL.round(mode);
  await playEvents(r.state, mode.toUpperCase());
  balance += r.payout * bet(); busy = false; hud();
}

// ---------- The bonus menu: three bonuses for a price and the Chance x3 switch; each one is confirmed with its cost ----------
const bonusDlg = $("bonusDlg");
function openBonus() {
  for (const b of bonusDlg.querySelectorAll("[data-buy]")) { const k = b.dataset.buy, short = balance < MODES[k].cost * bet(); b.disabled = short; b.textContent = RGS.socialText(short ? "Not enough balance" : "Get"); }
  BUYS.forEach(k => { $("cost-" + k).textContent = money(MODES[k].cost * bet()); });
  $("cost-boost").textContent = money(MODES.BOOST.cost * bet());
  $("boostToggle").setAttribute("aria-pressed", boostOn); $("boostToggle").textContent = RGS.socialText(boostOn ? "Turn off" : "Turn on");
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
  sound.play("buy", .9);
  if (ONLINE) return playOnline(kind.toUpperCase());
  return playLocal(kind);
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
function setBoost(on) { boostOn = on; hud(); $("boostToggle").setAttribute("aria-pressed", on); $("boostToggle").textContent = RGS.socialText(on ? "Turn off" : "Turn on"); say(on ? `Chance ×3 on: ${money(spinCost())} per spin` : "Chance ×3 off", true); }
$("boostToggle").addEventListener("click", async () => {
  click();
  if (busy || autoOn) return;
  if (boostOn) { setBoost(false); return; }
  if (!await ask("Chance ×3", `More presents land, so Wound Up starts about 3× as often. While it is on, every spin is ${MODES.BOOST.cost}× the bet:`, `${money(MODES.BOOST.cost * bet())} per spin`, "Turn on")) return;
  setBoost(true); closeBonus();
});

// ---------- Game info: rules, the pay table at the current bet, modes, controls ----------
function paytable() {
  $("paytable").replaceChildren(...Object.keys(PAYS).map(k => {
    const id = SYM[k], d = document.createElement("div"); d.className = "pt";
    const row = (lbl, t) => `<b>${lbl}</b> ${money(PAYS[k][t] * bet())}`;
    d.innerHTML = `<img src="${symUrl(id)}" alt=""><div><i class="pt-name">${RGS.socialText(NAMES[id])}</i>${row("15+", 3)}<br>${row("12", 2)}<br>${row("10", 1)}<br>${row("8", 0)}</div>`; return d;
  }));
  $("modesTable").tBodies[0].replaceChildren(...[MODES.BASE, MODES.BOOST, ...BUYS.map(k => MODES[k])].map(m => {
    const tr = document.createElement("tr");
    [m.name, `${m.cost}× ${RGS.socialText("the bet")}`, `${m.rtp.toLocaleString(RGS.lang, { minimumFractionDigits: 2 })} %`, `${m.maxWin.toLocaleString(RGS.lang)}×`].forEach(t => { tr.insertCell().textContent = t; });
    return tr;
  }));
  BUYS.forEach(k => { $("rc-" + k).textContent = MODES[k].cost; }); $("rc-boost").textContent = MODES.BOOST.cost;
}
$("infoBtn").addEventListener("click", () => { click(); closeMenu(); paytable(); $("info").hidden = false; });
$("infoClose").addEventListener("click", () => { click(); $("info").hidden = true; });
$("info").addEventListener("click", e => { if (e.target === $("info")) $("info").hidden = true; });

// ---------- The menu: game info, music and effects volume, sound on or off ----------
const menu = $("menu");
function closeMenu() { menu.hidden = true; $("menuBtn").setAttribute("aria-expanded", false); }
$("menuBtn").addEventListener("click", () => { click(); const open = menu.hidden; menu.hidden = !open; $("menuBtn").setAttribute("aria-expanded", open); });
document.addEventListener("pointerdown", e => { if (!menu.hidden && !menu.contains(e.target) && !$("menuBtn").contains(e.target)) closeMenu(); });
$("musicVol").value = Math.round(sound.mv * 100); $("sfxVol").value = Math.round(sound.sv * 100);
for (const [id, set] of [["musicVol", v => sound.setMusic(v)], ["sfxVol", v => sound.setSfx(v)]]) {
  const el = $(id), upd = () => { el.style.setProperty("--v", el.value + "%"); set(el.value / 100); };
  el.addEventListener("input", upd); el.addEventListener("change", click); upd();
}
const showMute = () => { $("muteBtn").setAttribute("aria-pressed", sound.muted); $("muteText").textContent = RGS.socialText(sound.muted ? "Sound off" : "Sound on"); };
$("muteBtn").addEventListener("click", () => { sound.init(); sound.toggle(); showMute(); }); showMute();

// ---------- Autoplay ----------
const autoBtn = $("autoBtn"), autoMenu = $("autoMenu");
function showAuto() { $("autoLeft").hidden = !autoOn; $("autoLeft").textContent = autoLeft === Infinity ? "∞" : autoLeft; autoBtn.setAttribute("aria-pressed", autoOn); }
function stopAuto(msg) { autoOn = false; autoLeft = 0; showAuto(); hud(); if (msg) say(msg, true); }
async function runAuto() {
  autoOn = true; autoLeft = autoChoice; showAuto(); hud();
  while (autoOn && autoLeft > 0) {
    if (balance < spinCost()) { stopAuto("Not enough balance"); break; }
    await spin(true);
    while (fs.on || busy) await new Promise(r => setTimeout(r, 300));
    if (autoLeft !== Infinity) autoLeft--; showAuto();
    if (autoLeft <= 0) { stopAuto("Autoplay ended"); break; }
    await sleep(300);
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
  sound.init(); sound.music("music-base"); sound.play("click", .5); warmClips();
  $("intro").classList.add("out"); setTimeout(() => { $("intro").hidden = true; }, 500);
}
$("intro").addEventListener("click", closeIntro);

// ---------- Controls ----------
$("spin").addEventListener("click", () => spin());
$("betMinus").addEventListener("click", () => { if (!busy && !autoOn && !fs.on && betIdx > 0) { betIdx--; hud(); click(); } });
$("betPlus").addEventListener("click", () => { if (!busy && !autoOn && !fs.on && betIdx < BETS.length - 1) { betIdx++; hud(); click(); } });
$("turbo").addEventListener("click", () => { turbo = !turbo; $("turbo").setAttribute("aria-pressed", turbo); click(); });
addEventListener("keydown", e => {
  if (e.repeat) return;
  if (!ONLINE && e.code === "KeyW" && !busy && !fs.on && !autoOn && !introOpen) { forceWin = true; spin(); return; }
  if (!ONLINE && e.code === "KeyB" && !busy && !fs.on && !autoOn && !introOpen) { forceKind = "natural"; balance += spinCost(); spin(); return; }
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

// ---------- Stake Engine rounds: with an rgs_url the game plays the RGS's books, event by event ----------
const ONLINE = !!new URLSearchParams(location.search).get("rgs_url");
let loading = ONLINE;
async function playOnline(mode) {
  const cost = bet() * modeCost(mode);
  if (balance < cost) { say("Not enough balance", true); if (autoOn) stopAuto(); return; }
  busy = true; hud(); $("win").textContent = money(0); sound.init();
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
    $("replayGo").textContent = T_(first ? "Start replay" : "Replay again");
    $("replayDlg").hidden = false; $("replayGo").focus();
    await new Promise(res => $("replayGo").addEventListener("click", res, { once: true }));
    $("replayDlg").hidden = true; sound.init(); busy = true; hud();
    await playEvents(round.state, mode);
    busy = false; hud(); say("Replay finished", true);
  }
}
async function boot() {
  if (!ONLINE) { LOADER.ready(); loading = false; return; }
  busy = true; hud();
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
    }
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

// idle moments: now and then, while nothing happens, the Jack rattles and hums in his box or the Nutcracker cracks a walnut
let lastAct = performance.now();
setInterval(() => {
  if (busy || fs.on || autoOn || introOpen || RM || performance.now() - lastAct < 9000) return;
  lastAct = performance.now();
  if (Math.random() < .55) { nerves(2); voice("jack", "jack_hmm", .5); bubble(pick(["Let me out!", "Psst!", "Crank me!"]), 1200); setTimeout(() => nerves(0), 1300); }
  else { nutCrack(); voice("nut", "nut_chuckle", .5, 1300); }
}, 3000);
// a first board, already standing (no presents, no keys)
{ const ids = ["teddy", "horse", "mouse", "train", "A", "K", "Q", "J"]; for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) grid[r][c] = makeSym(pick(ids), r, c); }
lamps(0); plaque(0); hud(); $("win").textContent = money(0); drawPresents();
LOADER.track(["assets/bg-land.webp", "assets/logo.webp", "assets/studio-m.webp", "assets/jack-rattle.webp", "assets/nut-idle.webp", "assets/jack-popped.webp",
  "assets/grid.webp", "assets/grid-over.webp", "assets/boom1.webp", "assets/boom2.webp", "assets/boom3.webp", "assets/boom4.webp", ...ANIMS.map(id => `assets/anim-${id}.webp`), ...HIGHS.map(id => `assets/idle-${id}.webp`), "assets/sym-present-lit.webp", "assets/anim-present-lit.webp", "assets/anim-present-land.webp", "assets/wild-col.webp", "assets/wild-tag.webp", "assets/win-frame.webp",
  ...Object.values(SYM).map(symUrl)]);
if (VIDEO) LOADER.trackMedia([jackIdle, nutIdle]);

LOADER.onGesture(() => sound.init());
boot();
