// Three machines in a row. Each multiplies the nudge it receives; the last one is stuck at 0.5. opts: {target}
const {C, el} = K, T = K.opts.target ?? -10, s = K.svg(196, "A nudge travelling through three machines"), X = [28, 120, 212, 304], mid = 96, U = 3;
el(s, "line", {x1:8, x2:332, y1:mid, y2:mid, stroke:C.dim, "stroke-dasharray":"3 4"});
const bars = X.map((x, i) => el(s, "rect", {x:x - 11, width:22, rx:3, fill:i === 3 ? C.s3 : C.s2})), nums = X.map(x => el(s, "text", {x, "text-anchor":"middle", "font-size":15, "font-weight":700, fill:C.ink, stroke:C.card, "stroke-width":4, "paint-order":"stroke"}));
const box = [0, 1, 2].map(i => { const x = (X[i] + X[i + 1]) / 2; el(s, "rect", {x:x - 24, y:mid - 20, width:48, height:40, rx:9, fill:i < 2 ? C.s1 : C.ink2}); return el(s, "text", {x, y:mid + 6, "text-anchor":"middle", "font-size":16, "font-weight":700, fill:C.card}); });
["in", "", "", "out"].forEach((t, i) => el(s, "text", {x:X[i], y:190, "text-anchor":"middle", "font-size":13, fill:C.muted}, t));
const r = K.read(), f = v => String(v).replace("-", "−");
function draw() {
  const g = [a.value, b.value, .5]; let v = 1; const out = [1]; g.forEach((m, i) => { box[i].textContent = "×" + f(m); v *= m; out.push(v); });
  out.forEach((v, i) => { const h = Math.max(2, Math.min(80, Math.abs(v) * U)); K.set(bars[i], {y:v >= 0 ? mid - h : mid, height:h}); K.set(nums[i], {y:v >= 0 ? Math.max(14, mid - h - 6) : Math.min(174, mid + h + 16)}); nums[i].textContent = f(+v.toFixed(2)); });
  const o = out[3], z = g.slice(0, 2).includes(0);
  r.innerHTML = `1 × ${f(g[0])} × ${f(g[1])} × 0.5 = <b>${f(+o.toFixed(2))}</b>${z ? ". One zero, and everything after it goes silent." : o === T ? ". That's it." : ""}`; if (o === T) K.solved();
}
const a = K.slider({label:"First machine", min:-5, max:5, value:3, fmt:v => "×" + f(v), on:() => draw(), color:C.s1}), b = K.slider({label:"Second machine", min:-5, max:5, value:2, fmt:v => "×" + f(v), on:() => draw(), color:C.s1}); draw();
