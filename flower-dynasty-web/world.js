/* The world around the reels: a quiet life in the background (fireflies, petals, light on the water, fireworks, lotus flowers that send waves over the water,
   lanterns during the bonus) and the gust of wind that carries the game into another world. Its own part, so another game can use it with other art:
     World.use({ size, petal, lantern, skyLantern, lanterns, rising, night: place, fest: place });     all places in pixels of the background picture, as it is shown
       place = { spots: [[x, y, radius, strength]] lights that flicker, lotus: [[x, y, size, height of its heart]] send waves, water: outline in which the waves are seen,
                 holes: [[x, y, rx, ry]] not over these, shore: y, sky: { wide: [[x, y, radius]], tall: [...] } where fireworks open, every: [s, s] between two of them }
     World.fireworks(n)     n at once, for a special moment
     await World.gust({ dir, ms, cover });     dir 1 = into the bonus, -1 = back; cover() runs when the petals are thickest
   The second background (.warm) comes or goes behind the front of the wind (body.sweeping and --sweep, style.css). */
const World = (() => {
  const RM = matchMedia("(prefers-reduced-motion: reduce)").matches, TAU = Math.PI * 2, rand = (a, b) => a + Math.random() * (b - a), later = ms => new Promise(r => setTimeout(r, ms));
  const $back = document.querySelector(".backdrop"), cv = document.createElement("canvas"), g = cv.getContext("2d"); let o = null, K = 1, X = 0, Y = 0, pic = {}, fest = 0, last = 0, flies = [], leaves = [], sky = [], glints = [], wind = 0, shots = [], rings = [], nextShot = 3, nextRing = 4, dots = {}; const RISE = 480;
  const load = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
  function glowDot(c) { const d = document.createElement("canvas"); d.width = d.height = 64; const x = d.getContext("2d"), s = x.createRadialGradient(32, 32, 0, 32, 32, 32); s.addColorStop(0, "#fff"); s.addColorStop(.16, c); s.addColorStop(.5, c + "44"); s.addColorStop(1, c + "00"); x.fillStyle = s; x.fillRect(0, 0, 64, 64); return d; }
  function soft(img, px, blur) { const d = document.createElement("canvas"); d.width = d.height = px; const x = d.getContext("2d"); if (blur && "filter" in x) x.filter = `blur(${blur}px)`; x.drawImage(img, px * .16, px * .16, px * .68, px * .68); return d; }
  function fit() { const q = Math.min(1, 1280 / innerWidth); cv.width = Math.round(innerWidth * q); cv.height = Math.round(innerHeight * q); const [w, h] = o.size; K = Math.max(cv.width / w, cv.height / h); X = (cv.width - w * K) / 2; Y = (cv.height - h * K) / 2; }

  // ---------- the quiet life, about 30 pictures a second ----------
  function frame(now) {
    requestAnimationFrame(frame); if (now - last < 30 || document.hidden) return; const dt = Math.min(.06, (now - last) / 1000), t = now / 1000; last = now; const [W, H] = o.size;
    const on = document.body.classList.contains("bonus") ? 1 : 0; fest += (on - fest) * Math.min(1, dt * 2.2); wind *= Math.exp(-dt * .9); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.setTransform(K, 0, 0, K, X, Y); g.globalCompositeOperation = "lighter";
    for (const [p, a] of [[o.night, 1 - fest], [o.fest, fest]]) if (a > .03) for (const [x, y, r, s = 1] of p.spots) { const f = .5 + .3 * Math.sin(t * 1.7 + x) + .2 * Math.sin(t * 4.3 + y); g.globalAlpha = (.16 + .2 * f) * s * a; g.drawImage(pic.gold, x - r, y - r, r * 2, r * 2); }   // lanterns flicker
    const p = on ? o.fest : o.night; if ((nextShot -= dt) < 0) { nextShot = rand(...p.every); firework(); if (Math.random() < .35) firework(rand(.3, .7)); }
    if ((nextRing -= dt) < 0 && p.lotus.length) { nextRing = rand(2.6, 5); const l = p.lotus[Math.floor(Math.random() * p.lotus.length)]; for (let i = 0; i < 4; i++) rings.push({ l, p, t: -i * .5 }); }
    fire(dt); waves(dt);
    const shore = p.shore + 12; for (const q of glints) { if (q.y < shore) continue; const f = Math.sin(t * q.s + q.p); if (f <= 0) continue; g.globalAlpha = f * f * .5; g.drawImage(fest > .5 ? pic.gold : pic.rose, q.x - q.w + 8 * Math.sin(t * .4 + q.p), q.y - 1.6, q.w * 2, 3.2); }                          // light on the water
    for (const q of flies) { q.x += (Math.sin(t * .6 + q.p) * 9 + wind * 260) * dt; q.y += (Math.cos(t * .8 + q.p * 2) * 7 - fest * 26) * dt; if (q.x > W + 20) q.x = -20; if (q.y < 60) q.y = H * .9; const f = .5 + .5 * Math.sin(t * q.s + q.p); g.globalAlpha = .12 + .7 * f * f; const r = q.r * (1 + .4 * f); g.drawImage(pic.gold, q.x - r, q.y - r, r * 2, r * 2); }
    g.globalCompositeOperation = "source-over";
    if (fest > .02 && pic.lantern) { // the Lantern Festival: lanterns on the water with their reflection, and small ones rising into the sky
      for (const [x0, y0, s, p] of o.lanterns) { const x = x0 + Math.sin(t * .16 + p) * 26, y = y0 + Math.sin(t * .9 + p) * 1.8, w = s, h = s * pic.lantern.height / pic.lantern.width, a = fest; g.globalAlpha = a * .3; g.save(); g.translate(x, y + h / 2); g.scale(1, -.62); g.drawImage(pic.lantern, -w / 2, -h, w, h); g.restore(); g.globalAlpha = a; g.save(); g.translate(x, y + h / 2); g.rotate(Math.sin(t * .7 + p) * .03); g.drawImage(pic.lantern, -w / 2, -h, w, h); g.restore(); g.globalCompositeOperation = "lighter"; g.globalAlpha = a * (.3 + .12 * Math.sin(t * 3 + p)); g.drawImage(pic.gold, x - w, y - w, w * 2, w * 2); g.globalCompositeOperation = "source-over"; }
      for (const q of sky) { q.y -= q.v * dt; q.x += (Math.sin(t * .3 + q.p) * 5 + wind * 160) * dt; if (q.y < -30) Object.assign(q, { y: RISE, x: q.home }); const a = fest * Math.min(1, (RISE - q.y) / 90) * Math.min(1, (q.y + 30) / 90); if (a <= 0) continue; g.globalAlpha = a * .95; g.save(); g.translate(q.x, q.y); g.rotate(Math.sin(t * .8 + q.p) * .07); g.drawImage(pic.sky, -q.r, -q.r, q.r * 2, q.r * 2.24); g.restore(); g.globalCompositeOperation = "lighter"; g.globalAlpha = a * (.22 + .08 * Math.sin(t * 5 + q.p)); g.drawImage(pic.gold, q.x - q.r * 2, q.y - q.r * 1.5, q.r * 4, q.r * 4); g.globalCompositeOperation = "source-over"; }
    }
    for (const q of leaves) { q.x += (q.v + wind * 620) * dt; q.y += q.f * dt; if (q.x > W + 40 || q.y > H) { q.x = rand(-200, W * .7); q.y = -30; } g.globalAlpha = .75; g.save(); g.translate(q.x + Math.sin(t * .9 + q.p) * 22, q.y); g.rotate(t * q.s + q.p); g.scale(1, Math.cos(t * 1.4 + q.p) * .7 + .3); g.drawImage(pic.petal, -q.r, -q.r, q.r * 2, q.r * 2); g.restore(); }
  }

  // ---------- fireworks: a spark climbs, opens into two rings of sparks that sink and go out; the water shines in their colour ----------
  const FIRES = [["#ffd27a", "#ff6fb5"], ["#ff9fe0", "#b98cff"], ["#fff0b0", "#ff9a4a"], ["#ff8fa8", "#ffd9a0"], ["#c9a4ff", "#ffc4ee"]], dot = c => dots[c] ||= glowDot(c);
  const halo = c => dots["h" + c] ||= (() => { const d = document.createElement("canvas"); d.width = d.height = 64; const x = d.getContext("2d"), s = x.createRadialGradient(32, 32, 0, 32, 32, 32); s.addColorStop(0, c); s.addColorStop(.3, c + "77"); s.addColorStop(.65, c + "22"); s.addColorStop(1, c + "00"); x.fillStyle = s; x.fillRect(0, 0, 64, 64); return d; })();
  function firework(wait = 0) {
    const p = document.body.classList.contains("bonus") ? o.fest : o.night, all = innerHeight > innerWidth ? p.sky.tall : p.sky.wide, list = all.filter(a => !shots.some(s => Math.hypot(s.x - a[0], s.y - a[1]) < s.r * 1.2)), at = list[Math.floor(Math.random() * list.length)]; if (!at) return;
    const r = at[2] * rand(.85, 1.15), cols = FIRES[Math.floor(Math.random() * FIRES.length)], ring = (n, far, c) => { const turn = rand(0, TAU); return Array.from({ length: n }, (_, i) => { const w = turn + (i + rand(-.3, .3)) * TAU / n, v = r * far * rand(.8, 1.06); return { x: Math.cos(w) * v, y: Math.sin(w) * v, c, p: rand(0, TAU), end: rand(.7, 1) }; }); };
    shots.push({ x: at[0] + rand(-14, 14), y: at[1] + rand(-10, 10), r, t: -1.1 - wait, sparks: [...ring(34, 1, cols[0]), ...ring(24, .7, cols[0]), ...ring(18, .42, cols[1])], cols, shore: p.shore });
  }
  function fire(dt) {
    shots = shots.filter(s => (s.t += dt) < 2.5);
    for (const s of shots) {
      if (s.t < -1.1) continue; const glow = (c, a, x, y, w, h = w) => { if (a > .01) { g.globalAlpha = Math.min(1, a); g.drawImage(halo(c), x - w, y - h, w * 2, h * 2); } };
      if (s.t < 0) { const u = 1 + s.t / 1.1, y = s.y + (1 - u) * (1 - u) * s.r * 3.2, l = 34 * (1 - u) + 6; g.globalAlpha = .8 * Math.min(1, u * 4); g.drawImage(halo(s.cols[0]), s.x - 1.8, y, 3.6, l); g.drawImage(dot(s.cols[0]), s.x - 5, y - 5, 10, 10); continue; }
      const k = s.t / 2.5, open = t => 1 - Math.exp(-3.2 * Math.max(0, t)), sink = s.r * .13, e1 = open(s.t), e0 = open(s.t - .12 - .5 * k) * .9 + .1 * e1, y1 = sink * s.t * s.t, y0 = sink * Math.max(0, s.t - .3) ** 2, fade = Math.min(1, (1 - k) * 1.8), w = Math.max(1, s.r * .016);
      glow(s.cols[0], .75 * Math.exp(-s.t * 5), s.x, s.y, s.r * .9); glow(s.cols[1], .2 * fade * fade, s.x, s.y, s.r * 1.7); glow(s.cols[0], .24 * fade * fade, s.x, s.shore + 80, s.r * .5, 110);   // the flash, its light in the sky and on the water
      g.lineCap = "round"; for (const q of s.sparks) {
        const a = Math.min(1, Math.max(0, (q.end - k) * 3.2)) * (k > .5 ? .6 + .4 * Math.sin(s.t * 24 + q.p) : 1); if (a < .03) continue; const x = s.x + q.x * e1, y = s.y + q.y * e1 + y1, X0 = s.x + q.x * e0, Y0 = s.y + q.y * e0 + y0, mx = (x + X0) / 2, my = (y + Y0) / 2 - (y1 - y0) * .12;
        g.strokeStyle = q.c; g.lineWidth = w * .8; g.globalAlpha = a * .42; g.beginPath(); g.moveTo(X0, Y0); g.lineTo(mx, my); g.lineTo(x, y); g.stroke(); g.lineWidth = w * 1.15; g.globalAlpha = a * .85; g.beginPath(); g.moveTo(mx, my); g.lineTo(x, y); g.stroke();   // a trail that gets thinner, and the spark
        g.globalAlpha = a; g.drawImage(dot(q.c), x - w * 2.8, y - w * 2.8, w * 5.6, w * 5.6);
      }
    }
  }
  // ---------- a lotus lights up and sends rings over the water ----------
  function waves(dt) {
    rings = rings.filter(r => (r.t += dt) < 3.4); if (!rings.length) return; const p = rings[0].p; g.save(); g.beginPath(); p.water.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); for (const [x, y, rx, ry] of p.holes) { g.moveTo(x + rx, y); g.ellipse(x, y, rx, ry, 0, 0, TAU); } g.clip("evenodd");
    for (const { l: [x, y, s], t } of rings) { if (t < 0) continue; const u = t / 3.4, R = s * (60 + 330 * (1 - (1 - u) ** 1.7)), a = Math.min(1, t * 3) * (1 - u) ** 1.4; g.strokeStyle = fest > .5 ? "#ffd9a0" : "#ffc4ea"; g.globalAlpha = a * .62; g.lineWidth = s * (1.2 + 2.6 * (1 - u)); g.beginPath(); g.ellipse(x, y, R, R * .25, 0, 0, TAU); g.stroke(); g.globalAlpha = a * .2; g.lineWidth = s * 13; g.beginPath(); g.ellipse(x, y, R * .97, R * .24, 0, 0, TAU); g.stroke(); }
    g.restore(); const f = rings.find(r => r.t > 0); if (f) { const { l: [x, y, s, h], t } = f, r = s * 170, a = Math.sin(Math.PI * Math.min(1, t / 2.4)); if (a > 0) { g.globalAlpha = a * .6; g.drawImage(fest > .5 ? pic.gold : pic.rose, x - r, y - h - r, r * 2, r * 2); } }
  }

  // ---------- the gust: petals and light cross the screen, behind their front the world is another one ----------
  async function gust({ dir = 1, ms = 2300, cover = () => {}, power = 1 }) {
    const warm = document.querySelectorAll(".warm"), body = document.body.classList; if (RM || !pic.petal) { cover(); await later(300); return; }
    const c = document.createElement("canvas"), x = c.getContext("2d"), q = Math.min(1, 1600 / innerWidth), W = c.width = Math.round(innerWidth * q), H = c.height = Math.round(innerHeight * q), M = Math.max(W, H * 1.2); c.className = "gust"; document.body.append(c); o.sound?.(dir); wind = 2.4 * power;
    const sweep = p => { const v = (dir > 0 ? p : 1 - p) * 124 - 12, r = document.documentElement.style; r.setProperty("--sweep", v + "%"); r.setProperty("--ground", Math.max(0, Math.min(1, (v - 74) / 14))); }; warm.forEach(e => e.style.transition = "none"); sweep(0); body.add("sweeping");
    const n = Math.round(340 * power * Math.min(1, M / 900)), P = Array.from({ length: n }, (_, i) => { const near = i % 9 === 0, z = near ? rand(1.7, 3) : rand(.5, 1.5); return { near, z, r: M * .02 * z, y: rand(-.1, 1.1) * H, at: .5 + (Math.random() + Math.random() + Math.random() - 1.5) * .4, v: rand(1.5, 2.3) * (near ? 1.35 : 1), a: rand(0, TAU), s: rand(-7, 7), w: rand(.02, .09) * H, p: rand(0, TAU), k: rand(2, 5), up: rand(-.16, .1) * H }; });
    const L = Array.from({ length: 16 }, () => ({ y: rand(0, 1) * H, at: rand(.1, .85), l: rand(.25, .6) * M, v: rand(2.4, 3.4), h: rand(1, 2.6) * H / 900, b: rand(.03, .08) * H }));
    const t0 = performance.now(); let done = false, end; const over = new Promise(r => end = r);
    (function draw(now) {
      const t = Math.min(1, (now - t0) / ms), sec = t * ms / 1000, f = t < .12 ? 0 : t > .72 ? 1 : (t - .12) / .6, front = f * f * (3 - 2 * f); sweep(front); if (!done && front >= .5) { done = true; cover(); }
      x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, H); if (dir < 0) x.setTransform(-1, 0, 0, 1, W, 0);
      const fx = (front * 1.9 - .45) * W, band = W * .5, light = x.createLinearGradient(fx - band, -H * .12, fx + band * .8, H * .22); for (const [s, col] of [[0, "#ff6fc000"], [.28, "#ff7cc84d"], [.5, "#ffb3e2c4"], [.62, "#ffe6f5ee"], [.74, "#ffaade99"], [.87, "#ff86cc33"], [1, "#ff6fc000"]]) light.addColorStop(s, col); x.globalAlpha = Math.min(1, Math.sin(Math.PI * Math.min(1, t * 1.15)) * 1.3) * .85 * power; x.fillStyle = light; x.fillRect(0, 0, W, H);
      x.globalCompositeOperation = "lighter"; for (const l of L) { const X0 = ((t - l.at) * l.v + .5) * W * 1.2, a = 1 - Math.abs(t - l.at) * 3.2; if (a <= 0) continue; x.globalAlpha = a * .55; x.lineWidth = l.h; const s = x.createLinearGradient(X0 - l.l, 0, X0, 0); s.addColorStop(0, "#fff0"); s.addColorStop(1, "#ffe6f8"); x.strokeStyle = s; x.beginPath(); x.moveTo(X0 - l.l, l.y); x.bezierCurveTo(X0 - l.l * .6, l.y - l.b, X0 - l.l * .3, l.y + l.b, X0, l.y); x.stroke(); } x.globalCompositeOperation = "source-over";
      for (const p of P) { const u = t - p.at * .78 + .1, px = (u * p.v * 1.9 + .0) * W, py = p.y + Math.sin(sec * p.k + p.p) * p.w + p.up * u * 2; if (px < -p.r * 2 || px > W + p.r * 2) continue; const a = p.a + sec * p.s, flip = Math.cos(sec * p.k * 1.6 + p.p); x.save(); x.translate(px, py); x.rotate(a); x.scale(1.15, .3 + .7 * Math.abs(flip)); x.globalAlpha = p.near ? .8 : 1; x.drawImage(p.near ? pic.near : flip > 0 ? pic.petal : pic.dark, -p.r, -p.r, p.r * 2, p.r * 2); x.restore(); }
      if (t < 1) requestAnimationFrame(draw); else { if (!done) cover(); body.remove("sweeping"); void $back.offsetWidth; requestAnimationFrame(() => warm.forEach(e => e.style.transition = "")); c.remove(); end(); }
    })(t0);
    return over;
  }
  async function use(options) {
    o = options; if (RM) return; $back.append(cv); cv.className = "life"; fit(); addEventListener("resize", fit); const [petal, lantern, flying] = await Promise.all([load(o.petal), load(o.lantern), load(o.skyLantern)]); if (!petal) return;
    const dark = soft(petal, 96, 0), d = dark.getContext("2d"); d.globalCompositeOperation = "source-atop"; d.fillStyle = "#5a0f6a55"; d.fillRect(0, 0, 96, 96); pic = { petal: soft(petal, 96, 0), dark, near: soft(petal, 160, 5), lantern, sky: flying || lantern, gold: glowDot("#ffc76b"), rose: glowDot("#ffb6ea") };
    const [W, H] = o.size; flies = Array.from({ length: 22 }, () => ({ x: rand(0, W), y: rand(H * .35, H * .9), r: rand(3, 7), s: rand(.7, 1.9), p: rand(0, TAU) })); leaves = Array.from({ length: 9 }, () => ({ x: rand(0, W), y: rand(0, H), r: rand(6, 12), v: rand(14, 34), f: rand(16, 34), s: rand(.3, .9), p: rand(0, TAU) }));
    glints = Array.from({ length: 40 }, () => { const y = rand(425, 800); return { x: rand(0, W), y, w: rand(8, 26) * (.4 + y / 800), s: rand(.8, 2), p: rand(0, TAU) }; }); sky = o.rising.map(([x, r, v], i) => ({ home: x, x, r, v, y: (i * 137) % RISE, p: i })); requestAnimationFrame(frame);
  }
  const fireworks = (n = 3) => { if (o && !RM) for (let i = 0; i < n; i++) firework(i * .28 + rand(0, .2)); };
  return { use, gust, fireworks, blow: (w = 1) => { wind = Math.max(wind, w); } };
})();
