// Flower Dynasty: shows the rounds it is given (RGS, or demo.js while there is no maths) and never decides an outcome.
const $ = id => document.getElementById(id), T = s => RGS.socialText(s), game = $("game"), cells = $("cells"), floats = $("floats"), lianEl = $("lian");
const { REELS, ROWS, LINES, PAY, MODES, FREE, CAP } = FD;
const times = v => `${v.toLocaleString(RGS.lang, { maximumFractionDigits: 2 })}×`;
const IDS = ["crown", "fan", "crystal", "elixir", "moon", "A", "K", "Q", "J", "10"], LOTUS = s => `lotus${s}`;
const OFFERS = {
  BOOST: { name: "Lantern Luck", img: "bonus", text: "Bonus chance about four times as high, on every spin, until you turn it off." },
  BONUS: { name: "Lantern Festival", img: "lotus3", text: `${FREE} free spins. Every lotus stays until the end.` },
  SUPER: { name: "Lian's Festival", img: "../ui/lian-face", text: `${FREE} free spins with Lian on the middle reel from the start.` },
};
const TIERS = [[100, "Epic win"], [50, "Mega win"], [20, "Big win"]];
let balance = 0, BETS = [1], betIdx = 0, busy = true, loading = true, boost = false, turbo = false, autoLeft = 0, fast = false, introOpen = true;
let reels = [], lianMood = 0, inBonus = false;

// ---------- stage: 1920x1080, or 1080 wide and 1920 to 2400 high on phones ----------
function fit() {
  const port = innerHeight > innerWidth, w = port ? 1080 : 1920, h = port ? Math.round(Math.min(2400, Math.max(1920, 1080 * innerHeight / innerWidth))) : 1080;
  game.classList.toggle("port", port); game.style.height = h + "px"; game.style.setProperty("--dy", (port ? h - 1920 : 0) + "px");
  game.style.transform = `translate(-50%, -50%) scale(${Math.min(innerWidth / w, innerHeight / h)})`;
}
addEventListener("resize", fit); fit();

// ---------- sound: the music files run half a second past the loop, so the loop points never touch MP3 silence ----------
const sound = (() => {
  const LOOP = { "music-base": 53.33333, "music-bonus": 34.28571 }, SFX = ["click", "spin", "stop", "win", "winbig", "lotus", "bonus", "tease", "lian", "start", "count"];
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
  $("balance").textContent = RGS.formatBalance(balance); $("bet").textContent = money(bet() * (boost ? MODES.BOOST.cost : 1)); $("betLabel").textContent = T(boost ? "Bet ×3" : "Bet");
  $("betMinus").disabled = busy || betIdx === 0; $("betPlus").disabled = busy || betIdx === BETS.length - 1; $("bonusBtn").disabled = busy; $("bonusBtn").textContent = boost ? "Luck on" : "Bonus";
  $("bonusBtn").classList.toggle("on", boost); $("autoLeft").textContent = autoLeft || ""; game.classList.toggle("auto", autoLeft > 0); game.classList.toggle("busy", busy);
}
// Lian as a living picture (puppet.js); without WebGL, or when the player wants less motion, the still picture stays
let lian = null; const SMALL = [158, -22, 295, 628.6];  // the part of her shown on her wild reel (1.6 reels wide)
const turned = (n, path, off = 0) => Array.from({ length: n }, (_, i) => `<path d="${path}" transform="rotate(${i * 360 / n + off})"/>`).join("");
const ring = s => `<g class="turn"><g class="halo">${s}</g><g class="line">${s}</g></g>`;
const SEAL = `<svg viewBox="-100 -100 200 200"><defs><radialGradient id="sealGlow"><stop offset=".3" stop-color="#1d0636" stop-opacity=".94"/><stop offset=".82" stop-color="#5a1190" stop-opacity=".8"/><stop offset="1" stop-color="#e052ff" stop-opacity=".75"/></radialGradient></defs><circle r="98" fill="url(#sealGlow)"/>${ring(`<circle r="96"/><circle r="80"/>${turned(8, "M0 -80C24 -64 24 -48 0 -36C-24 -48 -24 -64 0 -80Z")}`)}${ring(`${turned(16, "M0 -84L3.4 -88L0 -92L-3.4 -88Z")}<circle r="38"/>${turned(8, "M0 -60C9 -52 9 -46 0 -38C-9 -46 -9 -52 0 -60Z", 22.5)}`)}</svg>`;  // a lotus seal, drawn in code
const lianReady = matchMedia("(prefers-reduced-motion: reduce)").matches ? Promise.resolve() : Puppet.load("assets/lian/").then(p => {
  const [w, h] = p.size, v = [-46, -70, w + 92, h + 100], c = document.createElement("canvas"); c.style.cssText = `left:${v[0] / w * 100}%;top:${v[1] / h * 100}%;width:${v[2] / w * 100}%;height:${v[3] / h * 100}%`;
  lianEl.append(c); p.show(c, v); p.mood(+lianEl.dataset.mood); lianEl.classList.add("live"); lian = p; p.onlost = () => { lian = null; lianEl.classList.remove("live"); c.remove(); };
}).catch(e => console.warn("Lian stays still:", e.message));
function mood(m, hop) { lianEl.dataset.mood = m; if (lian) { lian.mood(m); if (hop) { lian.hop(m > 1 ? 1.3 : .7); if (m < 3) lian.smile(m > 1 ? 2600 : 1500); } return; } if (hop) { lianEl.classList.remove("hop"); void lianEl.offsetWidth; lianEl.classList.add("hop"); } }
async function countTo(el, to, ms, from = 0) {
  const stop = ms > 500 ? sound.play("count", .25) : null, t0 = performance.now();
  if (!turbo && !fast) while (performance.now() - t0 < ms && !fast) { el.textContent = money(RGS.roundMoney(from + (to - from) * Math.min(1, (performance.now() - t0) / ms))); await new Promise(r => setTimeout(r, 33)); }
  stop?.(); el.textContent = money(to);
}

// ---------- reels ----------
const idOf = x => x.name === "W" ? LOTUS(x.stage) : x.name === "S" ? "bonus" : x.name;
function symEl(x) {
  const d = document.createElement("div"), id = idOf(x); d.className = "sym"; d.dataset.id = id;
  if (id !== "L") d.innerHTML = `<img src="assets/sym/${id}.webp" alt="" draggable="false">` + (x.m > 1 ? `<span class="tag">×${x.m}</span>` : ""); // under Lian the cell stays empty
  return d;
}
const filler = () => ({ name: IDS[Math.floor(Math.random() * IDS.length)] }); // decoration flying past, never a result
const holdEl = (c, r) => cells.querySelector(`.hold[data-k="${c},${r}"]`), ladyEl = c => cells.querySelector(`.ladyreel[data-c="${c}"]`);
function drawStart() {
  cells.innerHTML = ""; reels = Array.from({ length: REELS }, (_, c) => {
    const el = document.createElement("div"), strip = document.createElement("div"); el.className = "reel"; el.style.left = `calc(var(--cw) * ${c})`; strip.className = "strip";
    const show = [["crown", "A", "lotus", "Q"], ["K", "lotus", "fan", "10"], ["moon", "Q", "crystal", "lotus"], ["J", "lotus", "elixir", "A"], ["fan", "10", "lotus", "K"]][c];
    show.forEach((n, r) => strip.append(symEl(n === "lotus" ? (c > 0 && c < 4 ? { name: "W", stage: r === 1 ? 3 : 1, m: r === 1 ? 3 : 1 } : { name: "J" }) : { name: n }))); el.append(strip); cells.append(el); return { el, strip };
  });
}
function hold(c, r, stage, pop) {
  holdEl(c, r)?.remove(); const d = symEl({ name: "W", stage, m: FD.STAGE[stage] }); d.classList.add("hold"); d.dataset.k = `${c},${r}`; d.style.setProperty("--c", c); d.style.setProperty("--r", r);
  d.style.left = `calc(var(--cw) * ${c})`; d.style.top = `calc(var(--ch) * ${r})`; if (pop) d.classList.add("pop"); cells.append(d);
}
function lady(c, m) {
  let el = ladyEl(c);
  if (el) { const t = el.querySelector(".tag"), o = el.querySelector(".seal"); t.textContent = `×${m}`; t.classList.remove("pop"); o.classList.remove("flare"); void t.offsetWidth; t.classList.add("pop"); o.classList.add("flare"); return; }
  for (let r = 0; r < ROWS; r++) holdEl(c, r)?.remove();
  el = document.createElement("div"); el.className = "ladyreel in"; el.dataset.c = c; el.style.setProperty("--c", c); el.style.left = `calc(var(--cw) * ${c})`; const [x, y, w, h] = SMALL;
  el.innerHTML = `<i class="night"></i><i class="rim"></i><i class="her">${lian ? "<canvas></canvas>" : `<img src="assets/lian.webp" alt="" style="left:${-x / w * 100}%;top:${-y / h * 100}%;width:${58200 / w}%">`}</i><i class="seal">${SEAL}</i><img class="sign" src="assets/ui/wild-sign.webp" alt="${T("Wild")}"><span class="tag">×${m}</span>`;
  cells.append(el); const cv = el.querySelector("canvas"); if (cv) lian.show(cv, SMALL);
}
const clearHeld = () => cells.querySelectorAll(".hold, .ladyreel").forEach(e => e.remove());
async function spinTo(board, respin) {
  clearWins(); cells.querySelectorAll(".hold").forEach(e => e.classList.add("kept")); sound.play("spin", respin ? .5 : .8); let lanterns = 0, delay = 0;
  const quick = turbo || fast, h = cells.clientHeight / ROWS;
  await Promise.all(reels.map(async ({ el, strip }, c) => {
    const col = board[c], tease = !quick && !respin && lanterns >= 2; lanterns += col.some(x => x.name === "S");
    if (col[0].name === "L" && ladyEl(c)) { strip.replaceChildren(...col.map(symEl)); return; }
    if (tease) delay += 900;
    const n = (quick ? 4 : respin ? 6 : 10) + c * (quick ? 1 : 3) + (tease ? 14 : 0), ms = (quick ? 260 : respin ? 520 : 760) + c * (quick ? 40 : 170) + delay;
    strip.replaceChildren(...col.map(symEl), ...Array.from({ length: n }, () => symEl(filler())), ...[...strip.children].slice(0, ROWS));
    const a = strip.animate([{ transform: `translateY(${-(n + ROWS) * h}px)` }, { transform: "translateY(0)" }], { duration: ms, easing: "cubic-bezier(.25,.6,.35,1.03)" }); a.id = "reel";
    let off; if (tease) setTimeout(() => { if (a.playState === "running") { el.classList.add("tease"); off = sound.play("tease", .6); } }, ms - 1150);
    await a.finished.catch(() => {}); el.classList.remove("tease"); off?.();
    while (strip.children.length > ROWS) strip.lastChild.remove();
    sound.play("stop", .55, 1 + c * .03); if (col.some(x => x.name === "S")) sound.play("bonus", .35, 1.2); if (col.some((x, r) => x.name === "W" && !holdEl(c, r))) sound.play("lotus", .3);
  }));
  board.forEach((col, c) => col.forEach((x, r) => { if (x.name === "W" && !holdEl(c, r)) hold(c, r, x.stage, false); })); cells.querySelectorAll(".kept").forEach(e => e.classList.remove("kept"));
}

// ---------- wins: line by line, with the sum written out ----------
function clearWins() { cells.classList.remove("wins"); cells.querySelectorAll(".hit").forEach(e => e.classList.remove("hit")); floats.innerHTML = ""; }
function mark(wins) {
  clearWins(); cells.classList.add("wins"); const w = cells.clientWidth / REELS, h = cells.clientHeight / ROWS;
  wins.forEach(x => x.positions.forEach(({ reel, row }) => { reels[reel].strip.children[row].classList.add("hit"); holdEl(reel, row)?.classList.add("hit"); ladyEl(reel)?.classList.add("hit"); }));
  floats.innerHTML = `<svg>${wins.map(x => `<path d="M${x.positions.map(p => `${(p.reel + .5) * w} ${(p.row + .5) * h}`).join("L")}"/>`).join("")}</svg>`;
}
async function showWins(ev, before) {
  const b = bet(), list = [...ev.wins].sort((x, y) => y.win - x.win), sum = ev.totalWin / 100;
  mood(sum >= 10 ? 2 : Math.max(1, +lianEl.dataset.mood), sum >= 2); sound.play(sum >= 5 ? "winbig" : "win", .8); mark(list); countTo($(inBonus ? "fsWin" : "win"), (before + sum) * b, Math.min(1200, 350 + sum * 40), before * b);
  await wait(list.length > 1 ? 450 : 0);
  for (const x of list.slice(0, inBonus ? 2 : 4)) {
    mark([x]); const d = document.createElement("div"); d.className = "maths";
    d.innerHTML = x.mult > 1 ? `${money(x.base / 100 * b)} <em>×${x.mult}</em> = ${money(x.win / 100 * b)}` : money(x.win / 100 * b); fitText(d, 325, 34); floats.append(d); await wait(x.mult > 1 ? 800 : 500);
  }
  clearWins();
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
async function banner(top, big, sub, ms, count) {
  const el = $("banner"), [a, b, c] = el.lastElementChild.children; $("fireworks").hidden = !count; fitText(b, 720, 130, count ? money(big) : T(big)); a.textContent = T(top); b.textContent = count ? money(0) : T(big); c.textContent = T(sub || ""); el.hidden = false; fast = false;
  if (count) await countTo(b, big, ms); await wait(count ? 1500 : ms); el.hidden = true;
}
function setBonus(on) { inBonus = on; document.body.classList.toggle("bonus", on); $("fs").hidden = !on; hud(); sound.music(on ? "music-bonus" : "music-base"); }

// ---------- one round, event by event ----------
async function playEvents(events) {
  let total = 0; clearHeld(); mood(0);
  for (const ev of events) switch (ev.type) {
    case "reveal": await spinTo(ev.board, ev.respin); await wait(120); break;
    case "winInfo": { const base = inBonus ? total - bonusFrom : total; await showWins(ev, base); break; }
    case "setTotalWin": total = ev.amount / 100; if (inBonus) $("win").textContent = money(total * bet()); break;
    case "bloom":
      for (const x of ev.changes) {
        if (x.lian) { const fresh = !ladyEl(x.reel); lady(x.reel, x.lian); if (fresh) { mood(3, true); sound.play("lian", .9); await wait(1000); } else sound.play("lotus", .5, 1.2); }
        else { hold(x.reel, x.row, x.stage, true); petals(x.reel, x.row); sound.play("lotus", .7, .9 + x.stage * .12); mood(Math.max(+lianEl.dataset.mood, x.stage - 1), x.stage === 3); await wait(220); }
      }
      await wait(250); break;
    case "scatter": cells.classList.add("wins"); ev.positions.forEach(p => reels[p.reel].strip.children[p.row].classList.add("hit")); sound.play("bonus", 1); mood(2, true); await wait(1400); clearWins(); break;
    case "fsTrigger": bonusFrom = total; clearHeld(); setBonus(true); $("fsLeft").textContent = ev.total; $("fsWin").textContent = money(0); sound.play("start", .9); await banner(ev.mode === "SUPER" ? OFFERS.SUPER.name : OFFERS.BONUS.name, `${ev.total} free spins`, "Every lotus stays until the end", 2300); break;
    case "updateFreeSpin": fast = false; $("fsLeft").textContent = ev.total - ev.amount; say(`Free spin ${ev.amount} of ${ev.total}`); break;
    case "fsEnd": sound.play("winbig"); await banner("The festival ends", ev.amount / 100 * bet(), `${times(ev.amount / 100)} your bet`, 1800, true); clearHeld(); setBonus(false); break;
    case "finalWin": {
      const x = ev.amount / 100, tier = TIERS.find(t => x >= t[0]), bonus = events.some(e => e.type === "fsTrigger");
      $("win").textContent = money(x * bet()); say(x ? "Win" : "Press Spin");
      if (x >= CAP) await banner("Maximum win", x * bet(), `${times(CAP)} your bet`, 3000, true);
      else if (tier && !bonus) { sound.play("winbig"); mood(2, true); await banner(tier[1], x * bet(), `${times(x)} your bet`, 1800, true); }
    }
  }
}
let bonusFrom = 0;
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
  if (introOpen || !$("dlg").hidden) return;
  if (autoLeft) { autoLeft = 0; hud(); return; }
  if (busy) return hurry();
  await play(boost ? "BOOST" : "BASE");
}
async function auto(n) { autoLeft = n; hud(); while (autoLeft > 0) { autoLeft--; hud(); if (!await play(boost ? "BOOST" : "BASE")) break; await new Promise(r => setTimeout(r, turbo ? 150 : 400)); } autoLeft = 0; hud(); }

// ---------- dialogs ----------
function dialog(html, on = {}) { $("dlgBody").innerHTML = html; $("dlg").hidden = false; sound.play("click", .5); for (const id in on) { const e = $(id); if (e) e.onclick = on[id]; } }
const close = () => { $("dlg").hidden = true; };
function openBonus() {
  dialog(`<h2>Bonus</h2><div class="offers">${Object.entries(OFFERS).map(([m, o]) => `<div class="offer"><img src="assets/sym/${o.img}.webp" alt=""><b>${o.name}</b><p>${T(o.text)}</p><strong>${money(bet() * MODES[m].cost)}</strong>
    <button class="btn" id="o${m}">${T(m === "BOOST" ? (boost ? "Turn off" : "Turn on") : "Buy")}</button></div>`).join("")}</div>`,
  { oBOOST: () => { if (boost) { boost = false; close(); hud(); } else ask("BOOST"); }, oBONUS: () => ask("BONUS"), oSUPER: () => ask("SUPER") });
}
function ask(m) {
  const cost = money(bet() * MODES[m].cost), o = OFFERS[m];
  dialog(`<h2>${o.name}</h2><p>${T(o.text)}</p><p>${T(m === "BOOST" ? `Each spin will cost ${cost} instead of ${money(bet())}.` : `This costs ${cost} once (${MODES[m].cost}× your bet).`)}</p><div class="row"><button class="btn" id="yes">${T(m === "BOOST" ? "Turn on" : `Buy for ${cost}`)}</button><button class="btn plain" id="no">Cancel</button></div>`,
    { yes: () => { close(); if (m === "BOOST") { boost = true; hud(); } else play(m); }, no: openBonus });
}
function openAuto() {
  if (autoLeft) { autoLeft = 0; hud(); return; } if (busy) return;
  dialog(`<h2>Autoplay</h2><p>${T(`Each spin costs ${money(bet() * (boost ? 3 : 1))}. Press Spin to stop at any time.`)}</p><div class="row">${[10, 25, 50, 100].map(n => `<button class="btn" id="a${n}">${n} spins</button>`).join("")}</div>`,
    Object.fromEntries([10, 25, 50, 100].map(n => ["a" + n, () => { close(); auto(n); }])));
}
function openMenu() {
  const s = sound.st;
  dialog(`<h2>Menu</h2><div class="row"><label>Music<input type="range" id="vm" min="0" max="100" value="${s.music}"></label><label>Effects<input type="range" id="vs" min="0" max="100" value="${s.sfx}"></label></div><div class="row"><button class="btn plain" id="mute">${s.muted ? "Sound on" : "Mute all"}</button><button class="btn" id="rules">Rules and ${T("paytable")}</button></div>`,
    { mute: e => { s.muted = !s.muted; sound.level(); e.target.textContent = s.muted ? "Sound on" : "Mute all"; hud(); }, rules: openRules });
  $("vm").oninput = e => { s.music = +e.target.value; sound.level(); }; $("vs").oninput = e => { s.sfx = +e.target.value; sound.level(); };
}
function openRules() {
  const b = bet(), img = n => `<img src="assets/sym/${n}.webp" alt="${n}">`;
  dialog(`<h2>Rules</h2>${RGS.demo ? "<p><b>Prototype.</b> Rounds are made up in the browser. The return (RTP) is not set yet.</p>" : ""}
    <p>${T(`5 reels, 4 rows, 10 lines. 3 or more of the same symbol on a line, from the left reel, pay. Wins on different lines are added. The most a round can pay is ${times(CAP)} the bet.`)}</p>
    <h3>${T("Paytable")}, at ${money(b)} a spin</h3><table><tr><th></th><th>3</th><th>4</th><th>5</th></tr>${IDS.map(id => `<tr><td>${img(id)}</td>${PAY[id].map(v => `<td>${money(v * b)}</td>`).join("")}</tr>`).join("")}</table>
    <h3>Lotus (wild)</h3><p>${img("lotus1")} ×1 ${img("lotus2")} ×2 ${img("lotus3")} ×3</p><p>${T("Lotuses land on reels 2, 3 and 4 and stand in for every symbol except the lantern. A line win is multiplied by its lotuses; several on one line are added together.")}</p>
    <p>After a win, every lotus in it opens one stage and stays, and the other places spin again. No new lotuses land on these respins. They end when a spin has no lotus win.</p>
    <h3>Lian</h3><p>When a lotus in full bloom is part of a win, Lian fills its reel as a wild with ×${FD.LIAN}. Outside the bonus one last spin follows. In the bonus she stays, and her multiplier grows by 1 with every win she joins.</p>
    <h3>${OFFERS.BONUS.name}</h3><p>${img("bonus")} 3 or more lanterns anywhere start ${FREE} free spins. Lotuses stay on their places until the end; there are no respins.</p>
    <h3>Ways to play</h3><p>${Object.entries(OFFERS).map(([m, o]) => `<b>${o.name}</b> (${MODES[m].cost}×): ${T(o.text)}`).join("<br>")}${T(`<br>${OFFERS.SUPER.name} starts Lian at ×${FD.LIAN - 2}.`)}</p>
    <h3>Lines</h3><div class="lines">${LINES.map((l, i) => `<div>${Array.from({ length: 20 }, (_, k) => `<i class="${l[k % 5] === Math.floor(k / 5) ? "x" : ""}"></i>`).join("")}<span>${i + 1}</span></div>`).join("")}</div>
    <h3>Controls</h3><p>Space or the round button spins; press again to speed up the round. Next to it: lightning for turbo, play sign for autoplay.</p>
    <p><small>${T("Malfunction voids all pays and plays. A consistent internet connection is required. In the event of a disconnection, reload the game to finish any uncompleted rounds. The expected return is calculated over many plays. The game display is not representative of any physical device and is for illustrative purposes only. Winnings are settled according to the amount received from the Remote Game Server and not from events within the web browser.")}</small></p>`);
}

// ---------- controls ----------
$("spin").onclick = spin; $("autoBtn").onclick = openAuto; $("menuBtn").onclick = openMenu; $("dlgClose").onclick = close; $("dlg").onclick = e => { if (e.target === $("dlg")) close(); };
$("bonusBtn").onclick = () => { if (!busy && !autoLeft) openBonus(); };
$("turbo").onclick = () => { turbo = !turbo; $("turbo").setAttribute("aria-pressed", turbo); sound.play("click", .5); };
$("betMinus").onclick = () => { if (!busy && betIdx > 0) betIdx--; sound.play("click", .5); hud(); }; $("betPlus").onclick = () => { if (!busy && betIdx < BETS.length - 1) betIdx++; sound.play("click", .5); hud(); };
cells.onclick = () => { if (busy) hurry(); };
$("banner").onclick = e => {  // the banner covers the bar: a tap where Spin or Auto is still stops autoplay
  const on = b => { const r = b.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; };
  if (autoLeft && (on($("spin")) || on($("autoBtn")))) { autoLeft = 0; hud(); }
  if (busy) hurry();
};
addEventListener("keydown", e => { if (e.key === "Escape") close(); if (e.code !== "Space" || e.repeat || !$("dlg").hidden) return; e.preventDefault(); introOpen ? closeIntro() : spin(); });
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
  loading = busy = false; $("win").textContent = money(0); hud(); say("Press Spin"); await introGone;
  if (s.round) { // an unfinished round (or the one to replay) plays first
    if (s.round.amount && !BETS.includes(s.round.amount)) BETS = [...BETS, s.round.amount].sort((a, b) => a - b); if (s.round.amount) betIdx = BETS.indexOf(s.round.amount);
    busy = true; hud(); await runRound(s.round); busy = false; hud();
  } else { await Promise.race([lianReady, new Promise(r => setTimeout(r, 2500))]); if (!busy && !ladyEl(2)) { lady(2, FD.LIAN); mood(2, true); sound.play("lian", .5); setTimeout(() => { if (!busy) mood(0); }, 2600); } }  // Lian opens the show on the middle reel until the first spin
}
if (RGS.social) { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); for (let n = w.nextNode(); n; n = w.nextNode()) n.nodeValue = T(n.nodeValue); }
LOADER.track(["bg", "bg-bonus", "frame", "lian", "lian/back", "lian/front", "lian/faces", "reels", ...[...IDS, "bonus", "lotus1", "lotus2", "lotus3"].map(n => "sym/" + n), ...["logo", "popup_frame", "display_wide", "display_compact", "reel-night", "reel-frame", "wild-sign", "lian-face"].map(n => "ui/" + n)].map(n => `assets/${n}.webp`));
LOADER.onGesture(() => sound.init());
boot();
