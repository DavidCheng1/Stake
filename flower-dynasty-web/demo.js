// PROTOTYPE ONLY: makes up rounds in the browser, so the game runs without a server. The real game gets its rounds from
// the Stake Engine RGS (rgs.js) with maths from math-sdk. The events here use that same shape (amounts in 1/100 of the
// bet), so game.js does not change when the real maths arrives: delete this file and its <script> line.
const FD = {
  REELS: 5, ROWS: 4, CAP: 10000, FREE: 8, LIAN: 5, STAGE: [0, 1, 2, 3],
  LINES: [[0,0,0,0,0],[1,1,1,1,1],[2,2,2,2,2],[3,3,3,3,3],[0,1,2,1,0],[3,2,1,2,3],[1,0,0,0,1],[2,3,3,3,2],[1,2,1,2,1],[2,1,2,1,2]],
  PAY: { crown: [1, 3, 10], fan: [.8, 2, 6], crystal: [.6, 1.5, 4], elixir: [.5, 1.2, 3], moon: [.4, 1, 2.5],
    A: [.2, .5, 1.2], K: [.2, .4, 1], Q: [.1, .3, .8], J: [.1, .2, .6], "10": [.1, .2, .5] },
  MODES: { BASE: { cost: 1 }, BOOST: { cost: 3 }, BONUS: { cost: 100 }, SUPER: { cost: 300 } },
};
const DEMO = (() => {
  const TUNE = { // chances; tuned by simulation only roughly (flower-dynasty/README.md)
    weight: { crown: 5, fan: 7, crystal: 9, elixir: 11, moon: 12, A: 15, K: 16, Q: 18, J: 19, "10": 20 },
    lotus: .042, lotusFree: .053, stages: [.74, .2, .06], scatter: { BASE: .085, BOOST: .147 },
  };
  let rnd = Math.random;
  const pick = (w, sum = Object.values(w).reduce((a, b) => a + b)) => { let r = rnd() * sum; for (const k in w) if ((r -= w[k]) < 0) return k; return "10"; };
  const pickStage = () => { const r = rnd(); return r < TUNE.stages[0] ? 1 : r < TUNE.stages[0] + TUNE.stages[1] ? 2 : 3; };
  // held: "reel,row" -> lotus {name:"W", stage}; lians: reel -> multiplier
  function board(held, lians, free, scatter, respin) {
    return Array.from({ length: FD.REELS }, (_, c) => {
      const col = Array.from({ length: FD.ROWS }, (_, r) => {
        if (lians[c]) return { name: "L", m: lians[c] };
        if (held[c + "," + r]) return { ...held[c + "," + r] };
        if (!respin && c > 0 && c < 4 && rnd() < (free ? TUNE.lotusFree : TUNE.lotus)) { const s = pickStage(); return { name: "W", stage: s, m: FD.STAGE[s] }; }
        return { name: pick(TUNE.weight) };
      });
      if (scatter && rnd() < scatter) col[Math.floor(rnd() * FD.ROWS)] = { name: "S" };
      return col;
    });
  }
  function lineWins(b) {
    const wins = [];
    FD.LINES.forEach((rows, line) => {
      const sym = b[0][rows[0]].name; if (sym === "S") return;
      let k = 1, m = 0;
      while (k < FD.REELS) { const x = b[k][rows[k]]; if (x.name !== sym && x.name !== "W" && x.name !== "L") break; m += x.m || 0; k++; }
      if (k < 3) return;
      const base = Math.round(FD.PAY[sym][k - 3] * 100);
      wins.push({ symbol: sym, kind: k, line, base, mult: m || 1, win: base * (m || 1), positions: rows.slice(0, k).map((row, reel) => ({ reel, row })) });
    });
    return wins;
  }
  // every lotus (or Lian) that was part of a win opens one stage; returns what changed
  function open(b, wins, held, lians) {
    const seen = new Set(), changes = [], up = new Set();
    wins.forEach(w => w.positions.forEach(({ reel, row }) => {
      const x = b[reel][row], key = reel + "," + row;
      if (x.name === "L") { if (!up.has(reel)) { up.add(reel); lians[reel]++; changes.push({ reel, lian: lians[reel] }); } return; }
      if (x.name !== "W" || seen.has(key)) return; seen.add(key);
      if (x.stage < 3) { held[key] = { name: "W", stage: x.stage + 1, m: FD.STAGE[x.stage + 1] }; changes.push({ reel, row, stage: x.stage + 1 }); }
      else if (!lians[reel]) changes.push({ reel, row, lian: lians[reel] = FD.LIAN });
    }));
    for (const reel in lians) for (let r = 0; r < FD.ROWS; r++) delete held[reel + "," + r];
    return changes;
  }
  function round(mode, seedRnd) {
    if (seedRnd) rnd = seedRnd;
    const ev = [], add = e => ev.push({ index: ev.length, ...e }); let total = 0, capped = false;
    const spin = (held, lians, free, scatter, respin) => {
      const b = board(held, lians, free, scatter, respin), wins = lineWins(b), sum = wins.reduce((a, w) => a + w.win, 0);
      add({ type: "reveal", board: b, gameType: free ? "freegame" : "basegame", respin: !!respin });
      if (!free) b.forEach((col, c) => col.forEach((x, r) => { if (x.name === "W") held[c + "," + r] = x; }));
      else b.forEach((col, c) => col.forEach((x, r) => { if (x.name === "W" && !lians[c]) held[c + "," + r] = x; }));
      if (sum) { total = Math.min(total + sum, FD.CAP * 100); capped = total >= FD.CAP * 100; add({ type: "winInfo", totalWin: sum, wins }); add({ type: "setTotalWin", amount: total }); }
      const lotusWin = wins.some(w => w.positions.some(p => "WL".includes(b[p.reel][p.row].name)));
      if (lotusWin && !capped) add({ type: "bloom", changes: open(b, wins, held, lians) });
      return { b, lotusWin };
    };
    const bonus = lians => {
      add({ type: "fsTrigger", total: FD.FREE, mode });
      if (Object.keys(lians).length) add({ type: "bloom", changes: Object.entries(lians).map(([r, m]) => ({ reel: +r, lian: m })) });
      const held = {}, before = total;
      for (let i = 1; i <= FD.FREE && !capped; i++) { add({ type: "updateFreeSpin", amount: i, total: FD.FREE }); spin(held, lians, true, 0); }
      add({ type: "fsEnd", amount: total - before });
    };
    if (mode === "BONUS" || mode === "SUPER") bonus(mode === "SUPER" ? { 2: FD.LIAN - 2 } : {});
    else {
      const held = {}, lians = {}; let first = spin(held, lians, false, TUNE.scatter[mode]);
      const scat = first.b.flatMap((col, reel) => col.flatMap((x, row) => x.name === "S" ? [{ reel, row }] : []));
      // respins bring no new lotuses, and Lian's arrival gives one last spin with her: so a round always ends
      for (let s = first, last = false; s.lotusWin && !capped && !last;) { last = Object.keys(lians).length > 0; s = spin(held, lians, false, 0, true); }
      if (scat.length >= 3 && !capped) { add({ type: "scatter", positions: scat }); bonus({}); }
    }
    add({ type: "finalWin", amount: total });
    return { state: ev, active: total > 0, payoutMultiplier: total / 100 };
  }
  // stands in for the RGS calls of rgs.js
  function install(RGS) {
    let balance = 1000, due = 0;
    RGS.init = async () => ({ balance, betLevels: [.1, .2, .4, .6, .8, 1, 2, 3, 4, 5, 10, 20, 50, 100], defaultBet: 1, jurisdiction: {}, round: null });
    RGS.play = async (bet, mode) => { balance -= bet * FD.MODES[mode].cost; const r = DEMO.next || (LIAN && mode === "BASE" ? withLian() : round(mode)); DEMO.next = null; due = bet * r.payoutMultiplier; return { balance, round: r }; };
    RGS.endRound = async () => { balance += due; due = 0; return { balance }; };
    if (new URLSearchParams(location.search).has("win")) { // http://localhost:8137/?win : buttons that open the win screen at once
      const bar = document.createElement("div"); bar.style.cssText = "position:fixed;left:8px;top:8px;z-index:12;display:flex;flex-wrap:wrap;gap:6px";
      Object.entries({ Big: 38.5, Super: 112, Mega: 327.4, Epic: 1284.6, Max: FD.CAP }).forEach(([n, x]) => { const b = document.createElement("button"); b.textContent = n; b.style.cssText = "font:700 15px Montserrat;color:#2a0b3c;background:#ffd884;border-radius:8px;padding:7px 13px";
        b.onclick = async () => { if (busy || introOpen) return; busy = true; hud(); await WinShow.show(x); busy = false; hud(); }; bar.append(b); });
      const more = { "Lantern zoom + bonus": () => { for (let i = 0; i < 200000; i++) { const r = round("BOOST"), p = r.state.find(e => e.type === "scatter")?.positions; if (p?.length === 3 && p[2].reel === 4) { DEMO.next = r; break; } } play("BASE"); }, "Total win": async () => { busy = true; await Scenes.total({ top: T("Total win"), amount: 18.4 * bet(), sub: "18.4× your bet", ms: 1800, hold: 2300, cover() {} }); busy = false; hud(); } };
      for (const n in more) { const b = bar.firstChild.cloneNode(); b.textContent = n; b.onclick = () => { if (!busy && !introOpen) more[n](); }; bar.append(b); }
      document.body.append(bar);
    }
  }
  // http://localhost:8137/?lian : every normal spin brings Lian's panel, to look at it without waiting for luck
  const LIAN = typeof location !== "undefined" && new URLSearchParams(location.search).has("lian"), withLian = () => { for (let i = 0; i < 5000; i++) { const r = round("BASE"); if (r.state.some(e => e.type === "bloom" && e.changes.some(c => c.lian))) return r; } return round("BASE"); };
  return { round, install, TUNE, next: null };
})();
if (typeof module !== "undefined") module.exports = { FD, DEMO };
