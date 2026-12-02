// Tilt Temple maths: 7x7, clusters of 5+, win -> remove -> tilt 90° cw -> gravity -> refill, +1 multiplier per tilt.
const N = 7, CAP = 10000;
const [SPINS, SCALE, TIDEW] = [+process.argv[2] || 200000, +process.argv[3] || 1, +process.argv[4] || 1];
// id, weight, pays for cluster size 5,6,7,8,9-10,11-13,14+
const SYMS = [
  ["mask", 3, [2, 3, 5, 8, 15, 40, 100]], ["kraken", 3.6, [1.5, 2.5, 4, 6, 12, 30, 75]],
  ["horse", 4.2, [1, 1.8, 3, 5, 10, 25, 60]], ["shell", 5, [.8, 1.4, 2.4, 4, 8, 20, 50]],
  ["pearl", 6.5, [.4, .7, 1.2, 2, 4, 10, 25]], ["coral", 6.5, [.3, .5, 1, 1.6, 3, 8, 20]],
  ["star", 7, [.25, .4, .8, 1.3, 2.5, 6, 15]], ["glass", 7, [.2, .35, .6, 1, 2, 5, 12]],
  ["tide", TIDEW, null]];
const TIDE = SYMS.length - 1, W = SYMS.map(s => s[1]), TOT = W.reduce((a, b) => a + b, 0);
const draw = () => { let x = Math.random() * TOT; for (let i = 0; i < W.length; i++) { if ((x -= W[i]) < 0) return i; } return 0; };
const bucket = n => n <= 8 ? n - 5 : n <= 10 ? 4 : n <= 13 ? 5 : 6;
const pay = (id, n) => SYMS[id][2][bucket(n)] * SCALE;
function fresh() { const g = []; for (let r = 0; r < N; r++) { g.push([]); for (let c = 0; c < N; c++) g[r].push(draw()); } return g; }
function clusters(g) {
  const seen = Array.from({ length: N }, () => Array(N).fill(false)), out = [];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    const id = g[r][c]; if (id < 0 || id === TIDE || seen[r][c]) continue;
    const cells = [], st = [[r, c]]; seen[r][c] = true;
    while (st.length) { const [y, x] = st.pop(); cells.push([y, x]);
      for (const [dy, dx] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const ny = y + dy, nx = x + dx;
        if (ny >= 0 && ny < N && nx >= 0 && nx < N && !seen[ny][nx] && g[ny][nx] === id) { seen[ny][nx] = true; st.push([ny, nx]); } } }
    if (cells.length >= 5) out.push({ id, cells });
  }
  return out;
}
const rotCW = g => { const o = []; for (let r = 0; r < N; r++) { o.push([]); for (let c = 0; c < N; c++) o[r].push(g[N - 1 - c][r]); } return o; };
function gravity(g) { for (let c = 0; c < N; c++) { const col = []; for (let r = N - 1; r >= 0; r--) if (g[r][c] >= 0) col.push(g[r][c]);
  for (let r = N - 1, i = 0; r >= 0; r--, i++) g[r][c] = i < col.length ? col[i] : draw(); } }
// one spin; mult carried in (free spins keep it). returns {win, tilts, mult, tides}
function spin(mult) {
  let g = fresh(), win = 0, tilts = 0;
  for (;;) {
    const cl = clusters(g); if (!cl.length) break;
    for (const k of cl) { win += pay(k.id, k.cells.length) * mult; for (const [y, x] of k.cells) g[y][x] = -1; }
    g = rotCW(g); tilts++; mult++; gravity(g);
  }
  let tides = 0; for (const row of g) for (const v of row) if (v === TIDE) tides++;
  return { win, tilts, mult, tides };
}
const FS_FOR = n => n >= 5 ? 15 : n === 4 ? 12 : 10;
function bonus(n) {
  let left = FS_FOR(n), mult = 1, total = 0, tiltSum = 0, tiltSum0 = 0, spins = 0;
  while (left > 0 && spins < 300) {
    left--; spins++;
    mult += 1; tiltSum0 = tiltSum; tiltSum += 1; // every free spin opens with a free tilt
    left += (Math.floor(tiltSum / 4) - Math.floor(tiltSum0 / 4)) * REV_FS;
    const r = spin(mult); total += r.win;
    const before = Math.floor(tiltSum / 4); tiltSum += r.tilts; left += (Math.floor(tiltSum / 4) - before) * REV_FS;
    mult = r.mult;
    if (r.tides >= 3) left += 5;
    if (total >= CAP) return CAP;
  }
  return Math.min(total, CAP);
}
const REV_FS = +(process.env.REV || 1);
let base = 0, bon = 0, trig = 0, hits = 0, bonusWins = [], maxW = 0;
for (let s = 0; s < SPINS; s++) {
  const r = spin(1); let w = Math.min(r.win, CAP); base += w; if (w > 0) hits++;
  if (r.tides >= 3) { trig++; const b = bonus(r.tides); bon += b; bonusWins.push(b); w = Math.min(CAP, w + b); }
  if (w > maxW) maxW = w;
}
bonusWins.sort((a, b) => a - b);
const avgB = bonusWins.reduce((a, b) => a + b, 0) / (bonusWins.length || 1);
console.log(JSON.stringify({ scale: SCALE, tideW: TIDEW, base: +(base / SPINS * 100).toFixed(2), bonus: +(bon / SPINS * 100).toFixed(2), total: +((base + bon) / SPINS * 100).toFixed(2),
  hit: +(hits / SPINS * 100).toFixed(1), trig1in: Math.round(SPINS / (trig || 1)), avgBonus: Math.round(avgB), medBonus: Math.round(bonusWins[bonusWins.length >> 1] || 0), maxW: Math.round(maxW) }));
