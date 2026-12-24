// You believe something is p likely. Which answer costs least on average under the squared penalty? The curve appears as you try answers.
const {C, el} = K, R = [70, 35, 90], s = K.svg(216, "Average penalty for each answer you could give"), X = v => 34 + v / 100 * 296, Y = c => 176 - c / .85 * 150, cost = (r, p) => p * (1 - r) ** 2 + (1 - p) * r * r;
el(s, "line", {x1:34, x2:330, y1:176, y2:176, stroke:C.dim}); el(s, "text", {x:6, y:16, "font-size":12, fill:C.muted}, "↑ Average penalty"); for (const v of [0, 50, 100]) el(s, "text", {x:X(v), y:193, "font-size":12, "text-anchor":"middle", fill:C.muted}, v + "%"); el(s, "text", {x:182, y:211, "font-size":12, "text-anchor":"middle", fill:C.muted}, "The answer you give");
const g = el(s, "g"), v1 = el(s, "line", {stroke:C.s1, "stroke-width":2, "stroke-dasharray":"4 4", y2:176}), dot = el(s, "circle", {r:8, fill:C.s1, stroke:C.card, "stroke-width":2.5}), r = K.read(); let k = 0, seen = new Set(), end = false, note = "";
function draw() {
  const p = R[k] / 100, a = sl.value, c = cost(a / 100, p); g.replaceChildren(); if (k === 0) { seen.add(a); for (const v of seen) el(g, "circle", {cx:X(v), cy:Y(cost(v / 100, p)), r:4, fill:C.s2}); } else if (end) for (let v = 0; v <= 100; v += 2) el(g, "circle", {cx:X(v), cy:Y(cost(v / 100, p)), r:3, fill:C.s2});
  const vis = k === 0 || end; K.set(dot, {cx:X(a), cy:vis ? Y(c) : 176}); K.set(v1, {x1:X(a), x2:X(a), y1:vis ? Y(c) : 176});
  r.innerHTML = `You really believe it's <b>${R[k]}%</b> likely. ${note || (k === 0 ? `Answering ${a}% costs you <b>${c.toFixed(3)}</b> on average.` : "Pick your answer without the curve.")}`;
}
const sl = K.slider({label:"Your answer", min:0, max:100, step:5, value:100, fmt:v => v + "%", on:() => { if (end) return; note = ""; draw(); }, color:C.s1});
const lock = v => { const e = sl.el.querySelector("input"); e.disabled = v; e.style.opacity = v ? .45 : 1; };
const go = K.button("This costs least", () => {
  if (end) { lock(false); k = (k + 1) % R.length; if (k === 0) seen = new Set(); end = false; note = ""; go.textContent = "This costs least"; sl.value = k ? 50 : 100; return draw(); }
  if (sl.value === R[k]) { end = true; lock(true); note = k === 0 ? "<b>Yes.</b> Exaggerating costs you, and so does hedging." : "<b>Yes.</b> Your honest belief is always the cheapest answer."; go.textContent = "Another belief"; if (k > 0) K.solved(); } else note = `Not ${sl.value}%. ${k === 0 ? "Look for the bottom of the curve." : "What did the first round teach you?"}`; draw();
}, true); draw();
