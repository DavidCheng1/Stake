// Stake Engine RGS client: session from the URL, wallet calls, replay, money formatting.
// Amounts on the API are integers with 6 decimals (1,000,000 = 1.00); the game works in currency units.
const RGS = (() => {
  const API = 1e6;
  const url = new URLSearchParams(location.search);
  const sessionID = url.get("sessionID") || "";
  const rgsUrl = url.get("rgs_url") || "";
  const lang = (url.get("lang") || "en").toLowerCase();
  const replay = url.get("replay") === "true";
  // social casino (Stake.us): restricted gambling words are replaced, English only
  const social = url.get("social") === "true";
  const base = /^https?:\/\//.test(rgsUrl) ? rgsUrl : "https://" + rgsUrl;
  const MODE = "BASE"; // default bet mode; the bonus buy plays "BONUS"

  // https://stake-engine.com/docs/rgs: symbol, decimals, symbol after the amount
  const CURRENCIES = {
    USD: ["$", 2], CAD: ["CA$", 2], JPY: ["¥", 0], EUR: ["€", 2], RUB: ["₽", 2], CNY: ["CN¥", 2], PHP: ["₱", 2],
    INR: ["₹", 2], IDR: ["Rp", 0], KRW: ["₩", 0], BRL: ["R$", 2], MXN: ["MX$", 2], DKK: ["KR", 2, true],
    PLN: ["zł", 2, true], VND: ["₫", 0, true], TRY: ["₺", 2], CLP: ["CLP", 0, true], ARS: ["ARS", 2, true],
    PEN: ["S/", 2, true], XGC: ["GC", 2, true], XSC: ["SC", 2, true], XEC: ["SC", 2, true],
  };
  let currency = url.get("currency") || (rgsUrl ? "USD" : "EUR"); // local play (no RGS yet): euros
  const meta = () => CURRENCIES[currency] || [currency, 2, true];
  // the currency's decimals, or more when an amount needs them (a 0.005 payout must not show as 0.01); the API has 6
  const formatNumber = v => {
    const d = meta()[1];
    let k = d;
    while (k < 6 && Math.abs(Math.round(v * 10 ** k) - v * 10 ** k) > 1e-6) k++;
    return Number(v).toLocaleString(lang, { minimumFractionDigits: k, maximumFractionDigits: k });
  };
  // to the currency's own decimals: for values in motion (count-ups), which would otherwise show up to 6 decimals
  const roundMoney = v => { const f = 10 ** meta()[1]; return Math.round(v * f) / f; };
  const formatMoney = v => {
    const [sym, , after] = meta();
    return after ? `${formatNumber(v)} ${sym}` : `${sym}${formatNumber(v)}`;
  };

  // The balance in the currency's own decimals, rounded down so it never shows more than there is: sub-cent wins
  // (0.1x on a 0.01 bet) keep their digits in the win field, but the balance reads like any wallet (no 1,000.037).
  const formatBalance = v => {
    const [sym, d, after] = meta(), f = 10 ** d, n = Math.floor(v * f + 1e-6) / f;
    const t = n.toLocaleString(lang, { minimumFractionDigits: d, maximumFractionDigits: d });
    return after ? `${t} ${sym}` : `${sym}${t}`;
  };

  // Social wording (stake.us): the restricted phrases and replacements of Stake's jurisdiction requirements table
  // (stake-engine.com/docs/approval-guidelines/jurisdiction-requirements), whole words, case kept. Where the table
  // offers two replacements the first is used. The regex tries longer phrases first.
  const SOCIAL = [
    ["at the cost of", "for"], ["be awarded to player's accounts", "appear in player's accounts"], ["be awarded to player’s accounts", "appear in player’s accounts"],
    ["bet", "play"], ["betting", "playing"], ["bets", "plays"], ["bonus buy", "bonus"], ["bought", "instantly triggered"], ["buy", "play"],
    ["buy bonus", "get bonus"], ["cash", "coins"], ["cost of", "can be played for"], ["credit", "balance"], ["currency", "token"],
    ["deposit", "get coins"], ["fund", "balance"], ["gamble", "play"], ["money", "coins"], ["paid", "won"], ["paid out", "win"], ["pay", "win"],
    ["pay out", "win"], ["payer", "winner"], ["pays", "wins"], ["pays out", "won"], ["place your bets", "come and play"], ["purchase", "play"],
    ["rebet", "respin"], ["stake", "play amount"], ["total bet", "total play"], ["wager", "play"], ["withdraw", "redeem"], ["win feature", "play feature"],
    // not in the table but containing its words: "pay" inside "paytable", "gamble" as "gambling"
    ["paytable", "win table"], ["pay table", "win table"], ["gambling", "play"],
    // flagged by the Stake reviewers although not in the table; the texts avoid them, this is the safety net
    ["costs", "takes"], ["cost", "amount"], ["prices", "amounts"], ["price", "amount"], ["real", "actual"],
  ].sort((a, b) => b[0].length - a[0].length);
  const keepCase = (from, to) => from === from.toUpperCase() ? to.toUpperCase()
    : !/^[A-Z]/.test(from) ? to
    : /\s[A-Z]/.test(from) ? to.replace(/\b\w/g, c => c.toUpperCase()) // Title Case stays Title Case
    : to[0].toUpperCase() + to.slice(1);
  const socialRe = new RegExp(`\\b(${SOCIAL.map(([a]) => a.replace(/ /g, "\\s+")).join("|")})\\b`, "gi");
  const socialMap = Object.fromEntries(SOCIAL);
  const socialText = t => social ? String(t).replace(socialRe, m => keepCase(m, socialMap[m.toLowerCase().replace(/\s+/g, " ")])) : t;

  class RGSError extends Error {
    constructor(code, message) { super(message || code); this.code = code; }
  }
  async function call(method, path, body) {
    let res;
    try {
      res = await fetch(base + path, {
        method,
        headers: { "Content-Type": "application/json" },
        ...(method === "GET" ? {} : { body: JSON.stringify(body) }),
      });
    } catch (e) {
      throw new RGSError("ERR_NETWORK", e.message);
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.error) throw new RGSError(data.error || data.code || `HTTP_${res.status}`, data.message);
    return data;
  }

  const api = {
    lang, replay, social, socialText, formatMoney, formatBalance, formatNumber, roundMoney, RGSError,
    jurisdiction: {},
    minimumRoundDuration: 0,

    // Returns { balance, betLevels, defaultBet, jurisdiction, round } with round = an active round to resume
    // (or the replayed round), amounts in currency units.
    async init() {
      if (replay) {
        const amount = (Number(url.get("amount")) || API) / API;
        const p = ["game", "version", "mode", "event"].map(k => encodeURIComponent(url.get(k) || ""));
        const data = await call("GET", `/bet/replay/${p.join("/")}`);
        const mode = (url.get("mode") || MODE).toUpperCase(), cost = Number(data.costMultiplier) || 1;
        return { balance: 0, betLevels: [amount], defaultBet: amount, jurisdiction: {}, round: { state: data.state, active: false, amount, mode, cost, payoutMultiplier: data.payoutMultiplier } };
      }
      const data = await call("POST", "/wallet/authenticate", { sessionID, language: lang });
      currency = data.balance.currency;
      const cfg = data.config || {};
      api.jurisdiction = cfg.jurisdiction || {};
      // unit is not documented: small values are taken as seconds, large ones as milliseconds
      const mrd = Number(api.jurisdiction.minimumRoundDuration) || 0;
      api.minimumRoundDuration = mrd < 100 ? mrd * 1000 : mrd;
      // [242] every bet parameter applies: levels outside minBet..maxBet or off the stepBet grid are dropped;
      // without betLevels the levels are built from minBet, maxBet and stepBet
      const min = Number(cfg.minBet) || 0, max = Number(cfg.maxBet) || Infinity, step = Number(cfg.stepBet) || 0;
      let levels = (cfg.betLevels || []).filter(v => v >= min && v <= max && (!step || v % step === 0));
      if (!levels.length && min && step && max < Infinity) for (let v = min; v <= max && levels.length < 200; v += step) levels.push(v);
      if (!levels.length) levels = [Math.max(min, API)];
      const betLevels = levels.map(v => v / API);
      let def = (cfg.defaultBetLevel || API) / API;
      if (!betLevels.includes(def)) def = betLevels.reduce((a, b) => Math.abs(b - def) < Math.abs(a - def) ? b : a);
      const r = data.round;
      return {
        balance: data.balance.amount / API,
        betLevels,
        defaultBet: betLevels.includes(def) ? def : betLevels[0],
        jurisdiction: api.jurisdiction,
        round: r && r.active && r.state && r.state.length ? { state: r.state, active: true, amount: r.amount / API } : null,
      };
    },
    // Debits the bet (times the mode's cost, done by the RGS); returns { balance, round: { state, active, payoutMultiplier } }
    async play(bet, mode = MODE) {
      const data = await call("POST", "/wallet/play", { sessionID, currency, mode, amount: Math.round(bet * API) });
      if (!data.round || !data.round.state || !data.round.state.length) throw new RGSError("ERR_EMPTY_ROUND");
      return { balance: data.balance.amount / API, round: data.round };
    },
    // Credits the payout of the active round; returns { balance }
    async endRound() {
      const data = await call("POST", "/wallet/end-round", { sessionID });
      return { balance: data.balance.amount / API };
    },
    // Stores progress so an interrupted round can resume; fire and forget
    saveEvent(index) {
      if (replay || index === undefined) return;
      call("POST", "/bet/event", { sessionID, event: String(index) }).catch(e => console.warn("bet/event", e));
    },
    errorText(err) {
      const de = lang === "de";
      const T = {
        ERR_IPB: de ? "Guthaben reicht nicht" : "Insufficient balance",
        ERR_IS: de ? "Sitzung abgelaufen, bitte neu laden" : "Session expired, please reload",
        ERR_ATE: de ? "Anmeldung abgelaufen, bitte neu laden" : "Authentication expired, please reload",
        ERR_GLE: de ? "Spiellimit erreicht" : "Play limit reached",
        ERR_LOC: de ? "In deinem Land nicht verfügbar" : "Not available in your location",
        ERR_MAINTENANCE: de ? "Wartungsarbeiten, bitte später erneut versuchen" : "Under maintenance, please try again later",
        ERR_NETWORK: de ? "Keine Verbindung, bitte erneut versuchen" : "Connection lost, please try again",
      };
      return T[err && err.code] || (de ? "Fehler, bitte neu laden" : "Something went wrong, please reload");
    },
  };
  return api;
})();
