// ---------- the kraken mascot: procedural tentacles on canvas, face as SVG, driven by game moods ----------
const KR = (() => {
  const DATA = /*KRAKEN_DATA*/;
  const INKC = "#160a26", OFF = 51, VB = 1126;
  const box = document.getElementById("kraken"), cv = document.getElementById("krC"), cx = cv.getContext("2d");
  const $k = id => document.getElementById("kr-" + id);
  const headG = $k("headg"), pl = $k("pl"), pr = $k("pr"), brows = $k("brows"), grin = $k("grin"), wow = $k("wow"), crown = $k("crownw");
  const LIDS = { l: [422, 372, 76, 88, 8], r: [606, 366, 72, 84, -6] };
  const lidEls = { l: [$k("lidf-l"), $k("lidl-l")], r: [$k("lidf-r"), $k("lidl-r")] };
  const MOODS = {
    idle: { A: 9, sp: 1.6, lid: [52, 30], brow: 0, mouth: "grin", look: null },
    spin: { A: 13, sp: 2.6, lid: [40, 24], brow: -4, mouth: "grin", look: [13, 6] },
    tense: { A: 6, sp: 7, lid: [6, 6], brow: -16, mouth: "wow", look: [14, 8] },
    party: { A: 30, sp: 4.4, lid: [6, 6], brow: -18, mouth: "grin", look: [0, -6] }
  };
  let mood = "idle", m = MOODS.idle, fs = false, t = 0, last = performance.now(), visible = true;
  const cur = { A: 9, sp: 1.6, lidL: 52, lidR: 30, brow: 0, lx: 0, ly: 0, sway: 0, swayV: 0, jy: 0, jv: 0, impulse: 0 };
  let lookT = [0, 0], nextLook = 0, nextBlink = 1.5, blinkT = -1, coinT = -1, nextFlip = 0, react = null, reactUntil = 0;

  function catmull(pts, n) {
    const out = [], Q = [pts[0], ...pts, pts[pts.length - 1]];
    for (let i = 1; i < Q.length - 2; i++) {
      const [p0, p1, p2, p3] = [Q[i - 1], Q[i], Q[i + 1], Q[i + 2]];
      for (let k = 0; k < n; k++) {
        const u = k / n, u2 = u * u, u3 = u2 * u;
        out.push([0, 1].map(j => .5 * (2 * p1[j] + (-p0[j] + p2[j]) * u + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * u2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * u3)));
      }
    }
    out.push(pts[pts.length - 1]);
    return out;
  }
  function tentacle(pts, w0, side, pal) {
    const sp = catmull(pts, 9), n = sp.length, L = [0];
    for (let i = 1; i < n; i++) L.push(L[i - 1] + Math.hypot(sp[i][0] - sp[i - 1][0], sp[i][1] - sp[i - 1][1]));
    const tot = L[n - 1], fr = sp.map((p, i) => {
      const a = sp[Math.max(i - 1, 0)], b = sp[Math.min(i + 1, n - 1)], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
      return [p, -dy / d, dx / d, L[i] / tot];
    });
    const wid = u => w0 * (1 - u) ** .85 + 7, off = (f, k) => [f[0][0] + f[1] * wid(f[3]) * k, f[0][1] + f[2] * wid(f[3]) * k];
    const body = new Path2D(), left = fr.map(f => off(f, .5)), right = fr.map(f => off(f, -.5));
    body.moveTo(...left[0]); for (const q of left) body.lineTo(...q);
    const e = fr[n - 1], r = wid(1) / 2, a0 = Math.atan2(e[2], e[1]);
    for (let k = 1; k < 8; k++) body.lineTo(e[0][0] + r * Math.cos(a0 - k * Math.PI / 8), e[0][1] + r * Math.sin(a0 - k * Math.PI / 8));
    for (let i = n - 1; i >= 0; i--) body.lineTo(...right[i]);
    body.closePath();
    cx.fillStyle = INKC; cx.strokeStyle = INKC; cx.lineWidth = 16; cx.lineJoin = "round"; cx.fill(body); cx.stroke(body);
    cx.fillStyle = pal.base; cx.fill(body);
    cx.beginPath(); fr.forEach((f, i) => cx[i ? "lineTo" : "moveTo"](...off(f, side * .5)));
    for (let i = n - 1; i >= 0; i--) cx.lineTo(...off(fr[i], side * .08));
    cx.fillStyle = pal.shade; cx.fill();
    cx.beginPath(); let started = false;
    for (const f of fr) if (f[3] > .04 && f[3] < .62) { cx[started ? "lineTo" : "moveTo"](...off(f, -side * .26)); started = true; }
    cx.strokeStyle = pal.light; cx.lineWidth = Math.max(w0 * .13, 5); cx.lineCap = "round"; cx.stroke();
    const suck = fs ? "#a8fff4" : "#ffc2dc", hole = fs ? "#14a89c" : "#e0709c";
    let dist = tot * .2, j = 0;
    while (dist < tot * .86) {
      const u = dist / tot; while (j < n - 1 && fr[j][3] < u) j++;
      const w = wid(u), rr = w * .2; if (rr < 4) break;
      const [sx, sy] = off(fr[j], side * .3);
      cx.fillStyle = INKC; cx.beginPath(); cx.arc(sx, sy, rr + 3, 0, 6.283); cx.fill();
      cx.fillStyle = suck; cx.beginPath(); cx.arc(sx, sy, rr, 0, 6.283); cx.fill();
      cx.fillStyle = hole; cx.beginPath(); cx.arc(sx + rr * .12, sy + rr * .12, rr * .45, 0, 6.283); cx.fill();
      dist += rr * 2.7 + 6;
    }
  }
  function coin(x, y, sx) {
    const s = Math.max(.08, Math.abs(sx));
    cx.save(); cx.translate(x, y); cx.scale(s, 1);
    const c = (r, f) => { cx.fillStyle = f; cx.beginPath(); cx.arc(0, 0, r, 0, 6.283); cx.fill(); };
    c(78, INKC); c(70, "#ffcc3d");
    cx.fillStyle = "#e08f16"; cx.beginPath(); cx.arc(0, 0, 70, -Math.PI / 2, Math.PI / 2); cx.ellipse(0, 0, 52, 70, 0, Math.PI / 2, -Math.PI / 2, true); cx.fill();
    cx.strokeStyle = "#e08f16"; cx.lineWidth = 7; cx.beginPath(); cx.arc(0, 0, 48, 0, 6.283); cx.stroke();
    if (sx > 0) {
      cx.lineWidth = 9; cx.lineCap = "round"; cx.beginPath(); cx.moveTo(0, -26); cx.lineTo(0, 32); cx.moveTo(-18, -14); cx.lineTo(18, -14);
      cx.moveTo(-30, 14); cx.bezierCurveTo(-26, 30, -14, 36, 0, 36); cx.bezierCurveTo(14, 36, 26, 30, 30, 14); cx.stroke();
      cx.lineWidth = 6; cx.beginPath(); cx.arc(0, -34, 7, 0, 6.283); cx.stroke();
    }
    cx.strokeStyle = "#fff0a6"; cx.lineWidth = 9; cx.beginPath(); cx.arc(0, 0, 54, Math.PI * 1.05, Math.PI * 1.32); cx.stroke();
    cx.restore();
  }
  function lid(side, drop) {
    const [x, y, rx, ry, tilt] = LIDS[side], top = y - ry - 10, y1 = y - ry + drop + tilt, y2 = y - ry + drop - tilt;
    lidEls[side][0].setAttribute("d", `M${x - rx - 12} ${top} H${x + rx + 12} V${y2} Q${x} ${y - ry + drop + 22} ${x - rx - 12} ${y1} Z`);
    lidEls[side][1].setAttribute("d", `M${x - rx + 4} ${y1 + 2} Q${x} ${y - ry + drop + 24} ${x + rx - 4} ${y2 + 2}`);
  }
  function size() {
    const r = box.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 1.5);
    cv.width = Math.max(1, Math.round(r.width * 1.1 * d)); cv.height = cv.width;
  }
  function frame(now) {
    const dt = Math.min(.06, (now - last) / 1000); last = now; t += dt;
    const k = 1 - Math.pow(.0015, dt);
    // targets: mood, overridden briefly by reactions
    let lidL = m.lid[0], lidR = m.lid[1], brow = m.brow, A = m.A, sp = m.sp, mouth = m.mouth;
    if (react && t < reactUntil) {
      if (react === "meh") { lidL = 70; lidR = 62; brow = 6; }
      if (react === "win" || react === "flinch") { lidL = 10; lidR = 8; brow = -16; }
      if (react === "flinch") mouth = "wow";
    } else react = null;
    if (!m.look && t > nextLook) { lookT = [(Math.random() - .5) * 26, (Math.random() - .5) * 14]; nextLook = t + 1.5 + Math.random() * 2.5; }
    const look = m.look || lookT;
    if (t > nextBlink && blinkT < 0) { blinkT = 0; nextBlink = t + 2.2 + Math.random() * 3.8; }
    let blink = 0; if (blinkT >= 0) { blinkT += dt; blink = Math.sin(Math.min(1, blinkT / .2) * Math.PI); if (blinkT > .2) blinkT = -1; }
    cur.lidL += (lidL - cur.lidL) * k; cur.lidR += (lidR - cur.lidR) * k; cur.brow += (brow - cur.brow) * k;
    cur.A += (A + cur.impulse - cur.A) * k; cur.sp += (sp - cur.sp) * k; cur.impulse *= Math.pow(.05, dt);
    cur.lx += (look[0] - cur.lx) * k; cur.ly += (look[1] - cur.ly) * k;
    cur.swayV += (-cur.sway * 60 - cur.swayV * 7) * dt; cur.sway += cur.swayV * dt;
    cur.jv += 2600 * dt; cur.jy += cur.jv * dt; if (cur.jy > 0) { cur.jy = 0; cur.jv = mood === "party" ? -(380 + Math.random() * 160) : 0; }
    if (mood === "party" && t > nextFlip) { coinT = 0; nextFlip = t + 1.2; }
    const bob = Math.sin(t * 2.1) * 6 + cur.jy;
    // face
    headG.setAttribute("transform", `translate(0 ${bob.toFixed(1)}) rotate(${cur.sway.toFixed(2)} 512 600)`);
    pl.setAttribute("transform", `translate(${cur.lx.toFixed(1)} ${cur.ly.toFixed(1)})`); pr.setAttribute("transform", `translate(${cur.lx.toFixed(1)} ${cur.ly.toFixed(1)})`);
    brows.setAttribute("transform", `translate(0 ${cur.brow.toFixed(1)})`);
    crown.setAttribute("transform", `rotate(${(Math.sin(t * 2.6) * 3 - cur.sway * .6).toFixed(2)} 600 150)`);
    lid("l", Math.max(cur.lidL, blink * 190)); lid("r", Math.max(cur.lidR, blink * 182));
    grin.setAttribute("visibility", mouth === "grin" ? "visible" : "hidden"); wow.setAttribute("visibility", mouth === "wow" ? "visible" : "hidden");
    // tentacles
    const s = cv.width / VB;
    cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, cv.width, cv.width);
    cx.setTransform(s, 0, 0, s, OFF * s, OFF * s);
    const rot = cur.sway * Math.PI / 180, rp = (x, y) => { const dx = x - 512, dy = y + bob - 600; return [512 + dx * Math.cos(rot) - dy * Math.sin(rot), 600 + dx * Math.sin(rot) + dy * Math.cos(rot)]; };
    let coinPos = null;
    DATA.T.forEach((tt, ti) => {
      const nP = tt.pts.length, amp = cur.A * (tt.name === "tentacle_coin" ? .45 : tt.name === "tentacle_raised" && mood !== "idle" ? 1.8 : 1);
      const pts = tt.pts.map((p, i) => {
        if (i === 0) return rp(p[0], p[1]);
        const f = (i / (nP - 1)) ** 1.2, ang = t * cur.sp + ti * 1.7 + i * .8;
        return [p[0] + amp * f * Math.sin(ang) * 1.6, p[1] + amp * f * Math.cos(ang * 1.1) + bob * (1 - f * .7)];
      });
      if (tt.name === "tentacle_coin") {
        let cy = pts[5][1] - 75, sx = 1;
        if (coinT >= 0) { coinT += dt; const u = coinT / .85; if (u >= 1) coinT = -1; else { cy -= Math.sin(u * Math.PI) * 230; sx = Math.cos(u * Math.PI * 6); } }
        coinPos = [pts[5][0] + 21, cy, sx];
        coin(...coinPos);
      }
      tentacle(pts, tt.w, tt.side, tt.back ? DATA.PB : DATA.P);
    });
  }
  function loop(now) {
    if (visible && !document.hidden) frame(now); else last = now;
    if (!RM) setTimeout(() => requestAnimationFrame(loop), 30);
  }
  new ResizeObserver(() => { size(); if (RM) frame(performance.now()); }).observe(box);
  if ("IntersectionObserver" in window) new IntersectionObserver(es => { visible = es[0].isIntersecting; }).observe(box);
  size(); frame(performance.now()); if (!RM) requestAnimationFrame(loop);
  const redraw = () => { if (RM) frame(performance.now()); };
  return {
    get mood() { return mood; },
    mood(name) { mood = name; m = MOODS[name] || MOODS.idle; redraw(); },
    react(kind) {
      react = kind; reactUntil = t + (kind === "meh" ? 1.8 : .7);
      if (kind === "win") { coinT = 0; cur.jv = -420; cur.impulse = 14; }
      if (kind === "flinch") { cur.jv = -520; cur.impulse = 18; }
      if (kind === "tilt") { cur.swayV += 90; cur.impulse = 16; }
      redraw();
    },
    setFS(on) { fs = on; redraw(); }
  };
})();
