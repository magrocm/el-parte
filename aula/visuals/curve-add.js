// Adding points on Bitcoin's curve, drawn over ordinary numbers: line through P and Q, third crossing, mirror. Goal: make P + Q land on the ring.
const {C, el} = K, s = K.svg(300, "A curve with two points you can drag and their sum"), X = x => 118 + x * 46, Y = y => 150 - y * 13.5, xo = y => Math.cbrt(y * y - 7), cp = el(s, "clipPath", {id:"c"}); el(cp, "rect", {x:2, y:2, width:336, height:296, rx:10}); const g = el(s, "g", {"clip-path":"url(#c)"});
el(g, "line", {x1:2, x2:338, y1:150, y2:150, stroke:C.grid}); { let d = ""; for (let y = -12; y <= 12.01; y += .1) d += (d ? "L" : "M") + X(xo(y)).toFixed(1) + "," + Y(y).toFixed(1); el(g, "path", {d, fill:"none", stroke:C.ink2, "stroke-width":2.2}); }
const line = el(g, "line", {stroke:C.dim, "stroke-width":2}), drop = el(g, "line", {stroke:C.s3, "stroke-width":2, "stroke-dasharray":"4 4"}), third = el(g, "circle", {r:5, fill:C.card, stroke:C.dim, "stroke-width":2.5});
const T = 4.4, ring = el(g, "circle", {cx:X(xo(T)), cy:Y(T), r:12, fill:"none", stroke:C.s3, "stroke-width":2.5, "stroke-dasharray":"5 3"}), sum = el(g, "circle", {r:8, fill:C.s3, stroke:C.card, "stroke-width":2});
const lab = (t, c) => el(g, "text", {"font-size":15, "font-weight":700, fill:C.ink, stroke:C.card, "stroke-width":4, "paint-order":"stroke"}, t), ls = lab("P + Q"), P = [{y:-7.2, n:"P", c:C.s1}, {y:2.9, n:"Q", c:C.s2}]; let moved = false;
for (const p of P) { p.k = el(g, "circle", {r:9, fill:p.c, stroke:C.card, "stroke-width":2.5}); p.t = lab(p.n); p.h = el(g, "circle", {r:27, fill:"transparent"}); }
const r = K.read();
function draw() {
  const [a, b] = P, x1 = xo(a.y), x2 = xo(b.y); for (const p of P) { for (const e of [p.k, p.h]) K.set(e, {cx:X(xo(p.y)), cy:Y(p.y)}); K.set(p.t, {x:X(xo(p.y)) - 24, y:Y(p.y) + 5}); }
  const same = Math.abs(a.y - b.y) < .05, up = !same && Math.abs(x1 - x2) < .012, m = same ? 3 * x1 * x1 / (2 * a.y || 1e-9) : (b.y - a.y) / (x2 - x1);
  if (up || Math.abs(m) > 60) { K.set(line, {x1:X(x1), x2:X(x1), y1:0, y2:300}); for (const e of [drop, third, sum, ls]) K.set(e, {opacity:0}); r.innerHTML = "Mirror points: the line runs straight up and never meets the curve again. Their sum is the curve's <b>zero</b>."; return; }
  const x3 = m * m - x1 - x2, yy = a.y + m * (x3 - x1), y3 = -yy; for (const e of [drop, third, sum, ls]) K.set(e, {opacity:1});
  K.set(line, {x1:X(-6), y1:Y(a.y + m * (-6 - x1)), x2:X(9), y2:Y(a.y + m * (9 - x1))}); K.set(third, {cx:X(x3), cy:Y(yy)}); K.set(sum, {cx:X(x3), cy:Y(y3)}); K.set(drop, {x1:X(x3), x2:X(x3), y1:Y(yy), y2:Y(y3)}); K.set(ls, {x:Math.min(290, X(x3) + 12), y:Y(y3) + (y3 > 0 ? -10 : 20)});
  const hit = Math.hypot(X(x3) - X(xo(T)), Y(y3) - Y(T)) < 7, off = X(x3) > 338 || Math.abs(Y(y3) - 150) > 148; r.innerHTML = hit ? "<b>On the ring.</b> Line, third crossing, mirror." : off ? "The sum is off the drawing. Curves run on for ever." : "Line through P and Q. Where it crosses again, flip to the mirror side: that's P + Q."; if (moved && hit) K.solved();
}
for (const p of P) K.drag(s, p.h, (_, y) => { p.y = Math.max(-9.5, Math.min(9.5, (150 - y) / 13.5)); moved = true; draw(); }); draw();
