// Rough check of the demo maths: node flower-dynasty/simulate.js [rounds]
const { FD, DEMO } = require("../flower-dynasty-web/demo.js");
const N = +process.argv[2] || 300000, ONLY = process.argv[3]?.split(",");
for (const mode of Object.keys(FD.MODES)) { if (ONLY && !ONLY.includes(mode)) continue;
  const n = ["BASE", "BOOST", "MOON"].includes(mode) ? N * 4 : N / 3 | 0; let sum = 0, sq = 0, hit = 0, max = 0, fs = 0, lian = 0, resp = 0, five = 0, inFree = 0, spins = 0; const g = {};
  for (let i = 0; i < n; i++) {
    const r = DEMO.round(mode), x = r.payoutMultiplier; sum += x; sq += x * x; hit += x > 0; max = Math.max(max, x);
    inFree += (r.state.find(e => e.type === "fsEnd")?.amount || 0) / 100; spins += r.state.filter(e => e.type === "updateFreeSpin").length; { const s = new Set(); r.state.forEach(e => e.changes?.forEach(c => c.lian && s.add(c.reel))); five += s.size === 5; }
    fs += r.state.some(e => e.type === "fsTrigger"); lian += r.state.some(e => e.type === "bloom" && e.changes.some(c => c.lian)); resp += r.state.some(e => e.respin); r.state.forEach((e, k) => { if (e.type === "reveal" && !e.respin) { const n = r.state[k + 1], w = n?.type === "gate" ? n.result : "moon"; g[w] = (g[w] || 0) + 1; } });
  }
  const avg = sum / n, se = Math.sqrt((sq / n - avg * avg) / n), c = FD.MODES[mode].cost;
  console.log(`${mode.padEnd(6)} avg ${avg.toFixed(3)}x = ${(100 * avg / c).toFixed(1)}% of cost (+-${(196 * se / c).toFixed(1)})  win ${(100 * hit / n).toFixed(1)}%  bonus 1 in ${(n / fs).toFixed(0)}  respin 1 in ${(n / resp).toFixed(1)}  Lian 1 in ${(n / lian).toFixed(1)}  best ${max}x  5 Lians 1 in ${(n / five).toFixed(0)}  from bonus ${(100 * inFree / sum).toFixed(0)}%  spins per bonus ${(spins / fs).toFixed(1)}  gate ${Object.entries(g).map(([k, v]) => `${k} ${(100 * v / Object.values(g).reduce((a, b) => a + b)).toFixed(1)}%`).join(" ")}`);
}
