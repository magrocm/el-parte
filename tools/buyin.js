#!/usr/bin/env node
/*
 * El Parte — how Carlos is doing against what he paid, for "Desde que compraste" in Cartera.
 *   node tools/buyin.js export.csv            from Trade Republic's transactions CSV: writes cartera/mine.json
 *   node tools/buyin.js --set IAG=1.23 ...    a holding bought elsewhere: his price in euros per share AS IT IS TODAY
 *                                             (after any split). Marked as approximate, and kept by later runs
 * Run "node tools/prices.js --save" first: it uses those prices. Only Carlos updates this, by bringing a new export.
 * The repo is public: mine.json holds percentages only. Never commit the CSV, an average, an amount or a weight.
 */
const fs = require("fs"), path = require("path"), root = path.resolve(__dirname, "..");
const read = p => JSON.parse(fs.readFileSync(path.join(root, p), "utf8"));

function parseCSV(txt) {
  const rows = []; let r = [], f = "", q = false; txt = txt.replace(/^\uFEFF/, "");
  for (let i = 0; i < txt.length; i++) {
    const c = txt[i];
    if (q) { if (c !== '"') f += c; else if (txt[i + 1] === '"') { f += c; i++; } else q = false; }
    else if (c === '"') q = true;
    else if (c === ",") { r.push(f); f = ""; }
    else if (c === "\n") { r.push(f.replace(/\r$/, "")); rows.push(r); r = []; f = ""; }
    else f += c;
  }
  if (f || r.length) { r.push(f.replace(/\r$/, "")); rows.push(r); }
  const h = rows.shift() || []; return rows.filter(x => x.length === h.length).map(x => Object.fromEntries(h.map((k, i) => [k, x[i]])));
}
// Average cost, fees included (as Trade Republic counts it). Selling leaves the average alone. Coins sent to another wallet are
// still his; coins received for nothing (staking, or from another wallet) have no known price, so they don't count.
function buyIns(rows) {
  if (!rows.length || ["datetime", "date", "type", "symbol", "shares", "amount", "fee"].some(k => !(k in rows[0]))) throw new Error("format");
  const P = {}, moved = {}, num = v => parseFloat(v) || 0, EPS = 1e-6; let upto = "";
  const at = x => { const p = P[x.symbol] ||= {n:0, c:0, name:""}; p.name = x.name || p.name; return p; };
  const take = (p, n) => { const k = p.n > 0 ? Math.min(1, n / p.n) : 0, c = p.c * k; p.n -= p.n * k; p.c -= c; if (p.n < EPS) p.n = p.c = 0; return c; };
  // within a corporate action, what leaves comes before what arrives
  const key = x => x.category === "CORPORATE_ACTION" ? x.datetime + (num(x.shares) < 0 ? "0" : "1") : x.datetime;
  for (const x of [...rows].sort((a, b) => key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0)) {
    if (x.date > upto) upto = x.date;
    if (!x.symbol) continue;
    const n = num(x.shares);
    if (x.type === "BUY") { const p = at(x); p.n += n; p.c += -num(x.amount) - num(x.fee); }
    else if (x.type === "SELL") take(at(x), Math.abs(n));
    else if (x.category === "CORPORATE_ACTION") { // a split: the cost follows the shares, even to a new ISIN
      const k = x.date + x.type;
      if (n < 0) moved[k] = (moved[k] || 0) + take(at(x), -n); else if (n > 0) { const p = at(x); p.n += n; p.c += moved[k] || 0; moved[k] = 0; }
    }
  }
  const held = Object.entries(P).filter(([, p]) => p.n > 0 && p.c > 0), all = held.reduce((a, [, p]) => a + p.c, 0);
  if (!held.length) throw new Error("empty");
  return {upto, by:Object.fromEntries(held.map(([k, p]) => [k, {name:p.name, avg:+(p.c / p.n).toPrecision(8), w:+(p.c / all).toFixed(5)}]))};
}

module.exports = { parseCSV, buyIns };
if (require.main === module) {
  const args = process.argv.slice(2), M = read("cartera/market.json"), H = read("cartera/holdings.json").holdings, file = path.join(root, "cartera/mine.json");
  const old = fs.existsSync(file) ? read("cartera/mine.json") : { holdings: {} }, fx = M.indices.find(x => x.symbol === "EURUSD=X")?.price;
  const eurOf = h => { const x = M.holdings.find(o => o.ticker === h?.ticker && o.symbol === h.symbol); return !x ? null : x.cur === "EUR" ? x.price : x.cur === "USD" && fx ? x.price / fx : null; };
  const row = (eur, avg) => ({ pct: +((eur / avg - 1) * 100).toFixed(1), eur: +eur.toPrecision(6) }), asof = M.at.slice(0, 10), known = new Set(H.map(h => h.ticker));
  const keep = f => Object.fromEntries(Object.entries(old.holdings).filter(([k, o]) => known.has(k) && f(o)));
  let holdings, total = old.total;
  if (args[0] === "--set") {
    holdings = keep(() => true);
    for (const a of args.slice(1)) {
      const [k, v] = a.split("="), eur = eurOf(H.find(h => h.ticker === k)); if (!eur || !(v > 0)) { console.error(`${k}: no price here, or not TICKER=euros`); process.exit(1); }
      holdings[k] = { ...row(eur, +v), approx: true };
    }
  } else if (args[0]) {
    const { by, upto } = buyIns(parseCSV(fs.readFileSync(args[0], "utf8"))), without = []; let w = 0, sum = 0;
    holdings = keep(o => o.approx);
    for (const [k, b] of Object.entries(by)) {
      const h = H.find(o => (o.isin || o.ticker) === k), eur = eurOf(h); if (!eur) { without.push(h?.name || b.name || k); continue; }
      holdings[h.ticker] = row(eur, b.avg); w += b.w; sum += b.w * (eur / b.avg - 1) * 100;
    }
    total = { pct: +(sum / w).toFixed(1), asof, without };
    console.log(`Purchases up to ${upto}. Without a price: ${without.join(", ") || "none"}`);
  } else { console.error("node tools/buyin.js export.csv | --set TICKER=euros"); process.exit(1); }
  if (total) total.without = [...new Set([...total.without, ...Object.keys(holdings).filter(k => holdings[k].approx).map(k => H.find(h => h.ticker === k).name)])];
  fs.writeFileSync(file, JSON.stringify({ total, holdings }, null, 1).replace(/\{\s+("pct")/g, "{$1").replace(/,\s+("eur"|"approx"|"asof")/g, ", $1").replace(/(\d|true)\s+\}/g, "$1}") + "\n");
  console.log(`cartera/mine.json: ${Object.keys(holdings).length} holdings`);
}
