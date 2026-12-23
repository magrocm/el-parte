#!/usr/bin/env node
/*
 * El Parte — prices for the adviser, from Yahoo's public chart data.
 *   node tools/prices.js            every holding and macro gauge in cartera/holdings.json
 *   node tools/prices.js --calls    how each call in cartera/calls.json has done against its benchmark
 *   node tools/prices.js NVDA ^VIX  any symbols
 *   node tools/prices.js --save     write cartera/market.json: a year of closes per holding and gauge,
 *                                   which the app's Cartera charts draw. Run it after the prices.
 * Changes use split- and dividend-adjusted closes. A symbol that fails is listed under "failed":
 * never fill the gap with a guess.
 */
const fs = require("fs"), path = require("path"), { execFile } = require("child_process");
const root = path.resolve(__dirname, "..");
const BASE = process.env.EP_YAHOO || "https://query1.finance.yahoo.com";
const read = p => JSON.parse(fs.readFileSync(path.join(root, p), "utf8"));
const pct = (a, b) => a != null && b ? +((a / b - 1) * 100).toFixed(1) : null;
const day = s => new Date(s * 1000).toISOString().slice(0, 10);

async function chart(sym) {
  const r = await ask(sym, "2y"); if (r.error || r.hole == null) return r;
  // yesterday's close is missing: a one-day chart carries it as the previous close
  const p = (await ask(sym, "1d")).meta?.chartPreviousClose, i = r.s.length - 1;
  if (p > 0) r.s.splice(i, 0, { d: r.hole, c: p, a: p }); else r.gap = true;
  return r;
}
function ask(sym, range) {
  const url = `${BASE}/v8/finance/chart/${encodeURIComponent(sym)}?range=${range}&interval=1d`;
  return new Promise(res => execFile("curl", ["-sS", "-m", "20", "--retry", "2", "-A", "Mozilla/5.0", url], { maxBuffer: 1 << 26 }, (e, so) => {
    if (e) return res({ sym, error: e.message.split("\n").pop() || "curl failed" });
    try {
      const r = JSON.parse(so).chart, d = r.result?.[0];
      if (!d) return res({ sym, error: r.error?.description || "no data" });
      const q = d.indicators.quote[0].close || [], adj = d.indicators.adjclose?.[0]?.adjclose || q;
      const off = d.meta.gmtoffset || 0;
      const all = (d.timestamp || []).map((t, i) => ({ d: day(t + off), c: q[i], a: adj[i] })), end = all[all.length - 1], m = d.meta;
      // Yahoo often leaves the newest day empty and gives its price only as the market price
      if (end && end.c == null && m.regularMarketPrice > 0 && day(m.regularMarketTime + off) === end.d) end.c = end.a = m.regularMarketPrice;
      const s = all.filter(x => x.c != null && x.a != null), prev = all[all.length - 2];
      if (!s.length && range !== "1d") return res({ sym, error: "no closes" });
      res({ sym, meta: m, s, hole: end?.c != null && prev && prev.c == null ? prev.d : null });
    } catch { res({ sym, error: "unreadable answer" }); }
  }));
}
async function all(syms) {
  const todo = [...new Set(syms)], out = {};
  await Promise.all(Array.from({ length: 5 }, async () => { while (todo.length) { const x = todo.shift(); out[x] = await chart(x); } }));
  return out;
}
function summary(r) {
  const s = r.s, last = s[s.length - 1], back = n => s[s.length - 1 - n]?.a;
  const y = s.slice(-252), hi = Math.max(...y.map(x => x.c)), lo = Math.min(...y.map(x => x.c));
  const ma = s.length >= 200 ? s.slice(-200).reduce((t, x) => t + x.c, 0) / 200 : null;
  return { price: +last.c.toFixed(4), currency: r.meta.currency, asof: last.d, d1: r.gap ? null : pct(last.a, back(1)), w1: pct(last.a, back(5)), m1: pct(last.a, back(21)), m6: pct(last.a, back(126)), y1: pct(last.a, back(251)), from_52w_high: pct(last.c, hi), from_52w_low: pct(last.c, lo), vs_200d_avg: ma ? pct(last.c, ma) : null };
}
// a call is made in the morning, so it starts from the last close before that day
const before = (r, date) => { const p = r.s.filter(x => x.d < date); return p[p.length - 1]; };

/* ---------- --save: what the app draws ---------- */
// Yahoo can leave a split out of old closes, or fix only the last weeks: {d, ratio} in holdings.json
// says it happened, and the jump that is still in the series (if any) says from where to correct
function unsplit(s, { d, ratio }) {
  for (let i = 1; i < s.length; i++) {
    if (s[i].d < minus(d, 90) || Math.abs(Math.log(s[i].c / s[i - 1].c / ratio)) > Math.log(1.4)) continue;
    for (const x of s.slice(0, i)) { x.c *= ratio; x.a *= ratio; }
    return;
  }
}
const benchOf = h => h.bench || (/\.MC$/.test(h.symbol) ? "^IBEX" : /-USD$/.test(h.symbol) && h.symbol !== "BTC-USD" ? "BTC-USD" : "^GSPC");
const minus = (d, n) => day(new Date(d + "T12:00:00Z").getTime() / 1000 - n * 86400);
const SPAN = { w1: 7, m1: 30, m6: 182, y1: 365 };
// one typical move (1 sd, about 2 times out of 3) for each period, in log %, from the year BEFORE it starts
function usual(s, last) {
  const out = {};
  for (const [k, n] of Object.entries(SPAN)) {
    const from = minus(last, n), past = s.filter(x => x.d <= from).slice(-253), inside = s.filter(x => x.d > from).length;
    if (past.length < 61) continue;
    const r = past.slice(1).map((x, i) => Math.log(x.a / past[i].a)), m = r.reduce((a, b) => a + b, 0) / r.length;
    out[k] = +(Math.sqrt(r.reduce((a, b) => a + (b - m) ** 2, 0) / (r.length - 1) * inside) * 100).toFixed(1);
  }
  return out;
}
function market(H, R) {
  const good = [...H.holdings, ...H.macro].filter(x => !R[x.symbol].error), failed = {};
  for (const x of [...H.holdings, ...H.macro]) if (R[x.symbol].error) failed[x.symbol] = R[x.symbol].error;
  const lastOf = x => R[x.symbol].s[R[x.symbol].s.length - 1].d, stocks = good.filter(x => !/-USD$|=X$|=F$/.test(x.symbol));
  const last = (stocks.length ? stocks : good).map(lastOf).sort().pop() || day(Date.now() / 1000), dates = [];
  // every weekday for the last 100 days, Fridays before that
  for (let n = 372; n >= 0; n--) { const d = minus(last, n), wd = new Date(d + "T12:00:00Z").getUTCDay(); if (n === 0 || (n > 100 ? wd === 5 : wd % 6)) dates.push(d); }
  const line = x => {
    const s = R[x.symbol].s, e = s[s.length - 1], y = s.filter(p => p.d > minus(e.d, 365)).map(p => p.c); let j = -1;
    const v = dates.map((d, i) => { while (j + 1 < s.length && s[j + 1].d <= d) j++; const q = i === dates.length - 1 ? e : s[j]; return q && q.d >= minus(d, 10) ? +q.a.toPrecision(5) : null; });
    return { symbol: x.symbol, name: x.name, cur: R[x.symbol].meta.currency, price: +e.c.toPrecision(7), asof: e.d, d1: s.length > 1 && !R[x.symbol].gap ? pct(e.a, s[s.length - 2].a) : null, hi: +Math.max(...y).toPrecision(6), lo: +Math.min(...y).toPrecision(6), sd: usual(s, last), s: v };
  };
  return { at: new Date().toISOString(), dates, holdings: H.holdings.filter(x => good.includes(x)).map(x => ({ ticker: x.ticker, bench: benchOf(x), ...line(x) })), indices: H.macro.filter(x => good.includes(x)).map(line), failed };
}

(async () => {
  const args = process.argv.slice(2), failed = {};
  if (args[0] === "--save") {
    const H = read("cartera/holdings.json"), R = await all([...H.holdings, ...H.macro].map(x => x.symbol));
    for (const h of H.holdings) if (h.split && !R[h.symbol].error) unsplit(R[h.symbol].s, h.split);
    const out = market(H, R);
    if (!out.holdings.length) { console.error("No prices at all: cartera/market.json left as it was."); process.exitCode = 1; return; }
    fs.writeFileSync(path.join(root, "cartera/market.json"), JSON.stringify(out).replace(/\{"(ticker|symbol)"/g, "\n$&") + "\n");
    console.log(`cartera/market.json: ${out.holdings.length} holdings, ${out.indices.length} gauges. Failed: ${Object.entries(out.failed).map(x => x.join(" ")).join(", ") || "none"}`);
    return;
  }
  if (args[0] === "--calls") {
    const { calls } = read("cartera/calls.json"), open = calls.filter(c => c.status === "abierta");
    const R = await all(open.flatMap(c => [c.symbol, c.benchmark]));
    const out = open.map(c => {
      const a = R[c.symbol], b = R[c.benchmark];
      for (const x of [a, b]) if (x.error) failed[x.sym] = x.error;
      if (a.error) return { id: c.id, symbol: c.symbol, error: a.error };
      const p0 = before(a, c.opened), p1 = a.s[a.s.length - 1];
      const b0 = b.error ? null : before(b, c.opened), b1 = b.error ? null : b.s[b.s.length - 1];
      const pc = p0 ? pct(p1.a, p0.a) : null, bp = b0 ? pct(b1.a, b0.a) : null;
      return { id: c.id, symbol: c.symbol, stance: c.stance, opened: c.opened, review: c.review, start_close: p0?.c ?? null, last_close: p1.c, asof: p1.d, pct: pc, bench: c.benchmark, bench_pct: bp, vs_bench: pc != null && bp != null ? +(pc - bp).toFixed(1) : null };
    });
    console.log(JSON.stringify({ calls: out, failed }, null, 1));
  } else {
    const H = args.length ? null : read("cartera/holdings.json");
    const list = H ? [...H.holdings, ...H.macro] : args.map(symbol => ({ symbol }));
    const R = await all(list.map(x => x.symbol)), row = x => { const r = R[x.symbol]; if (r.error) { failed[x.symbol] = r.error; return null; } return { name: x.name, symbol: x.symbol, ...summary(r) }; };
    const out = H ? { holdings: H.holdings.map(row).filter(Boolean), macro: H.macro.map(row).filter(Boolean) } : { quotes: list.map(row).filter(Boolean) };
    console.log(JSON.stringify({ ...out, failed }, null, 1));
  }
  if (Object.keys(failed).length) process.exitCode = 1;
})();
