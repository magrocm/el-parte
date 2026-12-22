// A toy meaning map: turn the arrow, see which words point the same way. opts: {target: "gold"}
const {C, el} = K, ox = 170, oy = 138, s = K.svg(276, "Words arranged by direction, and an arrow you can turn");
const words = [["king", 78, 104], ["queen", 60, 98], ["palace", 40, 108], ["puppy", 186, 100], ["dog", 174, 118], ["cat", 158, 104], ["gold", 318, 108], ["money", 302, 104], ["bitcoin", 286, 118]].map(([w, a, d]) => ({w, a:a * Math.PI / 180, d}));
el(s, "circle", {cx:ox, cy:oy, r:60, fill:"none", stroke:C.grid}); el(s, "circle", {cx:ox, cy:oy, r:122, fill:"none", stroke:C.grid});
for (const w of words) { w.x = ox + w.d * Math.cos(w.a); w.y = oy - w.d * Math.sin(w.a); w.l = el(s, "line", {x1:ox, y1:oy, x2:w.x, y2:w.y, stroke:C.dim}); w.c = el(s, "circle", {cx:w.x, cy:w.y, r:4.5, fill:C.dim}); const right = Math.cos(w.a) > .25, left = Math.cos(w.a) < -.25; w.t = el(s, "text", {x:w.x + (right ? 9 : left ? -9 : 0), y:w.y + (right || left ? 4 : Math.sin(w.a) > 0 ? -10 : 18), "font-size":13.5, "text-anchor":right ? "start" : left ? "end" : "middle", fill:C.ink2}, w.w); }
const ln = el(s, "line", {stroke:C.s1, "stroke-width":4, "stroke-linecap":"round"}), hit = el(s, "circle", {r:28, fill:"transparent"}), kn = el(s, "circle", {r:10, fill:C.s1, stroke:C.card, "stroke-width":2.5, "pointer-events":"none"});
const r = K.read(); K.caption("A toy map in 2 dimensions with invented positions. Real models learn theirs, in thousands of dimensions.");
let A = 120 * Math.PI / 180, moved = false;
function draw() {
  const x = ox + 82 * Math.cos(A), y = oy - 82 * Math.sin(A); K.set(ln, {x1:ox, y1:oy, x2:x, y2:y}); K.set(hit, {cx:x, cy:y}); K.set(kn, {cx:x, cy:y});
  const rank = words.map(w => ({w, c:Math.cos(w.a - A)})).sort((a, b) => b.c - a.c);
  rank.forEach(({w}, i) => { const on = i < 3; K.set(w.l, {stroke:on ? C.s2 : C.dim, "stroke-opacity":on ? 1 : .4, "stroke-width":on ? 2.2 - i * .5 : 1}); K.set(w.c, {fill:on ? C.s2 : C.dim}); K.set(w.t, {"font-weight":on ? 700 : 400, fill:on ? C.ink : C.ink2}); });
  r.innerHTML = "Closest: " + rank.slice(0, 3).map(({w, c}) => `<b>${w.w}</b> ${c.toFixed(2)}`).join(", ").replace(/-/g, "−");
  if (moved && rank[0].w.w === K.opts.target) K.solved();
}
K.drag(s, hit, (x, y) => { if (Math.hypot(x - ox, y - oy) > 14) { A = Math.atan2(oy - y, x - ox); moved = true; draw(); } });
draw();
