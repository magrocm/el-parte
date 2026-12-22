#!/usr/bin/env node
/*
 * El Parte — prices for the adviser, from Yahoo's public chart data.
 *   node tools/prices.js            every holding and macro gauge in cartera/holdings.json
 *   node tools/prices.js --calls    how each call in cartera/calls.json has done against its benchmark
 *   node tools/prices.js NVDA ^VIX  any symbols
 * Changes use split- and dividend-adjusted closes. A symbol that fails is listed under "failed":
 * never fill the gap with a guess.
 */
const fs = require("fs"), path = require("path"), { execFile } = require("child_process");
const root = path.resolve(__dirname, "..");
const BASE = process.env.EP_YAHOO || "https://query1.finance.yahoo.com";
const read = p => JSON.parse(fs.readFileSync(path.join(root, p), "utf8"));
const pct = (a, b) => a != null && b ? +((a / b - 1) * 100).toFixed(1) : null;
const day = s => new Date(s * 1000).toISOString().slice(0, 10);

function chart(sym) {
  const url = `${BASE}/v8/finance/chart/${encodeURIComponent(sym)}?range=2y&interval=1d`;
  return new Promise(res => execFile("curl", ["-sS", "-m", "20", "--retry", "2", "-A", "Mozilla/5.0", url], { maxBuffer: 1 << 26 }, (e, so) => {
    if (e) return res({ sym, error: e.message.split("\n").pop() || "curl failed" });
    try {
      const r = JSON.parse(so).chart, d = r.result?.[0];
      if (!d) return res({ sym, error: r.error?.description || "no data" });
      const q = d.indicators.quote[0].close || [], adj = d.indicators.adjclose?.[0]?.adjclose || q;
      const off = d.meta.gmtoffset || 0;
      const s = (d.timestamp || []).map((t, i) => ({ d: day(t + off), c: q[i], a: adj[i] })).filter(x => x.c != null && x.a != null);
      if (!s.length) return res({ sym, error: "no closes" });
      res({ sym, meta: d.meta, s });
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
  return { price: +last.c.toFixed(4), currency: r.meta.currency, asof: last.d, d1: pct(last.a, back(1)), w1: pct(last.a, back(5)), m1: pct(last.a, back(21)), m6: pct(last.a, back(126)), y1: pct(last.a, back(251)), from_52w_high: pct(last.c, hi), from_52w_low: pct(last.c, lo), vs_200d_avg: ma ? pct(last.c, ma) : null };
}
// a call is made in the morning, so it starts from the last close before that day
const before = (r, date) => { const p = r.s.filter(x => x.d < date); return p[p.length - 1]; };

(async () => {
  const args = process.argv.slice(2), failed = {};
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
