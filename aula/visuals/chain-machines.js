// Two machines in a row, and what a small nudge at the start becomes at the end. Target: 12 times.
const {C, el} = K, T = 12, M = {d:["Double", v => 2 * v, () => 2], t:["Triple", v => 3 * v, () => 3], a:["Add 5", v => v + 5, () => 1], s:["Square", v => v * v, v => 2 * v]};
const s = K.svg(196, "A number passing through two machines, with the size of its nudge below"), xs = [28, 170, 312];
const arrows = [0, 1].map(i => el(s, "path", {d:`M${xs[i] + 22},36H${xs[i + 1] - 24}`, stroke:C.dim, "stroke-width":2}));
const nodes = xs.map(x => [el(s, "circle", {cx:x, cy:36, r:22, fill:C.card, stroke:C.s1, "stroke-width":2.5}), el(s, "text", {x, y:42, "font-size":17, "font-weight":700, "text-anchor":"middle", fill:C.ink})]);
const mac = [0, 1].map(i => { const cx = (xs[i] + xs[i + 1]) / 2; return [el(s, "rect", {x:cx - 36, y:19, width:72, height:34, rx:9, fill:C.card, "stroke-width":2}), el(s, "text", {x:cx, y:41, "font-size":14, "font-weight":600, "text-anchor":"middle"})]; });
const names = ["Nudge going in", "After machine 1", "After machine 2"], bars = names.map((n, i) => { const y = 80 + i * 40; el(s, "text", {x:8, y, "font-size":12.5, fill:C.ink2}, n); return [el(s, "rect", {x:8, y:y + 5, height:15, rx:3, fill:C.s2}), el(s, "text", {y:y + 17.5, "font-size":13.5, "font-weight":700, fill:C.ink})]; });
const mark = 8 + T * 15; el(s, "line", {x1:mark, x2:mark, y1:154, y2:186, stroke:C.ink, "stroke-width":2, "stroke-dasharray":"3 3"}); el(s, "text", {x:mark, y:150, "font-size":12, "text-anchor":"middle", fill:C.ink2}, "goal ×12");
const r = K.read(); let pick = [];
function draw() {
  let v = 1, m = 1; const vals = [1], ms = [1], loc = []; for (const k of pick) { const q = M[k][2](v); loc.push(q); m *= q; v = M[k][1](v); vals.push(v); ms.push(m); }
  nodes.forEach(([c, t], i) => { t.textContent = vals[i] ?? "?"; K.set(c, {stroke:vals[i] == null ? C.dim : C.s1}); });
  mac.forEach(([b, t], i) => { const k = pick[i]; t.textContent = k ? M[k][0] : "?"; K.set(b, {stroke:k ? C.ink2 : C.dim}); K.set(t, {fill:k ? C.ink : C.muted}); });
  bars.forEach(([b, t], i) => { const on = ms[i] != null; K.set(b, {width:on ? ms[i] * 15 : 0}); K.set(t, {x:14 + (on ? ms[i] * 15 : 0)}); t.textContent = on ? "×" + ms[i] : ""; });
  r.innerHTML = pick.length < 2 ? (pick.length ? `At ${vals[0]}, <b>${M[pick[0]][0]}</b> multiplies a small nudge by <b>${loc[0]}</b>. Pick the second.` : "The number 1 goes in, plus a tiny nudge. Pick the first machine.") : `×${loc[0]}, then ×${loc[1]}, makes <b>×${m}</b>. ${m === T ? "<b>That's it.</b>" : "You need ×12. Tap a machine to start again."}${pick[1] === "s" || pick[0] === "s" ? ` Square's own factor is twice what enters it.` : ""}`;
  if (m === T && pick.length === 2) K.solved();
}
for (const k of "dtas") K.button(M[k][0], () => { if (pick.length === 2) pick = []; pick.push(k); draw(); });
K.button("Clear", () => { pick = []; draw(); }); draw();
