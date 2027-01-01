// Six pairs of people, each person an arrow of yes/no answers (+1/−1). Five pairs are strangers; one agrees about 65% of the time.
// More answers = more dimensions: strangers close in on 90°, the like-minded pair doesn't. Solved by naming it in two rounds running.
const {C, el, set} = K, NS = [2, 5, 10, 30, 100, 300, 1000, 3000], MAX = 3000, H = 44, X0 = 62, X1 = 284, TOP = 22;
const sl = K.slider({label:"Questions asked", min:0, max:NS.length - 1, value:0, fmt:i => NS[i].toLocaleString("en-US"), on:() => draw(), color:C.s1});
const x = deg => X0 + deg / 180 * (X1 - X0), s = K.svg(TOP + 6 * H + 4, "Six pairs of people. Each dot is the angle between the two people's arrows. Tap a pair to choose it.");
for (const [a, t] of [[0, "0°"], [90, "90°"], [180, "180°"]]) { el(s, "text", {x:x(a), y:13, "font-size":12, "text-anchor":"middle", fill:C.ink2}, t); el(s, "line", {x1:x(a), x2:x(a), y1:TOP, y2:TOP + 6 * H, stroke:C.grid}); }
const band = el(s, "rect", {y:TOP, height:6 * H, fill:C.s3, "fill-opacity":.2});
const rows = [..."ABCDEF"].map((n, i) => {
  const y = TOP + i * H + H / 2, bg = el(s, "rect", {x:2, y:y - H / 2 + 2, width:336, height:H - 4, rx:8, fill:"transparent", stroke:"none"});
  el(s, "line", {x1:X0, x2:X1, y1:y, y2:y, stroke:C.dim});
  el(s, "text", {x:10, y:y + 5, "font-size":14, "font-weight":600, fill:C.ink}, "Pair " + n);
  const dot = el(s, "circle", {cy:y, r:8, fill:C.s1, stroke:C.card, "stroke-width":2}), t = el(s, "text", {x:334, y:y + 5, "font-size":14, "text-anchor":"end", fill:C.ink2});
  const hit = el(s, "rect", {x:0, y:y - H / 2, width:340, height:H, fill:"transparent", role:"button", tabindex:0, "aria-label":"Choose pair " + n}); hit.style.cursor = "pointer";
  hit.addEventListener("click", () => pick(i)); hit.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(i); } });
  return {n, bg, dot, t, hit};
});
K.legend([[C.s1, "Angle between the two people"], [C.s3, "What luck looks like (about 95% of strangers)"]]);
const r = K.read(); let sums, twin, picked, streak = 0;
function deal() { // sums[i][k] = matches minus mismatches after NS[k] answers; the same answers are kept as more are added
  twin = Math.floor(Math.random() * 6); picked = null;
  sums = rows.map((_, i) => { const p = i === twin ? .65 : .5, out = []; let t = 0; for (let q = 1, k = 0; q <= MAX; q++) { t += Math.random() < p ? 1 : -1; if (q === NS[k]) { out.push(t); k++; } } return out; });
}
function draw() {
  const k = sl.value, n = NS[k], lim = Math.acos(Math.min(1, 1.96 / Math.sqrt(n))) * 180 / Math.PI;
  set(band, {x:x(lim), width:x(180 - lim) - x(lim)});
  rows.forEach((o, i) => { const a = Math.acos(sums[i][k] / n) * 180 / Math.PI, show = picked != null && i === twin; set(o.dot, {cx:x(a), fill:show ? C.s2 : C.s1}); o.t.textContent = Math.round(a) + "°"; set(o.bg, {stroke:show ? C.s2 : picked === i ? C.muted : "none", "stroke-width":2}); });
  if (picked == null) r.textContent = streak === 1 ? "One right. Now a fresh six: do it again." : streak ? `${streak} in a row. Another six, if you like.` : "Which pair isn't made of strangers? Tap it when you're sure.";
}
function pick(i) {
  if (picked != null) return;
  picked = i; const n = NS[sl.value].toLocaleString("en-US"), ok = i === twin; streak = ok ? streak + 1 : 0; draw();
  r.innerHTML = ok ? (streak > 1 ? `Yes, pair <b>${rows[twin].n}</b>. ${streak} in a row.` : `Yes, pair <b>${rows[twin].n}</b>. Once could be luck, so do it again.`) : `No, it was pair <b>${rows[twin].n}</b>. You chose after ${n} answers. Slide to see where the pairs end up.`;
  next.hidden = false; if (streak > 1) K.solved();
}
const next = K.button("New six pairs", () => { deal(); sl.value = 0; next.hidden = true; draw(); }, true); next.hidden = true;
K.caption("A simulation. Yes counts as +1 and no as −1. Each question splits people in half, so strangers agree half the time; the other pair agrees about 65 times in 100.");
deal(); draw();
