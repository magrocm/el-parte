// Temperature scaling by hand: one number divides a bot's certainty until "says 70%" means "right 70% of the time". Simulated bots.
const {C, el} = K, N = 2000, sg = z => 1 / (1 + Math.exp(-z)), lo = p => Math.log(p / (1 - p));
const BOTS = [{n:"The quiz bot", raw:[.65, .8, .9, .96, .99], t:2.5, s:7, ok:[2.25, 2.5, 2.75]}, {n:"Its shy cousin", raw:[.52, .56, .6, .65, .71], t:.5, s:21, ok:[.5]}];
let seed = 1; const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const sample = () => BOTS[k].raw.map(p => { const q = sg(lo(p) / BOTS[k].t); let c = 0; for (let i = 0; i < N; i++) c += rnd() < q; return c / N; });
const s = K.svg(226, "How sure the bot says it is, against how often it is right"), X = p => 44 + (p - .5) * 2 * 276, Y = p => 180 - (p - .5) * 2 * 154;
for (const v of [.5, .6, .7, .8, .9, 1]) { el(s, "line", {x1:X(.5), x2:X(1), y1:Y(v), y2:Y(v), stroke:C.grid}); el(s, "text", {x:38, y:Y(v) + 4, "font-size":12, "text-anchor":"end", fill:C.muted}, Math.round(v * 100) + "%"); el(s, "text", {x:X(v), y:198, "font-size":12, "text-anchor":"middle", fill:C.muted}, Math.round(v * 100) + "%"); }
el(s, "text", {x:4, y:14, "font-size":12.5, "font-weight":600, fill:C.ink2}, "↑ How often it's right"); el(s, "text", {x:324, y:219, "font-size":12.5, "font-weight":600, "text-anchor":"end", fill:C.ink2}, "How sure it says it is →");
el(s, "line", {x1:X(.5), y1:Y(.5), x2:X(1), y2:Y(1), stroke:C.s2, "stroke-width":3});
const g = el(s, "g");
let k = 0, y = [], done = false, note = "";
const pc = v => Math.round(v * 100) + "%", said = () => BOTS[k].raw.map(p => sg(lo(p) / sl.value));
function draw() {
  const x = said(), mean = y.reduce((a, b) => a + b) / 5, fine = x.reduce((a, p, i) => a + y[i] * (1 - p) ** 2 + (1 - y[i]) * p * p, 0) / 5; g.replaceChildren();
  x.forEach((p, i) => { el(g, "line", {x1:X(p), x2:X(y[i]), y1:Y(y[i]), y2:Y(y[i]), stroke:C.s1, "stroke-width":2, opacity:.55}); el(g, "circle", {cx:X(p), cy:Y(y[i]), r:7.5, fill:C.s1, stroke:C.card, "stroke-width":2}); });
  el(g, "text", {x:X(1), y:Y(.525), "font-size":12.5, "font-weight":700, "text-anchor":"end", fill:C.ink, stroke:C.card, "stroke-width":4, "paint-order":"stroke"}, `Top dot: says ${pc(x[4])}, right ${pc(y[4])}`);
  r.innerHTML = `<b>${BOTS[k].n}.</b> ${note || "Bring the dots to the orange line, then test it."}<br>Right overall: <b>${pc(mean)}</b>. Average penalty: <b>${fine.toFixed(3)}</b>.`;
}
const sl = K.slider({label:"Humility", min:.25, max:5, step:.25, value:1, fmt:v => v.toFixed(2), color:C.s1, on:() => { note = ""; draw(); }});
const lock = v => { const e = sl.el.querySelector("input"); e.disabled = v; e.style.opacity = v ? .45 : 1; };
const go = K.button("", () => {
  if (done) { k = (k + 1) % 2; return start(); }
  y = sample(); const x = said(), gap = sl.value < BOTS[k].t;
  if (BOTS[k].ok.includes(sl.value)) { done = true; lock(true); note = k ? "<b>On the line.</b> This one needed <i>more</i> certainty, so the dial goes below 1." : "<b>On the line</b>, with questions it had never seen. Look at “right overall”: you didn't make it any cleverer."; go.textContent = k ? "Start again" : "Next bot"; if (k) K.solved(); }
  else note = gap ? "Not yet. At this setting it <b>says more than it knows</b>." : "Not yet. At this setting it <b>knows more than it says</b>.";
  draw();
}, true);
function start() { seed = BOTS[k].s; y = sample(); done = false; note = ""; lock(false); sl.value = 1; go.textContent = "Test on new questions"; draw(); }
const r = K.read(); r.style.minHeight = "66px"; start(); K.caption("Two simulated bots. Each dot is 2,000 answers. The dial moves dots only sideways: it changes what a bot says, never what it knows.");
