// Rough check of the demo maths: node flower-dynasty/simulate.js [rounds]
const { FD, DEMO } = require("../flower-dynasty-web/demo.js");
const N = +process.argv[2] || 300000;
for (const mode of Object.keys(FD.MODES)) {
  const n = mode === "BASE" || mode === "BOOST" ? N * 4 : N / 3 | 0; let sum = 0, sq = 0, hit = 0, max = 0, fs = 0, lian = 0, resp = 0;
  for (let i = 0; i < n; i++) {
    const r = DEMO.round(mode), x = r.payoutMultiplier; sum += x; sq += x * x; hit += x > 0; max = Math.max(max, x);
    fs += r.state.some(e => e.type === "fsTrigger"); lian += r.state.some(e => e.type === "bloom" && e.changes.some(c => c.lian)); resp += r.state.some(e => e.respin);
  }
  const avg = sum / n, se = Math.sqrt((sq / n - avg * avg) / n), c = FD.MODES[mode].cost;
  console.log(`${mode.padEnd(6)} avg ${avg.toFixed(3)}x = ${(100 * avg / c).toFixed(1)}% of cost (+-${(196 * se / c).toFixed(1)})  win ${(100 * hit / n).toFixed(1)}%  bonus 1 in ${(n / fs).toFixed(0)}  respin 1 in ${(n / resp).toFixed(1)}  Lian 1 in ${(n / lian).toFixed(1)}  best ${max}x`);
}
