/* The win screen: one screen that climbs through BIG, SUPER, MEGA and EPIC WIN while the amount counts up. Big and Super: a lotus
   opens over the darkened game. Mega and Epic: the lotus bursts and Lian dances across the whole screen, with old Chinese coins
   raining down. MAX only at the cap. A tap jumps to the final amount, a second tap closes.
   Its own part, so another game can use it with other art: pictures in assets/win (made by flower-dynasty/build_win.py), look in
   winshow.css. WinShow.use(...) gives it what it needs from the game; await WinShow.show(x) returns false if there is nothing to show. */
const WinShow = (() => {
  const STEPS = [ // from x times the bet; coins = per second while it counts
    { key: "big", x: 20, rgb: "255,120,190", lotus: [0, 3], coins: 5, size: .74 },
    { key: "super", x: 50, rgb: "200,120,255", lotus: [3, 5], coins: 11, size: .8 },
    { key: "mega", x: 150, rgb: "255,92,84", coins: 16, size: .86 },
    { key: "epic", x: 500, rgb: "255,180,70", coins: 34, size: .92 },
    { key: "max", x: Infinity, rgb: "255,226,130", coins: 44, size: .96 },
  ];
  const DIR = "assets/win/", RM = matchMedia("(prefers-reduced-motion: reduce)").matches, rand = (a, b) => a + Math.random() * (b - a), ease = k => 1 - (1 - k) ** 3;
  const el = document.createElement("div"); el.className = "ws"; el.id = "ws"; el.hidden = true;
  el.innerHTML = `<div class="ws-dim"></div><div class="ws-scene"><i></i><i class="warm"></i></div><canvas></canvas><div class="ws-stage"><div class="ws-lian"></div></div><canvas></canvas><i class="ws-flash"></i><div class="ws-stage"><div class="ws-title"></div><div class="ws-sum"><b></b><small></small></div></div>`;
  document.body.append(el);
  const [cv1, cv2] = el.querySelectorAll("canvas"), back = cv1.getContext("2d"), front = cv2.getContext("2d"), q = s => el.querySelector(s), title = q(".ws-title"), sum = q(".ws-sum b"), sub = q(".ws-sum small"), her = q(".ws-lian"), flash = q(".ws-flash"), stages = el.querySelectorAll(".ws-stage");
  let g, port = false, scale = 1, half = [960, 540], art, dance = null, running = false;
  const image = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(src)); i.src = src; });

  // loaded once, in the background after the game has started
  let loaded;
  const load = () => loaded ??= (async () => {
    const names = ["big", "super", "mega", "epic", "max", "win", "coin", "lotus", "rays", "burst", "star"], pics = await Promise.all([...names.map(n => image(DIR + n + ".webp")), image("assets/petal.webp"), image("assets/fx/firework.webp")]);
    art = Object.fromEntries([...names, "petal", "firework"].map((n, i) => [n, pics[i]]));
    if (!RM) try {
      const p = await Puppet.load(DIR + "dance/", { parts: ["front", "top"], cell: 8 }), [w, h] = p.size, v = [-70, -70, w + 140, h + 140], c = document.createElement("canvas");
      c.style.cssText = `left:${v[0] / w * 100}%;top:${v[1] / h * 100}%;width:${v[2] / w * 100}%;height:${v[3] / h * 100}%`; her.append(c); p.show(c, v); p.pause(true); p.onlost = () => { dance = null; c.remove(); still(); }; dance = p;
    } catch (e) { console.warn("Lian does not dance:", e.message); }
    if (!dance) still();
  })().catch(e => { console.warn("No win screen:", e.message); art = null; });
  const still = () => { her.innerHTML = `<img src="${DIR}dance/front.webp" alt="">`; };

  function fit(isPort, h, k) {
    port = isPort; scale = k; half = [innerWidth / k / 2, innerHeight / k / 2]; el.classList.toggle("tall", port);
    stages.forEach(s => { s.style.width = (port ? 1080 : 1920) + "px"; s.style.height = h + "px"; s.style.transform = `translate(-50%, -50%) scale(${k})`; });
    const d = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(2.6e6 / (innerWidth * innerHeight))); [cv1, cv2].forEach(c => { c.width = Math.round(innerWidth * d); c.height = Math.round(innerHeight * d); }); cv1.dpr = d;
  }

  // ---------- what flies: all in design units from the middle of the screen ----------
  const st = { coins: [], petals: [], lights: [], rate: 0, petalRate: 0, fire: 0, t: 0, rays: 0, raysTo: 0, flower: 0, flowerTo: 0, stage: 0, was: 0, mix: 1, pop: 0, slow: 0 }, base = () => port ? [-70, 1.85] : [112, 1.45]; // the lotus: where it stands, how large
  const clearFx = () => { st.coins = []; st.petals = []; st.lights = []; Object.assign(st, { rate: 0, petalRate: 0, fire: 0, rays: 0, raysTo: 0, flower: 0, flowerTo: 0, stage: 0, was: 0, mix: 1, pop: 0, slow: 0, scene: false, next: 0 }); };
  const room = () => (port ? 60 : 110) * (st.slow > 24 ? .5 : 1); // fewer on slow phones
  function coin(o) { if (st.coins.length < room()) st.coins.push({ x: 0, y: 0, vx: 0, vy: 0, g: 620, s: 60, a: rand(0, 6.3), va: rand(-2, 2), f: rand(0, 8), vf: rand(9, 19), near: false, ...o }); }
  function rain() {
    const near = Math.random() < .38, s = near ? rand(62, 128) : rand(26, 58); let x = rand(-half[0], half[0]);
    if (near && st.scene && Math.abs(x) < half[0] * .45) x += Math.sign(x || 1) * half[0] * .45; // the large ones keep clear of her face
    coin({ x, y: -half[1] - s, vy: rand(180, 460) * (near ? 1.35 : 1), vx: rand(-40, 40), s, near });
  }
  function fountain(n, y) { for (let i = 0; i < n; i++) { const a = rand(-1.15, 1.15), v = rand(700, 1500); coin({ x: rand(-260, 260) * (port ? .7 : 1), y, vx: Math.sin(a) * v, vy: -Math.cos(a) * v, g: 1750, s: rand(38, 92), near: Math.random() < .5 }); } }
  function petal(o) { if (st.petals.length < 46) st.petals.push({ x: rand(-half[0], half[0]), y: -half[1] - 50, vx: rand(-40, 40), vy: rand(70, 150), s: rand(34, 74), a: rand(0, 6.3), va: rand(-1.2, 1.2), p: rand(0, 6), near: Math.random() < .4, drag: 0, ...o }); }
  function petals(n, y, power) { for (let i = 0; i < n; i++) { const a = i / n * 6.28 + rand(-.2, .2), v = rand(.5, 1) * power; petal({ x: Math.cos(a) * 90, y: y + Math.sin(a) * 60, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, s: rand(44, 110), va: rand(-4, 4), drag: 1.7, near: Math.random() < .6 }); } }
  const light = o => st.lights.push({ x: 0, y: 0, pic: "star", from: 60, to: 200, life: .7, t: 0, a: rand(0, .4), near: true, ...o });

  function step(dt) {
    st.t += RM ? 0 : dt; st.rays += (st.raysTo - st.rays) * Math.min(1, dt * 3); st.flower += (st.flowerTo - st.flower) * Math.min(1, dt * 5); st.mix = Math.min(1, st.mix + dt * 5.5); st.pop *= Math.exp(-dt * 6);
    for (st.rate0 = (st.rate0 || 0) + st.rate * (port ? .6 : 1) * dt; st.rate0 > 1; st.rate0--) rain();
    for (st.petal0 = (st.petal0 || 0) + st.petalRate * dt; st.petal0 > 1; st.petal0--) petal({});
    if (st.fire && (st.next = (st.next ?? 0) - dt) < 0) { st.next = rand(.35, .9) / st.fire; light({ pic: "firework", x: rand(.25, .95) * half[0] * (Math.random() < .5 ? -1 : 1), y: rand(-.92, -.3) * half[1], from: 60, to: rand(320, 620), life: 1.5, near: false }); }
    for (const c of st.coins) { c.vy += c.g * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.a += c.va * dt; c.f += c.vf * dt; } st.coins = st.coins.filter(c => c.y < half[1] + c.s);
    for (const p of st.petals) { const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy = p.vy * k + (p.drag ? 130 * dt : 0); p.x += (p.vx + Math.sin(st.t * 1.4 + p.p) * 42) * dt; p.y += p.vy * dt; p.a += (p.va * (p.drag ? k : 1) + Math.sin(st.t + p.p) * .4) * dt; } st.petals = st.petals.filter(p => p.y < half[1] + p.s);
    for (const l of st.lights) l.t += dt / l.life; st.lights = st.lights.filter(l => l.t < 1);
  }
  const TURN = [[0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [2, -1], [1, -1]]; // the six drawn steps of the coin and two of them mirrored: a full half turn, and both sides look the same
  function paint() {
    const K = scale * cv1.dpr, X = cv1.width / 2, Y = cv1.height / 2;
    const at = (c, x, y, a = 0, sx = 1, sy = sx) => { const s = Math.sin(a) * K, o = Math.cos(a) * K; c.setTransform(o * sx, s * sx, -s * sy, o * sy, X + x * K, Y + y * K); };
    for (const c of [back, front]) { c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = "source-over"; c.clearRect(0, 0, cv1.width, cv1.height); }
    const [fy, fk] = base(), cy = st.flowerTo ? fy - 170 * fk : port ? -330 : -150;
    if (st.rays > .01) { back.globalCompositeOperation = "lighter"; const r = Math.hypot(...half) * 1.15; [[.1, 1], [-.07, .8]].forEach(([v, k]) => { back.globalAlpha = Math.min(1, st.rays * (.85 + .15 * Math.sin(st.t * 2.2 + k * 5))); at(back, 0, cy, st.t * v + k); back.drawImage(art.rays, -r * k, -r * k, 2 * r * k, 2 * r * k); }); back.globalCompositeOperation = "source-over"; }
    const lights = near => { const c = near ? front : back; c.globalCompositeOperation = "lighter"; for (const l of st.lights) if (l.near === near) { const s = l.from + (l.to - l.from) * ease(l.t); c.globalAlpha = l.t < .15 ? l.t / .15 : (1 - l.t) / .85; at(c, l.x, l.y, l.a); c.drawImage(art[l.pic], -s / 2, -s / 2, s, s); } c.globalAlpha = 1; c.globalCompositeOperation = "source-over"; };
    lights(false);
    const fly = near => { const c = near ? front : back;
      for (const p of st.petals) if (p.near === near) { at(c, p.x, p.y, p.a, 1, .55 + .45 * Math.sin(st.t * 1.7 + p.p)); c.drawImage(art.petal, -p.s / 2, -p.s / 2, p.s, p.s); }
      for (const o of st.coins) if (o.near === near) { const [f, m] = TURN[Math.floor(o.f) % 8]; at(c, o.x, o.y, o.a, m, 1); c.drawImage(art.coin, f * 170, 0, 170, 170, -o.s / 2, -o.s / 2, o.s, o.s); } };
    fly(false);
    if (st.flower > .01) { // the lotus stands on its lowest petals; a step fades into the next one
      const k = fk * (.55 + .45 * st.flower) * (1 + st.pop * .14 + .012 * Math.sin(st.t * 2.1)), draw = (i, a) => { if (a < .01) return; back.globalAlpha = a * Math.min(1, st.flower * 1.6); back.drawImage(art.lotus, i % 3 * 512, Math.floor(i / 3) * 340, 512, 340, -256, -334, 512, 340); };
      at(back, 0, fy + 8 * Math.sin(st.t * 1.6), .012 * Math.sin(st.t * 1.1), k); draw(st.was, st.mix < 1 ? 1 : 0); draw(st.stage, st.mix); back.globalAlpha = 1;
    }
    fly(true); lights(true);
  }
  function loop(now) { if (!running) return; requestAnimationFrame(loop); const d = now - (loop.last ?? now); loop.last = now; if (d < 200) st.slow += (d - st.slow) * .05; step(Math.min(.05, d / 1000)); paint(); }
  function open(i) { if (i === st.stage) return; st.was = st.stage; st.stage = i; st.mix = 0; st.pop = 1; const [y, k] = base(); petals(5, y - 130 * k, 320); g.sound.play("lotus", .35, .85 + i * .08); }

  // ---------- one step: its title lands ----------
  const word = (n, k) => `<i class="ws-word" style="--pic:url(${DIR}${n}.webp);width:${art[n].width * k}px;height:${art[n].height * k}px"></i>`;
  function enter(i) {
    const s = STEPS[i], k = s.size * (port ? 1.26 : 1), old = title.lastElementChild, t = document.createElement("div"), y = port ? 230 : 215; t.className = "ws-name"; t.setAttribute("role", "img"); t.setAttribute("aria-label", g.text(s.key + " win")); if (old && !RM) t.classList.add("next"); t.innerHTML = word(s.key, k) + word("win", k); title.append(t);
    el.dataset.step = s.key; el.style.setProperty("--glow", `rgb(${s.rgb})`);
    if (old) old.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(.82)" }], { duration: RM ? 1 : 150, easing: "ease-in", fill: "forwards" }).finished.then(() => old.remove(), () => old.remove());
    g.sound.play("tier", .9, 1.1225 ** i); const scene = !s.lotus;
    st.rate = s.coins; st.raysTo = [.5, .75, .28, .7, .85][i]; st.petalRate = scene ? 3.5 : i ? 2 : 0; st.fire = i > 2 ? i - 2 : 0;
    if (s.lotus) { st.flowerTo = 1; if (RM || st.stage < s.lotus[0]) open(RM ? s.lotus[1] : s.lotus[0]); }
    if (scene) { if (!st.scene) { st.scene = true; const [fy, fk] = base(); if (!RM) { petals(26, fy - 170 * fk, 1150); light({ pic: "burst", y: fy - 170 * fk, from: 200, to: 1900, life: .8 }); } g.sound.play("lian", .8); } st.flowerTo = st.flower = 0; dance?.pause(false); dance?.mood(i > 2 ? 3 : 2); dance?.pose(i === 3 ? "sway" : "raise"); }
    if (RM) { st.rate = st.petalRate = st.fire = 0; return; } // less motion: the picture and the amount, nothing flies
    flash.animate([{ opacity: 0 }, { opacity: .5 + i * .09, offset: .2 }, { opacity: 0 }], { duration: 560, easing: "ease-out" });
    const p = 4 + i * 2; stages.forEach(e => e.animate([0, 1, -.8, .6, -.4, .2, 0].map((v, n) => ({ translate: `${v * p}px ${(n % 2 ? -1 : 1) * v * p * .7}px` })), { delay: 190, duration: 420 }));
    setTimeout(() => { if (!running) return; fountain(10 + i * 7, y); for (let n = 0; n < 7 + i * 3; n++) light({ x: rand(-1, 1) * (port ? 420 : 620), y: y + rand(-130, 130), to: rand(120, 300), life: rand(.45, 1) }); }, 200);
  }
  const tick = () => new Promise(r => { const t = setTimeout(r, 250); requestAnimationFrame(() => { clearTimeout(t); r(); }); }); // goes on in a hidden tab
  async function count(a, b, s, last, pace) { // an even pace up to the next step, slowing down into the final amount
    const ms = pace * (g.turbo() ? .5 : 1) * (RM ? .4 : 1), t0 = performance.now(); let ping = 0;
    for (let k = 0; k < 1 && !g.skipped();) {
      await tick(); k = Math.min(1, (performance.now() - t0) / ms); amount(a + (b - a) * (last ? ease(k) : k));
      if (s.lotus && !RM) { const n = Math.min(s.lotus[1], Math.floor(s.lotus[0] + (s.lotus[1] - s.lotus[0]) * Math.min(1, k * 1.25) + .001)); if (n > st.stage) open(n); }
      if (performance.now() > ping) { ping = performance.now() + rand(70, 150); g.sound.play("coin", rand(.12, .3), rand(.9, 1.2)); }
    }
  }
  let max = 0; const amount = x => { const t = g.money(x); if (t.length !== max) { max = t.length; sum.style.fontSize = Math.min(port ? 132 : 112, (port ? 900 : 1000) / (t.length * .68)) + "px"; } sum.textContent = t; };

  return {
    el, load, fit, clean: () => clearFx(),
    use(o) { g = o; },
    name(x) { const s = STEPS.filter(s => x >= s.x).pop(); return x >= g.cap ? "Maximum win" : s ? s.key[0].toUpperCase() + s.key.slice(1) + " win" : ""; },
    async show(x, hold) {
      const full = x >= g.cap, list = STEPS.filter(s => x >= s.x * (1 - 1e-9) || (full && s.key === "max")); if (!list.length) return false;
      await Promise.race([load(), new Promise(r => setTimeout(r, 2500))]); if (!art) return false;
      clearFx(); max = 0; amount(0); sub.textContent = ""; title.replaceChildren(); delete el.dataset.step; el.classList.remove("out", "end"); el.hidden = false; running = true; loop.last = undefined; requestAnimationFrame(loop); g.begin?.();
      let from = 0; const climbs = list.filter(s => s.key !== "max").length, pace = last => last ? (climbs > 1 ? 1700 : 2100) : Math.min(1100, 2600 / (climbs - 1)); // 4 to 5 seconds, no matter how many steps
      for (let i = RM ? list.length - 1 : 0; i < list.length; i++) {
        const s = list[i], last = i === list.length - 1, to = last || list[i + 1].key === "max" ? x : list[i + 1].x; enter(STEPS.indexOf(s));
        if (from < to) await count(from, to, s, last || to === x, pace(last || to === x)); from = to;
        if (g.skipped() && !last) { i = list.length - 2; g.unskip(); from = x; } // a tap: straight to the last title
      }
      g.unskip(); amount(x); sub.textContent = g.text(`${g.times(x)} your bet`); el.classList.add("end"); st.rate *= .5; if (!RM) sum.animate([{ scale: 1 }, { scale: 1.16 }, { scale: 1 }], { duration: 480, easing: "ease-out" });
      await g.wait(hold || (full ? 2800 : 1800)); el.classList.add("out"); await new Promise(r => setTimeout(r, 320));
      el.hidden = true; running = false; clearFx(); dance?.pause(true); title.replaceChildren(); g.end?.(); return true;
    },
  };
})();
