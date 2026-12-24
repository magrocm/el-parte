// When is a flag a coin toss? Round 1: move how common cheats are and watch. Round 2: a new false alarm rate, and you set the slider before seeing the result.
const {C, el} = K, HIT = .99, s = K.svg(236, "A thousand essays, and two bars comparing right flags with wrong ones"), dots = [];
for (let y = 0; y < 20; y++) for (let x = 0; x < 50; x++) dots.push(el(s, "circle", {cx:11 + x * 6.5, cy:8 + y * 6.5}));
const order = dots.map((_, i) => i); let sd = 5; for (let i = 999; i > 0; i--) { sd = (sd * 9301 + 49297) % 233280; const j = Math.floor(sd / 233280 * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
const bar = (y, c, name) => ({t:el(s, "text", {x:8, y, "font-size":13, "font-weight":600, fill:C.ink}, name), b:el(s, "rect", {x:8, y:y + 6, height:15, rx:3, fill:c}), n:el(s, "text", {y:y + 18.5, "font-size":14, "font-weight":700, fill:C.ink})});
const R = bar(158, C.s2, "Right flags (cheats)"), W = bar(200, C.s1, "Wrong flags (honest)");
const r = K.read(), rates = [2, 8, 3, 4, 1]; let round = 1, k = 0, fa = 5, shown = true, touched = false, won = false;
const near = q => q > .47 && q < .54;
function draw() {
  const B = sl.value * 10, tp = B * HIT, fp = (1000 - B) * fa / 100, q = tp / (tp + fp), nt = Math.round(tp), nf = Math.round(fp);
  order.forEach((d, i) => { const bad = i < B, flag = shown && (bad ? i < nt : i < B + nf); K.set(dots[d], {r:bad || flag ? 2.9 : 1.8, fill:bad ? C.s2 : flag ? C.s1 : C.dim, "fill-opacity":bad || flag ? 1 : .6}); });
  for (const [b, v, n] of [[R, tp, nt], [W, fp, nf]]) { const w = shown ? Math.max(2, v * 1.35) : 0; K.set(b.b, {width:w}); K.set(b.n, {x:14 + w}); b.n.textContent = shown ? n : "?"; }
  const pct = Math.round(q * 100);
  if (round === 1) {
    r.innerHTML = near(q) && touched ? `<b>Level: a coin toss.</b> Cheats are ${sl.value}% of the crowd. The false alarm rate is 5%.` : `False alarm rate: <b>5%</b>. A flag is right <b>${pct}%</b> of the time.`;
    go.hidden = !(near(q) && touched);
  } else if (!shown) r.innerHTML = `The false alarm rate is now <b>${fa}%</b>. Where do the bars level? Set the slider, then check.`;
  else r.innerHTML = near(q) ? `<b>Level.</b> With false alarms at ${fa}%, a flag is a coin toss when about ${fa}% cheat.` : `Not level: a flag is right <b>${pct}%</b> of the time. Cheats need to be <b>${q < .5 ? "more" : "less"}</b> common than ${sl.value}%. Move the slider and check again.`;
  if (round === 2) { go.textContent = shown ? "Try another rate" : "Check"; go.hidden = shown && !won; }
}
function press() {
  if (round === 1) { round = 2; fa = rates[0]; shown = false; }
  else if (!shown) { shown = true; const B = sl.value; if (near(B * HIT / (B * HIT + (100 - B) * fa / 100))) { won = true; K.solved(); } }
  else if (won) { k = (k + 1) % rates.length; fa = rates[k]; shown = won = false; }
  else shown = false;
  draw();
}
const sl = K.slider({label:"Cheats among all essays", min:.5, max:20, step:.5, value:1, fmt:v => v + "%", on:() => { touched = true; if (round === 2 && shown && !won) shown = false; draw(); }, color:C.s2});
const go = K.button("Now predict one", press, true);
draw();
