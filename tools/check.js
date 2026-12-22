#!/usr/bin/env node
/*
 * El Parte — check before you push.
 *   node tools/check.js                 validate all data + render the latest edition
 *   node tools/check.js --shot out.png  also save a full-page screenshot there
 *   node tools/check.js --src tools/fixture.json   render a specific edition file
 *   node tools/check.js --src tools/fixture.json --ledger tools/fixture-ledger.json --desk tools/fixture-desk.json
 *   node tools/check.js --shot-team t.png  screenshot the Redacción tab too
 *   add --radar tools/fixture-radar.json --watch tools/fixture-watch.json --shot-radar r.png
 *   and --cartera tools/fixture-cartera.json --calls tools/fixture-calls.json --shot-cartera c.png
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
/* radar: the scans, the trends it follows and what X has cost */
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
  if (!["api", "web"].includes(d.meta?.x)) errors.push(`${p}: meta.x must be "api" (read X directly) or "web"`);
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
checkWatch("radar/watch.json"); readJSON("radar/x-usage.json");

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
if (opt("--radar")) checkScan(opt("--radar"));
if (opt("--watch")) checkWatch(opt("--watch"));
if (opt("--cartera")) checkNote(opt("--cartera"));
if (opt("--calls")) checkCalls(opt("--calls"));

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
for (const f of ["ME.md", "SYSTEM.md", "RUN.md", "team.json", "agents/reporter.md", "agents/editor.md", "agents/radar.md", "agents/adviser.md", "memory/reader.md", "index.html"])
  if (!fs.existsSync(path.join(root, f))) errors.push(`${f} is missing`);

let src = opt("--src");
if (src) { const r = checkEdition(src, null); latestN = r ? r.n : 0; }

/* ---------- render ---------- */
async function render() {
  if (args.includes("--no-render")) return;
  let chromium;
  try { ({ chromium } = require("playwright")); }
  catch { warns.push("playwright not available: skipped the render test"); return; }
  const types = { ".html": "text/html", ".json": "application/json", ".md": "text/markdown; charset=utf-8", ".png": "image/png", ".js": "text/javascript" };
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
  page.on("response", r => { if (local(r.url()) && r.status() >= 400) errors.push(`app: ${r.status()} for ${r.url().replace(base, "")}`); });
  try {
    const q = new URLSearchParams();
    if (src) q.set("src", src);
    if (opt("--ledger")) q.set("ledger", opt("--ledger"));
    if (opt("--desk")) q.set("desk", opt("--desk"));
    for (const k of ["radar", "watch", "cartera", "calls"]) if (opt("--" + k)) q.set(k, opt("--" + k));
    await page.goto(base + (q.toString() ? "?" + q : ""), { waitUntil: "domcontentloaded" });
    await page.waitForSelector("body[data-ready]", { timeout: 15000 });
    const shown = Number(await page.getAttribute("body", "data-items"));
    const expected = src || latest ? latestN : 0;
    if (shown !== expected) errors.push(`app: rendered ${shown} items, expected ${expected}`);
    await page.waitForTimeout(400);
    const shot = opt("--shot");
    if (shot) await page.screenshot({ path: shot, fullPage: true });
    for (const h of ["#ideas", "#hilos", "#archivo", "#buzon"]) { await page.evaluate(x => location.hash = x, h); await page.waitForTimeout(300); }
    for (const [k, idx, key] of [["radar", "radar/index.json", "scans"], ["cartera", "cartera/index.json", "notes"]]) {
      await page.evaluate(x => location.hash = x, "#" + k);
      await page.waitForFunction(x => document.querySelector(`#v-${x} .lede, #v-${x} .empty`), k, { timeout: 15000 });
      if ((opt("--" + k) || readJSON(idx)?.[key]?.length) && !(await page.$(`#v-${k} .lede`))) errors.push(`app: ${k} didn't render`);
      const sh = opt("--shot-" + k); if (sh) { await page.waitForTimeout(300); await page.screenshot({ path: sh, fullPage: true }); }
    }
    await page.evaluate(() => location.hash = "#redaccion");
    await page.waitForSelector("#v-redaccion[data-ready]", { state: "attached", timeout: 15000 });
    if (!(await page.$("#v-redaccion svg.flow"))) errors.push("app: the Redacción diagram didn't render");
    const shotTeam = opt("--shot-team");
    if (shotTeam) { await page.waitForTimeout(600); await page.screenshot({ path: shotTeam, fullPage: true }); }
    if (th?.threads?.[0]) { await page.evaluate(x => location.hash = x, "#hilos/" + th.threads[0].id); await page.waitForTimeout(300); }
  } catch (e) { errors.push(`app: ${e.message.split("\n")[0]}`); }
  await browser.close(); server.close();
}

render().then(() => {
  for (const w of warns) console.log("warn  " + w);
  for (const e of errors) console.log("ERROR " + e);
  console.log(errors.length ? `\n✗ ${errors.length} error(s). Fix before pushing.` : `✓ El Parte looks good (${edFiles.length} editions${latest ? ", latest " + latest + " with " + latestN + " items" : ""}).`);
  process.exit(errors.length ? 1 : 0);
});
