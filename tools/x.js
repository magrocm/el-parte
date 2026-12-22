#!/usr/bin/env node
/*
 * El Parte — read X (Twitter) through the official API. Read-only.
 *   node tools/x.js status                      is there a key, and how much has been spent this month
 *   node tools/x.js trends es us world          trending topics with post counts
 *   node tools/x.js counts "bitcoin lang:en"    posts per hour, last 24 h vs the 24 h before: is it accelerating?
 *   node tools/x.js search "OHLA lang:es" 20    most relevant recent posts (10–50) with likes, reposts and views
 * The key is a network secret for api.x.com on the cloud environment: the proxy adds it, this
 * script never sees it. (X_BEARER_TOKEN is used instead if that variable exists.)
 * Every call is billed to Carlos, so the estimated spend is kept in radar/x-usage.json and the
 * script refuses to go over the monthly cap. Exit codes: 2 no key, 3 cap reached, 1 other error.
 */
const fs = require("fs"), path = require("path"), { spawnSync } = require("child_process");
const API = process.env.EP_X_API || "https://api.x.com/2";
const USAGE = process.env.EP_X_USAGE || path.resolve(__dirname, "../radar/x-usage.json");
const PRICE = { post: 0.005, trends: 0.01, counts: 0.005 }; // USD, estimates from public rate cards (Dec 2026)
const DEFAULT_CAP = 30;
const WOEID = { world: 1, es: 23424950, us: 23424977, madrid: 766273, uk: 23424975 };
const month = new Date().toISOString().slice(0, 7);

let usage = { cap_usd: DEFAULT_CAP, months: {} };
if (fs.existsSync(USAGE)) usage = JSON.parse(fs.readFileSync(USAGE, "utf8"));
const cap = typeof usage.cap_usd === "number" ? usage.cap_usd : DEFAULT_CAP;
const m = (usage.months ||= {})[month] ||= { posts: 0, trends: 0, counts: 0, usd: 0 };
const die = (code, msg) => { console.error(msg); process.exit(code); };
const out = o => console.log(JSON.stringify(o, null, 1));

function reserve(usd) {
  if (m.usd + usd > cap) die(3, `Monthly cap reached: ~$${m.usd.toFixed(2)} of $${cap} spent in ${month}. Go on without X and say so in meta.notes.`);
}
function spend(kind, n) {
  m[kind] += n;
  m.usd = +(m.usd + n * PRICE[kind === "posts" ? "post" : kind]).toFixed(4);
  fs.writeFileSync(USAGE, JSON.stringify(usage, null, 1) + "\n");
}
function get(p, params = {}) {
  const url = `${API}${p}?${new URLSearchParams(params)}`;
  const tok = process.env.X_BEARER_TOKEN || "added-by-the-proxy";
  // the header goes through stdin, so a token never shows up in the process list
  const r = spawnSync("curl", ["-sS", "-m", "25", "-w", "\n%{http_code}", "-K", "-", url], { input: `header = "Authorization: Bearer ${tok}"\n`, encoding: "utf8" });
  if (r.status !== 0) die(1, `Couldn't reach X: ${(r.stderr || "").trim()}`);
  const i = r.stdout.lastIndexOf("\n"), code = +r.stdout.slice(i + 1), body = r.stdout.slice(0, i);
  if (code === 401 || code === 403) die(2, `X refused the request (${code}): no key, or a key without access. ${body.slice(0, 200)}`);
  if (code === 429) die(1, "X rate limit reached. Try again in 15 minutes or go on without it.");
  if (code !== 200) die(1, `X answered ${code}: ${body.slice(0, 300)}`);
  try { return JSON.parse(body); } catch { die(1, "X sent something that isn't JSON."); }
}

const [cmd, ...a] = process.argv.slice(2);
if (cmd === "status") {
  reserve(PRICE.trends);
  get("/trends/by/woeid/1", { max_trends: 1 }); spend("trends", 1);
  out({ key: "ok", month, ...m, cap_usd: cap });
} else if (cmd === "trends") {
  const places = a.length ? a : ["es", "us"], res = {};
  for (const p of places) if (!WOEID[p]) die(1, `Unknown place "${p}". Use: ${Object.keys(WOEID).join(", ")}`);
  for (const p of places) {
    reserve(PRICE.trends);
    const d = get(`/trends/by/woeid/${WOEID[p]}`, { max_trends: 40, "trend.fields": "trend_name,tweet_count" });
    spend("trends", 1);
    res[p] = (d.data || []).map(t => ({ trend: t.trend_name, posts: t.tweet_count ?? null }));
  }
  out(res);
} else if (cmd === "counts") {
  if (!a[0]) die(1, "Give me a query.");
  reserve(PRICE.counts);
  const d = get("/tweets/counts/recent", { query: `${a[0]} -is:retweet`, granularity: "hour" });
  spend("counts", 1);
  const h = (d.data || []).map(x => ({ t: x.start, n: x.tweet_count })), sum = xs => xs.reduce((s, x) => s + x.n, 0);
  const full = h.slice(0, -1); // the last hour is still filling up
  const day = sum(full.slice(-24)), prev = sum(full.slice(-48, -24)), last3 = sum(full.slice(-3));
  out({ query: a[0], last_24h: day, day_before: prev, times_vs_day_before: prev ? +(day / prev).toFixed(2) : null, last_3h_per_hour: Math.round(last3 / 3), last_24h_per_hour: Math.round(day / 24), hourly: h.slice(-12) });
} else if (cmd === "search") {
  if (!a[0]) die(1, "Give me a query.");
  const n = Math.max(10, Math.min(50, +a[1] || 20));
  reserve(n * PRICE.post);
  const d = get("/tweets/search/recent", { query: `${a[0]} -is:retweet`, max_results: n, sort_order: "relevancy", "tweet.fields": "created_at,public_metrics,author_id,lang" });
  spend("posts", (d.data || []).length);
  out((d.data || []).map(t => ({ url: `https://x.com/i/status/${t.id}`, at: t.created_at, lang: t.lang, author_id: t.author_id, likes: t.public_metrics?.like_count, reposts: t.public_metrics?.retweet_count, replies: t.public_metrics?.reply_count, views: t.public_metrics?.impression_count, text: t.text })));
} else die(1, "Usage: node tools/x.js status | trends [es us world madrid uk] | counts \"query\" | search \"query\" [10-50]");
