// Reach a big power with two moves: square (doubles the exponent) or times 5 (adds one). opts: {target, par}
const {C, el} = K, T = K.opts.target || 90, par = K.opts.par || 9, p = 97, s = K.svg(196, "Jumps along the exponents from 1 to the target"), X = e => 14 + (e - 1) / (T - 1) * 308, base = 150;
const sup = n => String(n).replace(/\d/g, d => "⁰¹²³⁴⁵⁶⁷⁸⁹"[d]), pw = e => { let v = 1; for (let i = 0; i < e; i++) v = v * 5 % p; return v; };
el(s, "line", {x1:14, x2:322, y1:base, y2:base, stroke:C.dim, "stroke-width":1.5});
for (let e = 1; e <= T; e++) el(s, "line", {x1:X(e), x2:X(e), y1:base, y2:base + (e % 10 ? 4 : 8), stroke:C.dim});
el(s, "text", {x:14, y:base + 26, "font-size":12.5, fill:C.muted, "text-anchor":"middle"}, "1");
el(s, "circle", {cx:X(T), cy:base, r:10, fill:"none", stroke:C.ink, "stroke-width":2}); el(s, "text", {x:334, y:base + 28, "font-size":14, "font-weight":700, fill:C.ink, "text-anchor":"end"}, `target ${T}`);
const arcs = el(s, "g"), ball = el(s, "circle", {cy:base, r:7, fill:C.ink, stroke:C.card, "stroke-width":2}), big = el(s, "text", {x:14, y:30, "font-size":26, "font-weight":700, fill:C.ink}), sub = el(s, "text", {x:14, y:50, "font-size":12.5, fill:C.muted});
K.legend([[C.s2, "Square: doubles the exponent"], [C.s1, "Times 5: adds one"]]); const r = K.read(); let h = [{e:1}];
function draw() {
  const e = h[h.length - 1].e, n = h.length - 1, v = pw(e); arcs.replaceChildren();
  for (let i = 1; i <= n; i++) { const a = X(h[i - 1].e), b = X(h[i].e), k = Math.max(6, Math.min(84, (b - a) * .62)); el(arcs, "path", {d:`M${a},${base}C${a},${base - k * 1.33} ${b},${base - k * 1.33} ${b},${base}`, fill:"none", stroke:h[i].add ? C.s1 : C.s2, "stroke-width":2.5}); }
  K.set(ball, {cx:X(e)}); big.textContent = `5${sup(e)} → ${v}`; sub.textContent = `lands on hour ${v} of the 97-hour clock`;
  const win = e === T, good = win && n <= par;
  r.innerHTML = good ? `<b>5${sup(T)} in ${n} moves.</b> One multiplication at a time takes ${T - 1}.` : win ? `You're there in <b>${n}</b> moves. It can be done in <b>${par}</b>: work backwards from ${T}.` : n ? `Moves so far: <b>${n}</b>. The best route takes ${par}.` : `You have 5${sup(1)} and want 5${sup(T)}. Each jump is one multiplication.`;
  sq.textContent = 2 * e > T ? "Square" : `Square → 5${sup(2 * e)}`; ad.textContent = win ? "× 5" : `× 5 → 5${sup(e + 1)}`; sq.disabled = 2 * e > T; ad.disabled = win; un.disabled = !n; if (good) K.solved();
}
const move = (f, add) => () => { const e = f(h[h.length - 1].e); if (e <= T) { h.push({e, add}); draw(); } };
const sq = K.button("Square", move(e => 2 * e, false), true), ad = K.button("× 5", move(e => e + 1, true)), un = K.button("Undo", () => { if (h.length > 1) h.pop(); draw(); });
draw();
