"use strict";
/* Aula: a map of ideas and a lesson player. Loaded by index.html the first time it's needed,
   and shares its helpers ($, esc, md, LS, Sig, getJSON…). Content: aula/map.json,
   aula/lessons/*.json, aula/visuals/*.js, aula/learner.json. Formats: SYSTEM.md. */
const Aula = (() => {
  const st = {level:null, done:{}, cards:{}, pos:{}, days:[], asked:[], want:[], heard:{}, rate:1, ...LS.get("aula", {})};
  const save = () => LS.set("aula", st);
  const today = () => madrid().date;
  const plus = n => madrid(new Date(Date.now() + n * 86400000)).date;
  const GAP = [1, 3, 7, 16, 35, 90]; // days until a question comes back, by how many times in a row it was right
  const V = {math:"var(--t-math)", crypto:"var(--t-crypto)", neural:"var(--t-neural)", physics:"var(--t-physics)", era:"var(--t-era)"};
  const tc = t => V[t] || "var(--accent)";
  let map = null, learner = null, sel = null, P = null, frame = null;
  const cache = {}, vcache = {};

  /* ---------- data ---------- */
  async function data() {
    if (!map) [map, learner] = await Promise.all([getJSON("aula/map.json"), getJSON(qfile("learner") || "aula/learner.json").catch(() => ({}))]);
    return map;
  }
  const lesson = id => cache[id] ||= getJSON(`aula/lessons/${encodeURIComponent(id)}.json`).catch(e => { delete cache[id]; throw e; });
  const node = id => map.nodes.find(n => n.id === id);
  const track = id => map.tracks.find(t => t.id === id) || {name:id};
  const isDone = id => !!(st.done[id] || learner.lessons?.[id]?.done);
  const ready = n => n.lesson && !isDone(n.id);
  const needsMet = n => (n.needs || []).every(isDone);
  // rewritten since he took it
  const improved = n => n.lesson && isDone(n.id) && (n.version || 1) > (st.done[n.id]?.v || learner.lessons?.[n.id]?.v || 1);
  const due = () => Object.entries(st.cards).filter(([k, c]) => c.due <= today() && node(k.split("#")[0])?.lesson).sort((a, b) => a[1].due.localeCompare(b[1].due)).map(x => x[0]);
  function next() {
    const picks = (learner.next || []).filter(p => node(p.id) && ready(node(p.id)));
    const inPos = Object.keys(st.pos).map(node).find(n => n && ready(n));
    if (inPos) return {n:inPos, why:"You left this one halfway."};
    if (picks[0]) return {n:node(picks[0].id), why:picks[0].why};
    const last = Object.entries(st.done).sort((a, b) => b[1].at.localeCompare(a[1].at))[0]?.[0], lt = last && node(last)?.track;
    const open = map.nodes.filter(ready);
    const n = open.find(x => needsMet(x) && x.track !== lt) || open.find(needsMet) || open[0];
    return n ? {n} : null;
  }
  function touch() { if (!st.days.includes(today())) st.days = [...st.days, today()].slice(-200); }
  function grade(key, ok) {
    const c = st.cards[key], box = ok ? Math.min(GAP.length - 1, c ? c.box + 1 : 1) : 0;
    st.cards[key] = {box, due:plus(GAP[box])}; save();
  }

  /* ---------- text with maths ---------- */
  function loadTex() {
    return loadTex.p ||= new Promise(res => {
      const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "aula/katex/katex.min.css"; document.head.appendChild(l);
      const s = document.createElement("script"); s.src = "aula/katex/katex.min.js"; s.onload = res; s.onerror = () => { loadTex.p = null; res(); }; document.head.appendChild(s);
    });
  }
  function rich(src) { // Markdown plus $inline$ and $$display$$ maths; \$ is a dollar sign
    const bits = [], keep = (tex, d) => { bits.push([tex, d]); return `\uE000${bits.length - 1}\uE001`; };
    const s = String(src || "").replace(/\\\$/g, "\uE002").replace(/\$\$([\s\S]+?)\$\$/g, (m, t) => keep(t, true)).replace(/\$([^$\n]+?)\$/g, (m, t) => keep(t, false));
    return md(s).replace(/\uE000(\d+)\uE001([.,;:?!)]*)/g, (m, i, p) => { // punctuation stays on the formula's line
      const [t, d] = bits[+i]; let h;
      try { h = katex.renderToString(t, {displayMode:d, throwOnError:false}); } catch { h = `<code>${esc(t)}</code>`; }
      return p && !d ? `<span style="white-space:nowrap">${h}${p}</span>` : h + p;
    }).replace(/\uE002/g, "$");
  }
  const line = src => rich(src).replace(/^<p>|<\/p>$/g, "");

  /* ---------- emblems: one small drawing per track ---------- */
  function emblem(t) {
    let s = ""; const c = tc(t), P2 = (i, n, r) => { const a = i / n * 2 * Math.PI - Math.PI / 2; return `${f1(100 + r * Math.cos(a))},${f1(100 + r * Math.sin(a))}`; };
    if (t === "crypto") { let x = 1; for (let i = 0; i < 22; i++) { const y = x * 5 % 23; s += `<path d="M${P2(x, 23, 86)}L${P2(y, 23, 86)}"/>`; x = y; } for (let i = 0; i < 23; i++) { const [a, b] = P2(i, 23, 86).split(","); s += `<circle cx="${a}" cy="${b}" r="2.6" fill="${c}"/>`; } }
    else if (t === "neural") { const L = [3, 5, 5, 2], at = (l, i) => [22 + l * 52, 100 + (i - (L[l] - 1) / 2) * 34]; for (let l = 0; l < 3; l++) for (let i = 0; i < L[l]; i++) for (let j = 0; j < L[l + 1]; j++) s += `<path d="M${at(l, i)}L${at(l + 1, j)}" stroke-opacity="${.25 + ((i * 7 + j * 5 + l) % 5) * .15}"/>`; L.forEach((n, l) => { for (let i = 0; i < n; i++) s += `<circle cx="${at(l, i)[0]}" cy="${at(l, i)[1]}" r="6" fill="${c}"/>`; }); }
    else if (t === "physics") for (let k = 0; k < 9; k++) { let d = ""; for (let x = 8; x <= 192; x += 4) { const y = 34 + k * 16.5 - 24 * Math.exp(-((x - 100) ** 2) / 1500) * Math.cos((x - 100) / 9 + k * .7); d += (d ? "L" : "M") + x + "," + f1(y); } s += `<path d="${d}"/>`; }
    else if (t === "math") { for (let a = 0; a < 16; a++) s += `<path d="M${P2(a, 16, 14)}L${P2(a, 16, 88)}" stroke-opacity="${a % 2 ? .45 : 1}"/>`; for (const r of [14, 40, 64, 88]) s += `<circle cx="100" cy="100" r="${r}" stroke-opacity=".5"/>`; }
    else for (let i = 0; i < 90; i++) { const a = i * 2.39996, r = 9.2 * Math.sqrt(i); s += `<circle cx="${f1(100 + r * Math.cos(a))}" cy="${f1(100 + r * Math.sin(a))}" r="${i % 11 === 3 ? 4.6 : 2.4}" ${i % 11 === 3 ? `fill="${c}"` : 'stroke-opacity=".6"'}/>`; }
    return `<svg class="em" viewBox="0 0 200 200" aria-hidden="true" fill="none" stroke="${c}" stroke-width="1.3">${s}</svg>`;
  }
  const tkHTML = (n, extra = "") => `<div class="tk trk" style="--t:${tc(n.track)}"><i></i>${esc(track(n.track).name)}${extra}</div>`;

  /* ---------- home ---------- */
  function mapSVG(nx) {
    const cols = map.tracks, by = cols.map(t => map.nodes.filter(n => n.track === t.id)), X = i => 34 + i * 68, Y = r => 62 + r * 44;
    const H = Y(Math.max(...by.map(b => b.length)) - 1) + 30, at = {};
    by.forEach((b, i) => b.forEach((n, r) => at[n.id] = [X(i), Y(r)]));
    let s = "", nodes = "", seed = 11; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    for (let i = 0; i < 46; i++) s += `<circle cx="${f1(rnd() * 340)}" cy="${f1(rnd() * H)}" r="${f1(.4 + rnd() * .8)}" fill="#fff" opacity="${f1(.12 + rnd() * .25)}"/>`;
    for (const n of map.nodes) for (const p of n.needs || []) {
      const [x1, y1] = at[p], [x2, y2] = at[n.id], lit = isDone(p) && isDone(n.id), same = x1 === x2, my = (y1 + y2) / 2;
      const bow = same && Math.abs(y1 - y2) > 50 ? 18 : 0;
      s += `<path d="M${x1},${y1}C${x1 + bow},${same ? my : y1 + 22} ${x2 + bow},${same ? my : y2 - 22} ${x2},${y2}" fill="none" stroke="${lit || isDone(p) ? tc(n.track) : "#4A5470"}" stroke-width="${lit ? 2 : 1.2}" stroke-opacity="${lit ? 1 : isDone(p) ? .8 : same ? .8 : .38}"/>`;
    }
    cols.forEach((t, i) => s += `<text x="${X(i)}" y="24" text-anchor="middle" font-size="12" font-weight="600" fill="#E8EAF0">${esc(t.short || t.name)}</text><rect x="${X(i) - 9}" y="33" width="18" height="3" rx="1.5" fill="${tc(t.id)}"/>`);
    for (const n of map.nodes) {
      const [x, y] = at[n.id], c = tc(n.track), d = isDone(n.id), w = n.lesson;
      const state = d ? "learned" : w ? "ready" : "not written yet";
      nodes += `<g class="an${n.id === sel ? " sel" : ""}" data-an="${esc(n.id)}" tabindex="0" role="button" aria-label="${esc(n.title)}: ${state}"><circle cx="${x}" cy="${y}" r="21" fill="transparent"/>
        ${nx?.n.id === n.id ? `<circle class="glow" cx="${x}" cy="${y}" r="15" fill="none" stroke="${c}" stroke-width="2"/>` : ""}<circle class="ring" cx="${x}" cy="${y}" r="16" fill="none" stroke="#E8EAF0" stroke-width="1.5"/>
        <circle cx="${x}" cy="${y}" r="${d || w ? 10 : 5.5}" fill="${d ? c : w ? "#1F2536" : "#2B3348"}" stroke="${d || w ? c : "#5A6583"}" stroke-width="${d || w ? 2.4 : 1.2}"/>
        ${d ? `<path d="M${x - 4.5},${y + .5}l3.2,3.2 6-6.6" fill="none" stroke="#171B26" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>` : w ? `<circle cx="${x}" cy="${y}" r="3" fill="${c}"/>` : ""}</g>`;
    }
    return `<svg class="amap" viewBox="0 0 340 ${H}" role="group" aria-label="Map of ideas">${s}${nodes}</svg>`;
  }
  function detail(id) {
    const n = node(id); if (!n) return "";
    const needs = (n.needs || []).map(node), un = map.nodes.filter(x => x.needs?.includes(id)), wanted = st.want.includes(id);
    return `<div class="tk trk" style="--t:${tc(n.track)};display:flex;align-items:center;gap:7px;font-size:12.5px;margin-bottom:7px"><i></i>${esc(track(n.track).name)}</div><b>${esc(n.title)}</b><p>${esc(n.hook)}</p>
      ${needs.length ? `<p class="m">Builds on: ${needs.map(x => esc(x.title) + (isDone(x.id) ? " ✓" : "")).join(" · ")}</p>` : ""}${un.length ? `<p class="m">Opens the way to: ${un.map(x => esc(x.title)).join(" · ")}</p>` : ""}
      ${n.lesson ? `<a class="btn small" href="#aula/${esc(id)}">${isDone(id) ? "Take it again" : "Open lesson"}</a>` : `<p class="m">Not written yet.</p><button class="btn small ghost" data-want="${esc(id)}" ${wanted ? "disabled" : ""}>${wanted ? "Requested" : "Ask for this one next"}</button>`}`;
  }
  function home() {
    stopTalk();
    const v = $("#v-aula"), TL = talks(), left = TL.filter(n => !st.heard[n.id]), nx = next(), D = due(), total = map.nodes.length, got = map.nodes.filter(n => isDone(n.id)).length;
    const now = madrid(), wk = [...Array(7)].map((_, i) => madrid(new Date(Date.now() + (i - now.wd) * 86400000)).date);
    const others = map.nodes.filter(n => n.id !== nx?.n.id && (ready(n) || improved(n)));
    sel = sel && node(sel) ? sel : nx?.n.id || map.nodes[0].id;
    v.lang = "en";
    v.innerHTML = `<header class="page-h"><div class="kicker">El Parte</div><h1>Aula</h1><p>The ideas under the age of AI, five minutes at a time. An AI writes each lesson and reworks it from your answers.</p></header>
      ${st.level ? "" : `<section class="a-lvl"><p>How is your maths today? The teacher pitches lessons to this, then to how you do.</p><div class="opts">${[["rusty", "Rusty"], ["school", "Fine with school maths"], ["uni", "University level"]].map(([k, l]) => `<button data-lvl="${k}">${l}</button>`).join("")}</div></section>`}
      ${nx ? `<a class="a-next" href="#aula/${esc(nx.n.id)}">${emblem(nx.n.track)}${tkHTML(nx.n, ` · ${esc(nx.n.min)} min`)}<h2>${esc(nx.n.title)}</h2><p class="hk">${esc(nx.n.hook)}</p>${nx.why ? `<p class="wy">${esc(nx.why)}</p>` : ""}<span class="btn">${st.pos[nx.n.id] ? "Continue" : "Start"}</span></a>`
        : `<p class="empty">You've finished every lesson there is. Pick what comes next on the map below.</p>`}
      ${D.length ? `<a class="a-rev" href="#aula/review"><b>${D.length}</b><span>${D.length === 1 ? "question is" : "questions are"} about to slip your mind. Answering now fixes ${D.length === 1 ? "it" : "them"} for longer.</span><strong class="btn small">Review</strong></a>` : ""}
      ${TL.length ? `<a class="a-rev a-lis" href="#aula/listen"><i>${PLAY}</i><span><b>Headphones on</b>${left.length ? `${left.length} short ${left.length === 1 ? "explanation" : "explanations"} you haven't heard, ${Math.round(left.reduce((a, n) => a + n.talk, 0) / 60) || 1} min. They play one after another, with animations.` : "You've heard them all. Play any of them again."}</span></a>` : ""}
      <section class="night sky"><div class="kicker">${got} of ${total} ideas learned</div><h2>The map</h2>${mapSVG(nx)}
        <div class="legend"><span><i style="background:#9AA3B8;border-radius:50%"></i>Learned</span><span><i style="border:2px solid #9AA3B8;border-radius:50%"></i>Ready</span><span><i style="background:#2B3348;border:1px solid #5A6583;border-radius:50%;width:8px;height:8px"></i>To be written</span></div>
        <div class="ndetail" id="adetail" aria-live="polite">${detail(sel)}</div></section>
      <section class="block"><h2 class="kicker rule">This week</h2><div class="a-week">${wk.map((d, i) => `<span class="${st.days.includes(d) ? "on" : ""}${d === now.date ? " now" : ""}" aria-label="${DAY_EN[i]}${st.days.includes(d) ? ": learned" : ""}"><i></i>${DAY_EN[i].slice(0, 2)}</span>`).join("")}</div></section>
      ${others.length ? `<section class="block"><h2 class="kicker rule">Also ready</h2><ul class="rowlist a-list">${others.map(n => `<li><a href="#aula/${esc(n.id)}"><div class="hd"><div class="t trk" style="--t:${tc(n.track)}"><i></i>${esc(n.title)}</div><span>${n.talk ? `<em aria-label="with a spoken explanation">${PLAY}</em>` : ""}${esc(n.min)} min</span></div><div class="s">${improved(n) ? `<span class="new">Improved since you took it.</span> ${esc(n.change || "")}` : esc(n.hook)}</div></a></li>`).join("")}</ul></section>` : ""}
      <section class="block"><h2 class="kicker rule">Your teacher</h2>${learner.note ? `<div class="md" style="margin-top:10px">${md(learner.note)}</div>` : ""}
        ${learner.answers?.length ? `<ul class="rowlist">${learner.answers.slice(0, 5).map(a => `<li><div class="t">${esc(a.q)}</div><div class="md s">${md(a.a)}</div></li>`).join("")}</ul>` : ""}
        ${askHTML()}</section>`;
  }
  const askHTML = (id = "") => `<form class="a-ask" data-l="${esc(id)}" style="margin-top:14px"><input type="text" maxlength="500" placeholder="${id ? "What's still unclear?" : "A question, or something you want to learn"}" aria-label="Message to the teacher"><div class="row"><button class="btn small" type="submit">Send to the teacher</button><span class="hint">${S.team?.agents?.some(a => a.id === "teacher" && !a.paused) ? "Answered with tomorrow's lessons." : "Read when the teacher next runs."}</span></div></form>`;

  /* ---------- visuals: AI-written code, so it runs sandboxed, with no network and no access to this page ---------- */
  async function mountViz(box, name, opts, dir = "visuals") {
    if (!/^[\w-]+$/.test(name)) return;
    box.innerHTML = `<iframe sandbox="allow-scripts" title="Interactive visual" scrolling="no"></iframe>`;
    const f = $("iframe", box); frame = f;
    const [kit, code] = await Promise.all(["kit", dir + "/" + name].map(n => vcache[n] ||= getText(`aula/${n}.js`).catch(e => { delete vcache[n]; throw e; })));
    if (!f.isConnected) return;
    const cs = getComputedStyle(document.documentElement), dark = effTheme() === "dark";
    const vars = ["ink", "ink2", "muted", "paper", "card", "rule", "grid", "accent", "up", "down", "dim"].map(n => `--${n}:${cs.getPropertyValue("--" + n)}`)
      .concat([`--s1:${cs.getPropertyValue("--t-math")}`, `--s2:${cs.getPropertyValue("--t-crypto")}`, `--s3:${cs.getPropertyValue("--t-neural")}`]).join(";");
    const js = t => t.replace(/<\/script/gi, "<\\/script").replace(/<!--/g, "<\\!--");
    f.srcdoc = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'"><style>
      :root{${vars};color-scheme:${dark ? "dark" : "light"}}*{box-sizing:border-box;margin:0}body{background:var(--card);color:var(--ink);font:14px/1.4 -apple-system,BlinkMacSystemFont,'SF Pro Text','Segoe UI',system-ui,sans-serif;-webkit-text-size-adjust:100%;overflow:hidden;-webkit-user-select:none;user-select:none}
      #viz{padding:12px 10px 14px}svg,canvas{display:block;width:100%;height:auto;overflow:visible;-webkit-tap-highlight-color:transparent}svg text{font-family:inherit}
      .sl{display:block;margin-top:8px}.st{display:flex;justify-content:space-between;gap:10px;color:var(--ink2);font-weight:500}.st b{color:var(--ink);font-variant-numeric:tabular-nums}
      input[type=range]{--c:var(--accent);-webkit-appearance:none;appearance:none;display:block;width:100%;height:36px;margin:0;background:linear-gradient(var(--rule),var(--rule)) center/100% 5px no-repeat;touch-action:pan-y;outline-offset:2px}
      input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:28px;height:28px;border-radius:50%;background:var(--c);border:3px solid var(--card);box-shadow:0 0 0 1px var(--rule),0 1px 4px #0003}
      input[type=range]::-moz-range-thumb{width:22px;height:22px;border-radius:50%;background:var(--c);border:3px solid var(--card)}
      .btns{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}button{font-family:inherit;font-size:14.5px;font-weight:600;line-height:1;color:var(--ink);background:none;border:1px solid var(--rule);border-radius:999px;padding:13px 16px;cursor:pointer}button.p{background:var(--accent);border-color:var(--accent);color:var(--paper)}button[aria-pressed=true]{background:var(--ink);color:var(--paper);border-color:var(--ink)}button:disabled{opacity:.4}
      .read{margin-top:10px;font-size:15px;line-height:1.45;color:var(--ink2);font-variant-numeric:tabular-nums}.read b{color:var(--ink)}
      .leg{display:flex;flex-wrap:wrap;gap:5px 14px;margin-top:10px;color:var(--ink2);font-size:13px}.leg span{display:inline-flex;align-items:center;gap:6px}.leg i{width:10px;height:10px;border-radius:50%}.cap{margin-top:8px;font-size:12.5px;color:var(--muted)}
      </style></head><body><div id="viz"></div><script>window.AULA_OPTS=${JSON.stringify(opts || {}).replace(/</g, "\\u003c")}</script><script>${js(kit)}</script><script>(()=>{${js(code)}\n})()</script></body></html>`;
  }
  addEventListener("message", e => {
    if (e.data?.checked && frame && e.source === frame.contentWindow) { checks[e.data.checked] = e.data.warn; return; }
    if (!frame || e.source !== frame.contentWindow || e.data?.aula !== 1) return;
    if (typeof e.data.h === "number") { frame.style.height = Math.max(120, Math.min(900, e.data.h)) + "px"; frame.dataset.ready = "1"; }
    if (e.data.error) { console.error("Aula visual: " + String(e.data.error).slice(0, 200)); if (P?.goal) { P.goal = false; foot(); } }
    if (e.data.solved && P?.goal === true) {
      P.goal = "ok"; $(".goal", $("#v-aula"))?.classList.add("ok");
      Sig.add("play", {id:P.L.id, viz:P.step.viz, ok:1, ms:Date.now() - P.stepAt}); foot();
    }
  });

  /* ---------- talks: a voice (aula/talks/<id>.mp3) that drives a drawing (<id>.js). Lines and their times: <id>.json ---------- */
  const au = new Audio(), checks = {}; au.preload = "metadata"; // one element for all, so the list can go on by itself on iOS
  let T = null;
  const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  const talks = () => map.nodes.filter(n => n.lesson && n.talk);
  const PLAY = '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>', PAUSE = '<svg viewBox="0 0 24 24"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>';
  const SK = d => `<svg viewBox="0 0 24 24" class="ln"><path d="${d < 0 ? "M4.5 4.5v5h5M5 9.2A8 8 0 1 1 4 13" : "M19.5 4.5v5h-5M19 9.2A8 8 0 1 0 20 13"}"/></svg>`;
  function talkHTML(n) {
    return `<section class="talk" data-id="${esc(n.id)}" aria-label="Spoken explanation"><div class="tl-st"><div class="vz"></div><button class="tl-big" data-tl="play">${PLAY}<span>Watch and listen · ${mmss(n.talk)}</span></button></div>
      <p class="tl-cap" aria-hidden="true"></p><input class="tl-sk" type="range" min="0" max="${n.talk}" step=".1" value="0" aria-label="Position">
      <div class="tl-c"><span class="tl-t">0:00</span><button data-tl="-10" aria-label="Back 10 seconds">${SK(-1)}</button><button class="p" data-tl="play" aria-label="Play">${PLAY}</button><button data-tl="10" aria-label="Forward 10 seconds">${SK(1)}</button><button class="tl-r" data-tl="rate" aria-label="Speed">${st.rate}×</button></div>
      <details class="deep"><summary>Read it instead</summary><div class="md tl-tx"></div></details></section>`;
  }
  async function mountTalk(id, {list = false, play = false} = {}) {
    stopTalk(); const box = $(".talk", $("#v-aula")); if (!box) return;
    const me = T = {id, box, list, d:null, line:-1, max:0};
    // the source is set before anything loads, so a tap (and the next one in the list) can start it at once
    au.src = `aula/talks/${encodeURIComponent(id)}.mp3?v=${encodeURIComponent(node(id).updated || "")}-${node(id).talk}`; if (play) toggleTalk(true);
    const d = await getJSON(`aula/talks/${encodeURIComponent(id)}.json`); if (T !== me) return;
    T.d = d; $(".tl-tx", box).innerHTML = d.lines.map(l => `<p>${esc(l.text)}</p>`).join("");
    await mountViz($(".vz", box), id, {lines:d.lines.map(l => ({k:l.k, at:l.at}))}, "talks"); if (T !== me) return;
    T.f = frame; T.f.addEventListener("load", () => tickTalk(true)); tickTalk(true);
  }
  function tickTalk(once) {
    if (!T?.d) { if (T && !once) requestAnimationFrame(() => tickTalk()); return; }
    const t = au.currentTime || 0, idle = !T.begun, d = T.d; T.max = Math.max(T.max, t);
    T.f?.contentWindow?.postMessage({t:idle ? (d.lines.find(l => l.k === d.poster) || d.lines[0]).at[1] : t}, "*");
    const i = d.lines.findLastIndex(l => l.at[0] <= t + .05);
    if (i !== T.line || idle) { T.line = i; $(".tl-cap", T.box).textContent = idle ? "" : d.lines[Math.max(0, i)].text; }
    const s = $(".tl-sk", T.box); if (!T.drag) { s.value = t; s.style.setProperty("--p", 100 * t / d.seconds + "%"); } $(".tl-t", T.box).textContent = mmss(T.drag ? +s.value : t);
    if (!once && !au.paused) requestAnimationFrame(() => tickTalk());
  }
  function toggleTalk(on = au.paused) {
    if (!T) return; if (!on) { au.pause(); return; }
    T.begun = true; T.box.classList.add("on"); const me = T, n = node(T.id);
    au.playbackRate = au.defaultPlaybackRate = st.rate;
    au.play().catch(e => { if (T === me && e.name !== "AbortError") { toast(e.name === "NotAllowedError" ? "Tap play to go on." : "Couldn't load the voice. You can read it below."); syncTalk(); } });
    if ("mediaSession" in navigator) try { // headphone buttons and the lock screen
      navigator.mediaSession.metadata = new MediaMetadata({title:n.title, artist:track(n.track).name, album:"El Parte · Aula", artwork:[{src:new URL("icon-512.png", location.href).href, sizes:"512x512", type:"image/png"}]});
      const H = {play:() => toggleTalk(true), pause:() => toggleTalk(false), seekbackward:() => seekTalk(-10), seekforward:() => seekTalk(10), seekto:e => { au.currentTime = e.seekTime; tickTalk(true); }, nexttrack:T.list ? () => nextTalk() : null};
      for (const k in H) try { navigator.mediaSession.setActionHandler(k, H[k]); } catch {}
    } catch {}
  }
  const seekTalk = d => { if (!T) return; T.begun = true; T.box.classList.add("on"); au.currentTime = Math.max(0, Math.min((T.d?.seconds || 1e3) - .2, (au.currentTime || 0) + d)); tickTalk(true); };
  function syncTalk() { if (!T) return; const p = !au.paused, b = $(".tl-c .p", T.box); b.innerHTML = p ? PAUSE : PLAY; b.setAttribute("aria-label", p ? "Pause" : "Play"); T.box.classList.toggle("playing", p); if (p) tickTalk(); }
  for (const e of ["play", "pause"]) au.addEventListener(e, syncTalk);
  au.addEventListener("seeked", () => tickTalk(true));
  function logTalk(act) { if (!T?.begun || T.logged) return; T.logged = true; Sig.add("talk", {id:T.id, act, at:Math.round(act === "done" ? node(T.id).talk : T.max), of:Math.round(node(T.id).talk), how:T.list ? "list" : "lesson"}); }
  au.addEventListener("ended", () => { if (!T) return; const was = T; logTalk("done"); st.heard[T.id] = today(); save(); touch(); save(); was.logged = was.begun = false; was.max = 0; if (T.list) nextTalk(true); else { au.currentTime = 0; T.box.classList.remove("on"); } });
  function stopTalk() { if (!T) return; logTalk("stop"); T = null; au.pause(); }
  addEventListener("hashchange", () => { if (!location.hash.startsWith("#aula")) stopTalk(); });
  addEventListener("pagehide", () => logTalk("stop"));
  // the list: every explanation, one after another, hands free
  function queue() { const nx = next()?.n.id, all = talks(); return [...all.filter(n => !st.heard[n.id]).sort((a, b) => (b.id === nx) - (a.id === nx)), ...all.filter(n => st.heard[n.id])]; }
  let Q = [];
  function listen(id, play) {
    if (!play || !Q.some(x => x.id === id)) { Q = queue(); if (id) Q.sort((a, b) => (b.id === id) - (a.id === id)); } const n = id ? node(id) : Q[0]; if (!n?.talk) { location.hash = "#aula"; return; }
    if (T) stopTalk(); P = null; const y = scrollY;
    shell(`<div class="pl">${top(100 * Q.filter(x => st.heard[x.id]).length / Q.length)}<div class="pl-body">${tkHTML(n)}<h2 tabindex="-1" style="margin-top:8px">${esc(n.title)}</h2>${talkHTML(n)}
      <p style="margin-top:14px"><button class="btn small ghost" data-les="${esc(n.id)}">${isDone(n.id) ? "Take the lesson again" : "Take the lesson"} · ${esc(n.min)} min</button></p>
      <section class="block"><h3 class="kicker rule">Plays one after another</h3><ul class="rowlist a-list">${Q.map(x => `<li><button class="tl-row${x.id === n.id ? " now" : ""}" data-talk="${esc(x.id)}"><div class="hd"><div class="t trk" style="--t:${tc(x.track)}"><i></i>${esc(x.title)}</div><span>${st.heard[x.id] ? "Heard ✓" : mmss(x.talk)}</span></div></button></li>`).join("")}</ul></section></div></div>`);
    if (play && y) scrollTo(0, 0);
    mountTalk(n.id, {list:true, play}).catch(() => toast("Couldn't load this one."));
  }
  function nextTalk(ended) { const i = Q.findIndex(x => x.id === T?.id), n = Q[i + 1]; if (n) listen(n.id, true); else if (ended) { stopTalk(); const last = Q[i]; Q = queue(); listen(last.id); toast("That was the last one."); } }

  /* ---------- player ---------- */
  const X = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>', B = '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>';
  const isQ = s => s.t === "ask" || s.t === "num";
  const shell = body => { stopTalk(); document.body.classList.add("inlesson"); $("#v-aula").lang = "en"; $("#v-aula").innerHTML = body; scrollTo(0, 0); };
  const top = (pct, back) => `<div class="pl-top"><button data-pl="x" aria-label="Close">${X}</button><div class="pl-bar"><i style="width:${pct}%"></i></div><button data-pl="b" aria-label="Back" ${back ? "" : "disabled"}>${B}</button></div>`;
  async function intro(id) {
    const n = node(id); if (!n?.lesson) { location.hash = "#aula"; return; }
    const [L] = await Promise.all([lesson(id), loadTex()]); P = null;
    const miss = (n.needs || []).map(node).filter(x => !isDone(x.id));
    shell(`<div class="pl">${top(0)}<div class="pl-body"><div class="a-in">${emblem(n.track)}${tkHTML(n, ` · ${esc(L.minutes)} min`)}<h1>${esc(L.title)}</h1><p class="hk">${esc(L.hook)}</p>
      ${miss.length ? `<p class="m">Easier after ${miss.map(x => x.lesson ? `<a href="#aula/${esc(x.id)}">${esc(x.title)}</a>` : esc(x.title)).join(" and ")}, but you can start here.</p>` : ""}
      ${n.talk ? `<p style="margin-top:16px"><button class="btn small ghost a-lf" data-talk="${esc(id)}">${PLAY} Just listen first · ${mmss(n.talk)}</button></p>` : ""}
      ${improved(n) && n.change ? `<p class="m"><b>New in this version:</b> ${esc(n.change)}</p>` : ""}</div></div>
      <div class="pl-foot"><button class="btn" data-go="lesson">${st.pos[id] ? "Continue where you left off" : "Start"}</button><button class="btn ghost" data-go="test">I know this, just test me</button></div></div>`);
    P = {L, intro:true};
  }
  function start(L, mode) {
    const steps = L.steps.map(s => ({...s, lid:L.id}));
    P = {L, mode, q:mode === "test" ? steps.filter(isQ) : steps, i:0, res:{}, at:Date.now()};
    if (mode === "lesson") P.i = Math.min(st.pos[L.id] || 0, P.q.length - 1);
    Sig.add("lesson", {id:L.id, v:L.version, act:"start", mode, step:P.i});
    show();
  }
  async function review() {
    const keys = due().slice(0, 8), q = [];
    await loadTex();
    for (const k of keys) {
      const [lid, qid] = k.split("#"), L = await lesson(lid).catch(() => null); if (!L) continue;
      const s = L.steps.find(x => isQ(x) && x.id === qid);
      if (s) q.push({...s, lid, from:L.title}); else { delete st.cards[k]; save(); }
    }
    if (!q.length) { location.hash = "#aula"; return; }
    P = {L:{id:"review", title:"Review", steps:q}, mode:"review", q, i:0, res:{}, at:Date.now()};
    show();
  }
  function show() {
    const s = P.step = P.q[P.i]; if (!s) return finish();
    frame = null; P.stepAt = Date.now(); P.goal = s.t === "play"; P.wait = isQ(s) && !s.ans;
    if (P.mode === "lesson" && !s.again) { st.pos[P.L.id] = P.i; save(); }
    let h = s.from ? `<div class="from">From “${esc(s.from)}”</div>` : s.again ? `<div class="from">Once more, now that you've seen why</div>` : "";
    if (isQ(s)) {
      h += `<h2 tabindex="-1" style="font-size:24px;line-height:1.25">${line(s.q)}</h2>`;
      if (s.viz) h += `<div class="vz"></div>`;
      if (s.t === "ask") {
        s.ord ||= s.options.map((_, i) => i).sort(() => Math.random() - .5);
        h += s.ord.map(i => `<button class="opt" data-o="${i}">${line(s.options[i].t)}</button>`).join("");
      } else h += `<form class="nq"><input type="text" inputmode="text" enterkeyhint="done" autocomplete="off" autocapitalize="off" aria-label="Your answer" placeholder="Your answer">${s.unit ? `<span>${esc(s.unit)}</span>` : ""}</form>${s.hint ? `<details class="deep"><summary>Hint</summary><div class="md">${rich(s.hint)}</div></details>` : ""}`;
      h += `<div class="fbk" aria-live="polite"></div>`;
    } else {
      h += `<h2 tabindex="-1">${line(s.h)}</h2>${s.talk && node(s.lid)?.talk ? talkHTML(node(s.lid)) : ""}<div class="md">${rich(s.md)}</div>${s.viz ? `<div class="vz"></div>` : ""}`;
      if (s.t === "play") h += `<div class="goal"><i><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></i><span>${line(s.goal)}</span></div>${s.hint ? `<details class="deep"><summary>Hint</summary><div class="md">${rich(s.hint)}</div></details>` : ""}`;
      if (s.after) h += `<div class="md" style="margin-top:14px">${rich(s.after)}</div>`;
      if (s.deep) h += `<details class="deep" ${st.level === "uni" ? "open" : ""}><summary>Go deeper</summary><div class="md">${rich(s.deep)}</div></details>`;
    }
    shell(`<div class="pl">${top(100 * P.i / P.q.length, P.i > 0)}<div class="pl-body">${h}</div><div class="pl-foot"></div></div>`);
    if (s.viz) mountViz($(".vz"), s.viz, s.opts).catch(() => { $(".vz")?.remove(); if (P?.goal) { P.goal = false; foot(); } });
    if (s.talk) mountTalk(s.lid).catch(() => $(".talk")?.remove());
    if (s.ans) reveal(s, s.ans); else foot();
    $(".pl-body h2")?.focus({preventScroll:true});
  }
  function foot() {
    const f = $(".pl-foot"); if (!f || !P || P.intro) return;
    f.innerHTML = P.wait && P.step.t === "num" ? `<button class="btn" data-pl="check">Check</button>` : P.wait ? `<p class="hint" style="text-align:center">Pick the one you'd bet on.</p>`
      : `<button class="btn" data-pl="n">${P.goal === true ? "Skip the challenge" : "Continue"}</button>`;
    if (P.goal === true) $(".btn", f).classList.add("ghost");
  }
  const parseNum = t => { // accepts 1,024 · 0,5 · 0.5 · 1/3 · 2.9e-21 · 50%
    t = t.trim().replace(/[%\s]/g, "").replace(/−/g, "-");
    if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) t = t.replace(/,/g, ""); else t = t.replace(",", ".");
    const m = t.match(/^(-?[\d.]+)\/([\d.]+)$/); const n = m ? m[1] / m[2] : t === "" ? NaN : Number(t);
    return isFinite(n) ? n : NaN;
  };
  function answer(s, a) {
    const key = s.lid + "#" + s.id;
    s.ans = a; P.wait = false;
    if (!s.again) {
      P.res[key] = a.ok; if (s.review !== false) grade(key, a.ok);
      Sig.add("quiz", {id:s.lid, q:s.id, ok:a.ok ? 1 : 0, c:a.c, how:P.mode, ms:Date.now() - P.stepAt});
      if (!a.ok && P.mode === "lesson") P.q.push({...s, ans:null, ord:null, again:true});
    }
    reveal(s, a);
    $(".fbk")?.scrollIntoView({block:"nearest", behavior:reduceMotion() ? "auto" : "smooth"});
  }
  function reveal(s, a) {
    let why;
    if (s.t === "ask") {
      const good = s.options.findIndex(o => o.ok);
      $$(".opt").forEach(b => { const i = +b.dataset.o; b.disabled = true; b.classList.add(i === good ? "good" : i === a.c ? "bad" : "off"); });
      why = (a.ok ? "" : s.options[a.c].why + "\n\n") + s.options[good].why;
    } else { const i = $(".nq input"); i.value = a.c; i.disabled = true; why = s.why; }
    $(".fbk").innerHTML = `<div class="fb${a.ok ? "" : " no"}"><b>${a.ok ? "Right" : s.t === "num" ? `Not quite. It's ${esc(s.show || s.answer)}${s.unit ? (s.unit === "%" ? "" : " ") + esc(s.unit) : ""}` : "Not quite"}</b><div class="md">${rich(why)}</div></div>`;
    foot();
  }
  function checkNum() {
    const s = P.step, raw = $(".nq input").value, n = parseNum(raw);
    if (isNaN(n)) { toast("Type a number"); $(".nq input").focus(); return; }
    $(".nq input").blur(); answer(s, {ok:Math.abs(n - s.answer) <= (s.tol ?? 1e-9), c:raw.slice(0, 40)});
  }
  function finish() {
    frame = null;
    const r = Object.values(P.res), ok = r.filter(Boolean).length, score = r.length ? ok / r.length : 1, {L, mode} = P, ms = Date.now() - P.at;
    const pass = mode !== "test" || score >= .8;
    P.over = true; touch();
    if (mode !== "review") {
      Sig.add("lesson", {id:L.id, v:L.version, act:pass ? "done" : "failtest", mode, score:+score.toFixed(2), ms});
      if (pass) { st.done[L.id] = {at:new Date().toISOString(), score:+score.toFixed(2), v:L.version, via:mode}; delete st.pos[L.id]; }
    } else Sig.add("lesson", {id:"review", act:"done", mode, score:+score.toFixed(2), ms});
    save(); Sig.flush();
    const nx = next(), head = mode === "review" ? "Reviewed" : !pass ? "Worth taking the lesson" : mode === "test" ? "You do know this" : "That's yours now";
    shell(`<div class="pl">${top(100)}<div class="pl-body"><div class="from">${esc(L.title)}</div><h2 tabindex="-1">${head}</h2>
      <p><span class="big">${ok}</span> of ${r.length} right first time</p>
      ${pass && L.recap ? `<section class="block"><h3 class="kicker rule">Keep these</h3><div class="md" style="margin-top:12px">${rich(L.recap.map(x => "- " + x).join("\n"))}</div></section>` : ""}
      ${mode === "lesson" ? `<section class="block"><h3 class="kicker rule">How was it?</h3><div class="opts" data-feel="${esc(L.id)}">${[["easy", "Too easy"], ["right", "Just right"], ["hard", "Too hard"]].map(([k, l]) => `<button data-f="${k}" aria-pressed="false">${l}</button>`).join("")}</div>${askHTML(L.id)}</section>` : ""}
      ${pass && L.sources?.length ? `<section class="block"><h3 class="kicker rule">If you want more</h3><ul class="rowlist">${L.sources.map(x => `<li><a href="${esc(safeUrl(x.url))}" target="_blank" rel="noopener"><div class="t">${esc(x.name)}</div>${x.what ? `<div class="s">${esc(x.what)}</div>` : ""}</a></li>`).join("")}</ul></section>` : ""}
      <p class="hint" style="margin-top:24px">${mode === "review" ? "Right answers come back later and later; wrong ones come back tomorrow." : pass ? "These questions come back in a few days, so they stick." : "Your answers told the teacher where to focus."}</p></div>
      <div class="pl-foot">${!pass ? `<button class="btn" data-go="lesson">Take the lesson</button><a class="btn ghost" href="#aula">Back to the map</a>` : `${nx ? `<a class="btn" href="#aula/${esc(nx.n.id)}">Next: ${esc(nx.n.title)}</a>` : ""}<a class="btn${nx ? " ghost" : ""}" href="#aula">Back to the map</a>`}</div></div>`);
    $(".pl-body h2")?.focus({preventScroll:true});
  }

  /* ---------- events ---------- */
  document.addEventListener("click", e => {
    const v = e.target.closest?.("#v-aula"); if (!v) return;
    const q = s => e.target.closest(s); let b;
    if ((b = q("[data-an]"))) { sel = b.dataset.an; $$(".an.sel", v).forEach(x => x.classList.remove("sel")); b.classList.add("sel"); $("#adetail").innerHTML = detail(sel); Sig.add("node", {id:sel}); return; }
    if ((b = q("[data-want]"))) { st.want.push(b.dataset.want); save(); Sig.add("want", {id:b.dataset.want}); b.disabled = true; b.textContent = "Requested"; return; }
    if ((b = q("[data-lvl]"))) { st.level = b.dataset.lvl; save(); Sig.add("level", {v:st.level}); q(".a-lvl").remove(); return; }
    if ((b = q("[data-feel] button"))) { const p = b.parentElement; $$("button", p).forEach(x => x.setAttribute("aria-pressed", String(x === b))); Sig.add("feel", {id:p.dataset.feel, v:b.dataset.f}); return; }
    if ((b = q("[data-tl]")) && T) { const a = b.dataset.tl; if (a === "play") toggleTalk(); else if (a === "rate") { st.rate = {1:1.25, 1.25:1.5, 1.5:.85}[st.rate] || 1; save(); au.playbackRate = au.defaultPlaybackRate = st.rate; b.textContent = st.rate + "×"; } else seekTalk(+a); return; }
    if ((b = q("[data-talk]"))) return listen(b.dataset.talk, true);
    if ((b = q("[data-les]"))) { const h = "#aula/" + b.dataset.les; if (location.hash === h) intro(b.dataset.les); else location.hash = h; return; }
    if (!P) { if (q('[data-pl="x"]')) location.hash = "#aula"; return; }
    if ((b = q("[data-go]"))) return start(P.L, b.dataset.go);
    if ((b = q(".opt")) && P.wait) return answer(P.step, {ok:!!P.step.options[+b.dataset.o].ok, c:+b.dataset.o});
    if ((b = q("[data-pl]"))) {
      const a = b.dataset.pl;
      if (a === "x") { if (!P.over && !P.intro && P.mode !== "review") Sig.add("lesson", {id:P.L.id, v:P.L.version, act:"quit", mode:P.mode, step:P.i, ms:Date.now() - P.at}); location.hash = "#aula"; }
      else if (a === "b") { P.i--; show(); } else if (a === "check") checkNum();
      else { if (P.goal === true) Sig.add("play", {id:P.L.id, viz:P.step.viz, ok:0, ms:Date.now() - P.stepAt}); P.i++; show(); }
    }
  });
  document.addEventListener("input", e => { if (e.target.matches(".tl-sk") && T) { T.drag = true; T.begun = true; T.box.classList.add("on"); e.target.style.setProperty("--p", 100 * e.target.value / e.target.max + "%"); $(".tl-t", T.box).textContent = mmss(+e.target.value); T.f?.contentWindow?.postMessage({t:+e.target.value}, "*"); } });
  document.addEventListener("change", e => { if (e.target.matches(".tl-sk") && T) { T.drag = false; au.currentTime = +e.target.value; tickTalk(true); } });
  document.addEventListener("keydown", e => { const n = e.target.closest?.(".an"); if (n && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); n.dispatchEvent(new MouseEvent("click", {bubbles:true})); } });
  document.addEventListener("submit", e => {
    if (e.target.matches(".nq")) { e.preventDefault(); if (P?.wait) checkNum(); }
    if (e.target.matches(".a-ask")) {
      e.preventDefault(); const i = $("input", e.target), text = i.value.trim(); if (!text) return;
      Sig.add("asktutor", {id:e.target.dataset.l || undefined, text}); i.value = "";
      Sig.flush(); toast(GHT.token() ? "Sent to the teacher." : "Saved on this phone. Connect GitHub in the Buzón so it reaches the teacher.");
    }
  });

  return {
    async show(arg) {
      await data(); stopTalk(); P = null; frame = null;
      LS.set("aulaSeen", map.updated); dots();
      if (arg === "review") return review();
      if (arg === "listen") return listen();
      if (arg) return intro(arg);
      home();
    },
    refresh() { map = null; for (const k in cache) delete cache[k]; for (const k in vcache) delete vcache[k]; },
    // for tools/check.js: jump to any step
    test: {step(i) { start({...P.L}, "lesson"); P.i = i; show(); }, answer(ok) { const s = P.step; s.t === "ask" ? answer(s, {ok, c:s.options.findIndex(o => !!o.ok === ok)}) : answer(s, {ok, c:String(ok ? s.answer : s.answer + 1e6)}); }, finish() { P.i = P.q.length; show(); },
      talk(t, key) { T.begun = true; T.box.classList.add("on"); $(".tl-cap", T.box).textContent = T.d.lines.findLast(l => l.at[0] <= t)?.text || ""; delete checks[key]; T.f.contentWindow.postMessage({t, check:key}, "*"); }, checked: key => checks[key]},
  };
})();
