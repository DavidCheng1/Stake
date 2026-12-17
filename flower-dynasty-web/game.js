// Flower Dynasty: shows the rounds it is given (RGS, or demo.js while there is no maths) and never decides an outcome.
const $ = id => document.getElementById(id), T = s => RGS.socialText(s), game = $("game"), cells = $("cells"), floats = $("floats"), lianEl = $("lian");
const { REELS, ROWS, LINES, PAY, MODES, CAP, ZODIAC } = FD, FREE = Object.values(FD.FREE).join(", ").replace(/, (\d+)$/, " or $1"); // "8, 10 or 12"
const times = v => `${v.toLocaleString(RGS.lang, { maximumFractionDigits: 2 })}×`;
const IDS = ["crown", "fan", "crystal", "elixir", "moon", "A", "K", "Q", "J", "10"], LOTUS = s => `lotus${s}`;
const OFFERS = {
  BOOST: { name: "Lantern Luck", look: "amber", art: "lantern", text: "Bonus chance about four times as high, on every spin, until you turn it off." },
  BONUS: { name: "Lantern Festival", look: "rose", art: "full", text: `${FREE} free spins with the zodiac wheel. Every lotus stays.` },
  SUPER: { name: "Lian's Festival", look: "violet", art: "her", text: "Like Lantern Festival, with Lian on the middle reel from the start." },
};
let balance = 0, BETS = [1], betIdx = 0, busy = true, loading = true, boost = false, turbo = false, autoLeft = 0, fast = false, introOpen = true;
let reels = [], lianMood = 0, inBonus = false;

// ---------- the camera moves closer to a reel while everybody waits for it, and back again (camera(null)) ----------
const STILL = matchMedia("(prefers-reduced-motion: reduce)").matches;
function camera(c, ms = 500, k = 1.17) {
  const cam = $("cam"), on = c !== null && !STILL; cam.style.transition = `transform ${ms}ms cubic-bezier(.4, .05, .25, 1)`; document.body.classList.toggle("tension", on);
  if (!on) { cam.style.transform = ""; return; }
  const b = $("board"), s = parseFloat(getComputedStyle(b).scale) || 1, x = b.offsetLeft + s * (cells.offsetLeft + cells.clientWidth * (c + .5) / REELS), y = b.offsetTop + s * (cells.offsetTop + cells.clientHeight / 2);
  cam.style.transform = `translate(${x + (game.clientWidth / 2 - x) * .4 - k * x}px, ${y - k * y}px) scale(${k})`;
}

// ---------- stage: 1920x1080, or 1080 wide and 1920 to 2400 high on phones ----------
function fit() {
  const port = innerHeight > innerWidth, w = port ? 1080 : 1920, h = port ? Math.round(Math.min(2400, Math.max(1920, 1080 * innerHeight / innerWidth))) : 1080;
  game.classList.toggle("port", port); game.style.height = h + "px"; game.style.setProperty("--dy", (port ? h - 1920 : 0) + "px"); camera(null, 0);
  const k = Math.min(innerWidth / w, innerHeight / h); game.style.transform = `translate(-50%, -50%) scale(${k})`; WinShow.fit(port, h, k); Scenes.fit(port, h, k);
}
addEventListener("resize", fit); fit();

// ---------- sound: the music files run half a second past the loop, so the loop points never touch MP3 silence ----------
const sound = (() => {
  const LOOP = { "music-base": 53.33333, "music-bonus": 60.95238 }, SFX = ["click", "spin", "stop", "win", "winbig", "lotus", "bonus", "tease", "lian", "start", "count", "tier", "coin", "petal", "glass", "leaf", "plate", "gem", "gust"];
  const saved = (() => { try { return JSON.parse(localStorage.getItem("flowerDynasty.sound")) || {}; } catch { return {}; } })();
  const st = { muted: !!saved.muted, music: saved.music ?? 70, sfx: saved.sfx ?? 80 }, buf = {};
  let ctx, master, mBus, sBus, cur, want;
  const level = () => { if (!ctx) return; master.gain.value = st.muted ? 0 : 1; mBus.gain.setTargetAtTime(.55 * (st.music / 100) ** 2, ctx.currentTime, .05); sBus.gain.value = .9 * (st.sfx / 100) ** 2; };
  const load = (n, u) => fetch(u).then(r => r.arrayBuffer()).then(b => ctx.decodeAudioData(b)).then(d => { buf[n] = d; if (n === want && !cur) start(n); }).catch(() => {});
  function init() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
    ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createGain(); mBus = ctx.createGain(); sBus = ctx.createGain();
    master.connect(ctx.destination); mBus.connect(master); sBus.connect(master); level();
    SFX.forEach(n => load(n, `assets/sfx/${n}.mp3`)); Object.keys(LOOP).forEach(n => load(n, `assets/${n}.mp3`));
  }
  function start(n) {
    const s = ctx.createBufferSource(), g = ctx.createGain(), t = ctx.currentTime; s.buffer = buf[n]; s.loop = true; s.loopStart = .25; s.loopEnd = .25 + LOOP[n];
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 1); s.connect(g).connect(mBus); s.start(0, .25); cur = { s, g };
  }
  return {
    duck(on) { if (ctx) mBus.gain.setTargetAtTime(.55 * (st.music / 100) ** 2 * (on ? .35 : 1), ctx.currentTime, .25); }, // music steps back in big moments
    st, init, pause(p) { if (ctx) p ? ctx.suspend() : ctx.resume(); }, level() { level(); try { localStorage.setItem("flowerDynasty.sound", JSON.stringify(st)); } catch {} },
    play(n, vol = 1, rate = 1) { if (!ctx || !buf[n]) return () => {}; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf[n]; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g).connect(sBus); s.start(); return () => { g.gain.setTargetAtTime(0, ctx.currentTime, .04); s.stop(ctx.currentTime + .3); }; },
    music(n) { if (n === want) return; want = n; if (!ctx) return; if (cur) { const t = ctx.currentTime; cur.g.gain.cancelScheduledValues(t); cur.g.gain.setTargetAtTime(0, t, .3); cur.s.stop(t + 1.5); cur = null; } if (buf[n]) start(n); },
  };
})();
document.addEventListener("visibilitychange", () => { sound.pause(document.hidden); });

// ---------- helpers ----------
const bet = () => BETS[betIdx], money = v => RGS.formatMoney(v), say = t => { $("msg").textContent = T(t); };
let wake = []; // a tap during a round shortens what is on screen
const wait = ms => new Promise(r => { if (fast) ms = Math.min(ms, 60); const done = () => { clearTimeout(id); r(); }, id = setTimeout(done, turbo ? ms * .55 : ms); wake.push(done); });
const hurry = () => { fast = true; wake.splice(0).forEach(f => f()); cells.getAnimations({ subtree: true }).forEach(a => { if (a.id === "reel") a.finish(); }); };
function hud() {
  $("balance").textContent = RGS.formatBalance(balance); $("bet").textContent = money(bet() * (boost ? MODES.BOOST.cost : 1)); $("betLabel").textContent = T(boost ? "Bet ×3" : "Bet"); $("betStat").classList.toggle("boost", boost); $("betLine").style.setProperty("--p", BETS.length > 1 ? betIdx / (BETS.length - 1) : 0);
  $("betMinus").disabled = busy || betIdx === 0; $("betPlus").disabled = busy || betIdx === BETS.length - 1; $("bonusBtn").disabled = busy;
  $("bonusBtn").classList.toggle("on", boost); $("autoLeft").textContent = autoLeft === Infinity ? "∞" : autoLeft; $("autoLeft").hidden = !autoLeft; $("autoBtn").setAttribute("aria-pressed", autoLeft > 0); game.classList.toggle("busy", busy);
}
// Lian as a living picture (puppet.js); without WebGL, or when the player wants less motion, the still picture stays
let lian = null;
// the drawings for her wild reel (flower-dynasty/build_reel.py makes the folders); they take turns, one after the other
const LADIES = [2, 3, 1].map(n => ({ dir: `assets/reel/${n}/`, p: null })); let ladyTurn = 0;
const turned = (n, path, off = 0) => Array.from({ length: n }, (_, i) => `<path d="${path}" transform="rotate(${i * 360 / n + off})"/>`).join("");
const ring = s => `<g class="turn"><g class="halo">${s}</g><g class="line">${s}</g></g>`;
const SEAL = `<svg viewBox="-100 -100 200 200"><defs><radialGradient id="sealGlow"><stop offset=".3" stop-color="#1d0636" stop-opacity=".94"/><stop offset=".82" stop-color="#5a1190" stop-opacity=".8"/><stop offset="1" stop-color="#e052ff" stop-opacity=".75"/></radialGradient></defs><circle r="98" fill="url(#sealGlow)"/>${ring(`<circle r="96"/><circle r="80"/>${turned(8, "M0 -80C24 -64 24 -48 0 -36C-24 -48 -24 -64 0 -80Z")}`)}${ring(`${turned(16, "M0 -84L3.4 -88L0 -92L-3.4 -88Z")}<circle r="38"/>${turned(8, "M0 -60C9 -52 9 -46 0 -38C-9 -46 -9 -52 0 -60Z", 22.5)}`)}</svg>`;  // a lotus seal, drawn in code
const lianReady = matchMedia("(prefers-reduced-motion: reduce)").matches ? Promise.resolve() : Puppet.load("assets/lian/").then(p => {
  const [w, h] = p.size, v = [-46, -70, w + 92, h + 100], c = document.createElement("canvas"); c.style.cssText = `left:${v[0] / w * 100}%;top:${v[1] / h * 100}%;width:${v[2] / w * 100}%;height:${v[3] / h * 100}%`;
  lianEl.append(c); p.show(c, v); p.mood(+lianEl.dataset.mood); lianEl.classList.add("live"); lian = p; p.onlost = () => { lian = null; lianEl.classList.remove("live"); c.remove(); };
}).catch(e => console.warn("Lian stays still:", e.message));
const ladyReady = matchMedia("(prefers-reduced-motion: reduce)").matches ? Promise.resolve() : Promise.all(LADIES.map(l => Puppet.load(l.dir, { parts: ["front", "top"], cell: 12 }).then(p => { l.p = p; p.onlost = () => { l.p = null; }; }).catch(e => console.warn("Lian on the reel stays still:", e.message))));
const everyLian = f => [lian, ...LADIES.map(l => l.p)].forEach(p => p && f(p));
function mood(m, hop) { lianEl.dataset.mood = m; if (lian) { lian.mood(m); if (hop) { lian.hop(m > 1 ? 1.3 : .7); if (m < 3) lian.smile(m > 1 ? 2600 : 1500); } return; } if (hop) { lianEl.classList.remove("hop"); void lianEl.offsetWidth; lianEl.classList.add("hop"); } }
async function countTo(el, to, ms, from = 0) {
  const stop = ms > 500 ? sound.play("count", .25) : null, t0 = performance.now();
  if (!turbo && !fast) while (performance.now() - t0 < ms && !fast) { el.textContent = money(RGS.roundMoney(from + (to - from) * Math.min(1, (performance.now() - t0) / ms))); await new Promise(r => setTimeout(r, 33)); }
  stop?.(); el.textContent = money(to);
}

// the bonus begins with Lian: her hand sinks, flicks up, and her lotus flies off (scenes.js takes it from there). Gives its place on the screen, or nothing if she cannot move
async function toss() {
  if (!lian || turbo || STILL) return null; lian.smile(3200); lian.state.vs += 1.1; const p = await Promise.race([lian.toss(), new Promise(r => setTimeout(r, 1500))]); if (!p) return null;
  const b = lianEl.querySelector("canvas").getBoundingClientRect(), [w, h] = lian.size, [vx, vy, vw, vh] = [-46, -70, w + 92, h + 100], k = b.height / vh; sound.play("lotus", .8, 1.1);
  return { x: b.right - (p[0] - vx) * k, y: b.top + (p[1] - vy) * k, w: 118 * k, img: "assets/lian/flower-fly.webp" };  // she is shown mirrored
}

// ---------- the win screen (winshow.js): Lian on the side rests while it is open ----------
WinShow.use({ cap: CAP, sound, times, text: T, money: x => money(RGS.roundMoney(x * bet())), turbo: () => turbo, skipped: () => fast, unskip: () => { fast = false; }, wait: ms => wait(ms),
  begin: () => { fast = false; sound.duck(true); everyLian(p => p.pause(true)); }, end: () => { sound.duck(false); everyLian(p => p.pause(false)); } });
// the world around the reels (world.js): places are pixels of the background picture
const gust = ({ dir = 1, ms, cover, power }) => { // the wind also goes through Lian's hair and over the reels
  sound.play("gust", .9 * (power || 1)); everyLian(p => { p.state.gust = 5 * (power || 1); }); if (!STILL) reels.forEach(({ strip }, c) => [...strip.children].forEach((e, r) => e.firstChild?.animate([{ rotate: "0deg", translate: "0 0" }, { rotate: `${dir * 9}deg`, translate: `${dir * 10}px 0`, offset: .3 }, { rotate: `${dir * 5}deg`, translate: `${dir * 5}px 0`, offset: .6 }, { rotate: "0deg", translate: "0 0" }], { duration: (ms || 2300) * .6, delay: (ms || 2300) * (.14 + (dir > 0 ? c : 4 - c) * .05 + r * .01), easing: "ease-in-out" })));
  return World.gust({ dir, ms, cover, power });
};
World.use({ size: [1672, 941], petal: "assets/petal.webp", lantern: "assets/world/lantern1.webp", skyLantern: "assets/world/lantern-sky.webp",
  lanterns: [[90, 600, 34, 0], [215, 562, 24, 2], [420, 578, 26, 4], [330, 640, 42, 1], [130, 720, 62, 5], [480, 700, 54, 3], [1180, 566, 24, 2.4], [1400, 592, 30, .8], [1560, 640, 44, 3.6], [1440, 740, 64, 1.7], [700, 588, 28, 2.8], [950, 640, 42, .4], [706, 768, 60, 4.4], [1610, 800, 84, 2.2]],
  rising: [[60, 13, 13], [260, 10, 10], [400, 18, 17], [520, 11, 11], [1150, 12, 11], [1330, 20, 18], [1460, 11, 10], [1600, 15, 14], [700, 10, 10], [980, 14, 13]],
  night: { shore: 400, every: [3.5, 7], spots: [[190, 165, 95], [325, 178, 55, .8], [868, 270, 120], [670, 300, 45, .7], [1080, 300, 45, .7], [400, 285, 40, .7], [1555, 240, 50, .7], [160, 545, 70, .6], [325, 755, 120, .6], [1300, 675, 90, .6]],
    sky: { wide: [[1388, 100, 112], [1258, 150, 66], [1500, 70, 80], [540, 128, 66], [1330, 190, 60], [1180, 70, 50]], tall: [[700, 70, 52], [655, 105, 38], [780, 42, 36], [1015, 40, 36]] },
    lotus: [[325, 800, 1, 45], [1300, 690, .62, 30], [163, 562, .5, 20], [1478, 588, .42, 15], [293, 558, .32, 6]],
    water: [[470, 430], [1200, 430], [1330, 520], [1350, 590], [1470, 612], [1385, 690], [1378, 745], [1250, 770], [1100, 800], [1000, 870], [960, 941], [500, 941], [490, 880], [470, 836], [575, 812], [560, 775], [480, 775], [500, 740], [440, 722], [400, 690], [270, 690], [205, 640], [228, 580], [225, 520], [250, 470]],
    holes: [[295, 553, 35, 12], [1300, 665, 82, 40], [1010, 742, 108, 26], [1180, 702, 58, 18], [585, 765, 60, 18], [262, 628, 65, 13], [435, 638, 50, 11], [1170, 660, 45, 12]] },
  fest: { shore: 536, every: [2, 4.2], spots: [[135, 180, 110, .8], [300, 270, 80, .7], [1385, 330, 70, .7], [1545, 250, 120, .8], [1290, 60, 100, .6], [450, 140, 60, .7], [1480, 470, 110, .7], [840, 210, 250, .35]],
    sky: { wide: [[1165, 100, 66], [1392, 120, 108], [540, 190, 66], [1325, 220, 72], [1180, 60, 52], [1560, 80, 84]], tall: [[640, 70, 42], [1040, 62, 42], [1035, 330, 48], [640, 340, 48]] },
    lotus: [[330, 655, .5, 12], [130, 745, .7, 18], [480, 722, .6, 14], [1440, 768, .7, 18], [1560, 657, .5, 12], [706, 793, .66, 16], [950, 657, .5, 12]], water: [[0, 575], [130, 545], [1360, 545], [1672, 578], [1672, 941], [0, 941]], holes: [] } });
Scenes.use({ gust, sound, text: T, money, turbo: () => turbo, skipped: () => fast, unskip: () => { fast = false; }, wait: ms => wait(ms), count: (...a) => countTo(...a), fit: (...a) => fitText(...a), lian: () => lian }); lianReady.then(() => Scenes.live(Scenes.intro, lian));
Zodiac.use({ animals: ZODIAC, sound, text: T, wait: ms => wait(ms), quick: () => fast || turbo });

// ---------- reels ----------
const idOf = x => x.name === "W" ? LOTUS(x.stage) : x.name === "S" ? "bonus" : x.name;
function symEl(x) {
  const d = document.createElement("div"), id = idOf(x); d.className = "sym"; d.dataset.id = id;
  if (id !== "L") d.innerHTML = `<span class="art" style="--pic:url(assets/sym/${id}.webp)"><img src="assets/sym/${id}.webp" alt="" draggable="false" decoding="sync"></span>` + (x.m > 1 ? `<span class="tag">×${x.m}</span>` : ""); // under Lian the cell stays empty
  return d;
}
const holdEl = (c, r) => cells.querySelector(`.hold[data-k="${c},${r}"]`), ladyEl = c => cells.querySelector(`.ladyreel[data-c="${c}"]`);
function drawStart() {
  cells.innerHTML = ""; reels = Array.from({ length: REELS }, (_, c) => {
    const el = document.createElement("div"), strip = document.createElement("div"); el.className = "reel"; el.style.left = `calc(var(--cw) * ${c})`; strip.className = "strip";
    const show = [["crown", "A", "lotus", "Q"], ["K", "lotus", "fan", "10"], ["moon", "Q", "crystal", "lotus"], ["J", "lotus", "elixir", "A"], ["fan", "10", "lotus", "K"]][c];
    show.forEach((n, r) => strip.append(symEl(n === "lotus" ? (c > 0 && c < 4 ? { name: "W", stage: r === 1 ? 3 : 1, m: r === 1 ? 3 : 1 } : { name: "J" }) : { name: n }))); el.append(strip); cells.append(el); return { el, strip };
  });
}
function hold(c, r, stage, pop) {
  holdEl(c, r)?.remove(); const on = reels[c].strip.children[r], keep = !pop && on?.dataset.id === LOTUS(stage) && !on.classList.contains("under"), d = keep ? on : symEl({ name: "W", stage, m: FD.STAGE[stage] });  // a lotus that just landed is kept itself, so nothing blinks
  const below = symEl({ name: "W", stage, m: FD.STAGE[stage] }); below.classList.add("under"); on?.replaceWith(below); // the same picture waits unseen on the reel, for when the kept one goes
  d.classList.remove("land", "under"); d.classList.add("hold"); d.dataset.k = `${c},${r}`; d.style.setProperty("--c", c); d.style.setProperty("--r", r);
  d.style.left = `calc(var(--cw) * ${c})`; d.style.top = `calc(var(--ch) * ${r})`; if (pop) d.classList.add("pop"); cells.append(d);
}
function lady(c, m) {
  let el = ladyEl(c);
  if (el) { const t = el.querySelector(".tag"), o = el.querySelector(".seal"); t.textContent = `×${m}`; t.classList.remove("pop"); o.classList.remove("flare"); void t.offsetWidth; t.classList.add("pop"); o.classList.add("flare"); const p = el.her?.p; if (p) { p.smile(1500); p.state.gust = 1.2; } return; }
  for (let r = 0; r < ROWS; r++) { const e = holdEl(c, r); if (!e) continue; delete e.dataset.k; e.classList.add("gone"); setTimeout(() => e.remove(), STILL ? 0 : 420); }  // the lotuses stay until she has covered them
  el = document.createElement("div"); el.className = "ladyreel in"; el.dataset.c = c; el.style.setProperty("--c", c); el.style.left = `calc(var(--cw) * ${c})`; const her = el.her = LADIES[ladyTurn++ % LADIES.length];
  el.innerHTML = `<i class="night"></i><i class="rim"></i><i class="her">${her.p ? "<canvas></canvas>" : `<img src="${her.dir}still.webp" alt="">`}</i><i class="seal">${SEAL}</i><img class="sign" src="assets/ui/wild-sign.webp" alt="${T("Wild")}"><span class="tag">×${m}</span>`;
  cells.append(el); if (her.p?.over) { const [x, y, w, h] = her.p.over; el.querySelector(".her").style.setProperty("--over", `radial-gradient(${w}% ${h}% at ${x}% ${y}%, #000 86%, #0000)`); }
  if (her.p) { her.p.show(el.querySelector("canvas"), her.p.view); her.p.smile(1800); her.p.state.gust = 1.5; }
}
function clearHeld() {
  cells.querySelectorAll(".hold").forEach(e => e.remove()); cells.querySelectorAll(".under").forEach(e => e.classList.remove("under"));
  cells.querySelectorAll(".ladyreel[data-c]").forEach(e => { [...reels[e.dataset.c].strip.children].forEach(x => { if (x.dataset.id === "L") x.replaceWith(symEl(filler())); }); delete e.dataset.c; e.classList.remove("in"); if (turbo || STILL) return e.remove(); e.animate([{ opacity: 1 }, { transform: "translateY(5%)", opacity: 0 }], { duration: 300, easing: "ease-in", fill: "forwards" }).finished.then(() => e.remove(), () => e.remove()); });
}
const filler = () => ({ name: IDS[Math.floor(Math.random() * IDS.length)] }); // decoration flying past, never a result
async function spinTo(board, respin) { // the reels turn; only what is behind the window when they stop is the result
  clearWins(); cells.querySelectorAll(".hold").forEach(e => e.classList.add("kept")); sound.play("spin", respin ? .5 : .8); let lanterns = 0, delay = 0;
  const quick = turbo || fast, h = cells.clientHeight / ROWS; let before = 0, waiting = 0;
  await Promise.all(reels.map(async ({ el, strip }, c) => {
    const col = board[c], tease = !quick && !respin && lanterns === 2; lanterns += col.some(x => x.name === "S");
    const fresh = col.map((x, r) => { const e = symEl(x); if (holdEl(c, r)) e.classList.add("under"); return e; });
    if (col[0].name === "L" && ladyEl(c)) { strip.replaceChildren(...fresh); return; }
    if (tease) { delay += 1500; waiting++; }
    if (STILL) { strip.replaceChildren(...fresh); await strip.animate([{ opacity: 0 }, { opacity: 1 }], 200).finished.catch(() => {}); return; }
    const n = (quick ? 4 : respin ? 6 : 10) + c * (quick ? 1 : 3) + waiting * 16, ms = (quick ? 260 : respin ? 520 : 760) + c * (quick ? 40 : 170) + delay, from = before; before = ms;
    strip.replaceChildren(...fresh, ...Array.from({ length: n }, () => symEl(filler())), ...[...strip.children].slice(0, ROWS));
    const a = strip.animate([{ transform: `translateY(${-(n + ROWS) * h}px)` }, { transform: "translateY(0)" }], { duration: ms, easing: "cubic-bezier(.25,.6,.35,1.03)" }); a.id = "reel";
    let off; if (tease) setTimeout(() => { if (a.playState === "running") { cells.classList.add("wait"); el.classList.add("tease"); off = sound.play("tease", .6); sound.duck(true); camera(c, ms - from); } }, from);
    await a.finished.catch(() => {}); el.classList.remove("tease"); off?.();
    while (strip.children.length > ROWS) strip.lastChild.remove();
    sound.play("stop", .55, 1 + c * .03); col.forEach((x, r) => { if (holdEl(c, r) || (x.name !== "S" && x.name !== "W")) return; x.name === "S" ? sound.play("bonus", .35, 1.2) : sound.play("lotus", .3); if (!turbo) { fresh[r].classList.add("land"); alive(fresh[r]); } });
  }));
  // all reels stand still: new lotuses are kept, the camera goes back
  board.forEach((col, c) => col.forEach((x, r) => { if (x.name === "W" && !holdEl(c, r)) hold(c, r, x.stage, false); })); cells.querySelectorAll(".kept").forEach(e => e.classList.remove("kept"));
  if (waiting) { if (lanterns >= 3) await wait(450); cells.classList.remove("wait"); sound.duck(false); camera(null); await wait(250); }
}

// ---------- at rest the letters hop, one reel after the other from left to right; every special symbol lives in its own rhythm, so something is always going on ----------
const LETTERS = ["10", "J", "Q", "K", "A"], SPECIAL = { gap: [450, 1150], rest: [1300, 4300] }; let restUntil = 0, nextSpecial = 0;  // ms between two of them, and how long one rests afterwards
function hopLetters() {
  reels.forEach(({ strip }, c) => [...strip.children].forEach((e, r) => { if (!LETTERS.includes(e.dataset.id)) return; const s = (c + r) % 2 ? 1 : -1, o = { transformOrigin: "50% 90%" };
    e.firstChild.animate([{ translate: "0 0", rotate: "0deg", scale: "1", ...o }, { scale: "1.05 .94", offset: .16, ...o }, { translate: "0 -10px", rotate: `${-4 * s}deg`, scale: ".98 1.04", offset: .42, ...o }, { translate: "0 0", rotate: `${2.6 * s}deg`, scale: "1.04 .96", offset: .68, ...o }, { translate: "0 -2px", rotate: `${-1 * s}deg`, offset: .85, ...o }, { translate: "0 0", rotate: "0deg", scale: "1", ...o }], { duration: 640, delay: c * 130 + r * 30, easing: "ease-in-out" }); }));
}
if (!STILL) setInterval(() => { const t = performance.now(); if (busy || introOpen || document.hidden) restUntil = t + 2000; else if (t > restUntil) { restUntil = t + 5000 + Math.random() * 2000; hopLetters(); } }, 200);
function oneSpecial() { // the next symbol whose time has come moves and shines on its own; each kind at its own pace
  const t = performance.now(); if (busy || introOpen || document.hidden || cells.classList.contains("wins") || t < nextSpecial) return;
  const list = [...cells.querySelectorAll(".strip > .sym:not(.under), .hold:not(.gone)")].filter(e => SWAY[e.dataset.id] && e.firstChild), some = ([a, b]) => a + Math.random() * (b - a);
  for (const e of list) e.due ??= t + Math.random() * 2600; const e = list.filter(x => x.due <= t).sort((a, b) => a.due - b.due)[0]; if (!e) return;
  if (Sway.play(e, e.dataset.id, .75, 0, true)) nextSpecial = t + some(SPECIAL.gap); e.due = t + 2600 + some(SPECIAL.rest);
}
if (!STILL) setInterval(oneSpecial, 120);

// ---------- what happens inside a symbol on a win: light, bubbles and petals on top of the picture, placed in percent of it ----------
const glint = (x, y, n, s = 34) => `<i class="tw" style="left:${x}%;top:${y}%;width:${s}%;--n:${n}"></i>`, many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
const INSIDE = {
  crown: glint(17, 44, 0) + glint(50, 32, 1, 58) + glint(83, 44, 2) + glint(50, 13, 3) + glint(50, 67, 4, 28),              // its jewels light up one after another
  fan: "",
  crystal: `<i class="rise"></i>` + glint(50, 5, 3, 60) + glint(38, 30, 2, 24) + glint(62, 38, 1, 24),                   // light climbs to the tip
  elixir: `<i class="brew">${many(9, i => `<i style="left:${[22, 60, 40, 74, 32, 52, 66, 28, 46][i]}%;width:${[15, 11, 19, 12, 10, 15, 17, 12, 9][i]}%;--n:${i}"></i>`)}</i>`, // it bubbles
  moon: many(4, i => `<i class="round" style="--n:${i}"></i>`),                                                          // petals fly around it
  bonus: `<i class="flame"></i>` + many(4, i => `<i class="spark" style="left:${[40, 56, 48, 62][i]}%;--n:${i}"></i>`),        // the flame flares up
  lotus: `<i class="heart"></i>` + many(5, i => `<i class="spark" style="left:${[34, 50, 64, 42, 58][i]}%;--n:${i}"></i>`),     // golden pollen rises
};
function alive(e) { if (!STILL) Sway.play(e, e.dataset.id, 1, (+e.style.getPropertyValue("--i") || 0) * (turbo ? 45 : 95) + 60); const a = e.querySelector(".art"), x = INSIDE[e.dataset.id.replace(/^lotus\d/, "lotus")]; if (STILL || !a || !x) return; a.querySelectorAll("i").forEach(i => i.remove()); a.insertAdjacentHTML("beforeend", x); }


// ---------- special symbols move a little (sway.js): on a win, when a lantern or lotus lands, and together with the letters at rest ----------
const lotusSway = n => [`lotus${n}`, { fx: { col: [1, .5, .85], halo: .55, light: [.51, .34, .26, .75], dots: [.51, .2, .24, .24, 2] }, body: [.51, .52, 3.2, .52, .16], hang: [[.12, .7, .12, .95, .07, 9], [.88, .7, .88, .95, .07, 9]] }];
const SWAY = {
  crown: { fx: { col: [1, .55, .12], halo: .5, light: [.5, .3, .2, .8], fire: [[.5, .07, .25], [.305, .2, .2], [.695, .2, .2], [.15, .27, .17], [.85, .27, .17]], dots: [.5, .02, .4, .2, 2] }, body: [.5, .62, 2.4], hang: [[.08, .56, .08, .88, .06, 10], [.92, .56, .92, .88, .06, 10], [.37, .6, .37, .88, .05, 9], [.63, .6, .63, .88, .05, 9], [.5, .5, .5, .71, .055, 7], [.23, .62, .22, .95, .1, 4], [.77, .62, .78, .95, .1, 4]] },
  fan: { fx: { col: [.55, 1, .86], halo: .3, light: [.53, .3, .2, .5], wind: [.565, .57, .5] }, fold: [.565, .57, -7, .15], hang: [[.57, .62, .52, .95, .44, 6], [.09, .42, .09, .72, .07, 10], [.92, .28, .92, .6, .07, 10]] },
  crystal: { fx: { col: [.3, .78, 1], halo: .95, rise: .8, light: [.5, .34, .2, .6], dots: [.5, .22, .3, .26, 2] }, body: [.5, .64, 3, .6, .25], hang: [[.5, .72, .5, .97, .08, 11], [.35, .71, .33, .83, .09, 5], [.65, .71, .67, .83, .09, 5]] },
  elixir: { fx: { col: [.5, 1, .35], halo: .6, light: [.505, .66, .24, .6], dots: [.505, .6, .18, .17, 1] }, body: [.505, .95, 2.4], hang: [[.505, .32, .505, .03, .2, 6], [.61, .31, .69, .5, .07, 12]] },
  moon: { fx: { col: [.82, .6, 1], halo: .8, round: [.56, .42, .5], light: [.33, .62, .17, .35] }, body: [.5, .55, 3.6], hang: [[.75, .14, .75, .4, .07, 12], [.33, .77, .33, .97, .05, 11], [.255, .75, .255, .87, .035, 9], [.405, .75, .405, .87, .035, 9]] },
  bonus: { fx: { col: [1, .62, .25], halo: .4, light: [.505, .45, .2, 1], dots: [.505, .3, .25, .24, 2] }, body: [.505, .6, 3.6, .6, .1], hang: [[.13, .7, .13, .96, .07, 9], [.88, .7, .88, .96, .07, 9]] },
  ...Object.fromEntries([1, 2, 3].map(lotusSway)) };
for (const n in SWAY) SWAY[n].pic = `assets/sym/${n}.webp`;
if (!STILL) Sway.use(SWAY);

// ---------- wins: line by line, with the sum written out ----------
function clearWins() { cells.classList.remove("wins"); cells.querySelectorAll(".hit").forEach(e => { e.classList.remove("hit"); e.querySelectorAll(".art > i").forEach(i => i.remove()); }); floats.innerHTML = ""; }
function mark(wins, fresh) { // lights up from left to right; the first time with a few petals
  clearWins(); void cells.offsetWidth; cells.classList.add("wins"); cells.style.setProperty("--beat", turbo ? "45ms" : "95ms"); const w = cells.clientWidth / REELS, h = cells.clientHeight / ROWS, seen = new Set();
  wins.forEach(x => x.positions.forEach(({ reel, row }) => {
    [reels[reel].strip.children[row], holdEl(reel, row), ladyEl(reel)].forEach(e => { if (e) { e.style.setProperty("--i", reel); e.classList.remove("land", "pop"); e.classList.add("hit"); if (e.dataset.id && !e.classList.contains("under")) alive(e); } });
    if (!fresh || turbo || STILL || seen.has(reel + "," + row)) return; seen.add(reel + "," + row);
    for (let i = 0; i < 2; i++) {
      const p = document.createElement("i"), s = i ? 1 : -1; p.className = "petal"; p.style.left = (reel + .5) * w - 23 + "px"; p.style.top = (row + .5) * h - 23 + "px"; p.style.opacity = 0; cells.parentNode.append(p); p.style.zIndex = 2; p.style.marginLeft = cells.offsetLeft + "px"; p.style.marginTop = cells.offsetTop + "px";
      p.animate([{ transform: "scale(.3)", opacity: 0 }, { opacity: 1, offset: .2 }, { transform: `translate(${s * (60 + Math.random() * 50)}px, ${-50 - Math.random() * 40}px) rotate(${s * 160}deg) scale(.75)`, opacity: 0 }], { duration: 780, delay: reel * 95 + 90, easing: "ease-out" }).finished.then(() => p.remove(), () => p.remove());
    }
  }));
}
async function showWins(ev, before) {
  const b = bet(), list = [...ev.wins].sort((x, y) => y.win - x.win), sum = ev.totalWin / 100;
  if (sum >= 10) World.fireworks(4); mood(sum >= 10 ? 2 : Math.max(1, +lianEl.dataset.mood), sum >= 2); sound.play(sum >= 5 ? "winbig" : "win", .8); const run = 420 + 95 * Math.max(...list.map(x => x.positions.length)); mark(list, true); countTo($(inBonus ? "fsWin" : "win"), (before + sum) * b, Math.min(1200, 350 + sum * 40), before * b);
  if (list.length > 1) await wait(run);
  for (const x of list.slice(0, inBonus ? 2 : 4)) {
    if (list.length > 1) mark([x]); const d = document.createElement("div"); d.className = "maths";
    const by = [x.mult, x.gate, x.animal].filter(m => m > 1).map(m => `<em>×${m}</em>`).join(" ");
    d.innerHTML = by ? `${money(x.base / 100 * b)} ${by} = ${money(x.win / 100 * b)}` : money(x.win / 100 * b); fitText(d, 325, 34); floats.append(d); if (x.animal) Zodiac.pulse($("zplate")); await wait(by ? run + 250 : run);
  }
  clearWins();
}
// a wave through the grid: every symbol is lifted a little, the nearer to the lotus the earlier
function ripple(c, r, lift = 11) {
  if (turbo || STILL) return; const w = cells.clientWidth / REELS, h = cells.clientHeight / ROWS, at = (e, x, y) => { const d = Math.hypot(x - c, y - r); if (d) e.animate([{ translate: "0 0", scale: 1 }, { translate: `0 ${-lift / (1 + d * .3)}px`, scale: 1.05 }, { translate: "0 3px", scale: .985 }, { translate: "0 0", scale: 1 }], { duration: 460, delay: d * 85, easing: "ease-in-out" }); };
  reels.forEach(({ strip }, x) => [...strip.children].forEach((e, y) => e.firstChild && at(e.firstChild, x, y)));
  cells.querySelectorAll(".hold[data-k]").forEach(e => { const [x, y] = e.dataset.k.split(",").map(Number); at(e.firstChild, x, y); });
  const i = document.createElement("i"); i.className = "wave"; i.style.left = (c + .5) * w + "px"; i.style.top = (r + .5) * h + "px"; cells.append(i); i.animate([{ transform: "scale(.4)", opacity: 1 }, { transform: "scale(7)", opacity: 0 }], { duration: 900, easing: "cubic-bezier(.2, .5, .5, 1)" }).finished.then(() => i.remove(), () => i.remove());
}
function petals(c, r) {
  const w = cells.clientWidth / REELS, h = cells.clientHeight / ROWS;
  const ring = document.createElement("i"); ring.className = "ring"; ring.style.left = (c + .5) * w - 150 + "px"; ring.style.top = (r + .5) * h - 144 + "px"; floats.append(ring);
  ring.animate([{ transform: "scale(.3)", opacity: 1 }, { transform: "scale(1.25) rotate(90deg)", opacity: 0 }], { duration: 800, easing: "ease-out" }).finished.then(() => ring.remove(), () => {});
  for (let i = 0; i < 9; i++) {
    const p = document.createElement("i"), a = i / 9 * 6.28, d = 110 + Math.random() * 90; p.className = "petal"; p.style.left = (c + .5) * w - 23 + "px"; p.style.top = (r + .5) * h - 23 + "px"; floats.append(p);
    p.animate([{ transform: "scale(.3)", opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d + 60}px) rotate(${Math.random() * 400}deg)`, opacity: 0 }], { duration: 900, easing: "ease-out" }).finished.then(() => p.remove(), () => {});
  }
}
// art plates have a fixed size, so long amounts get smaller letters
const fitText = (el, room, max, text = el.textContent) => { el.style.fontSize = Math.min(max, room / (text.length * .61)) + "px"; };
// so do the amounts in the dashboard, whenever they change
[["balance", 262, 38], ["win", 226, 44], ["bet", 196, 38]].forEach(([id, room, max]) => new MutationObserver(() => { const n = $(id).textContent.length * .62; $(id).style.fontSize = n * max > room ? room / n + "px" : ""; }).observe($(id), { childList: true, characterData: true, subtree: true }));
async function banner(top, big, sub, ms, count) {
  const el = $("banner"), [a, b, c] = el.lastElementChild.children; $("fireworks").hidden = !count; fitText(b, 720, 130, count ? money(big) : T(big)); a.textContent = T(top); b.textContent = count ? money(0) : T(big); c.textContent = T(sub || ""); el.hidden = false; fast = false;
  if (count) await countTo(b, big, ms); await wait(count ? 1500 : ms); el.hidden = true;
}
function setBonus(on) { inBonus = on; document.body.classList.toggle("bonus", on); game.classList.toggle("inbonus", on); gateTurn("moon"); $("fs").hidden = !on; if (!on) $("zplate").hidden = true; hud(); sound.music(on ? "music-bonus" : "music-base"); }

// ---------- the moon gate: stands still and shows the moon; a "gate" event turns it over once and says what it changes ----------
const GATE = { moon: ["Moon gate", ""], open: ["Every lotus opens one step", `<img src="assets/sym/lotus3.webp" alt="" draggable="false">`], lotus: ["One more lotus lands", `<img src="assets/sym/lotus1.webp" alt="" draggable="false">`], double: ["This win counts twice", "<b>×2</b>"], lian: ["Lian comes to a reel", `<img class="face" src="assets/ui/lian-face.webp" alt="" draggable="false">`] };
$("mgList").innerHTML = ["open", "lotus", "double", "lian"].map(k => `<i data-k="${k}">${GATE[k][1]}</i>`).join("");
let gateNow = "moon", gateAngle = 0;
const gateFace = () => { const d = $("mgDoor"); d.innerHTML = GATE[gateNow][1]; d.classList.toggle("full", gateNow !== "moon"); };
function gateTurn(k) { // shows k; with the next spin or respin it goes back to the moon, because a result counts for one spin only
  if (k === gateNow) return; gateNow = k; const on = k !== "moon", d = $("mgDoor"), half = (a, b, ms, easing) => d.animate([{ transform: `perspective(900px) rotateY(${a}deg)` }, { transform: `perspective(900px) rotateY(${b}deg)` }], { duration: ms, easing });
  $("mg").classList.toggle("on", on); $("mgName").textContent = T(GATE[k][0]); $("mgList").querySelectorAll("i").forEach(e => e.classList.toggle("on", e.dataset.k === k)); if (on) { $("mg").style.setProperty("--turn", (gateAngle += 90) + "deg"); sound.play("tier", .5, 1.12); }
  d.getAnimations().forEach(a => a.cancel()); if (STILL) return gateFace(); half(0, 90, 150, "ease-in").finished.then(() => { gateFace(); half(-90, 0, 380, "cubic-bezier(.2, 1.4, .4, 1)"); }, () => {});
}
// something flies from the gate to a place on the reels (column and row may lie between two cells)
function fly(c, r, delay = 0, html) {
  if (turbo || fast || STILL) return; const b = $("board"), s = parseFloat(getComputedStyle(b).scale) || 1, m = $("mg"), e = document.createElement("i"), x0 = m.offsetLeft + m.clientWidth / 2, y0 = m.offsetTop + m.clientHeight / 2;
  const x = b.offsetLeft + s * (cells.offsetLeft + cells.clientWidth * (c + .5) / REELS), y = b.offsetTop + s * (cells.offsetTop + cells.clientHeight * (r + .5) / ROWS), up = Math.min(y0, y) - 130; e.className = html ? "fly two" : "fly"; e.innerHTML = html || ""; e.style.left = x0 + "px"; e.style.top = y0 + "px"; $("cam").append(e);
  return e.animate([{ transform: "scale(.4)", opacity: 0 }, { opacity: 1, offset: .12 }, { transform: `translate(${(x - x0) * .5}px, ${up - y0}px) rotate(${html ? 0 : 260}deg) scale(1.25)`, offset: .5, easing: "ease-in" }, { transform: `translate(${x - x0}px, ${y - y0}px) rotate(${html ? 0 : 540}deg) scale(.9)`, opacity: 1 }], { duration: 560, delay, fill: "both", easing: "ease-out" }).finished.then(() => e.remove(), () => e.remove());
}
async function gateGives({ result, changes }) {
  await wait(150); gateTurn(result); await wait(700);
  if (result === "double") { await Promise.race([fly(2, 3.9, 0, "×2"), wait(600)]); sound.play("bonus", .5, 1.3); }
  else { const to = changes.flatMap(x => x.lian ? [0, 1, 2, 3].map(r => [x.reel, r]) : [[x.reel, x.row]]); await Promise.race([Promise.all(to.flatMap(([c, r], i) => [fly(c, r, i * 60), fly(c, r, i * 60 + 70)])), wait(1300)]); await bloom(changes); }
}

// ---------- one round, event by event ----------
async function bloom(changes) { // lotuses open, or Lian takes a reel
  for (const x of changes) {
    if (x.lian) { const fresh = !ladyEl(x.reel); lady(x.reel, x.lian); if (fresh) { mood(3, true); sound.play("lian", .9); setTimeout(() => ripple(x.reel, 1.5, 16), 380); await wait(1000); } else sound.play("lotus", .5, 1.2); }
    else { hold(x.reel, x.row, x.stage, true); petals(x.reel, x.row); ripple(x.reel, x.row); sound.play("lotus", .7, .9 + x.stage * .12); mood(Math.max(+lianEl.dataset.mood, x.stage - 1), x.stage === 3); await wait(220); }
  }
  await wait(250);
}
async function playEvents(events) {
  let total = 0; clearHeld(); mood(0);
  for (const ev of events) switch (ev.type) {
    case "reveal": gateTurn("moon"); await spinTo(ev.board, ev.respin); await wait(120); break;
    case "gate": await gateGives(ev); break;
    case "winInfo": { const base = inBonus ? total - bonusFrom : total; await showWins(ev, base); break; }
    case "setTotalWin": total = ev.amount / 100; if (inBonus) $("win").textContent = money(total * bet()); break;
    case "bloom": await bloom(ev.changes); break;
    case "scatter": {
      cells.classList.add("wins"); lanternsAt = ev.positions.map(p => { const e = reels[p.reel].strip.children[p.row], b = e.getBoundingClientRect(); e.classList.remove("land"); e.style.setProperty("--i", p.reel); e.classList.add("hit"); alive(e); return [b.x + b.width / 2, b.y + b.height / 2]; });
      sound.play("bonus", 1); mood(2); lian?.smile(2600); if (!lian) mood(2, true); await wait(lian && !turbo ? 900 : 1500); break; }
    case "fsTrigger":
      bonusFrom = total; $("fsLeft").textContent = ev.total; $("fsWin").textContent = money(0);
      await Scenes.bonusStart({ from: lanternsAt, seed: await toss(), count: ev.total, word: T("free spins"), name: T(ev.mode === "SUPER" ? OFFERS.SUPER.name : OFFERS.BONUS.name), sub: T(`${ev.lanterns} lanterns. Every lotus stays until the end`), hint: T("Press anywhere to start"), hold: autoLeft ? 2600 : 9000, cover: () => { clearWins(); clearHeld(); setBonus(true); } }); lanternsAt = []; lian?.flower(true); break;
    case "zodiac": fast = false; await Zodiac.spin(ev.animal, $("zplate")); World.fireworks(ev.mult >= 5 ? 6 : 3); break;  // the animal multiplies every win of this bonus
    case "updateFreeSpin": fast = false; $("fsLeft").textContent = ev.total - ev.amount; say(`Free spin ${ev.amount} of ${ev.total}`); break;
    case "fsEnd": { // a large bonus climbs first (up to MAX at the cap), then Lian shows the total
      const capped = events.at(-1).amount / 100 >= CAP, x = capped ? CAP : ev.amount / 100, climbed = await WinShow.show(x, 900);
      await Scenes.total({ top: T("Total win"), amount: x * bet(), sub: T(`${times(x)} your bet`), ms: climbed || !x ? 0 : Math.min(2200, 900 + x * 60), hold: climbed ? 2000 : 2300, cover: () => {}, after: () => gust({ dir: -1, ms: 1700, power: .75, cover: () => setBonus(false) }) }); break; }
    case "finalWin": {
      const x = ev.amount / 100, name = WinShow.name(x), bonus = events.some(e => e.type === "fsTrigger");
      $("win").textContent = money(x * bet()); say(x ? "" : "Press Spin");
      if (name && !bonus) { mood(2, true); if (!await WinShow.show(x)) { sound.play("winbig"); await banner(name, x * bet(), `${times(x)} your bet`, 1800, true); } }  // the plate stands in if the art did not load
    }
  }
}
let bonusFrom = 0, lanternsAt = [];
async function runRound(round) { await playEvents(round.state); if (round.active) balance = (await RGS.endRound()).balance; hud(); }
async function play(mode) {
  if (busy || loading || RGS.replay) return false;
  if (balance < bet() * MODES[mode].cost) { say("Not enough balance for this bet"); autoLeft = 0; hud(); return false; }
  busy = true; fast = false; wake = []; $("win").textContent = money(0); hud(); say("Good luck!"); sound.init(); sound.music("music-base"); const t0 = performance.now(); let ok = true;
  try {
    const res = await RGS.play(bet(), mode); balance = res.balance; hud(); await runRound(res.round);
    const left = RGS.minimumRoundDuration - (performance.now() - t0); if (left > 0) await new Promise(r => setTimeout(r, left));
  } catch (e) { console.error(e); ok = false; autoLeft = 0; setBonus(false); say(RGS.errorText(e)); }
  busy = false; hud(); return ok;
}
async function spin() {
  if (introOpen || !$("dlg").hidden || Scenes.shopOpen()) return; pop();
  if (autoLeft) { autoLeft = 0; hud(); return; }
  if (busy) return hurry();
  await play(boost ? "BOOST" : "BASE");
}
async function auto(n) { autoLeft = n; hud(); while (autoLeft > 0) { autoLeft--; hud(); if (!await play(boost ? "BOOST" : "BASE")) break; await new Promise(r => setTimeout(r, turbo ? 150 : 400)); } autoLeft = 0; hud(); }

// ---------- dialogs ----------
function dialog(html, on = {}) { $("dlgBody").innerHTML = html; $("dlg").hidden = false; sound.play("click", .5); for (const id in on) { const e = $(id); if (e) e.onclick = on[id]; } }
const close = () => { $("dlg").hidden = true; };
const shopOffers = () => Object.entries(OFFERS).map(([m, o]) => ({ key: m, look: o.look, art: o.art, name: o.name, text: o.text, on: m === "BOOST" && boost, price: money(bet() * MODES[m].cost), button: m === "BOOST" ? (boost ? "Turn off" : "Turn on") : "Buy",
  pick: () => { sound.play("click", .5); if (m === "BOOST" && boost) { boost = false; Scenes.closeShop(); hud(); } else ask(m); } }));
function openBonus() {
  sound.play("click", .5); const step = n => betIdx + n >= 0 && betIdx + n < BETS.length ? () => { betIdx += n; hud(); openBonus(); } : undefined;
  Scenes.openShop({ offers: shopOffers(), bet: money(bet()), less: step(-1), more: step(1), top: `Win up to ${times(CAP)} your bet` });
}
function ask(m) {
  const cost = money(bet() * MODES[m].cost);
  Scenes.openShop({ offers: shopOffers(), bet: money(bet()), top: `Win up to ${times(CAP)} your bet`, back: openBonus, ask: { key: m, text: `${T(OFFERS[m].text)}<br><br>${T(m === "BOOST" ? `Each spin will cost ${cost} instead of ${money(bet())}.` : `This costs ${cost} once (${MODES[m].cost}× your bet).`)}`, yes: T(m === "BOOST" ? "Turn on" : `Buy for ${cost}`),
    go: () => { if (m === "BOOST") { boost = true; hud(); } else play(m); } } });
}
// the two small windows over the bar (dash.css): opening one closes the other, so does a tap anywhere else
const POPS = [["menu", "menuBtn"], ["autoMenu", "autoBtn"]];
function pop(id) { POPS.forEach(([p, b]) => { const on = p === id && $(p).hidden; $(p).hidden = !on; $(b).setAttribute("aria-expanded", on); }); if (id) sound.play("click", .5); }
let autoPick = 0;
function pickAuto(n) { autoPick = n; $("autoMenu").querySelectorAll("[data-n]").forEach(b => b.setAttribute("aria-pressed", +b.dataset.n === n)); $("amStart").disabled = !n; }
function openAuto() { if (autoLeft) { autoLeft = 0; hud(); return; } if (busy) return; pickAuto(0); $("autoCost").textContent = T(`Each spin costs ${money(bet() * (boost ? MODES.BOOST.cost : 1))}`); pop("autoMenu"); }
function showSound() { const s = sound.st; [["musicVol", s.music], ["sfxVol", s.sfx]].forEach(([id, v]) => { $(id).value = v; $(id).style.setProperty("--v", v + "%"); }); $("muteText").textContent = s.muted ? "Sound off" : "Sound on"; $("muteBtn").setAttribute("aria-pressed", s.muted); }
function openRules() {
  const b = bet(), img = n => `<img src="assets/sym/${n}.webp" alt="${n}">`;
  dialog(`<h2>Rules</h2>${RGS.demo ? "<p><b>Prototype.</b> Rounds are made up in the browser. The return (RTP) is not set yet.</p>" : ""}
    <p>${T(`5 reels, 4 rows, 10 lines. 3 or more of the same symbol on a line, from the left reel, pay. Wins on different lines are added. The most a round can pay is ${times(CAP)} the bet.`)}</p>
    <h3>${T("Paytable")}, at ${money(b)} a spin</h3><table><tr><th></th><th>3</th><th>4</th><th>5</th></tr>${IDS.map(id => `<tr><td>${img(id)}</td>${PAY[id].map(v => `<td>${money(v * b)}</td>`).join("")}</tr>`).join("")}</table>
    <h3>Lotus (wild)</h3><p>${img("lotus1")} ×1 ${img("lotus2")} ×2 ${img("lotus3")} ×3</p><p>${T("Lotuses land on reels 2, 3 and 4 and stand in for every symbol except the lantern. A line win is multiplied by its lotuses; several on one line are added together.")}</p>
    <p>After a win, every lotus in it opens one stage and stays, and the other places spin again. No new lotuses land on these respins. They end when a spin has no lotus win.</p>
    <h3>Lian</h3><p>When a lotus in full bloom is part of a win, Lian fills its reel as a wild with ×${FD.LIAN}. Outside the bonus one last spin follows. In the bonus she stays, and her multiplier grows by 1 with every win she joins.</p>
    <h3>${T("Moon gate")}</h3><p>${T("The gate on the left shows the moon. On some normal spins and free spins, never on respins, it turns over and changes the spin before wins are counted:")}<br>${["open", "lotus", "double", "lian"].map(k => `• ${T(GATE[k][0])}${{ open: ". Lotuses in full bloom stay as they are", lotus: " on a free place of reels 2, 3 or 4", double: ": every line win of this spin ×2", lian: ` as a wild with ×${FD.LIAN}` }[k]}.`).join("<br>")}</p>
    <h3>${OFFERS.BONUS.name}</h3><p>${img("bonus")} 3, 4 or 5 lanterns anywhere start ${FREE} free spins. A bought bonus begins with a spin that lands 3 to 5 lanterns. Lotuses stay on their places until the end; there are no respins.</p>
    <h3>Zodiac wheel</h3><p>${T("When the free spins begin, the wheel turns once. Its animal multiplies every win of that bonus:")}<br>${[2, 3, 5, 10].map(m => `×${m}: ${ZODIAC.filter(a => a[1] === m).map(a => a[0]).join(", ")}`).join("<br>")}<br>The fields are not equally likely: the higher the multiplier, the rarer the animal.</p>
    <h3>Ways to play</h3><p>${Object.entries(OFFERS).map(([m, o]) => `<b>${o.name}</b> (${MODES[m].cost}×): ${T(o.text)}`).join("<br>")}${T(`<br>${OFFERS.SUPER.name} starts Lian at ×${FD.LIAN - 3}.`)}</p>
    <h3>Lines</h3><div class="lines">${LINES.map((l, i) => `<div>${Array.from({ length: 20 }, (_, k) => `<i class="${l[k % 5] === Math.floor(k / 5) ? "x" : ""}"></i>`).join("")}<span>${i + 1}</span></div>`).join("")}</div>
    <h3>Controls</h3><p>Space or the round button spins; press again to speed up the round. Next to it: lightning for turbo, play sign for autoplay.</p>
    <p><small>${T("Malfunction voids all pays and plays. A consistent internet connection is required. In the event of a disconnection, reload the game to finish any uncompleted rounds. The expected return is calculated over many plays. The game display is not representative of any physical device and is for illustrative purposes only. Winnings are settled according to the amount received from the Remote Game Server and not from events within the web browser.")}</small></p>`);
}

// ---------- controls ----------
$("spin").onclick = spin; $("autoBtn").onclick = openAuto; $("menuBtn").onclick = () => pop("menu");
$("infoBtn").onclick = () => { pop(); openRules(); }; $("muteBtn").onclick = () => { sound.st.muted = !sound.st.muted; sound.level(); showSound(); }; showSound();
[["musicVol", "music"], ["sfxVol", "sfx"]].forEach(([id, k]) => { $(id).oninput = e => { sound.st[k] = +e.target.value; sound.level(); showSound(); }; });
$("autoMenu").querySelectorAll("[data-n]").forEach(b => { b.onclick = () => { pickAuto(+b.dataset.n); sound.play("click", .5); }; }); $("amClose").onclick = () => pop(); $("amStart").onclick = () => { pop(); auto(autoPick); };
addEventListener("pointerdown", e => { if (POPS.some(([p, b]) => !$(p).hidden && !$(p).contains(e.target) && !$(b).contains(e.target))) pop(); });
 $("dlgClose").onclick = close; $("dlg").onclick = e => { if (e.target === $("dlg")) close(); };
$("bonusBtn").onclick = () => { if (!busy && !autoLeft) openBonus(); };
$("turbo").onclick = () => { turbo = !turbo; $("turbo").setAttribute("aria-pressed", turbo); sound.play("click", .5); };
$("betMinus").onclick = () => { if (!busy && betIdx > 0) betIdx--; sound.play("click", .5); hud(); }; $("betPlus").onclick = () => { if (!busy && betIdx < BETS.length - 1) betIdx++; sound.play("click", .5); hud(); };
cells.onclick = () => { if (busy) hurry(); };
$("banner").onclick = WinShow.el.onclick = Scenes.el[0].onclick = Scenes.el[1].onclick = Zodiac.el.onclick = e => {  // they all cover the bar: a tap where Spin or Auto is still stops autoplay
  const on = b => { const r = b.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; };
  if (autoLeft && (on($("spin")) || on($("autoBtn")))) { autoLeft = 0; hud(); }
  if (busy) hurry();
};
addEventListener("keydown", e => { if (e.key === "Escape") { close(); pop(); Scenes.closeShop(); } if (e.code !== "Space" || e.repeat || !$("dlg").hidden || Scenes.shopOpen() || POPS.some(([p]) => !$(p).hidden)) return; e.preventDefault(); introOpen ? closeIntro() : spin(); });
let introDone; const introGone = new Promise(r => { introDone = r; });
function closeIntro() { if (!introOpen) return; introOpen = false; sound.init(); sound.music("music-base"); $("intro").style.opacity = 0; setTimeout(() => $("intro").remove(), 400); introDone(); }
$("intro").onclick = closeIntro;

// ---------- start ----------
async function boot() {
  RGS.demo = !RGS.replay && !new URLSearchParams(location.search).get("rgs_url"); if (RGS.demo) { DEMO.install(RGS); $("demoTag").hidden = false; }
  drawStart(); let s;
  try { s = await RGS.init(); } catch (e) { console.error(e); LOADER.ready(); say(RGS.errorText(e)); return; }
  LOADER.ready(); balance = s.balance; BETS = s.betLevels; betIdx = Math.max(0, BETS.indexOf(s.defaultBet)); const j = s.jurisdiction || {};
  if (j.disabledAutoplay) $("autoBtn").hidden = true; if (j.disabledTurbo) $("turbo").hidden = true; if (j.disabledBuyFeature) $("bonusBtn").hidden = true;
  setTimeout(WinShow.load, 1500); loading = busy = false; $("win").textContent = money(0); hud(); say("Press Spin"); await introGone;
  if (s.round) { // an unfinished round (or the one to replay) plays first
    if (s.round.amount && !BETS.includes(s.round.amount)) BETS = [...BETS, s.round.amount].sort((a, b) => a - b); if (s.round.amount) betIdx = BETS.indexOf(s.round.amount);
    busy = true; hud(); await runRound(s.round); busy = false; hud();
  } else { await Promise.race([Promise.all([lianReady, ladyReady]), new Promise(r => setTimeout(r, 2500))]); if (!busy && !ladyEl(2)) { lady(2, FD.LIAN); mood(2, true); sound.play("lian", .5); setTimeout(() => { if (!busy) mood(0); }, 2600); } }  // Lian opens the show on the middle reel until the first spin
}
if (RGS.social) { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); for (let n = w.nextNode(); n; n = w.nextNode()) n.nodeValue = T(n.nodeValue); }
LOADER.track(["bg", "bg-bonus", "world/platform", "world/platform-bonus", "world/lantern1", "frame", "lian", "lian/back", "lian/front", "lian/top", "lian/faces", "reels", ...[...IDS, "bonus", "lotus1", "lotus2", "lotus3"].map(n => "sym/" + n), ...["logo", "popup_frame", "display_wide", "display_compact", "reel-night", "reel-frame", "wild-sign", "lian-face"].map(n => "ui/" + n), ...[1, 2, 3].flatMap(n => ["front", "top", "faces"].map(p => `reel/${n}/${p}`)), "win/star", "win/coin", "win/rays", "scene/window", ...["petal", "leaf", "slim", "lotus", "gem", "disc"].map(n => "scene/w-" + n), "scene/wheel-out", "scene/wheel-in", "zodiac/wheel", "zodiac/hub", "zodiac/pin", "zodiac/animals", "world/lantern-sky", "scene/gate-ring", "scene/gate-moon", "scene/panel-tall", "scene/panel-wide", "petal"].map(n => `assets/${n}.webp`));
LOADER.onGesture(() => sound.init());
boot();
