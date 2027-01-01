#!/usr/bin/env node
/*
 * El Parte — check before you push.
 *   node tools/check.js                 validate all data + render the latest edition
 *   node tools/check.js --shot out.png  also save a full-page screenshot there
 *   node tools/check.js --src tools/fixture.json   render a specific edition file
 *   node tools/check.js --src tools/fixture.json --ledger tools/fixture-ledger.json --desk tools/fixture-desk.json
 *   node tools/check.js --shot-team t.png  screenshot the Redacción page too
 *   add --radar tools/fixture-radar.json --watch tools/fixture-watch.json --shot-radar r.png
 *   and --cartera tools/fixture-cartera.json --calls tools/fixture-calls.json --shot-cartera c.png
 *   and --market tools/fixture-market.json --expect tools/fixture-expect.json (invented prices, to see the charts)
 *   node tools/check.js --lesson crypto-dh --shot-lesson dir   open every step of one Aula lesson and
 *     save screenshots there (--dark for dark mode). Without --lesson, the 3 newest are opened;
 *     --all-lessons opens all. --shot-aula a.png saves the Aula's front page.
 *   --shot-mini m.png saves the chart inside a story.
 *   --shot-sync s.png saves Hoy when GitHub refuses the key.
 *   node tools/check.js --no-render     data checks only
 * Exit code 1 means: don't push.
 */
const fs = require("fs"), path = require("path"), http = require("http");
const root = path.resolve(__dirname, "..");
const args = process.argv.slice(2);
const opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const errors = [], warns = [];
const rel = p => path.relative(root, p);

function readJSON(p) {
  try { return JSON.parse(fs.readFileSync(path.join(root, p), "utf8")); }
  catch (e) { errors.push(`${p}: ${e.message}`); return null; }
}
const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s || "");
const isUrl = s => { try { return /^https?:$/.test(new URL(s).protocol); } catch { return false; } };

function checkItem(it, where, ids) {
  if (!it || typeof it !== "object") { errors.push(`${where}: item is not an object`); return; }
  for (const k of ["id", "title", "summary"]) if (!it[k] || typeof it[k] !== "string") errors.push(`${where}: missing "${k}"`);
  if (it.id) { if (ids.has(it.id)) errors.push(`${where}: duplicate id ${it.id}`); ids.add(it.id); }
  if (!Array.isArray(it.sources) || !it.sources.length) errors.push(`${where} (${it.id}): needs at least one source`);
  else it.sources.forEach((s, i) => { if (!s || !isUrl(s.url)) errors.push(`${where} (${it.id}): source ${i} has no valid url`); });
  if (it.summary && it.summary.length > 900) warns.push(`${where} (${it.id}): summary is long (${it.summary.length} chars)`);
  if (it.chart !== undefined) checkChart(it.chart, `${where} (${it.id}) chart`);
  if (it.tickers != null && (!Array.isArray(it.tickers) || it.tickers.some(t => typeof t !== "string" || t.includes(",")))) errors.push(`${where} (${it.id}): "tickers" must be a list like ["BYDDF"]`);
  if (it.lang !== undefined && !["es", "en"].includes(it.lang)) errors.push(`${where} (${it.id}): "lang" must be "es" or "en"`);
}
function checkChart(c, where) {
  if (!c || typeof c !== "object") return errors.push(`${where}: must be an object`);
  if (!["bar", "line", "hbar"].includes(c.type)) errors.push(`${where}: "type" must be bar, line or hbar`);
  if (!Array.isArray(c.data) || c.data.length < 2 || c.data.length > 12) errors.push(`${where}: "data" needs 2–12 [label, number] pairs`);
  else c.data.forEach((d, i) => { if (!Array.isArray(d) || d.length !== 2 || typeof d[1] !== "number" || !isFinite(d[1])) errors.push(`${where}: data ${i} must be [label, number]`); });
  if (c.type === "line" && Array.isArray(c.data) && c.data.length < 4) warns.push(`${where}: a line wants 4+ points (use bar for fewer)`);
  if (!c.source || !isUrl(c.source.url)) errors.push(`${where}: needs "source" with a real url`);
  if (c.highlight != null && Array.isArray(c.data) && !c.data.some(d => Array.isArray(d) && String(d[0]) === String(c.highlight))) errors.push(`${where}: "highlight" ${c.highlight} isn't one of the labels`);
}

function checkEdition(p, allIds) {
  const ed = readJSON(p); if (!ed) return null;
  const base = path.basename(p, ".json");
  if (!isDate(ed.date)) errors.push(`${p}: bad "date"`);
  else if (isDate(base) && ed.date !== base) errors.push(`${p}: date ${ed.date} doesn't match the file name`);
  if (typeof ed.number !== "number") errors.push(`${p}: "number" must be a number`);
  if (!Array.isArray(ed.essential) || !ed.essential.length) errors.push(`${p}: "essential" must be a non-empty array`);
  else if (ed.essential.length > 4) warns.push(`${p}: "essential" has ${ed.essential.length} lines (aim for 3)`);
  if (!Array.isArray(ed.sections) || !ed.sections.length) errors.push(`${p}: "sections" must be a non-empty array`);
  let n = 0; const ids = new Set();
  (ed.sections || []).forEach((s, si) => {
    if (!s.title) errors.push(`${p}: section ${si} needs a "title"`);
    if (!Array.isArray(s.items)) errors.push(`${p}: section ${s.title || si} needs "items"`);
    else s.items.forEach((it, ii) => { n++; checkItem(it, `${p} [${s.title || si} #${ii + 1}]`, ids); });
  });
  if (allIds) for (const id of ids) { if (allIds.has(id)) errors.push(`${p}: id ${id} was already used in ${allIds.get(id)}`); else allIds.set(id, p); }
  if (ed.pulse !== undefined) {
    if (!Array.isArray(ed.pulse)) errors.push(`${p}: "pulse" must be an array`);
    else ed.pulse.forEach((x, i) => {
      if (!x.label || !x.value) errors.push(`${p}: pulse ${i} needs label and value`);
      if (x.source && !isUrl(x.source)) errors.push(`${p}: pulse ${i} has a bad source url`);
    });
  }
  (ed.threads || []).forEach(t => { if (!t.id || !fs.existsSync(path.join(root, "threads", t.id + ".md"))) errors.push(`${p}: thread "${t.id}" has no threads/${t.id}.md`); });
  if (ed.ask && (!ed.ask.id || !ed.ask.q || !Array.isArray(ed.ask.options) || ed.ask.options.length < 2)) errors.push(`${p}: "ask" needs id, q and at least 2 options`);
  if (n > 14) warns.push(`${p}: ${n} items is a lot for a 5–8 minute read`);
  return { ed, n };
}

/* ---------- data ---------- */
const allIds = new Map();
const index = readJSON("editions/index.json");
const edFiles = fs.readdirSync(path.join(root, "editions")).filter(f => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
let latest = null;
if (index) {
  if (!Array.isArray(index.editions)) errors.push(`editions/index.json: needs an "editions" array`);
  else {
    const dates = index.editions.map(e => e.date);
    const sorted = [...dates].sort().reverse();
    if (dates.join() !== sorted.join()) errors.push(`editions/index.json: must be sorted newest first`);
    if (new Set(dates).size !== dates.length) errors.push(`editions/index.json: duplicate dates`);
    index.editions.forEach(e => {
      if (!isDate(e.date)) errors.push(`editions/index.json: bad date ${e.date}`);
      else if (!edFiles.includes(e.date + ".json")) errors.push(`editions/index.json: lists ${e.date} but editions/${e.date}.json doesn't exist`);
    });
    edFiles.forEach(f => { if (!dates.includes(f.slice(0, 10))) warns.push(`editions/${f} exists but isn't in editions/index.json`); });
    latest = dates[0] || null;
  }
}
let latestN = 0;
for (const f of edFiles) { const r = checkEdition("editions/" + f, allIds); if (r && f.slice(0, 10) === latest) latestN = r.n; }

const deskDir = path.join(root, "desk");
for (const f of fs.existsSync(deskDir) ? fs.readdirSync(deskDir).filter(f => f.endsWith(".json")) : []) {
  const p = "desk/" + f, d = readJSON(p); if (!d) continue;
  if (d.date && d.date !== f.slice(0, 10)) errors.push(`${p}: date doesn't match the file name`);
  if (!Array.isArray(d.candidates)) { errors.push(`${p}: needs a "candidates" array`); continue; }
  if (d.meta?.beats !== undefined && (!Array.isArray(d.meta.beats) || d.meta.beats.some(b => !b || !b.name))) errors.push(`${p}: meta.beats must be [{name, model, candidates}]`);
  const ids = new Set();
  d.candidates.forEach((c, i) => checkItem(c, `${p} #${i + 1}`, ids));
}

const ledger = readJSON("ideas/ledger.json");
const ideaIds = new Set();
if (ledger) {
  if (!Array.isArray(ledger.ideas)) errors.push(`ideas/ledger.json: needs an "ideas" array`);
  else ledger.ideas.forEach((i, n) => {
    if (!i.id || !i.title) errors.push(`ideas/ledger.json: idea ${n} needs id and title`);
    if (ideaIds.has(i.id)) errors.push(`ideas/ledger.json: duplicate id ${i.id}`);
    ideaIds.add(i.id);
    if (i.rating && !["love", "like", "meh", "no"].includes(i.rating)) errors.push(`ideas/ledger.json: ${i.id} has an unknown rating "${i.rating}"`);
    if (i.parent && !ledger.ideas.some(x => x.id === i.parent)) warns.push(`ideas/ledger.json: ${i.id} has parent ${i.parent}, which isn't in the ledger`);
  });
  if (ledger.lines !== undefined && !Array.isArray(ledger.lines)) errors.push(`ideas/ledger.json: "lines" must be an array`);
}
for (const f of edFiles) {
  const ed = (() => { try { return JSON.parse(fs.readFileSync(path.join(root, "editions", f), "utf8")); } catch { return null; } })();
  for (const s of ed?.sections || []) for (const it of s.items || [])
    if (it.kind === "idea" && (!it.idea || !ideaIds.has(it.idea))) errors.push(`editions/${f}: idea item ${it.id} needs "idea" set to an id that exists in ideas/ledger.json`);
}

const th = readJSON("threads/index.json");
if (th) {
  if (!Array.isArray(th.threads)) errors.push(`threads/index.json: needs a "threads" array`);
  else th.threads.forEach(t => {
    if (!t.id || !t.title) errors.push(`threads/index.json: every thread needs id and title`);
    else if (!fs.existsSync(path.join(root, "threads", t.id + ".md"))) errors.push(`threads/index.json: threads/${t.id}.md is missing`);
  });
}
/* radar: the scans and the trends it follows */
const isTime = s => typeof s === "string" && !isNaN(new Date(s)) && /T/.test(s);
function checkIndex(dir, key, idKey, extra) {
  const x = readJSON(`${dir}/index.json`), list = x?.[key];
  if (!Array.isArray(list)) { errors.push(`${dir}/index.json: needs a "${key}" array`); return; }
  const ids = list.map(e => e[idKey]);
  if (new Set(ids).size !== ids.length) errors.push(`${dir}/index.json: duplicate entries`);
  if (ids.join() !== [...ids].sort().reverse().join()) errors.push(`${dir}/index.json: must be newest first`);
  list.forEach(e => { if (!fs.existsSync(path.join(root, dir, e[idKey] + ".json"))) errors.push(`${dir}/index.json: ${dir}/${e[idKey]}.json doesn't exist`); extra(e); });
  for (const f of fs.readdirSync(path.join(root, dir))) if (/^\d{4}-\d{2}-\d{2}/.test(f) && !ids.includes(f.replace(/\.json$/, ""))) errors.push(`${dir}/${f} isn't in ${dir}/index.json, so the app won't show it`);
}
const newIds = new Set();
function checkScan(p) {
  const d = readJSON(p); if (!d) return;
  if (!/^\d{4}-\d{2}-\d{2}-(1am|2pm)$/.test(d.id || "")) errors.push(`${p}: "id" must be DATE-1am or DATE-2pm`);
  if (!isTime(d.at)) errors.push(`${p}: "at" must be an ISO time`);
  if (!d.summary) errors.push(`${p}: needs a one-line "summary"`);
  if (!Array.isArray(d.signals)) return errors.push(`${p}: needs a "signals" array (it can be empty)`);
  if (d.signals.length > 6) warns.push(`${p}: ${d.signals.length} signals is a lot; keep the best`);
  d.signals.forEach((g, i) => {
    const w = `${p} signal ${i + 1}`; checkItem(g, w, newIds);
    if (!["naciendo", "subiendo", "masivo"].includes(g.stage)) errors.push(`${w}: "stage" must be naciendo, subiendo or masivo`);
    if (!["confirmado", "parcial", "rumor"].includes(g.check)) errors.push(`${w}: "check" must be confirmado, parcial or rumor`);
    if (![1, 2, 3].includes(g.heat)) errors.push(`${w}: "heat" must be 1, 2 or 3`);
    if (!g.metrics) errors.push(`${w}: needs "metrics": what shows it's moving`);
  });
}
checkIndex("radar", "scans", "id", e => { if (!isTime(e.at) || !e.summary) errors.push(`radar/index.json: ${e.id} needs "at" and "summary"`); });
for (const f of fs.readdirSync(path.join(root, "radar"))) if (/^\d{4}/.test(f)) checkScan("radar/" + f);
function checkWatch(p) {
  const w = readJSON(p); if (!w) return;
  if (!Array.isArray(w.trends)) return errors.push(`${p}: needs a "trends" array`);
  w.trends.forEach(t => {
    if (!t.id || !t.title || !isTime(t.first_seen) || !Array.isArray(t.log) || t.log.some(l => !isTime(l.at) || !l.t)) errors.push(`${p}: ${t.id || "a trend"} needs id, title, first_seen (ISO) and log [{at (ISO), t}]`);
    if (t.verdict != null && !["cuajó", "se apagó"].includes(t.verdict)) errors.push(`${p}: ${t.id} verdict must be null, "cuajó" or "se apagó"`);
  });
}
checkWatch("radar/watch.json");

/* cartera: the adviser's notes and its scoreboard */
const STANCES = ["reforzar", "mantener", "vigilar", "reducir", "explorar"];
function checkNote(p) {
  const d = readJSON(p); if (!d) return;
  if (!isDate(d.date)) errors.push(`${p}: bad "date"`);
  if (!d.headline) errors.push(`${p}: needs a "headline"`);
  if (!Array.isArray(d.views) || !d.views.length) return errors.push(`${p}: needs "views"`);
  d.views.forEach((x, i) => {
    const w = `${p} view ${i + 1} (${x.ticker})`, act = x.stance !== "mantener" || x.changed;
    if (!STANCES.includes(x.stance)) errors.push(`${w}: "stance" must be one of ${STANCES.join(", ")}`);
    if (!x.id || !x.ticker || !x.name || !x.summary) errors.push(`${w}: needs id, ticker, name and summary`);
    if (newIds.has(x.id)) errors.push(`${w}: duplicate id ${x.id}`); newIds.add(x.id);
    if (act && (!x.bull || !x.bear || !x.trigger || ![1, 2, 3].includes(x.conviction) || !x.sources?.length || x.sources.some(s => !isUrl(s.url)))) errors.push(`${w}: anything but an unchanged "mantener" needs bull, bear, trigger, conviction 1–3 and real sources`);
  });
  for (const x of d.macro || []) if (!x.label || !x.now || !x.means) errors.push(`${p}: every macro line needs label, now and means`);
  for (const x of d.calendar || []) if (!isDate(x.d) || !x.t) errors.push(`${p}: every calendar line needs d (date) and t`);
  for (const x of d.answers || []) if (!x.q || !x.a) errors.push(`${p}: every answer needs q and a`);
}
function checkCalls(p) {
  const c = readJSON(p); if (!c) return;
  if (!Array.isArray(c.calls)) return errors.push(`${p}: needs a "calls" array`);
  const ids = new Set();
  c.calls.forEach(x => {
    if (!x.id || ids.has(x.id)) errors.push(`${p}: missing or duplicate id ${x.id}`); ids.add(x.id);
    for (const k of ["symbol", "name", "benchmark", "thesis", "wrong_if"]) if (!x[k]) errors.push(`${p}: ${x.id} needs "${k}"`);
    if (!STANCES.includes(x.stance) || !isDate(x.opened) || !isDate(x.review)) errors.push(`${p}: ${x.id} needs a valid stance, opened and review`);
    if (!["abierta", "cerrada"].includes(x.status)) errors.push(`${p}: ${x.id} status must be abierta or cerrada`);
    if (x.status === "cerrada" && (!isDate(x.result?.date) || typeof x.result?.pct !== "number" || !["acertó", "falló", "tablas"].includes(x.result?.verdict))) errors.push(`${p}: ${x.id} is closed, so it needs result {date, pct, bench_pct, verdict, lesson}`);
  });
}
checkIndex("cartera", "notes", "date", e => { if (!e.headline) errors.push(`cartera/index.json: ${e.date} needs a "headline"`); });
for (const f of fs.readdirSync(path.join(root, "cartera"))) if (/^\d{4}/.test(f)) checkNote("cartera/" + f);
checkCalls("cartera/calls.json");
const holdings = readJSON("cartera/holdings.json");
if (holdings && (!Array.isArray(holdings.holdings) || holdings.holdings.some(h => !h.ticker || !h.symbol || !h.name))) errors.push(`cartera/holdings.json: every holding needs ticker, symbol and name`);
const tickers = new Set((holdings?.holdings || []).map(h => h.ticker));
if (latest) for (const it of (readJSON(`editions/${latest}.json`)?.sections || []).flatMap(s => s.items || [])) for (const t of Array.isArray(it.tickers) ? it.tickers : []) if (!tickers.has(t)) warns.push(`editions/${latest}.json (${it.id}): ${t} isn't a ticker in cartera/holdings.json, so it shows no chart`);
function checkMarket(p) { // written by tools/prices.js --save; absent until its first run
  if (!fs.existsSync(path.join(root, p))) return warns.push(`${p} doesn't exist yet: Cartera shows no charts (node tools/prices.js --save)`);
  const m = readJSON(p); if (!m) return;
  if (!isTime(m.at) || !Array.isArray(m.dates) || m.dates.length < 2 || m.dates.some(d => !isDate(d)) || m.dates.join() !== [...m.dates].sort().join()) return errors.push(`${p}: needs "at" and "dates" in order. Write it with tools/prices.js --save, never by hand`);
  const all = [...(m.holdings || []), ...(m.indices || [])], syms = new Set(all.map(x => x.symbol));
  for (const x of all) {
    if (!x.symbol || !x.name || !(x.price > 0) || !Array.isArray(x.s) || x.s.length !== m.dates.length || x.s.some(v => v !== null && !(v > 0))) errors.push(`${p}: ${x.symbol} needs name, price and one close (or null) per date`);
    if (x.ticker && !tickers.has(x.ticker)) warns.push(`${p}: ${x.ticker} isn't in cartera/holdings.json any more`);
    if (x.bench && !syms.has(x.bench)) warns.push(`${p}: ${x.symbol} is compared with ${x.bench}, which has no prices`);
  }
}
function checkExpect(p) { // what analysts expect, kept by the adviser
  if (!fs.existsSync(path.join(root, p))) return;
  const e = readJSON(p); if (!e) return;
  if (!e.stocks || typeof e.stocks !== "object") return errors.push(`${p}: needs "stocks": {TICKER: {…}}`);
  for (const [t, x] of Object.entries(e.stocks)) {
    const w = `${p} ${t}`, num = v => typeof v === "number" && isFinite(v);
    if (!tickers.has(t)) errors.push(`${w}: isn't a ticker in cartera/holdings.json`);
    if (x.target != null && (!num(x.target) || ((x.low != null || x.high != null) && (!num(x.low) || !num(x.high) || x.low > x.target || x.target > x.high)) || !isDate(x.asof) || !isUrl(x.source?.url))) errors.push(`${w}: a target needs asof and a real source, and low ≤ target ≤ high if there's a range`);
    if (x.results && (!Array.isArray(x.results) || x.results.length > 4 || x.results.some(r => !r.q || !num(r.exp) || !num(r.real)) || !isUrl(x.results_source?.url))) errors.push(`${w}: results needs 1–4 of {q, exp, real} and results_source`);
    if (x.next && !isDate(x.next.d)) errors.push(`${w}: next needs d (date)`);
  }
}
function checkMine() { // percentages only: the repo is public
  const { parseCSV, buyIns } = require("./buyin.js"), got = buyIns(parseCSV(fs.readFileSync(path.join(__dirname, "fixture-buyin.csv"), "utf8"))).by; // invented purchases
  const want = { BTC: 45050, US02079K3059: 100.25, US5949724083: 50, XX0000000003: 10 };
  for (const k of new Set([...Object.keys(got), ...Object.keys(want)])) if (!got[k] || !want[k] || Math.abs(got[k].avg / want[k] - 1) > 1e-6) errors.push(`tools/buyin.js: average of ${k} is ${got[k]?.avg}, expected ${want[k]}`);
  const p = "cartera/mine.json"; if (!fs.existsSync(path.join(root, p))) return;
  const m = readJSON(p); if (!m) return;
  const extra = (o, ok) => Object.keys(o || {}).filter(k => !ok.includes(k));
  if (extra(m, ["total", "holdings"]).length || extra(m.total, ["pct", "asof", "without"]).length) errors.push(`${p}: only percentages belong here (the repo is public)`);
  for (const [k, o] of Object.entries(m.holdings || {})) {
    if (extra(o, ["pct", "eur", "approx"]).length || !Number.isFinite(o.pct) || !(o.eur > 0)) errors.push(`${p}: ${k} needs pct and eur (the market price that day), and nothing else but approx`);
    if (!tickers.has(k)) warns.push(`${p}: ${k} isn't in cartera/holdings.json any more`);
  }
}
checkMine();
checkMarket(opt("--market") || "cartera/market.json");
checkExpect(opt("--expect") || "cartera/expect.json");
if (opt("--radar")) checkScan(opt("--radar"));
if (opt("--watch")) checkWatch(opt("--watch"));
if (opt("--cartera")) checkNote(opt("--cartera"));
if (opt("--calls")) checkCalls(opt("--calls"));

/* aula: map, lessons, visuals, learner */
const amap = readJSON("aula/map.json"), lessons = {};
if (amap) {
  const nodes = Array.isArray(amap.nodes) ? amap.nodes : [], tracks = Array.isArray(amap.tracks) ? amap.tracks : [], by = new Map(nodes.map(n => [n.id, n]));
  if (!nodes.length || !tracks.length || tracks.length > 5) errors.push("aula/map.json: needs nodes and 1–5 tracks");
  if (!isTime(amap.updated)) errors.push('aula/map.json: "updated" must be an ISO time');
  if (by.size !== nodes.length) errors.push("aula/map.json: duplicate node ids");
  for (const t of tracks) { const n = nodes.filter(x => x.track === t.id).length; if (!n || n > 9) errors.push(`aula/map.json: track ${t.id} has ${n} nodes (1–9)`); }
  const seen = {}, loop = id => { if (seen[id] === 1) return true; if (seen[id] === 2) return false; seen[id] = 1; const bad = (by.get(id)?.needs || []).some(loop); seen[id] = 2; return bad; };
  for (const n of nodes) {
    const w = `aula/map.json ${n.id}`;
    if (!/^[a-z0-9-]+$/.test(n.id || "") || !n.title || !n.hook) errors.push(`${w}: needs id, title and hook`);
    if (!tracks.some(t => t.id === n.track)) errors.push(`${w}: unknown track ${n.track}`);
    for (const x of n.needs || []) if (!by.has(x)) errors.push(`${w}: needs ${x}, which isn't on the map`);
    if (loop(n.id)) errors.push(`${w}: its "needs" go round in a loop`);
    const has = fs.existsSync(path.join(root, "aula/lessons", n.id + ".json"));
    if (!!n.lesson !== has) errors.push(`${w}: "lesson" is ${!!n.lesson} but the file ${has ? "exists" : "doesn't exist"}`);
    if (has) lessons[n.id] = checkLesson(n);
  }
  for (const f of fs.readdirSync(path.join(root, "aula/lessons"))) if (!by.has(f.replace(/\.json$/, ""))) errors.push(`aula/lessons/${f} isn't on the map`);
  const l = readJSON("aula/learner.json");
  if (l) {
    for (const x of l.next || []) if (!by.get(x.id)?.lesson || !x.why) errors.push(`aula/learner.json: next ${x.id} needs a written lesson and a why`);
    for (const x of l.answers || []) if (!x.q || !x.a) errors.push("aula/learner.json: every answer needs q and a");
    for (const x of l.log || []) if (!isDate(x.d) || !x.t) errors.push("aula/learner.json: every log line needs d (date) and t");
    for (const k of Object.keys(l.lessons || {})) if (!by.has(k)) errors.push(`aula/learner.json: unknown lesson ${k}`);
    if (l.signals_until && !isTime(l.signals_until)) errors.push('aula/learner.json: "signals_until" must be an ISO time');
  }
}
function checkTex(txt, w) {
  let katex; try { katex = require(path.join(root, "aula/katex/katex.min.js")); } catch { return errors.push("aula/katex/katex.min.js doesn't load"); }
  const t = String(txt || "").replace(/\\\$/g, ""), m = [...t.matchAll(/\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g)];
  for (const x of m) try { katex.renderToString(x[1] || x[2], { throwOnError: true, displayMode: !!x[1] }); } catch (e) { errors.push(`${w}: bad maths ${x[0]}: ${e.message}`); }
  if (t.replace(/\$\$[\s\S]+?\$\$|\$[^$\n]+?\$/g, "").includes("$")) errors.push(`${w}: a $ without its pair (write \\$ for dollars)`);
}
function checkLesson(n) {
  const p = `aula/lessons/${n.id}.json`, L = readJSON(p); if (!L) return null;
  for (const k of ["id", "track", "title"]) if (L[k] !== n[k]) errors.push(`${p}: "${k}" doesn't match the map`);
  if (L.version !== n.version || L.updated !== n.updated || L.minutes !== n.min) errors.push(`${p}: version, updated and minutes must match the map (min)`);
  if (!isTime(L.updated) || !(L.version >= 1) || !L.hook) errors.push(`${p}: needs hook, version and updated`);
  if (!Array.isArray(L.recap) || L.recap.length < 2 || L.recap.length > 5) errors.push(`${p}: "recap" needs 2–5 lines`);
  else L.recap.forEach(x => checkTex(x, p + " recap"));
  if (!Array.isArray(L.sources) || L.sources.some(x => !x.name || !isUrl(x.url))) errors.push(`${p}: "sources" must be [{name, url}]`);
  if (!Array.isArray(L.steps) || L.steps.length < 4 || L.steps.length > 14) { errors.push(`${p}: needs 4–14 steps`); return L; }
  const ids = new Set(); let asks = 0, longest = 0;
  L.steps.forEach((s, i) => {
    const w = `${p} step ${i + 1}`;
    for (const k of ["h", "md", "q", "why", "hint", "deep", "after", "goal"]) checkTex(s[k], w);
    if (s.viz && (!/^[\w-]+$/.test(s.viz) || !fs.existsSync(path.join(root, "aula/visuals", s.viz + ".js")))) errors.push(`${w}: aula/visuals/${s.viz}.js doesn't exist`);
    if (s.t === "say" || s.t === "play") { if (!s.h || !s.md) errors.push(`${w}: needs h and md`); if (s.t === "play" && (!s.viz || !s.goal)) errors.push(`${w}: a "play" step needs viz and goal`); if ((s.md || "").length > 900) warns.push(`${w}: long for one screen (${s.md.length} characters)`); }
    else if (s.t === "ask" || s.t === "num") {
      if (!/^[\w-]+$/.test(s.id || "") || ids.has(s.id)) errors.push(`${w}: needs its own question id`); ids.add(s.id);
      if (!s.q) errors.push(`${w}: needs "q"`);
      if (s.t === "num" && (typeof s.answer !== "number" || !s.why)) errors.push(`${w}: needs a numeric answer and why`);
      if (s.t === "ask") {
        const o = s.options || [];
        if (o.length < 2 || o.length > 4 || o.filter(x => x.ok === true).length !== 1 || o.some(x => !x.t || !x.why)) errors.push(`${w}: needs 2–4 options with t and why, exactly one of them ok`);
        else { asks++; o.forEach(x => { checkTex(x.t, w); checkTex(x.why, w); }); const g = o.find(x => x.ok); if (o.every(x => x === g || g.t.length > x.t.length)) longest++; }
      }
    } else errors.push(`${w}: "t" must be say, play, ask or num`);
  });
  if (!ids.size) errors.push(`${p}: needs questions`);
  if (!L.steps.some(s => s.viz)) errors.push(`${p}: needs at least one visual`);
  if (asks > 2 && longest === asks) warns.push(`${p}: the right option is always the longest, which gives it away`);
  return L;
}

readJSON("memory/state.json");
const team = readJSON("team.json");
if (team) {
  if (!Array.isArray(team.agents) || !team.agents.length) errors.push(`team.json: needs an "agents" array`);
  const known = new Set(["you"]);
  for (const a of team.agents || []) {
    if (!a.id || !a.name || !a.model) errors.push(`team.json: every agent needs id, name and model`);
    if (!/^\d{2}:\d{2}$/.test(a.when?.time || "")) errors.push(`team.json: ${a.id} needs when.time as HH:MM (Madrid)`);
    for (const t of a.when?.also || []) if (!/^\d{2}:\d{2}$/.test(t)) errors.push(`team.json: ${a.id} when.also must be HH:MM times`);
    const days = a.when?.days || "daily";
    if (days !== "daily" && !days.split(",").every(d => ["mon", "tue", "wed", "thu", "fri", "sat", "sun"].includes(d.trim()))) errors.push(`team.json: ${a.id} when.days must be "daily" or e.g. "fri" / "mon,thu"`);
    if (a.file && !fs.existsSync(path.join(root, a.file))) errors.push(`team.json: ${a.id} points to ${a.file}, which doesn't exist`);
    if (a.paused !== undefined && typeof a.paused !== "boolean") errors.push(`team.json: ${a.id} "paused" must be true or false`);
    known.add(a.id);
    for (const h of a.helpers || []) { if (!h.name || !h.model) errors.push(`team.json: helpers of ${a.id} need name and model`); if (h.id) known.add(h.id); if (h.file && !fs.existsSync(path.join(root, h.file))) errors.push(`team.json: helper ${h.name} points to ${h.file}, which doesn't exist`); }
  }
  for (const e of team.coaching || []) if (!known.has(e.from) || !known.has(e.to)) errors.push(`team.json: coaching edge ${e.from} → ${e.to} names someone not on the team`);
}
for (const f of ["ME.md", "SYSTEM.md", "RUN.md", "team.json", "agents/reporter.md", "agents/editor.md", "agents/radar.md", "agents/adviser.md", "agents/teacher.md", "memory/reader.md", "index.html"])
  if (!fs.existsSync(path.join(root, f))) errors.push(`${f} is missing`);

let src = opt("--src");
if (src) { const r = checkEdition(src, null); latestN = r ? r.n : 0; }

/* ---------- render ---------- */
async function render() {
  if (args.includes("--no-render")) return;
  let chromium;
  try { ({ chromium } = require("playwright")); }
  catch { warns.push("playwright not available: skipped the render test"); return; }
  const types = { ".html": "text/html", ".json": "application/json", ".md": "text/markdown; charset=utf-8", ".png": "image/png", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2" };
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (p.endsWith("/")) p += "index.html";
    const f = path.join(root, p);
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "Content-Type": types[path.extname(f)] || "application/octet-stream" });
    fs.createReadStream(f).pipe(res);
  });
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const local = u => !u || u.startsWith(base);
  page.on("pageerror", e => errors.push(`app: ${e.message}`));
  page.on("console", m => { if (m.type() === "error" && local(m.location().url) && !/Failed to load resource/.test(m.text())) errors.push(`app console: ${m.text()}`); });
  page.on("response", r => { if (local(r.url()) && r.status() >= 400 && !/cartera\/market\.json|\/reviews\//.test(r.url())) errors.push(`app: ${r.status()} for ${r.url().replace(base, "")}`); });
  try {
    const q = new URLSearchParams();
    if (src) q.set("src", src);
    if (opt("--ledger")) q.set("ledger", opt("--ledger"));
    if (opt("--desk")) q.set("desk", opt("--desk"));
    for (const k of ["radar", "watch", "cartera", "calls", "market", "expect"]) if (opt("--" + k)) q.set(k, opt("--" + k));
    await page.goto(base + (q.toString() ? "?" + q : ""), { waitUntil: "domcontentloaded" });
    await page.waitForSelector("body[data-ready]", { timeout: 15000 });
    const shown = Number(await page.getAttribute("body", "data-items"));
    const expected = src || latest ? latestN : 0;
    if (shown !== expected) errors.push(`app: rendered ${shown} items, expected ${expected}`);
    await page.waitForTimeout(400);
    const shot = opt("--shot");
    if (shot) await page.screenshot({ path: shot, fullPage: true });
    const over = async w => { const n = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (n > 1) errors.push(`app: ${w} is ${n}px wider than the screen`); };
    await over("Hoy");
    if ((await page.$$(".tabbar a")).length > 5) errors.push("app: more than 5 tabs at the bottom");
    const brief = await page.$("#v-hoy .item.brief:not(.done)"); // a folded story opens and closes
    if (brief) { await brief.$eval(".tog", b => b.click()); if (!(await brief.evaluate(e => e.classList.contains("open")))) errors.push("app: a folded story doesn't open"); await brief.$eval(".tog", b => b.click()); }
    for (const h of ["#ideas", "#hilos", "#archivo", "#buzon", "#juegos"]) { await page.evaluate(x => location.hash = x, h); await page.waitForTimeout(300); await over(h); const sh = opt("--shot-" + h.slice(1)); if (sh) await page.screenshot({ path: sh, fullPage: true }); }
    for (const [k, idx, key] of [["radar", "radar/index.json", "scans"], ["cartera", "cartera/index.json", "notes"]]) {
      await page.evaluate(x => location.hash = x, "#" + k);
      await page.waitForFunction(x => document.querySelector(`#v-${x} .lede, #v-${x} .empty`), k, { timeout: 15000 });
      if ((opt("--" + k) || readJSON(idx)?.[key]?.length) && !(await page.$(`#v-${k} .lede`))) errors.push(`app: ${k} didn't render`);
      if (k === "cartera") {
        const rows = await page.$$("#v-cartera .hb"); if (!rows.length) errors.push("app: Cartera shows no holdings");
        if (fs.existsSync(path.join(root, "cartera/mine.json")) && !opt("--market")) { const s = await page.evaluate(() => document.querySelector("#mine")?.innerHTML || ""); if (!s || /NaN|undefined|Infinity/.test(s)) errors.push("app: 'Desde que compraste' is missing or has broken numbers"); }
        for (const b of rows) await b.evaluate(x => x.click()); // every holding opens
        await over("cartera, all open");
        if (await page.evaluate(() => [...document.querySelectorAll("#v-cartera svg")].some(e => /NaN|undefined|Infinity/.test(e.outerHTML)))) errors.push("app: a Cartera chart has broken numbers");
        for (const p of await page.$$("#v-cartera [data-per]")) { await p.evaluate(x => x.click()); if (await page.evaluate(() => /NaN|undefined|Infinity/.test(document.querySelector("#mkt").innerHTML))) errors.push("app: Cartera has broken numbers for " + (await p.textContent())); }
        await page.evaluate(() => { document.querySelector('#v-cartera [data-per="m1"]')?.click(); [...document.querySelectorAll("#v-cartera .hb")].slice(2).forEach(x => x.click()); });
      }
      await over(k);
      const sh = opt("--shot-" + k); if (sh) { await page.waitForTimeout(300); await page.screenshot({ path: sh, fullPage: true }); }
    }
    await page.evaluate(() => location.hash = "#redaccion");
    await page.waitForSelector("#v-redaccion[data-ready]", { state: "attached", timeout: 15000 });
    if (!(await page.$("#v-redaccion svg.flow"))) errors.push("app: the Redacción diagram didn't render");
    const shotTeam = opt("--shot-team");
    if (shotTeam) { await page.waitForTimeout(600); await page.screenshot({ path: shotTeam, fullPage: true }); }
    await aula(page, base);
    await charts(page);
    await signals(browser, base);
    await reading(browser, base);
    await game(browser, base);
    if (th?.threads?.[0]) { await page.evaluate(x => location.hash = x, "#hilos/" + th.threads[0].id); await page.waitForTimeout(300); }
  } catch (e) { errors.push(`app: ${e.message.split("\n")[0]}`); }
  await browser.close(); server.close();
}

/* bar charts: no number runs over another text, in any edition */
async function charts(page) {
  const all = edFiles.flatMap(f => (readJSON("editions/" + f)?.sections || []).flatMap(s => s.items || [])).filter(i => i.chart?.type === "hbar").map(i => [i.id, i.chart]);
  const bad = await page.evaluate(all => {
    const d = document.createElement("div"); d.style.cssText = "position:absolute;left:0;top:0;width:350px"; document.body.appendChild(d);
    const out = all.filter(([, c]) => {
      d.innerHTML = chartHTML(c);
      const t = [...d.querySelectorAll("svg text")].map(x => x.getBoundingClientRect()), s = d.querySelector("svg").getBoundingClientRect();
      return t.some((a, i) => a.right > s.right + 1 || t.some((b, j) => j > i && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 4 && b.top < a.bottom - 4));
    }).map(x => x[0]);
    d.remove(); return out;
  }, all);
  for (const id of bad) errors.push(`app: the chart of ${id} has texts on top of each other or cut off`);
}

/* his signals: a refused key is announced in Hoy, nothing is lost, and they leave once GitHub accepts them (GitHub is faked here) */
async function signals(browser, base) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }), p = await ctx.newPage();
  let ok = false; const got = [];
  await ctx.route("https://api.github.com/**", (r, q) => {
    if (q.method() === "OPTIONS") return r.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" } });
    if (q.method() === "POST" && ok) got.push(...JSON.parse(JSON.parse(q.postData()).body.match(/```json\n([\s\S]+)\n```/)[1]));
    const st = q.method() !== "POST" ? 200 : ok ? 201 : 401;
    return r.fulfill({ status: st, headers: { "access-control-allow-origin": "*" }, contentType: "application/json", body: q.method() === "POST" ? "{}" : "[]" });
  });
  await ctx.addInitScript(() => { if (localStorage.getItem("ep.token")) return; localStorage.setItem("ep.token", '"test"'); localStorage.setItem("ep.sigIssue", "1"); localStorage.setItem("ep.q", JSON.stringify([...Array(900)].map((_, i) => ({ t: "2026-01-01T00:00:00Z", e: "view", id: "x".repeat(200) + i, ms: 1 })))); });
  try {
    await p.goto(base, { waitUntil: "domcontentloaded" });
    await p.waitForSelector("#fast .warn", { timeout: 8000 }).catch(() => errors.push("app: Hoy doesn't say when GitHub refuses the key"));
    if (await p.evaluate(() => JSON.parse(localStorage.getItem("ep.q")).length) < 900) errors.push("app: a refused send lost signals");
    const sh = opt("--shot-sync"); if (sh) await p.screenshot({ path: sh });
    ok = true;
    for (let i = 0; i < 9 && got.filter(x => x.e === "view").length < 900; i++) await p.evaluate(() => Sig.flush());
    const n = got.filter(x => x.id?.startsWith("xxx")).map(x => x.id);
    if (n.length !== 900 || new Set(n).size !== 900) errors.push(`app: sent ${n.length} of 900 waiting signals`);
    if (await p.evaluate(() => Sig.trouble())) errors.push("app: the warning stays after a good send");
  } catch (e) { errors.push("app signals: " + e.message.split("\n")[0]); }
  await ctx.close();
}

/* a story's reading time survives the swipe that folds it, one he only passed by counts as folded, and its holdings get a chart that opens Cartera */
async function reading(browser, base) {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  p.on("pageerror", e => errors.push("app reading: " + e.message));
  try {
    await p.goto(base + "?src=tools/fixture.json&market=tools/fixture-market.json", { waitUntil: "domcontentloaded" });
    await p.waitForSelector("body[data-ready]", { timeout: 15000 });
    const ids = await p.evaluate(() => { const a = [...document.querySelectorAll("#v-hoy .item.brief:not(.done)")].filter(x => !x.querySelector(".rate-wrap")); a[0].scrollIntoView({ block: "center" }); return [a[0].dataset.id, a[1].dataset.id]; });
    await p.waitForTimeout(300);
    await p.evaluate(id => document.querySelector(`#v-hoy .item[data-id="${id}"] .tog`).click(), ids[0]);
    await p.waitForTimeout(1700);
    await p.evaluate(id => setReaction(document.querySelector(`#v-hoy .item[data-id="${id}"]`), "up", "swipe"), ids[0]);
    await p.waitForTimeout(1100); // it folds, and what's below moves up
    await p.evaluate(id => document.querySelector(`#v-hoy .item[data-id="${id}"]`).scrollIntoView({ block: "center" }), ids[1]);
    await p.waitForTimeout(1900);
    const v = await p.evaluate(() => { Dwell.commit(); return Sig.q.filter(x => x.e === "view"); }), a = v.find(x => x.id === ids[0]), b = v.find(x => x.id === ids[1]);
    if (!(a?.read >= 1500) || a.folded || a.read > a.ms) errors.push("app: a story he read and then swiped doesn't keep its reading time: " + JSON.stringify(a));
    if (!b?.folded || b.read) errors.push("app: a story he never opened counts as read: " + JSON.stringify(b));
    const bad = await p.evaluate(async () => {
      const M = await loadMarket(), d = document.createElement("div"), out = [];
      for (const h of M.holdings) { d.innerHTML = itemHTML({ id: "x", title: "x", summary: "x", sources: [], tickers: [h.ticker, "NOPE"] }); await minis(d); if (d.querySelectorAll(".mini").length !== (moves(M, h, "m1").v == null ? 0 : 1) || /NaN|undefined|Infinity/.test(d.innerHTML)) out.push(h.ticker); }
      return out;
    });
    if (bad.length) errors.push("app: the chart inside a story is broken for " + bad.join(", "));
    const tk = await p.evaluate(() => { const m = document.querySelector("#v-hoy .mini"); if (!m) return ""; m.closest(".item").classList.add("open"); return m.dataset.mini; });
    if (!tk) errors.push("app: no chart inside the fixture's story");
    else {
      const sh = opt("--shot-mini"); if (sh) await p.locator("#v-hoy .item:has(.mini)").first().screenshot({ path: sh });
      await p.evaluate(() => document.querySelector("#v-hoy .mini").click());
      await p.waitForSelector(`#v-cartera .hrow.open[data-tk="${tk}"]`, { timeout: 8000 }).catch(() => errors.push("app: the chart inside a story doesn't open its holding in Cartera"));
    }
  } catch (e) { errors.push("app reading: " + e.message.split("\n")[0]); }
  await p.close();
}

/* the game: every barrio builds, the bot plays a round, and the end screen and the city below open */
async function game(browser, base) {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } }), bad = [];
  if (!fs.existsSync(path.join(root, "juegos/agujero/cover.jpg"))) bad.push("no cover.jpg");
  p.on("pageerror", e => bad.push(e.message));
  try {
    await p.goto(new URL("juegos/agujero/", base).href, { waitUntil: "domcontentloaded" });
    await p.waitForSelector("body.ready, body.nogl", { state: "attached", timeout: 30000 });
    if (await p.$("body.nogl")) warns.push("juegos/agujero: no WebGL here, so the game wasn't tested");
    else {
      const r = await p.evaluate(() => {
        const A = Agujero, out = []; A.manual(true); A.hooks.quiet = true;
        // the stick: its centre stays put, so after drifting far right, a finger just left of the start goes left
        A.play(); const c = document.querySelector("#c"), ev = (t, x, y) => c.dispatchEvent(new PointerEvent(t, {pointerId: 1, clientX: x, clientY: y}));
        ev("pointerdown", 200, 600); ev("pointermove", 380, 600); const right = A.input.x; ev("pointermove", 150, 600); const left = A.input.x; ev("pointerup", 150, 600);
        if (!(right > .9 && left < -.9 && A.input.x === 0)) out.push("the thumb control is off");
        for (let i = 0; i < A.CITIES.length; i++) { A.setup(i, false); if (!A.G.goal) out.push(A.CITIES[i].id + " has no monument to swallow"); }
        A.play(); A.begin(); for (let i = 0; i < 3000 && !A.G.over; i++) { A.bot(1 / 30); A.step(1 / 30); }
        const n = A.G.n; if (!A.G.over || n < 30) out.push(`a round ended with only ${n} things swallowed`);
        A.draw(.03); A.finish(); if (!document.querySelector("#front h1").textContent) out.push("the front page has no headline");
        if (!(A.save.coins > 0)) out.push("a round paid nothing"); A.below(); return out;
      });
      bad.push(...r); if (await p.evaluate(() => document.documentElement.scrollWidth - innerWidth) > 1) bad.push("wider than the screen");
    }
  } catch (e) { bad.push(e.message.split("\n")[0]); }
  for (const b of bad) errors.push("juegos/agujero: " + b);
  await p.close();
}

async function aula(page, base) {
  if (!amap) return;
  if (args.includes("--dark")) await page.evaluate(() => applyTheme("dark"));
  await page.evaluate(() => location.hash = "#aula");
  await page.waitForSelector("#v-aula .amap", { timeout: 15000 });
  if (!(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--t-math").trim()))) errors.push("app: aula.css didn't load");
  const wide = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (await wide() > 1) errors.push("app: the Aula is wider than the screen");
  if (opt("--shot-aula")) { await page.waitForTimeout(400); await page.screenshot({ path: opt("--shot-aula"), fullPage: true }); }
  const all = Object.keys(lessons).filter(k => lessons[k]).sort((a, b) => String(lessons[b].updated).localeCompare(String(lessons[a].updated)));
  const one = opt("--lesson"), ids = one ? [one] : args.includes("--all-lessons") ? all : all.slice(0, 3), dir = opt("--shot-lesson");
  if (dir) fs.mkdirSync(dir, { recursive: true });
  for (const id of ids) {
    if (!lessons[id]) { errors.push(`no lesson called ${id}`); continue; }
    await page.evaluate(x => location.hash = "#aula/" + x, id);
    await page.waitForSelector("#v-aula .a-in", { timeout: 15000 });
    if (dir) await page.screenshot({ path: path.join(dir, `${id}-00.png`), fullPage: true });
    for (let i = 0; i < lessons[id].steps.length; i++) {
      const s = lessons[id].steps[i], w = `aula ${id} step ${i + 1}`;
      await page.evaluate(n => Aula.test.step(n), i);
      if (s.viz) await page.waitForSelector(".vz iframe[data-ready]", { timeout: 8000 }).then(() => page.waitForTimeout(250), () => errors.push(`${w}: the visual ${s.viz} didn't start`));
      if (s.t === "ask" || s.t === "num") { await page.evaluate(ok => Aula.test.answer(ok), i % 2 === 0); if (!(await page.$(".fb"))) errors.push(`${w}: no feedback`); }
      if (await page.$(".katex-error")) errors.push(`${w}: maths didn't render`);
      if (await wide() > 1) errors.push(`${w}: wider than the screen`);
      if (dir) await page.screenshot({ path: path.join(dir, `${id}-${String(i + 1).padStart(2, "0")}.png`), fullPage: true });
    }
    await page.evaluate(() => Aula.test.finish());
    if (!(await page.$("#v-aula .big"))) errors.push(`aula ${id}: the last screen didn't render`);
    if (dir) await page.screenshot({ path: path.join(dir, `${id}-99.png`), fullPage: true });
    await page.evaluate(() => location.hash = "#aula"); await page.waitForSelector("#v-aula .amap", { timeout: 15000 });
  }
}

render().then(() => {
  for (const w of warns) console.log("warn  " + w);
  for (const e of errors) console.log("ERROR " + e);
  console.log(errors.length ? `\n✗ ${errors.length} error(s). Fix before pushing.` : `✓ El Parte looks good (${edFiles.length} editions${latest ? ", latest " + latest + " with " + latestN + " items" : ""}).`);
  process.exit(errors.length ? 1 : 0);
});
