// Two draggable arrows and their dot product. opts: {goal: "zero"}
const {C, el} = K, U = 26, ox = 170, oy = 134, s = K.svg(268, "Two arrows you can drag");
for (let i = -6; i <= 6; i++) { el(s, "line", {x1:ox + i * U, x2:ox + i * U, y1:4, y2:264, stroke:C.grid}); if (Math.abs(i) <= 5) el(s, "line", {x1:8, x2:332, y1:oy + i * U, y2:oy + i * U, stroke:C.grid}); }
el(s, "line", {x1:8, x2:332, y1:oy, y2:oy, stroke:C.dim}); el(s, "line", {x1:ox, x2:ox, y1:4, y2:264, stroke:C.dim});
const v = [{x:4, y:1, c:C.s1, n:"a"}, {x:2, y:4, c:C.s2, n:"b"}];
const shade = el(s, "path", {stroke:C.s2, "stroke-width":7, "stroke-opacity":.3, "stroke-linecap":"round"}), drop = el(s, "path", {stroke:C.muted, "stroke-dasharray":"3 4"}), arc = el(s, "path", {fill:"none", stroke:C.ink2, "stroke-width":1.5});
for (const a of v) { a.l = el(s, "line", {stroke:a.c, "stroke-width":3.5, "stroke-linecap":"round"}); a.h = el(s, "path", {fill:a.c}); a.t = el(s, "text", {"font-size":15, "font-weight":700, fill:C.ink, "text-anchor":"middle"}, a.n); a.g = el(s, "circle", {r:26, fill:"transparent"}); a.k = el(s, "circle", {r:7, fill:a.c, stroke:C.card, "stroke-width":2, "pointer-events":"none"}); }
const r = K.read(); let moved = false;
const f = n => String(Math.round(n * 100) / 100).replace("-", "−");
function draw() {
  for (const a of v) { const X = ox + a.x * U, Y = oy - a.y * U, L = Math.hypot(a.x, a.y); K.set(a.l, {x1:ox, y1:oy, x2:X, y2:Y}); K.set(a.t, {x:X + a.x / L * 20, y:Y - a.y / L * 20 + 5}); for (const e of [a.g, a.k]) K.set(e, {cx:X, cy:Y}); }
  const [a, b] = v, la = Math.hypot(a.x, a.y), lb = Math.hypot(b.x, b.y), d = a.x * b.x + a.y * b.y, cos = d / la / lb, p = d / la / la;
  K.set(shade, {d:`M${ox},${oy}L${ox + a.x * p * U},${oy - a.y * p * U}`}); K.set(drop, {d:`M${ox + b.x * U},${oy - b.y * U}L${ox + a.x * p * U},${oy - a.y * p * U}`});
  const A = Math.atan2(a.y, a.x), B = Math.atan2(b.y, b.x); let D = B - A; if (D > Math.PI) D -= 2 * Math.PI; if (D < -Math.PI) D += 2 * Math.PI;
  K.set(arc, {d:`M${ox + 24 * Math.cos(A)},${oy - 24 * Math.sin(A)}A24,24 0 0 ${D > 0 ? 0 : 1} ${ox + 24 * Math.cos(B)},${oy - 24 * Math.sin(B)}`});
  r.innerHTML = `a = (${f(a.x)}, ${f(a.y)}), b = (${f(b.x)}, ${f(b.y)})<br>${f(a.x)}×${f(b.x)} + ${f(a.y)}×${f(b.y)} = <b>${f(d)}</b><br>Angle <b>${Math.round(Math.acos(Math.max(-1, Math.min(1, cos))) * 180 / Math.PI)}°</b>, similarity <b>${f(cos)}</b>`;
  if (moved && K.opts.goal === "zero" && Math.abs(d) < 1e-9) K.solved();
}
for (const a of v) K.drag(s, a.g, (x, y) => {
  const nx = Math.max(-5.5, Math.min(5.5, Math.round((x - ox) / U * 2) / 2)), ny = Math.max(-4.5, Math.min(4.5, Math.round((oy - y) / U * 2) / 2));
  if (Math.hypot(nx, ny) >= 1) { a.x = nx; a.y = ny; moved = true; draw(); }
});
draw();
