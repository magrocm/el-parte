// Zoom into y = x² until it looks straight, read the slope at three places, then predict a fourth.
const {C, el} = K, s = K.svg(222, "The curve y equals x squared, seen through a zoom"), cp = el(s, "clipPath", {id:"c"}); el(cp, "rect", {x:6, y:4, width:328, height:196, rx:10});
el(s, "rect", {x:6, y:4, width:328, height:196, rx:10, fill:"none", stroke:C.grid}); const g = el(s, "g", {"clip-path":"url(#c)"}), grid = el(g, "path", {stroke:C.grid, fill:"none"}), tri = el(g, "path", {fill:C.s2, "fill-opacity":.18, stroke:C.s2, "stroke-width":2, "stroke-linejoin":"round"}), cur = el(g, "path", {fill:"none", stroke:C.s1, "stroke-width":3.5, "stroke-linecap":"round"});
el(g, "circle", {cx:170, cy:102, r:7, fill:C.s1, stroke:C.card, "stroke-width":2.5}); const t1 = el(s, "text", {"font-size":13, "font-weight":700, fill:C.ink, "text-anchor":"middle", stroke:C.card, "stroke-width":4, "paint-order":"stroke"}), t2 = el(s, "text", {"font-size":13, "font-weight":700, fill:C.ink, stroke:C.card, "stroke-width":4, "paint-order":"stroke"}), lab = el(s, "text", {x:170, y:217, "font-size":12.5, "text-anchor":"middle", fill:C.muted});
const r = K.read(), seen = {}, Q = 2.5; let x0 = 1, phase = 1, checked = false; const f = v => String(Math.round(v * 100) / 100).replace("-", "−");
function draw() {
  const z = 10 ** zm.value, h = 2 / z, X = x => 170 + (x - x0) / h * 164, Y = y => 102 - (y - x0 * x0) / (4 * h) * 98; let d = "";
  for (let i = 0; i <= 80; i++) { const x = x0 - h + i * h / 40; d += (i ? "L" : "M") + X(x).toFixed(1) + "," + Math.max(-900, Math.min(900, Y(x * x))).toFixed(1); } K.set(cur, {d});
  let gd = ""; for (let i = 1; i < 8; i++) gd += `M${6 + i * 41},4V200M6,${4 + i * 24.5}H334`; K.set(grid, {d:gd});
  const ok = z >= 50, st = h * .4, sl = 2 * x0, a = X(x0), b = X(x0 + st), c = Y(x0 * x0 + sl * st); K.set(tri, {d:ok ? `M${a},102H${b}V${c}Z` : ""});
  t1.textContent = ok ? "1" : ""; K.set(t1, {x:(a + b) / 2, y:118}); t2.textContent = ok && (phase === 1 || checked) ? f(sl) : ok ? "?" : ""; K.set(t2, {x:b + 7, y:(102 + c) / 2 + 5}); lab.textContent = `Around x = ${x0}, zoom ×${z < 10 ? z.toFixed(1) : Math.round(z)}`;
  if (phase === 1) { if (ok) seen[x0] = sl; const n = Object.keys(seen).length; r.innerHTML = ok ? `Straight. One step right is <b>${f(sl)}</b> steps up, so the slope is <b>${f(sl)}</b>.${n === 3 ? " You have all three." : ""}` : "Still bending. Zoom in more."; if (n === 3) go.hidden = false; for (const b of pts) b.setAttribute("aria-pressed", +b.dataset.x === x0); }
}
const zm = K.slider({label:"Zoom", min:0, max:3, step:.05, value:0, fmt:v => "×" + (10 ** v < 10 ? (10 ** v).toFixed(1) : Math.round(10 ** v)), on:draw, color:C.s1});
const pts = [1, 2, 3].map(x => { const b = K.button("x = " + x, () => { x0 = x; draw(); }); b.dataset.x = x; return b; });
const go = K.button("Now predict", () => { if (phase === 1) { phase = 2; x0 = Q; zm.value = 2; pts.forEach(b => b.hidden = true); gs.el.style.display = ""; go.textContent = "Check"; r.innerHTML = "What is the slope at <b>x = 2.5</b>? You saw 2, 4 and 6 at x = 1, 2 and 3."; draw(); return; }
  const d = gs.value - 2 * Q; if (Math.abs(d) < .01) { checked = true; draw(); r.innerHTML = "<b>Yes, 5.</b> On this curve the slope is always twice x."; K.solved(); } else r.innerHTML = `Not ${f(gs.value)}. It's ${d > 0 ? "less" : "more"} than that. Look at 1 → 2, 2 → 4, 3 → 6.`; }, true); go.hidden = true;
const gs = K.slider({label:"Your prediction", min:0, max:8, step:.5, value:3, fmt:f, color:C.s2}); gs.el.style.display = "none";
K.caption("Each grid square is worth four times as much upwards as sideways, so steep slopes fit."); draw();
