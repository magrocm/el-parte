// Powers of 5 walking around a 23-hour clock. opts: {target: 3, plain: true (clock only)}
const {C, el} = K, p = 23, g = 5, cx = 170, cy = 128, R = 98, s = K.svg(K.opts.plain ? 251 : 376, "A 23-hour clock and the path that powers of 5 take around it"); if (K.opts.plain) s.style.overflow = "hidden";
const at = (n, r = R) => { const a = n / p * 2 * Math.PI - Math.PI / 2; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; };
const pw = [1]; for (let i = 1; i <= 22; i++) pw.push(pw[i - 1] * g % p);
el(s, "circle", {cx, cy, r:R, fill:"none", stroke:C.rule, "stroke-width":1.5});
const path = el(s, "path", {fill:"none", stroke:C.s2, "stroke-width":1.4, "stroke-opacity":.75, "stroke-linejoin":"round"});
const lab = [...Array(p)].map((_, i) => { const [x, y] = at(i), [tx, ty] = at(i, R + 17); return {c:el(s, "circle", {cx:x, cy:y, r:4, fill:C.dim}), t:el(s, "text", {x:tx, y:ty + 4, "font-size":12.5, "text-anchor":"middle", fill:C.muted}, i)}; });
const mid = el(s, "text", {x:cx, y:cy + 6, "text-anchor":"middle", "font-size":25, "font-weight":700, fill:C.ink, stroke:C.card, "stroke-width":6, "paint-order":"stroke"}), sub = el(s, "text", {x:cx, y:cy + 25, "text-anchor":"middle", "font-size":12, fill:C.muted, stroke:C.card, "stroke-width":4, "paint-order":"stroke"});
// below: remainder against exponent
const X = i => 26 + (i - 1) / 21 * 302, Y = v => 356 - v / 22 * 86;
el(s, "text", {x:0, y:262, "font-size":12, fill:C.muted}, "Where each power lands");
for (const t of [0, 11, 22]) { el(s, "line", {x1:22, x2:332, y1:Y(t), y2:Y(t), stroke:C.grid}); el(s, "text", {x:16, y:Y(t) + 4, "text-anchor":"end", "font-size":11, fill:C.muted}, t); }
for (const t of [1, 6, 11, 16, 22]) el(s, "text", {x:X(t), y:373, "text-anchor":"middle", "font-size":11, fill:C.muted}, t);
const dots = pw.map((v, i) => i ? el(s, "circle", {cx:X(i), cy:Y(v), r:4, fill:C.dim}) : null);
let moved = false; const sup = n => String(n).replace(/\d/g, d => "⁰¹²³⁴⁵⁶⁷⁸⁹"[d]);
function draw(n) {
  K.set(path, {d:pw.slice(0, n + 1).map((v, i) => (i ? "L" : "M") + at(v).map(z => z.toFixed(1)).join()).join("")});
  lab.forEach((l, i) => { const now = i === pw[n], seen = pw.slice(1, n + 1).includes(i); K.set(l.c, {r:now ? 8 : 4, fill:now || seen ? C.s2 : C.dim}); K.set(l.t, {fill:now ? C.ink : C.muted, "font-weight":now ? 700 : 400}); });
  dots.forEach((d, i) => d && K.set(d, {r:i === n ? 6.5 : 4, fill:i <= n ? C.s2 : C.dim, "fill-opacity":i <= n ? 1 : .0}));
  mid.textContent = `5${sup(n)} → ${pw[n]}`; sub.textContent = `remainder after dividing by 23`;
  if (moved && pw[n] === K.opts.target) K.solved();
}
K.slider({label:"Exponent", min:1, max:22, value:1, on:n => { moved = true; draw(n); }, color:C.s2});
draw(1);
