/* Puppet: a flat picture that moves. Reads the layers and the skeleton in a folder (made by flower-dynasty/lian_rig.py) and bends the picture live with WebGL:
   body bones sway and breathe, chains (hair, cloth, tassels) are pulled by wind and by her own movement and swing back like springs.
   const p = await Puppet.load("assets/lian/"); p.show(canvas, [x, y, w, h]); p.mood(2); p.pose("raise"); p.smile(1500); p.look(.5, 0);   positions in units, the picture is 1000 high
   A rig with a `flower` (something that floats over her hand, layer flower.webp) can throw it:  await p.toss() ends when it leaves her hand, p.flower(true) lets a new one grow */
const Puppet = (() => {
  const TIES = 6, TAU = Math.PI * 2;
  const VS = "attribute vec2 p,t;uniform vec4 v;varying vec2 u;void main(){u=t;gl_Position=vec4((p-v.xy)/v.zw*vec2(2,-2)+vec2(-1,1),0,1);}";
  const FS = "precision mediump float;varying vec2 u;uniform sampler2D s;uniform vec4 g;uniform vec2 z;void main(){vec4 c=texture2D(s,u,-.6);float d=distance(u*z,g.xy)/g.z;c.rgb+=c.rgb*g.w*max(0.,1.-d*d);gl_FragColor=c;}";
  const image = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const toSegment = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t); };

  const outside = (pts, x, y) => { // 0 inside an outline, else how far away
    let inside = false, d = 1e9; pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length]; d = Math.min(d, toSegment(x, y, a, b)); if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside; }); return inside ? 0 : d; };

  async function load(dir, { parts, cell: CELL = 7 } = {}) {  // a rig without `face` has one look and no faces.webp
    const rig = await fetch(dir + "rig.json").then(r => r.json()); parts ||= ["back", ...(rig.flower ? ["flower"] : []), "front", "top"];
    const [faces, ...pics] = await Promise.all([rig.face && image(dir + "faces.webp"), ...parts.map(n => image(dir + n + ".webp"))]);
    const gc = document.createElement("canvas"), opt = { alpha: true, antialias: true, premultipliedAlpha: true }, gl2 = gc.getContext("webgl2", opt), gl = gl2 || gc.getContext("webgl", opt);
    if (!gl) throw new Error("no WebGL");
    const [W, H] = rig.size;

    // ---- every bone, joint, band point and floating part gets one transform [a, b, x, y] (turn and size, then shift)
    const n = { body: {}, count: 0 }, ties = [];  // ties: which part of the picture follows which transform
    const tie = (o, i, dist) => ties.push({ i, dist, r: o.r, f: o.f, pr: o.pr, layer: o.layer });
    rig.body.forEach(b => { b.i = n.body[b.id] = n.count++; });
    rig.shapes.forEach(s => s.pts.slice(1).forEach((q, k) => tie(s, n.body[s.bone], (x, y) => toSegment(x, y, s.pts[k], q))));
    rig.chains.forEach((c, ci) => {
      c.i = n.count; c.joints = c.pts.slice(1).map((q, k) => { const a = c.pts[k], l = Math.hypot(q[0] - a[0], q[1] - a[1]); tie(c, n.count++, (x, y) => toSegment(x, y, a, q)); return { at: a, ux: (q[0] - a[0]) / l, uy: (q[1] - a[1]) / l, l, turn: 0, speed: 0 }; });
      let s = 0; const all = c.joints.reduce((v, j) => v + j.l, 0); c.joints.forEach(j => { j.s = s; j.soft = (.35 + 1.15 * (s + j.l) / all) * c.bend * Math.PI / 180; j.k = 34 / c.slack / (1 + s / all); s += j.l; }); c.phase = c.pts[0][0] * .009 + c.pts[0][1] * .006 + ci * .12;
    });
    const joint = ([id, k]) => (rig.chains.find(c => c.id === id).i + k) * 4;
    rig.bands.forEach(b => { b.i = n.count; b.a = joint(b.from); b.b = joint(b.to); b.pts.slice(1).forEach((q, k) => tie(b, n.count++, (x, y) => toSegment(x, y, b.pts[k], q))); });
    rig.floats.forEach(f => { f.i = n.count++; });
    const M = new Float32Array(n.count * 4);

    // ---- one grid per layer, only where there is something to see
    function mesh(img, layer) {
      const cols = Math.ceil(W / CELL), rows = Math.ceil(H / CELL), c = document.createElement("canvas"); c.width = cols * 4; c.height = rows * 4;
      const x2 = c.getContext("2d", { willReadFrequently: true }); x2.drawImage(img, 0, 0, W / CELL * 4, H / CELL * 4); const px = x2.getImageData(0, 0, c.width, c.height).data;
      const id = new Map(), rest = [], index = [], bone = [], weight = [], mine = ties.filter(t => t.layer === layer), firm = (rig.firm || []).filter(z => z.layer === layer), floats = rig.floats.filter(f => f.layer === layer);
      const vertex = (i, j, f) => {
        const key = j * 999 + i + (f ? (f.i + 1) * 1e6 : 0); if (id.has(key)) return id.get(key);
        const x = i * CELL, y = j * CELL; let best;
        if (f) best = [[1, f.i]];
        else { best = mine.map(t => { const d = t.dist(x, y), o = Math.max(0, d - t.r) / t.f; return [t.pr * Math.exp(-o * o) + 1e-5 / (1 + d * d), t.i]; }).sort((a, b) => b[0] - a[0]).slice(0, TIES); }
        if (!f && firm.length) { // firm zones win over everything that hangs or swings nearby
          const g = firm.map(z => [Math.exp(-((outside(z.pts, x, y) / z.f) ** 2)), n.body[z.bone]]).filter(z => z[0] > .02), all = g.reduce((v, z) => v + z[0], 0), part = 1 - g.reduce((v, z) => v * (1 - z[0]), 1), s = best.reduce((v, b) => v + b[0], 0);
          if (g.length) best = [...g.map(z => [z[0] / all * part, z[1]]), ...best.map(b => [b[0] / s * (1 - part), b[1]])].sort((a, b) => b[0] - a[0]).slice(0, TIES);
        }
        const sum = best.reduce((v, b) => v + b[0], 0); for (let k = 0; k < TIES; k++) { bone.push(best[k] ? best[k][1] * 4 : 0); weight.push(best[k] ? best[k][0] / sum : 0); }
        rest.push(x, y); id.set(key, rest.length / 2 - 1); return rest.length / 2 - 1;
      };
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        let seen = false; for (let b = -2; b < 6 && !seen; b++) for (let a = -2; a < 6; a++) if (px[((j * 4 + b) * c.width + Math.min(c.width - 1, Math.max(0, i * 4 + a))) * 4 + 3] > 2) { seen = true; break; }  // with a margin, so no outline is cut
        if (!seen) continue;
        const mx = (i + .5) * CELL, my = (j + .5) * CELL, f = floats.find(({ rect: r }) => mx > r[0] && mx < r[2] && my > r[1] && my < r[3]);
        const a = vertex(i, j, f), b = vertex(i + 1, j, f), d = vertex(i, j + 1, f), e = vertex(i + 1, j + 1, f); index.push(a, b, d, b, e, d);
      }
      const uv = new Float32Array(rest.map((v, k) => v / (k % 2 ? H : W))), buf = (kind, data, use) => { const b = gl.createBuffer(); gl.bindBuffer(kind, b); gl.bufferData(kind, data, use); return b; };
      return { name: layer, img, rest: new Float32Array(rest), bone: new Uint16Array(bone), weight: new Float32Array(weight), pos: new Float32Array(rest), n: index.length,
        bPos: buf(gl.ARRAY_BUFFER, new Float32Array(rest), gl.DYNAMIC_DRAW), bUv: buf(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW), bIdx: buf(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW), tex: texture(img) };
    }
    function texture(img) {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      if (gl2) gl.generateMipmap(gl.TEXTURE_2D);  // smooth thin lines when she is shown small
      [[gl.TEXTURE_MIN_FILTER, gl2 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v)); return t;
    }
    const prog = gl.createProgram(); [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]].forEach(([k, s]) => { const o = gl.createShader(k); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(prog, o); }); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error("shader");
    gl.useProgram(prog); const at = k => gl.getUniformLocation(prog, k), U = { v: at("v"), g: at("g"), z: at("z") }, aP = gl.getAttribLocation(prog, "p"), aT = gl.getAttribLocation(prog, "t");
    gl.enableVertexAttribArray(aP); gl.enableVertexAttribArray(aT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.uniform2f(U.z, W, H);
    const layers = parts.map((n, i) => mesh(pics[i], n)), head = layers[parts.indexOf("front")], fc = document.createElement("canvas"); if (rig.face) [, , fc.width, fc.height] = rig.face; const fx = fc.getContext("2d");
    let faceNow = "0|0";
    function face(k, smiling) { // the part of the picture around eyes and mouth: k = how far the lids are closed (0 to 3), over it the same face smiling (the second half of the strip), as strong as she smiles
      const s = Math.round(smiling * 14) / 14, key = k + "|" + s; if (!rig.face || key === faceNow) return; faceNow = key; const h = rig.face[3], half = rig.faces / 2; fx.clearRect(0, 0, fc.width, fc.height); fx.drawImage(faces, 0, -k * h); if (s) { fx.globalAlpha = s; fx.drawImage(faces, 0, -(k + half) * h); fx.globalAlpha = 1; } gl.bindTexture(gl.TEXTURE_2D, head.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, rig.face[0], rig.face[1], gl.RGBA, gl.UNSIGNED_BYTE, fc); if (gl2) gl.generateMipmap(gl.TEXTURE_2D);
    }

    // ---- movement
    const wave = (m, t) => m ? m[0] * Math.sin(TAU * (t / m[1] - m[2])) : 0;
    const put = (i, up, at, turn, size, dx, dy) => { // a turn around `at` on top of the parent's transform
      const c = Math.cos(turn) * size, s = Math.sin(turn) * size, x = at[0] + dx - c * at[0] + s * at[1], y = at[1] + dy - s * at[0] - c * at[1], o = i * 4, p = up * 4;
      if (up < 0) { M[o] = c; M[o + 1] = s; M[o + 2] = x; M[o + 3] = y; return; }
      const a = M[p], b = M[p + 1]; M[o] = a * c - b * s; M[o + 1] = b * c + a * s; M[o + 2] = a * x - b * y + M[p + 2]; M[o + 3] = b * x + a * y + M[p + 3];
    };
    const st = { time: 0, wind: 1, windTo: 1, gust: 0, glow: 0, glowTo: 0, squash: 0, vs: 0, look: [0, 0], lookTo: [0, 0], pose: null, at: 0, power: 1, blink: 2, smile: 0, smiling: 0, tilt: 0, tiltTo: 0, toss: -1, flower: 1, flowerTo: 1, side: -1, thrown: null };
    const soft = u => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); }, TOSS = [.5, .72, 2.6], ARM = { armR: 6, foreR: 10, handR: 18 };  // the throw: the hand sinks, flicks up (the flower leaves at the second time), and comes back; degrees per bone
    // small scenes she plays with her whole body: [second, value] for the arm with the flower (1 = as high as in the throw), the back, the head (degrees; + = towards the hand) and the hips (units)
    const POSES = {
      raise: { arm: [[0, 0], [.22, -.35], [.75, 1.25], [1.75, 1.15], [2.6, 0]], back: [[0, 0], [.25, .5], [.8, -1.5], [1.75, -1.3], [2.7, 0]], head: [[0, 0], [.25, 1], [.85, -4], [1.8, -3.4], [2.8, 0]], hip: [[0, 0], [.8, 5], [1.8, 4], [2.8, 0]], gust: [.55, 1.1] },
      sway: { arm: [[0, 0], [.6, .35], [1.5, .1], [2.2, 0]], back: [[0, 0], [.5, 1.3], [1.25, -1.2], [2.1, 0]], head: [[0, 0], [.5, -3.5], [1.25, 4], [2.2, 0]], hip: [[0, 0], [.5, -6], [1.25, 6], [2.1, 0]], gust: [.2, .7] },
      tilt: { back: [[0, 0], [.5, -.5], [1.6, -.4], [2.2, 0]], head: [[0, 0], [.45, 6], [1.6, 5.2], [2.3, 0]], hip: [[0, 0], [.5, 3], [1.6, 3], [2.2, 0]], gust: [0, .3] },
      toss: { back: [[0, 0], [.3, 1], [.75, -1.6], [1.6, 0]], head: [[0, 0], [.28, 5], [.7, -6], [1.2, 1.2], [1.8, 0]], gust: [.3, 2.2] },  // her hair flies
      sorry: { arm: [[0, 0], [.5, -.45], [1.4, -.3], [2.1, 0]], back: [[0, 0], [.5, .6], [1.5, .5], [2.2, 0]], head: [[0, 0], [.35, -3], [.75, 3], [1.15, -2.4], [1.6, 1], [2.2, 0]], gust: [0, 0] },
      bow: { arm: [[0, 0], [.7, .3], [1.6, .3], [2.4, 0]], back: [[0, 0], [.7, 2.6], [1.3, 2.4], [2.2, 0]], head: [[0, 0], [.7, 6], [1.3, 5.6], [2.3, 0]], hip: [[0, 0], [.7, -5], [1.3, -5], [2.2, 0]], gust: [.2, .4] },
    };
    const key = (k, t) => { if (!k) return 0; const i = k.findIndex(p => p[0] > t); if (i < 1) return i ? k.at(-1)[1] : k[0][1]; const [a, x] = k[i - 1], [b, y] = k[i]; return x + (y - x) * soft((t - a) / (b - a)); };
    function step(dt) {
      st.time += dt; const t = st.time, ease = Math.min(1, dt * 2.5); st.wind += (st.windTo - st.wind) * ease; st.glow += (st.glowTo - st.glow) * ease; st.tilt += (st.tiltTo - st.tilt) * ease * 1.6; st.gust *= Math.exp(-dt * 1.3);
      let arm = 0, back = 0, nod = 0, hip = 0; const P = POSES[st.pose]; if (P) { const was = st.at; st.at += dt; const c = st.at, w = st.power; arm = key(P.arm, c) * w; back = key(P.back, c) * w; nod = key(P.head, c) * w; hip = key(P.hip, c) * w; if (was <= P.gust[0] && c > P.gust[0]) st.gust = Math.max(st.gust, P.gust[1] * w); if (c > 3) st.pose = null; }
      for (const i of [0, 1]) st.look[i] += (st.lookTo[i] - st.look[i]) * Math.min(1, dt * 4); nod += st.look[0] * 3.2; back += st.look[0] * .5;  // her head follows what she looks at
      if (st.toss >= 0) { st.toss += dt; const c = st.toss; arm += c < TOSS[0] ? -.8 * soft(c / TOSS[0]) : c < TOSS[1] ? -.8 + 1.8 * soft((c - TOSS[0]) / (TOSS[1] - TOSS[0])) : 1 - soft((c - TOSS[1]) / (TOSS[2] - TOSS[1])); if (c >= TOSS[1] && st.thrown) { st.flower = st.flowerTo = 0; st.thrown(); st.thrown = null; } if (c > TOSS[2]) st.toss = -1; }
      st.flower += (st.flowerTo - st.flower) * Math.min(1, dt * 3.2);
      st.vs += (-240 * st.squash - 17 * st.vs) * dt; st.squash += st.vs * dt;
      for (const b of rig.body) {
        const p = b.up ? n.body[b.up] : -1, legs = p < 0; put(b.i, p, b.at, (wave(b.rot, t) * (.8 + st.wind * .2) + (b.id === "head" ? st.tilt + nod * -st.side : b.id === "spine" ? back * -st.side : 0) + arm * (ARM[b.id] || 0) * st.side) * Math.PI / 180, (1 + wave(b.grow, t)) * (b.id === "lotus" ? Math.max(.001, st.flower) : 1) - (legs ? st.squash * .5 : 0), wave(b.x, t) + (b.id === "spine" ? hip * -st.side : 0), wave(b.y, t) + (b.id === "spine" ? st.squash * 60 : b.id === "head" ? st.look[1] * 2.5 : 0));
      }
      const pullY = -st.vs * 1.6, w = st.wind + st.gust;
      for (const c of rig.chains) {
        let up = n.body[c.up], a = c.phase;
        c.joints.forEach((j, k) => {
          const i = c.i + k, p = up * 4, ux = M[p] * j.ux - M[p + 1] * j.uy, uy = M[p + 1] * j.ux + M[p] * j.uy, s = a + j.s * .011;
          const fx = w * (Math.sin(t * 1.55 - s) + .45 * Math.sin(t * 2.6 - s * 1.7 + 1.3) + .35 * Math.sin(t * .7 - s * .4)), fy = w * (.75 * Math.sin(t * 1.3 - s * 1.2 + .8) + .4 * Math.sin(t * 2.3 - s * 1.5)) + pullY;
          j.speed += ((ux * fy - uy * fx) * j.soft * j.k - j.k * j.turn - 5 * j.speed) * dt; j.turn = Math.max(-.6, Math.min(.6, j.turn + j.speed * dt)); put(i, up, j.at, j.turn, 1, 0, 0); up = i;
        });
      }
      for (const b of rig.bands) b.pts.slice(1).forEach((q, k, all) => {
        const u = k / (all.length - 1), e = Math.sin(Math.PI * u) * b.amount * (.6 + .4 * w), s = t * 1.5 - k * .9, o = (b.i + k) * 4; for (let m = 0; m < 4; m++) M[o + m] = M[b.a + m] * (1 - u) + M[b.b + m] * u;
        M[o + 2] += e * Math.sin(s); M[o + 3] += e * .8 * Math.sin(s * .8 + 1);
      });
      rig.floats.forEach((f, k) => { const s = TAU * t / f.s + k * 1.7; put(f.i, -1, f.at, f.rot * Math.PI / 180 * Math.sin(s * .83), 1, f.dx * Math.sin(s), f.dy * Math.sin(s * .71 + 1)); });
      // face: smiling, or a blink every few seconds
      st.smile = Math.max(0, st.smile - dt); st.smiling += Math.max(-dt / .45, Math.min(dt / .28, (st.smile ? 1 : 0) - st.smiling)); st.blink -= dt; const b = -st.blink;
      face(b < 0 ? 0 : b < .04 ? 1 : b < .08 ? 2 : b < .17 ? 3 : b < .21 ? 2 : b < .26 ? 1 : 0, soft(st.smiling)); if (b > .26) st.blink = Math.random() < .18 ? .12 : 2.2 + Math.random() * 3.4;
    }
    function bend() { // moves every point of the grid with its bones
      for (const { rest, bone, weight, pos, bPos } of layers) {
        for (let v = 0, k = 0; v < rest.length; v += 2, k += TIES) { const x = rest[v], y = rest[v + 1]; let X = 0, Y = 0; for (let q = k; q < k + TIES; q++) { const w = weight[q]; if (w < .002) continue; const o = bone[q]; X += w * (M[o] * x - M[o + 1] * y + M[o + 2]); Y += w * (M[o + 1] * x + M[o] * y + M[o + 3]); } pos[v] = X; pos[v + 1] = Y; }
        gl.bindBuffer(gl.ARRAY_BUFFER, bPos); gl.bufferSubData(gl.ARRAY_BUFFER, 0, pos);
      }
    }
    function draw(view, w, h) {
      if (gc.width !== w || gc.height !== h) { gc.width = w; gc.height = h; }
      gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform4f(U.v, ...view); gl.uniform4f(U.g, ...rig.glow, (.1 + .1 * Math.sin(st.time * 2.4)) + st.glow);
      for (const l of layers) { if (l.name === "flower" && st.flower < .02) continue; gl.bindTexture(gl.TEXTURE_2D, l.tex); gl.bindBuffer(gl.ARRAY_BUFFER, l.bPos); gl.vertexAttribPointer(aP, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, l.bUv); gl.vertexAttribPointer(aT, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, l.bIdx); gl.drawElements(gl.TRIANGLES, l.n, gl.UNSIGNED_SHORT, 0); }
    }

    // ---- canvases that show her; the same picture is drawn once per size
    const shows = new Set(); let last = 0, alive = true, paused = false, cost = 2;  // cost: how long one picture takes, in ms
    function frame(now) {
      if (!alive) return; requestAnimationFrame(frame); if (now - last < (cost > 9 ? 30 : 12)) return;  // at most about 80 pictures a second, 30 on slow phones
      const began = performance.now(), dt = Math.min(.05, (now - last) / 1000 || .016); last = now; if (!shows.size || paused) return;
      step(dt / 2); step(dt / 2); bend(); const done = new Map();
      for (const s of shows) {
        if (!s.canvas.isConnected) { if (s.seen) shows.delete(s); continue; } s.seen = true;
        if (!(s.age++ % 30)) { const r = s.canvas.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1), w = Math.max(2, Math.round(r.width * k)), h = Math.max(2, Math.round(r.height * k)); if (Math.abs(w - s.canvas.width) > 2 || Math.abs(h - s.canvas.height) > 2) { s.canvas.width = w; s.canvas.height = h; } }
        const c = s.canvas, key = s.view + "|" + c.width + "|" + c.height, from = done.get(key), x = c.getContext("2d"); x.clearRect(0, 0, c.width, c.height);
        if (from) x.drawImage(from, 0, 0); else { draw(s.view, c.width, c.height); x.drawImage(gc, 0, 0); done.set(key, c); }
      }
      cost += (performance.now() - began - cost) * .05;
    }
    const api = {
      size: rig.size, view: rig.view, over: rig.over, state: st, layers,
      show(canvas, view) { shows.add({ canvas, view, age: 0, seen: false }); },
      mood(m) { st.windTo = [1, 1.15, 1.4, 1.8][m]; st.glowTo = [0, .15, .3, .5][m]; st.tiltTo = [0, -1, -2.2, 1.6][m]; },
      pose(name, power = 1) { if (st.toss >= 0 || (st.pose && st.at < 1.2 && st.power >= power)) return false; st.pose = name; st.at = 0; st.power = power; return true; },  // a scene that has just begun is not cut off by a smaller one
      look(x, y) { st.lookTo = [Math.max(-1, Math.min(1, x)), Math.max(-1, Math.min(1, y))]; },  // -1 to 1; x: towards the hand with the flower
      smile(ms) { st.smile = Math.max(st.smile, ms / 1000); },
      toss() { if (!rig.flower || st.toss >= 0 || st.flowerTo < 1) return Promise.resolve(null); st.toss = 0; return new Promise(r => { st.thrown = () => { const i = n.body.lotus * 4, [x, y] = rig.flower; st.gust = Math.max(st.gust, 1.1); r([M[i] * x - M[i + 1] * y + M[i + 2], M[i + 1] * x + M[i] * y + M[i + 3]]); }; }); },  // gives the place it leaves from
      flower(on) { st.flowerTo = on ? 1 : 0; },
      pause(on) { paused = on; },
      onlost: null
    };
    gc.addEventListener("webglcontextlost", () => { alive = false; api.onlost?.(); });
    step(1 / 60); requestAnimationFrame(frame); return api;
  }
  return { load };
})();
