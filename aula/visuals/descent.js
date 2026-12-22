// A ball following the slope. Drag the start, choose the step size. opts: {goal: "deep"}
const {C, el} = K, F = w => .1 * w ** 4 - .8 * w * w + .3 * w + 2.5, G = w => .4 * w ** 3 - 1.6 * w + .3, lo = -3.3, hi = 3.3;
const s = K.svg(232, "A loss curve with a shallow valley and a deep one"), X = w => 12 + (w - lo) / (hi - lo) * 316, Y = f => 200 - (f + .5) / 6.8 * 180, iX = x => lo + (x - 12) / 316 * (hi - lo);
let d = ""; for (let w = lo; w <= hi + .001; w += .06) d += (d ? "L" : "M") + X(w).toFixed(1) + "," + Y(F(w)).toFixed(1);
el(s, "path", {d:d + `L328,216L12,216Z`, fill:C.s1, "fill-opacity":.1}); el(s, "path", {d, fill:"none", stroke:C.s1, "stroke-width":2.5});
el(s, "text", {x:6, y:16, "font-size":12, fill:C.muted}, "Error"); el(s, "text", {x:330, y:230, "font-size":12, "text-anchor":"end", fill:C.muted}, "Weight w");
const trail = el(s, "path", {fill:"none", stroke:C.s2, "stroke-width":1.3, "stroke-opacity":.8}), pts = el(s, "g"), tan = el(s, "line", {stroke:C.ink2, "stroke-width":2, "stroke-linecap":"round"});
const hit = el(s, "circle", {r:26, fill:"transparent"}), ball = el(s, "circle", {r:9, fill:C.s2, stroke:C.card, "stroke-width":2.5, "pointer-events":"none"});
const r = K.read(); let w0 = 2.9, w = w0, hist = [w], out = false;
function draw() {
  const x = X(w), y = Y(F(w)), g = G(w), sl = -g * (180 / 6.8) / (316 / (hi - lo)), k = 34 / Math.hypot(1, sl);
  for (const e of [hit, ball]) K.set(e, {cx:x, cy:y}); K.set(tan, {x1:x - k, y1:y + sl * -k, x2:x + k, y2:y + sl * k});
  K.set(trail, {d:hist.map((v, i) => (i ? "L" : "M") + X(v).toFixed(1) + "," + Y(F(v)).toFixed(1)).join("")}); pts.replaceChildren(); hist.slice(0, -1).forEach(v => el(pts, "circle", {cx:X(v), cy:Y(F(v)), r:3, fill:C.s2, "fill-opacity":.6}));
  const flat = Math.abs(g) < .02, f = n => n.toFixed(2).replace("-", "−");
  r.innerHTML = out ? "<b>It flew off the chart.</b> The step was too big: each jump overshot the last." : `Step <b>${hist.length - 1}</b>, slope <b>${f(g)}</b>, error <b>${f(F(w))}</b>${flat && hist.length > 1 ? (w < 0 ? ". Settled in the <b>deep</b> valley." : w > 1 ? ". Settled, but in the <b>shallow</b> valley." : ". Stuck on the ridge.") : ""}`;
  if (flat && w < -1 && hist.length > 1 && K.opts.goal === "deep") K.solved();
}
const step = () => { if (out) return false; const n = w - lr.value * G(w); if (Math.abs(n) > 3.3) { out = true; draw(); return false; } w = n; hist.push(w); draw(); return Math.abs(G(w)) > .002 && hist.length < 120; };
const reset = () => { run.stop(); w = w0; hist = [w]; out = false; draw(); };
let acc = 0; const run = K.loop(dt => { acc += dt; if (acc < .16) return; acc = 0; return step() ? undefined : false; });
K.drag(s, hit, x => { run.stop(); w0 = Math.max(-3.1, Math.min(3.1, iX(x))); w = w0; hist = [w]; out = false; draw(); });
const lr = K.slider({label:"Step size", min:.02, max:.8, step:.02, value:.1, fmt:v => v.toFixed(2), on:reset, color:C.s2});
K.button("Roll", () => { if (hist.length > 1) reset(); acc = 1; run.start(); }, true); K.button("One step", () => { run.stop(); step(); }); K.button("Reset", () => { w0 = 2.9; reset(); });
draw();
