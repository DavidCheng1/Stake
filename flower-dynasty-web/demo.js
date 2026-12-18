// PROTOTYPE ONLY: makes up rounds in the browser, so the game runs without a server. The real game gets its rounds from
// the Stake Engine RGS (rgs.js) with maths from math-sdk. The events here use that same shape (amounts in 1/100 of the
// bet), so game.js does not change when the real maths arrives: delete this file and its <script> line. The paytable is in game-data.js.
if (typeof module !== "undefined") globalThis.FD = require("./game-data.js"); // for flower-dynasty/simulate.js
const DEMO = (() => {
  const TUNE = { // chances; tuned by simulation only roughly (flower-dynasty/README.md)
    weight: { crown: 6, fan: 8, crystal: 10, moon: 12, A: 14, K: 16, Q: 18, J: 22, "10": 24 },
    lotus: .019, lotusFree: { SUPER: .0016, other: .0026 }, stages: [.82, .14, .04], stagesFree: [.8, .16, .04],
    scatter: { BASE: .078, BOOST: .151, MOON: .133 }, scatterFree: .045 /* per reel: one more free spin and one light of the lantern path */, lanterns: { 3: .78, 4: .18, 5: .04 }, // lanterns: how many a bought bonus lands
    zodiac: { 1: .38, 2: .37, 3: .2, 5: .04, 10: .01 }, // null = no wheel
    gate: { open: .1, lotus: .06, double: .08, lian: .002 }, gateFree: { open: .1, lotus: .1, double: .08, lian: .002 }, // the moon gate; otherwise it stays closed
    gateMoon: { open: .1, lotus: .18, double: .16, lian: .56 }, moonLian: 10, // the mode in which it opens on every spin, and the multiplier Lian brings there
    gift: { base: { bud: .6, petal: .2, fan: .2 }, MOON: { bud: .6, petal: .2, fan: .2 }, free: { bud: .75, petal: .1, fan: .15 }, DANCE: { bud: .34, petal: .33, fan: .33 } }, fanUpTo: { base: { 6: .5, 15: .35, 60: .15 }, MOON: { 12: .5, 30: .35, 100: .15 }, free: { 8: .5, 20: .35, 80: .15 }, DANCE: { 100: .5, 300: .35, 2000: .15 } } /* how large the win after the fan may be, times the bet */, petals: { 2: .8, 3: .17, 4: .03 }, special: { crown: 6, fan: 8, crystal: 10, moon: 12 }, // what Lian brings when she steps onto a reel, how many petals, what lands where the fan has blown the letters away
    // bought modes: how often a result is kept, by its size in units of the price (up to, chance); the real maths does the same with the weights of its books.
    // Without it half of all bought bonuses paid less than 1x, because nearly all of the bonus comes from Lian
    shape: { BONUS: [[.02, .026], [.1, .16], [.25, .56], [.5, 1], [1, .8], [2, .66], [5, .33], [20, .089], [1e9, .031]],
      SUPER: [[.02, .41], [.1, .13], [.25, .47], [.5, 1], [1, .68], [2, .47], [5, .33], [20, .16], [1e9, .11]] }, // Lian's Dance is even enough by itself
    path: ["10", "J", "Q"], pathEach: 3, // lantern path: every 3 lanterns during the free spins take the next letter off the reels until the bonus ends
    dance: { 2: .55, 3: .3, 4: .11, 5: .04 }, danceMult: { 2: .23, 3: .3, 5: .28, 10: .145, 25: .045 }, // one spin with 2 to 5 reels of Lian
  };
  let rnd = Math.random;
  const pick = (w, sum = Object.values(w).reduce((a, b) => a + b)) => { let r = rnd() * sum; for (const k in w) if ((r -= w[k]) < 0) return k; return "10"; };
  const pickStage = free => { const r = rnd(), s = free ? TUNE.stagesFree : TUNE.stages; return r < s[0] ? 1 : r < s[0] + s[1] ? 2 : 3; };
  // held: "reel,row" -> lotus {name:"W", stage}; lians: reel -> multiplier
  function board(held, lians, free, scatter, respin, gone) {
    const weight = gone?.length ? Object.fromEntries(Object.entries(TUNE.weight).filter(([k]) => !gone.includes(k))) : TUNE.weight;
    return Array.from({ length: FD.REELS }, (_, c) => {
      const col = Array.from({ length: FD.ROWS }, (_, r) => {
        if (lians[c]) return { name: "L", m: lians[c] };
        if (held[c + "," + r]) return { ...held[c + "," + r] };
        if (!respin && rnd() < (free ? TUNE.lotusFree[free] || TUNE.lotusFree.other : TUNE.lotus)) { const s = pickStage(free); return { name: "W", stage: s, m: FD.STAGE[s] }; }
        return { name: pick(weight) };
      });
      if (scatter && !lians[c] && rnd() < scatter) { const r = Math.floor(rnd() * FD.ROWS); if (!held[c + "," + r]) col[r] = { name: "S" }; }
      return col;
    });
  }
  // the moon gate, once per paid or free spin: changes the board before it is paid; a result that could do nothing is never shown
  function gate(b, lians, free, always) {
    if (always === true) { let g; for (let i = 0; i < 60 && (!g || g.result === "moon"); i++) g = gate(b, lians, free, "now"); return g; }
    let r = rnd(), result = "moon"; const w = always ? TUNE.gateMoon : free ? TUNE.gateFree : TUNE.gate; for (const k in w) if ((r -= w[k]) < 0) { result = k; break; }
    const cells = []; for (let c = 0; c < FD.REELS; c++) if (!lians[c]) for (let y = 0; y < FD.ROWS; y++) cells.push([c, y, b[c][y]]);
    const any = a => a[Math.floor(rnd() * a.length)];
    if (result === "open") {
      const changes = cells.filter(([, , x]) => x.name === "W" && x.stage < 3).map(([reel, row, x]) => { const s = x.stage + 1; b[reel][row] = { name: "W", stage: s, m: FD.STAGE[s] }; return { reel, row, stage: s }; }); if (changes.length) return { result, changes };
    } else if (result === "lotus") {
      const at = any(cells.filter(([, , x]) => x.name !== "W" && x.name !== "S")); if (at) { const s = pickStage(free); b[at[0]][at[1]] = { name: "W", stage: s, m: FD.STAGE[s] }; return { result, changes: [{ reel: at[0], row: at[1], stage: s }] }; }
    } else if (result === "lian") { // never over a lantern
      const reel = any([0, 1, 2, 3, 4].filter(c => !lians[c] && b[c].every(x => x.name !== "S"))); if (reel !== undefined) { const m = always ? TUNE.moonLian : FD.LIAN; lians[reel] = m; b[reel] = b[reel].map(() => ({ name: "L", m })); return { result, changes: [{ reel, lian: m }] }; }
    } else if (result === "double" && lineWins(b).length) return { result, changes: [] };
    return { result: "moon", changes: [] };
  }
  function lineWins(b) {
    const wins = [];
    FD.LINES.forEach((rows, line) => {
      // the symbol of a line is the first one that is not wild; a row of wilds alone counts as the crown. The better of both pays
      const line5 = rows.map((r, c) => b[c][r]), wild = x => x.name === "W" || x.name === "L", first = line5.find(x => !wild(x)), run = sym => { let k = 0, m = 0; while (k < FD.REELS && (line5[k].name === sym || wild(line5[k]))) m += line5[k++].m || 0; return { sym, k, m: m || 1 }; };
      let best = null; for (const { sym, k, m } of [first && first.name !== "S" ? run(first.name) : {}, run("crown")]) { if (!sym || k < 3) continue; const base = Math.round(FD.PAY[sym][k - 3] * 100); if (!best || base * m > best.win) best = { symbol: sym, kind: k, line, base, mult: m, win: base * m, positions: rows.slice(0, k).map((row, reel) => ({ reel, row })) }; }
      if (best) wins.push(best);
    });
    return wins;
  }
  // Lian has stepped onto `reels`: one gift for all of them. bud: the numbers of all lotuses are added to hers, at least 2; petal: 2 to 4 other symbols become lotuses; fan: the letters go, only special symbols land there, and that always wins (if it cannot, she throws petals instead).
  // unpaid: the win of these reels is still to come (gate, Lian's Dance), so a gift may never make it smaller. A gift that could do nothing is never given. Changes b, lians and held
  function gift(b, reels, lians, held, where, unpaid) {
    const cells = []; for (let c = 0; c < FD.REELS; c++) if (!lians[c]) for (let y = 0; y < FD.ROWS; y++) cells.push([c, y, b[c][y]]);
    const from = cells.filter(([, , x]) => x.name === "W"), free = cells.filter(([, , x]) => x.name !== "W" && x.name !== "S"), letters = free.filter(([, , x]) => !(x.name in TUNE.special)), w = { ...TUNE.gift[where] };
    if (free.length < 4) delete w.petal; if (!letters.length) delete w.fan; if (!Object.keys(w).length) return null; let kind = pick(w);
    if (kind === "bud") { const plus = Math.max(2, from.reduce((a, [, , x]) => a + x.m, 0)); reels.forEach(c => { lians[c] += plus; b[c] = b[c].map(() => ({ name: "L", m: lians[c] })); }); return { type: "gift", kind, reels, plus, from: from.map(([reel, row]) => ({ reel, row })), lians: reels.map(c => lians[c]) }; }
    if (kind === "fan") {
      const sum = x => lineWins(x).reduce((a, v) => a + v.win, 0), need = unpaid ? sum(b) : 0, n = b.map(c => [...c]), most = Math.max(need, +pick(TUNE.fanUpTo[where], 1) * 100); let best = null;
      for (let i = 0; i < 60; i++) { letters.forEach(([c, y]) => { n[c][y] = { name: pick(TUNE.special) }; }); const s = sum(n); if (s > 0 && s >= need && (!best || s < best.s)) best = { s, n: n.map(c => [...c]) }; if (best && (best.s <= most || i === 59)) { letters.forEach(([c, y]) => { b[c][y] = best.n[c][y]; }); return { type: "gift", kind, reels, changes: letters.map(([reel, row]) => ({ reel, row, name: b[reel][row].name })) }; } }
      if (free.length < 4) return null; kind = "petal";
    }
    const at = free.map(x => [rnd(), x]).sort((x, y) => x[0] - y[0]).slice(0, +pick(TUNE.petals, 1)).map(x => x[1]);
    return { type: "gift", kind, reels, changes: at.map(([reel, row]) => { b[reel][row] = held[reel + "," + row] = { name: "W", stage: 1, m: FD.STAGE[1] }; return { reel, row, stage: 1 }; }) };
  }
  // every lotus (or Lian) that was part of a win opens one stage; returns what changed. Lian never steps onto a reel with a lantern; alone: no further Lian comes
  function open(b, wins, held, lians, alone) {
    const seen = new Set(), changes = [], up = new Set();
    wins.forEach(w => w.positions.forEach(({ reel, row }) => {
      const x = b[reel][row], key = reel + "," + row;
      if (x.name === "L") { if (!up.has(reel)) { up.add(reel); lians[reel]++; changes.push({ reel, lian: lians[reel] }); } return; }
      if (x.name !== "W" || seen.has(key)) return; seen.add(key);
      if (x.stage < 3) { held[key] = { name: "W", stage: x.stage + 1, m: FD.STAGE[x.stage + 1] }; changes.push({ reel, row, stage: x.stage + 1 }); }
      else if (!alone && !lians[reel] && !b[reel].some(x => x.name === "S")) changes.push({ reel, row, lian: lians[reel] = FD.LIAN });
    }));
    for (const reel in lians) for (let r = 0; r < FD.ROWS; r++) delete held[reel + "," + r];
    return changes;
  }
  function round(mode, seedRnd) {
    if (seedRnd) rnd = seedRnd; const keep = TUNE.shape[mode], ok = (t, x) => rnd() < t.find(([to]) => x < to)[1], fs = r => r.state.find(e => e.type === "fsEnd");
    if (keep) for (;;) { const r = once(mode); if (ok(keep, r.payoutMultiplier / FD.MODES[mode].cost)) return r; }
    // a bonus that comes by itself is weighed like a bought one: rounds are drawn until one with a kept bonus comes, so the bonus stays as frequent as it was
    let r = once(mode); if (!fs(r) || !TUNE.shape.BONUS) return r;
    for (;; r = once(mode)) { const e = fs(r); if (e && ok(TUNE.shape.BONUS, e.amount / 100 / FD.MODES.BONUS.cost)) return r; }
  }
  function once(mode) {
    const ev = [], add = e => ev.push({ index: ev.length, ...e }); let total = 0, capped = false, animal = 1;
    const pay = (b, free, twice) => { // the wins of the board as it stands now; true if a lotus or Lian was part of one
      const wins = lineWins(b); if (twice) wins.forEach(w => { w.win *= 2; w.gate = 2; }); if (free && animal > 1) wins.forEach(w => { w.win *= animal; w.animal = animal; });
      const sum = wins.reduce((a, w) => a + w.win, 0); if (sum) { total = Math.min(total + sum, FD.CAP * 100); capped = total >= FD.CAP * 100; add({ type: "winInfo", totalWin: sum, wins }); add({ type: "setTotalWin", amount: total }); }
      return { wins, lotusWin: wins.some(w => w.positions.some(p => "WL".includes(b[p.reel][p.row].name))) };
    };
    const spin = (held, lians, free, scatter, respin, last, gone) => { // last: nothing follows, so nothing opens any more. A win in which nothing can open also ends the respins (a full lotus beside a lantern stays, because Lian does not come there)
      const b = board(held, lians, free, scatter, respin, gone), shown = b.map(col => [...col]), moon = !free && mode === "MOON", g = respin ? null : gate(b, lians, free, moon), where = free ? "free" : moon ? "MOON" : "base";
      add({ type: "reveal", board: shown, gameType: free ? "freegame" : "basegame", respin: !!respin });
      if (g && g.result !== "moon") { const gf = g.result === "lian" ? gift(b, [g.changes[0].reel], lians, held, where, true) : null; if (g.result === "lian") g.changes[0].pose = gf?.kind || "bud"; add({ type: "gate", result: g.result, changes: g.changes }); if (gf) add(gf); }
      b.forEach((col, c) => col.forEach((x, r) => { if (x.name === "W" && !lians[c]) held[c + "," + r] = x; }));
      const { wins, lotusWin } = pay(b, free, g?.result === "double"); let done = !!last;
      if (lotusWin && !capped && !last) {
        const had = { ...lians }, changes = open(b, wins, held, lians), came = changes.filter(x => x.lian && !had[x.reel]), now = b.map((col, c) => col.map((x, r) => lians[c] ? { name: "L", m: lians[c] } : held[c + "," + r] || x));
        const gf = came.length ? gift(now, came.map(x => x.reel), lians, held, where) : null; if (!changes.length) done = true; came.forEach(x => { x.pose = gf?.kind || "bud"; }); if (changes.length) add({ type: "bloom", changes }); if (gf) add(gf);
        if (gf?.kind === "fan") { done = true; const w = pay(now, free); if (free && w.lotusWin && !capped) { const more = open(now, w.wins, held, lians, true); if (more.length) add({ type: "bloom", changes: more }); } } // the reels pay again at once; outside the bonus this is the last spin
      }
      return { b, lotusWin, done };
    };
    const bonus = (lians, lanterns) => {
      let n = FD.FREE[lanterns]; add({ type: "fsTrigger", total: n, lanterns, mode }); if (TUNE.zodiac) { animal = +pick(TUNE.zodiac, 1); const a = FD.ZODIAC.flatMap(([, x], i) => x === animal ? [i] : []); add({ type: "zodiac", animal: a[Math.floor(rnd() * a.length)], mult: animal }); }
      if (Object.keys(lians).length) add({ type: "bloom", changes: Object.entries(lians).map(([r, m]) => ({ reel: +r, lian: m, pose: "bud" })) });
      const held = {}, before = total, gone = []; let lit = 0;
      for (let i = 1; i <= n && !capped; i++) {
        add({ type: "updateFreeSpin", amount: i, total: n }); const { b } = spin(held, lians, mode === "SUPER" ? "SUPER" : "other", TUNE.scatterFree, false, false, gone), positions = b.flatMap((col, reel) => col.flatMap((x, row) => x.name === "S" ? [{ reel, row }] : []));
        if (positions.length && !capped) { n += positions.length; add({ type: "fsRetrigger", positions, extra: positions.length, total: n });
          const was = lit; lit = Math.min(lit + positions.length, TUNE.path.length * TUNE.pathEach); const out = TUNE.path.slice(Math.floor(was / TUNE.pathEach), Math.floor(lit / TUNE.pathEach)); gone.push(...out);
          if (lit > was) add({ type: "lanternPath", lit, gone: [...gone], out }); } // lit: lights of the path so far, out: letters that leave the reels now
      }
      add({ type: "fsEnd", amount: total - before });
    };
    if (mode === "BONUS" || mode === "SUPER") { // a bought bonus begins with a spin that lands 3 to 5 lanterns and nothing else
      const n = +pick(TUNE.lanterns, 1), at = [0, 1, 2, 3, 4].map(c => [rnd(), c]).sort((x, y) => x[0] - y[0]).slice(0, n).map(x => x[1]).sort(), positions = at.map(reel => ({ reel, row: Math.floor(rnd() * FD.ROWS) }));
      let b; do { b = board({}, {}, false, 0); positions.forEach(p => { b[p.reel][p.row] = { name: "S" }; }); } while (lineWins(b).length || b.some(col => col.some(x => x.name === "W")));
      add({ type: "reveal", board: b, gameType: "basegame", respin: false }); add({ type: "scatter", positions }); bonus(mode === "SUPER" ? { 2: FD.LIAN - 3 } : {}, n);
    }
    else if (mode === "DANCE") { // one spin: the reels stop, then Lian takes 2 to 5 of them, each with a multiplier of its own
      let b; do b = board({}, {}, false, 0, true); while (lineWins(b).length); const at = [0, 1, 2, 3, 4].map(c => [rnd(), c]).sort((x, y) => x[0] - y[0]).slice(0, +pick(TUNE.dance, 1)).map(x => x[1]).sort(), changes = at.map(reel => ({ reel, lian: +pick(TUNE.danceMult, 1) })), lians = {};
      add({ type: "reveal", board: b.map(c => [...c]), gameType: "basegame", respin: false }); changes.forEach(({ reel, lian }) => { lians[reel] = lian; b[reel] = b[reel].map(() => ({ name: "L", m: lian })); });
      const gf = gift(b, at, lians, {}, "DANCE", true); changes.forEach(x => { x.pose = gf?.kind || "bud"; }); add({ type: "bloom", changes }); if (gf) add(gf); pay(b);
    }
    else {
      const held = {}, lians = {}; let first = spin(held, lians, false, TUNE.scatter[mode]);
      const scat = first.b.flatMap((col, reel) => col.flatMap((x, row) => x.name === "S" ? [{ reel, row }] : []));
      if (scat.length >= 3) scat.forEach(p => { held[p.reel + "," + p.row] = { name: "S" }; }); // the lanterns wait until the lotuses are done
      // respins bring no new lotuses, and Lian's arrival gives one last spin with her: so a round always ends
      for (let s = first; s.lotusWin && !capped && !s.done;) s = spin(held, lians, false, 0, true, Object.keys(lians).length > 0);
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
      const more = { "Symbol win": () => { for (let i = 0; i < 400000; i++) { const r = round("BASE"), w = r.state.filter(e => e.type === "winInfo"); if (w.length === 1 && w[0].wins.some(x => ["crown", "fan", "crystal", "moon"].includes(x.symbol)) && !r.state.some(e => e.type === "fsTrigger" || e.type === "bloom")) { DEMO.next = r; break; } } play("BASE"); }, "Lantern zoom + bonus": () => { for (let i = 0; i < 200000; i++) { const r = round("BOOST"), p = r.state.find(e => e.type === "scatter")?.positions; if (p?.length === 3 && p[2].reel === 4) { DEMO.next = r; break; } } play("BASE"); }, "Total win": async () => { busy = true; await Scenes.total({ top: T("Total win"), amount: 18.4 * bet(), sub: "18.4× your bet", ms: 1800, hold: 2300, cover() {} }); busy = false; hud(); } };
      const gate = k => () => { for (let i = 0; i < 200000; i++) { const r = round("BASE"); if (r.state.some(e => e.type === "gate" && e.result === k) && r.payoutMultiplier > 0 && !r.state.some(e => e.type === "fsTrigger")) { DEMO.next = r; break; } } play("BASE"); };
      Object.assign(more, { "Gate: lotuses open": gate("open"), "Gate: one more lotus": gate("lotus"), "Gate: ×2": gate("double"), "Gate: Lian": gate("lian") }); for (const k of ["bud", "petal", "fan"]) more["Lian: " + k] = () => { for (let i = 0; i < 400000; i++) { const r = round("BASE"); if (r.state.some((e, n) => e.type === "gift" && e.kind === k && r.state[n - 1].type === "bloom") && !r.state.some(e => e.type === "fsTrigger")) { DEMO.next = r; break; } } play("BASE"); };
      more["Lantern path"] = () => { for (let i = 0; i < 40000; i++) { const r = round("BONUS"), p = r.state.filter(e => e.type === "lanternPath"); if (p.at(-1)?.gone.length >= 2) { DEMO.next = r; break; } } play("BASE"); }; // a bonus in which the 10 and the J leave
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
