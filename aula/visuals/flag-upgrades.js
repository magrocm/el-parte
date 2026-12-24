// Two upgrades to make a flag trustworthy. Pick, then test. All numbers follow from 1,000 essays, 10 cheats, 99% caught, 5% false alarms.
const {C, el} = K, s = K.svg(92, "Right and wrong flags, and the share that is right"), GOAL = 90;
const cards = [["Catch every cheat: 99% becomes 100%"], ["Halve the false alarms: 5% becomes 2.5%"], ["Run the same tool again on each flag"], ["Check each flag with an unrelated test, just as good"], ["Test only the 100 essays a teacher already doubts (say all 10 cheats are among them)"]].map(([t]) => ({t, on:false}));
const mark = 8 + 324 * GOAL / 100, a = el(s, "rect", {x:8, y:26, height:26, rx:4, fill:C.s2}), b = el(s, "rect", {y:26, height:26, rx:4, fill:C.s1});
const tl = el(s, "text", {x:8, y:17, "font-size":14, "font-weight":700, fill:C.ink}), tr = el(s, "text", {x:332, y:17, "font-size":14, "font-weight":700, "text-anchor":"end", fill:C.ink});
el(s, "line", {x1:mark, x2:mark, y1:22, y2:62, stroke:C.ink, "stroke-width":2}); el(s, "text", {x:332, y:78, "font-size":12.5, "text-anchor":"end", fill:C.ink2}, "goal: 90% right");
const r = K.read(), f = n => n < 9.5 ? String(Math.round(n * 10) / 10) : String(Math.round(n)); let tries = 0;
function sim() { const [A, B, , D, E] = cards.map(c => c.on); let t = 10 * (A ? 1 : .99), w = (E ? 90 : 990) * (B ? .025 : .05); if (D) { t *= .99; w *= .05; } return [t, w, t / (t + w)]; }
function show([t, w, q]) { const x = 324 * q; K.set(a, {width:x - 1}); K.set(b, {x:9 + x, width:Math.max(1, 323 - x)}); tl.textContent = `${f(t)} right`; tr.textContent = `${f(w)} wrong`; }
function paint() {
  const n = cards.filter(c => c.on).length;
  for (const c of cards) { c.b.setAttribute("aria-pressed", c.on); c.b.textContent = (c.on ? "✓ " : "") + c.t; Object.assign(c.b.style, {borderColor:c.on ? C.ink : "", boxShadow:c.on ? `inset 0 0 0 1px ${C.ink}` : "", opacity:n === 2 && !c.on ? .5 : 1}); }
  go.disabled = !n; go.style.opacity = n ? 1 : .4; go.textContent = n ? `Test ${n === 1 ? "this one" : "these two"}` : "Pick one or two";
}
for (const c of cards) { c.b = K.button("", () => { if (!c.on && cards.filter(x => x.on).length === 2) { r.textContent = "Two at most. Tap one of yours to drop it."; return; } c.on = !c.on; paint(); }); Object.assign(c.b.style, {flex:"1 1 100%", textAlign:"left", minHeight:"46px", lineHeight:"1.25", borderRadius:"16px"}); }
const go = K.button("", () => {
  const v = sim(), pct = v[2] * 100, only = cards[2].on && cards.filter(c => c.on).length === 1; tries++; show(v);
  r.innerHTML = `Test ${tries}: a flag is right <b>${Math.round(pct)}%</b> of the time.` + (pct >= GOAL ? " <b>That does it.</b>" : only ? " Nothing moved: the tool repeats its own mistakes." : pct > 85 ? " So close." : "");
  if (pct >= GOAL) K.solved();
}, true); go.style.flex = "1 1 100%";
show(sim()); r.innerHTML = "As it stands, a flag is right <b>17%</b> of the time."; paint();
