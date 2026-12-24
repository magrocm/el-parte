// Real SHA-256. opts.mode "avalanche": edit a message and see which of 256 bits flip. "mine": hunt for hashes that start with zeros.
const {C, el} = K, k256 = [], h0 = [];
{ let n = 2, c = 0; const fr = x => (x - Math.floor(x)) * 4294967296 | 0; while (c < 64) { let p = true; for (let i = 2; i * i <= n; i++) if (n % i === 0) { p = false; break; } if (p) { if (c < 8) h0.push(fr(Math.sqrt(n))); k256.push(fr(Math.cbrt(n))); c++; } n++; } }
function sha(str) {
  const b = [...new TextEncoder().encode(str)], L = b.length * 8; b.push(128); while (b.length % 64 !== 56) b.push(0); b.push(0, 0, 0, 0, L >>> 24 & 255, L >>> 16 & 255, L >>> 8 & 255, L & 255);
  const H = h0.slice(), w = new Int32Array(64), R = (x, n) => x >>> n | x << 32 - n;
  for (let o = 0; o < b.length; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = b[o + i * 4] << 24 | b[o + i * 4 + 1] << 16 | b[o + i * 4 + 2] << 8 | b[o + i * 4 + 3];
    for (let i = 16; i < 64; i++) { const x = w[i - 15], y = w[i - 2]; w[i] = w[i - 16] + (R(x, 7) ^ R(x, 18) ^ x >>> 3) + w[i - 7] + (R(y, 17) ^ R(y, 19) ^ y >>> 10) | 0; }
    let [a, B, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) { const t = h + (R(e, 6) ^ R(e, 11) ^ R(e, 25)) + (e & f ^ ~e & g) + k256[i] + w[i] | 0, u = (R(a, 2) ^ R(a, 13) ^ R(a, 22)) + (a & B ^ a & c ^ B & c) | 0; h = g; g = f; f = e; e = d + t | 0; d = c; c = B; B = a; a = t + u | 0; }
    [a, B, c, d, e, f, g, h].forEach((v, i) => H[i] = H[i] + v | 0);
  }
  return H;
}
const hex = H => H.map(v => (v >>> 0).toString(16).padStart(8, "0")).join(""), num = n => n.toLocaleString("en-US");
if (K.opts.mode !== "mine") {
  const ORIG = "1,204,331 coins, 1 cup", base = sha(ORIG), inp = K.html("input"); K.set(inp, {type:"text", maxlength:50, "aria-label":"Message to fingerprint", autocomplete:"off", autocapitalize:"off", autocorrect:"off", spellcheck:"false"}); inp.value = ORIG;
  Object.assign(inp.style, {display:"block", width:"100%", font:"600 17px system-ui, sans-serif", padding:"11px 12px", border:`1.5px solid ${C.ink2}`, borderRadius:"12px", background:"transparent", color:C.ink, webkitUserSelect:"text", userSelect:"text", marginBottom:"12px"});
  const s = K.svg(126, "The 256 bits of the fingerprint, with the changed ones coloured"), cells = [];
  for (let i = 0; i < 256; i++) cells.push(el(s, "rect", {x:2 + i % 32 * 10.5, y:2 + Math.floor(i / 32) * 10.5, width:9, height:9, rx:2}));
  const t = [104, 121].map(y => el(s, "text", {x:2, y, "font-size":14, textLength:334, fill:C.ink2, style:"font-family:ui-monospace,Menlo,monospace"}));
  K.legend([[C.s2, "Changed from the original"], [C.dim, "The same"]]);
  const r = K.read(), seen = new Map();
  let wait = 0; const draw = final => {
    const H = sha(inp.value), x = hex(H); t[0].textContent = x.slice(0, 32); t[1].textContent = x.slice(32); let n = 0;
    cells.forEach((c, i) => { const w = i >> 5, m = 31 - i % 32, d = (H[w] >>> m & 1) !== (base[w] >>> m & 1); n += d; K.set(c, {fill:d ? C.s2 : C.dim}); });
    if (inp.value === ORIG) r.innerHTML = seen.size ? "The original again, and the same fingerprint again." : "This is the original. Change one character.";
    else { if (final) seen.set(inp.value, n); if (!seen.size) { r.innerHTML = `<b>${n}</b> of 256 bits changed.`; return; } r.innerHTML = `<b>${n}</b> of 256 bits changed. Fewest so far: <b>${Math.min(...seen.values())}</b>, in ${seen.size} ${seen.size === 1 ? "version" : "versions"}.`; if (seen.size >= 5) K.solved(); }
  };
  inp.addEventListener("input", () => { draw(); clearTimeout(wait); wait = setTimeout(() => draw(true), 700); }); K.button("Put the original back", () => { inp.value = ORIG; draw(); }); draw();
} else {
  const s = K.svg(150, "The latest fingerprint, and how many tries it has taken"), HEAD = "Brasa pays Teo 10, note ";
  const top = el(s, "text", {x:8, y:18, "font-size":15, "font-weight":700, fill:C.ink}), msg = el(s, "text", {x:8, y:44, "font-size":14, fill:C.ink2});
  const box = [...Array(8)].map((_, i) => [el(s, "rect", {x:8 + i * 41, y:58, width:36, height:44, rx:8, "stroke-width":2}), el(s, "text", {x:26 + i * 41, y:88, "font-size":22, "font-weight":700, "text-anchor":"middle", style:"font-family:ui-monospace,Menlo,monospace"})]);
  el(s, "text", {x:8, y:122, "font-size":12, fill:C.muted}, "First 8 of the 64 characters"); const cnt = el(s, "text", {x:332, y:122, "font-size":13, "font-weight":600, "text-anchor":"end", fill:C.ink});
  const r = K.read(); let lvl = 1, nonce = Math.floor(Math.random() * 1e6), tries = 0, done = false, limit = Infinity;
  const show = x => { box.forEach(([b, t], i) => { const need = i < lvl, z = need && x && x[i] === "0"; K.set(b, {fill:z ? C.s3 : "none", stroke:need ? C.s3 : C.grid}); t.textContent = x ? x[i] : "·"; K.set(t, {fill:z ? C.card : need ? C.ink : C.muted}); }); msg.textContent = HEAD + nonce; cnt.textContent = `${num(tries)} ${tries === 1 ? "try" : "tries"}`; };
  const one = () => { nonce++; tries++; const x = hex(sha(HEAD + nonce)); if (x.startsWith("0".repeat(lvl))) done = true; return x; };
  const batch = n => { let x; for (let i = 0; i < n && !done && tries < limit; i++) x = one(); if (x) show(x); };
  const B1 = K.button("Try once", () => { if (!done) { batch(1); after(); } }, true), B2 = K.button("Try 10", () => { if (!done) { batch(10); after(); } }), B3 = K.button("Next", () => start(lvl + 1), true);
  const NS = [256, 1024, 4096, 16384], P = NS.map(n => K.button(num(n), () => { if (run.on) return; done = false; tries = 0; limit = n; pick = n; r.textContent = "Trying…"; run.start(); }));
  let pick = 0;
  const run = K.loop(() => { batch(lvl === 2 ? 6 : 160); if (done || tries >= limit) { after(); return false; } });
  function start(n) { run.stop(); lvl = n; tries = 0; done = false; limit = Infinity; show(""); top.textContent = ["", "Find a hash starting with 0", "Now two zeros: 00", "Now three zeros: 000"][n];
    B1.hidden = B2.hidden = n !== 1; B3.hidden = true; P.forEach(b => b.hidden = n !== 3);
    r.innerHTML = n === 1 ? "Only the note number changes. Each try gives a fresh hash." : n === 2 ? "A computer is trying for you…" : "Tries are sold in batches. Which is the <b>smallest</b> batch that finds one more often than not?"; if (n === 2) run.start(); }
  function after() {
    if (lvl < 3) { if (!done) { r.textContent = "Not yet. Nothing in a miss tells you what to try next."; return; } r.innerHTML = `<b>Found, in ${num(tries)} ${tries === 1 ? "try" : "tries"}.</b> On average it takes ${lvl === 1 ? "16: each character has 16 possible values" : "256, which is 16 × 16"}.`; B1.hidden = B2.hidden = true; B3.hidden = false; B3.textContent = lvl === 1 ? "Two zeros" : "Three zeros"; return; }
    const c = Math.round(100 * (1 - (1 - 1 / 4096) ** pick)); r.innerHTML = `${done ? `Found at try ${num(tries)}` : "Nothing found this time"}. A batch of ${num(pick)} works <b>${c}%</b> of the time. ${pick < 4096 ? "Too small." : pick > 4096 ? "More than you need." : "<b>That's the one:</b> one hash in 16 × 16 × 16 = 4,096 has three zeros. Luck is uneven, so some batches hold two or three and others none."}`; if (pick === 4096) K.solved();
  }
  start(1);
}
