// PROTOTYPE ONLY: makes up rounds in the browser, so the game runs without a server. The real game gets its rounds from
// the Stake Engine RGS (rgs.js) with maths from math-sdk. The events here use that same shape (amounts in 1/100 of the
// bet), so game.js does not change when the real maths arrives: delete this file and its <script> line.
const FD = {
  REELS: 5, ROWS: 4, CAP: 10000, FREE: { 3: 8, 4: 10, 5: 12 } /* free spins by number of lanterns */, // the zodiac wheel of the bonus: what every animal multiplies
  ZODIAC: [["Rat", 2], ["Ox", 2], ["Tiger", 5], ["Rabbit", 2], ["Dragon", 10], ["Snake", 3], ["Horse", 3], ["Goat", 2], ["Monkey", 3], ["Rooster", 2], ["Dog", 2], ["Pig", 2]],
  LIAN: 5, STAGE: [0, 1, 2, 3],
  LINES: [[0,0,0,0,0],[1,1,1,1,1],[2,2,2,2,2],[3,3,3,3,3],[0,1,2,1,0],[3,2,1,2,3],[1,0,0,0,1],[2,3,3,3,2],[1,2,1,2,1],[2,1,2,1,2]],
  PAY: { crown: [1, 3, 10], fan: [.8, 2, 6], crystal: [.6, 1.5, 4], elixir: [.5, 1.2, 3], moon: [.4, 1, 2.5],
    A: [.2, .5, 1.2], K: [.2, .4, 1], Q: [.1, .3, .8], J: [.1, .2, .6], "10": [.1, .2, .5] },
  MODES: { BASE: { cost: 1 }, BOOST: { cost: 3 }, BONUS: { cost: 100 }, SUPER: { cost: 500 } },
};
const DEMO = (() => {
  const TUNE = { // chances; tuned by simulation only roughly (flower-dynasty/README.md)
    weight: { crown: 5, fan: 7, crystal: 9, elixir: 11, moon: 12, A: 15, K: 16, Q: 18, J: 19, "10": 20 },
    lotus: .036, lotusFree: .0125, stages: [.78, .17, .05], stagesFree: [.8, .16, .04], scatter: { BASE: .085, BOOST: .147 }, lanterns: { 3: .78, 4: .18, 5: .04 }, zodiac: { 2: .75, 3: .2, 5: .04, 10: .01 }, // (null = no wheel) how many lanterns a bought bonus lands
    gate: { open: .1, lotus: .06, double: .08, lian: .002 }, gateFree: { open: .12, lotus: .13, double: .08, lian: .002 }, // the moon gate; otherwise it shows only the moon
  };
  let rnd = Math.random;
  const pick = (w, sum = Object.values(w).reduce((a, b) => a + b)) => { let r = rnd() * sum; for (const k in w) if ((r -= w[k]) < 0) return k; return "10"; };
  const pickStage = free => { const r = rnd(), s = free ? TUNE.stagesFree : TUNE.stages; return r < s[0] ? 1 : r < s[0] + s[1] ? 2 : 3; };
  // held: "reel,row" -> lotus {name:"W", stage}; lians: reel -> multiplier
  function board(held, lians, free, scatter, respin) {
    return Array.from({ length: FD.REELS }, (_, c) => {
      const col = Array.from({ length: FD.ROWS }, (_, r) => {
        if (lians[c]) return { name: "L", m: lians[c] };
        if (held[c + "," + r]) return { ...held[c + "," + r] };
        if (!respin && c > 0 && c < 4 && rnd() < (free ? TUNE.lotusFree : TUNE.lotus)) { const s = pickStage(free); return { name: "W", stage: s, m: FD.STAGE[s] }; }
        return { name: pick(TUNE.weight) };
      });
      if (scatter && rnd() < scatter) col[Math.floor(rnd() * FD.ROWS)] = { name: "S" };
      return col;
    });
  }
  // the moon gate, once per paid or free spin: changes the board before it is paid; a result that could do nothing is never shown
  function gate(b, lians, free) {
    let r = rnd(), result = "moon"; const w = free ? TUNE.gateFree : TUNE.gate; for (const k in w) if ((r -= w[k]) < 0) { result = k; break; }
    const cells = []; for (let c = 1; c < 4; c++) if (!lians[c]) for (let y = 0; y < FD.ROWS; y++) cells.push([c, y, b[c][y]]);
    const any = a => a[Math.floor(rnd() * a.length)];
    if (result === "open") {
      const changes = cells.filter(([, , x]) => x.name === "W" && x.stage < 3).map(([reel, row, x]) => { const s = x.stage + 1; b[reel][row] = { name: "W", stage: s, m: FD.STAGE[s] }; return { reel, row, stage: s }; }); if (changes.length) return { result, changes };
    } else if (result === "lotus") {
      const at = any(cells.filter(([, , x]) => x.name !== "W" && x.name !== "S")); if (at) { const s = pickStage(free); b[at[0]][at[1]] = { name: "W", stage: s, m: FD.STAGE[s] }; return { result, changes: [{ reel: at[0], row: at[1], stage: s }] }; }
    } else if (result === "lian") {
      const reel = any([1, 2, 3].filter(c => !lians[c] && b[c].every(x => x.name !== "S"))); if (reel) { lians[reel] = FD.LIAN; b[reel] = b[reel].map(() => ({ name: "L", m: FD.LIAN })); return { result, changes: [{ reel, lian: FD.LIAN }] }; }
    } else if (result === "double" && lineWins(b).length) return { result, changes: [] };
    return { result: "moon", changes: [] };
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
    const ev = [], add = e => ev.push({ index: ev.length, ...e }); let total = 0, capped = false, animal = 1;
    const spin = (held, lians, free, scatter, respin) => {
      const b = board(held, lians, free, scatter, respin), shown = b.map(col => [...col]), g = respin ? null : gate(b, lians, free), wins = lineWins(b);
      if (g?.result === "double") wins.forEach(w => { w.win *= 2; w.gate = 2; }); if (free && animal > 1) wins.forEach(w => { w.win *= animal; w.animal = animal; }); const sum = wins.reduce((a, w) => a + w.win, 0);
      add({ type: "reveal", board: shown, gameType: free ? "freegame" : "basegame", respin: !!respin });
      if (g && g.result !== "moon") add({ type: "gate", result: g.result, changes: g.changes });
      if (!free) b.forEach((col, c) => col.forEach((x, r) => { if (x.name === "W") held[c + "," + r] = x; }));
      else b.forEach((col, c) => col.forEach((x, r) => { if (x.name === "W" && !lians[c]) held[c + "," + r] = x; }));
      if (sum) { total = Math.min(total + sum, FD.CAP * 100); capped = total >= FD.CAP * 100; add({ type: "winInfo", totalWin: sum, wins }); add({ type: "setTotalWin", amount: total }); }
      const lotusWin = wins.some(w => w.positions.some(p => "WL".includes(b[p.reel][p.row].name)));
      if (lotusWin && !capped) add({ type: "bloom", changes: open(b, wins, held, lians) });
      return { b, lotusWin };
    };
    const bonus = (lians, lanterns) => {
      const n = FD.FREE[lanterns]; add({ type: "fsTrigger", total: n, lanterns, mode }); if (TUNE.zodiac) { animal = +pick(TUNE.zodiac, 1); const a = FD.ZODIAC.flatMap(([, x], i) => x === animal ? [i] : []); add({ type: "zodiac", animal: a[Math.floor(rnd() * a.length)], mult: animal }); }
      if (Object.keys(lians).length) add({ type: "bloom", changes: Object.entries(lians).map(([r, m]) => ({ reel: +r, lian: m })) });
      const held = {}, before = total;
      for (let i = 1; i <= n && !capped; i++) { add({ type: "updateFreeSpin", amount: i, total: n }); spin(held, lians, true, 0); }
      add({ type: "fsEnd", amount: total - before });
    };
    if (mode === "BONUS" || mode === "SUPER") { // a bought bonus begins with a spin that lands 3 to 5 lanterns and nothing else
      const n = +pick(TUNE.lanterns, 1), at = [0, 1, 2, 3, 4].map(c => [rnd(), c]).sort((x, y) => x[0] - y[0]).slice(0, n).map(x => x[1]).sort(), positions = at.map(reel => ({ reel, row: Math.floor(rnd() * FD.ROWS) }));
      let b; do { b = board({}, {}, false, 0); positions.forEach(p => { b[p.reel][p.row] = { name: "S" }; }); } while (lineWins(b).length || b.some(col => col.some(x => x.name === "W")));
      add({ type: "reveal", board: b, gameType: "basegame", respin: false }); add({ type: "scatter", positions }); bonus(mode === "SUPER" ? { 2: FD.LIAN - 3 } : {}, n);
    }
    else {
      const held = {}, lians = {}; let first = spin(held, lians, false, TUNE.scatter[mode]);
      const scat = first.b.flatMap((col, reel) => col.flatMap((x, row) => x.name === "S" ? [{ reel, row }] : []));
      // respins bring no new lotuses, and Lian's arrival gives one last spin with her: so a round always ends
      for (let s = first, last = false; s.lotusWin && !capped && !last;) { last = Object.keys(lians).length > 0; s = spin(held, lians, false, 0, true); }
      if (scat.length >= 3 && !capped) { add({ type: "scatter", positions: scat }); bonus({}, scat.length); }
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
      const more = { "Symbol win": () => { for (let i = 0; i < 400000; i++) { const r = round("BASE"), w = r.state.filter(e => e.type === "winInfo"); if (w.length === 1 && w[0].wins.some(x => ["crown", "fan", "crystal", "elixir", "moon"].includes(x.symbol)) && !r.state.some(e => e.type === "fsTrigger" || e.type === "bloom")) { DEMO.next = r; break; } } play("BASE"); }, "Lantern zoom + bonus": () => { for (let i = 0; i < 200000; i++) { const r = round("BOOST"), p = r.state.find(e => e.type === "scatter")?.positions; if (p?.length === 3 && p[2].reel === 4) { DEMO.next = r; break; } } play("BASE"); }, "Total win": async () => { busy = true; await Scenes.total({ top: T("Total win"), amount: 18.4 * bet(), sub: "18.4× your bet", ms: 1800, hold: 2300, cover() {} }); busy = false; hud(); } };
      const gate = k => () => { for (let i = 0; i < 200000; i++) { const r = round("BASE"); if (r.state.some(e => e.type === "gate" && e.result === k) && r.payoutMultiplier > 0 && !r.state.some(e => e.type === "fsTrigger")) { DEMO.next = r; break; } } play("BASE"); };
      Object.assign(more, { "Gate: lotuses open": gate("open"), "Gate: one more lotus": gate("lotus"), "Gate: ×2": gate("double"), "Gate: Lian": gate("lian") });
      const zodiac = k => async () => { busy = true; fast = false; hud(); await Zodiac.spin(k(), $("zplate")); $("zplate").hidden = true; busy = false; hud(); }; Object.assign(more, { "Zodiac wheel": zodiac(() => Math.floor(Math.random() * 12)), "Zodiac: Dragon": zodiac(() => 4) });
      for (const n in more) { const b = bar.firstChild.cloneNode(); b.textContent = n; b.onclick = () => { if (!busy && !introOpen) more[n](); }; bar.append(b); }
      document.body.append(bar);
    }
  }
  // http://localhost:8137/?lian : every normal spin brings Lian's panel, to look at it without waiting for luck
  const LIAN = typeof location !== "undefined" && new URLSearchParams(location.search).has("lian"), withLian = () => { for (let i = 0; i < 5000; i++) { const r = round("BASE"); if (r.state.some(e => e.type === "bloom" && e.changes.some(c => c.lian))) return r; } return round("BASE"); };
  return { round, install, TUNE, next: null };
})();
if (typeof module !== "undefined") module.exports = { FD, DEMO };
