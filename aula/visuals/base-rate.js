// 1,000 cases through an imperfect detector. opts: {base, hit, fa, target, noun, bad, ok}
const {C, el} = K, o = {base:1, hit:99, fa:5, bad:"Cheats", ok:"Honest", ...K.opts}, s = K.svg(238, "A thousand dots, one per case, coloured by what the detector says"), dots = [];
for (let y = 0; y < 25; y++) for (let x = 0; x < 40; x++) dots.push(el(s, "circle", {cx:8 + x * 8.3, cy:8 + y * 8.3, r:2.6}));
const order = dots.map((_, i) => i); let sd = 5; for (let i = 999; i > 0; i--) { sd = (sd * 9301 + 49297) % 233280; const j = Math.floor(sd / 233280 * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
const bA = el(s, "rect", {y:222, height:14, rx:3, fill:C.s2}), bB = el(s, "rect", {y:222, height:14, rx:3, fill:C.s1}), r = K.read(); let moved = false;
K.legend([[C.s2, `${o.bad}, flagged`], [C.s2, `${o.bad}, missed`, true], [C.s1, `${o.ok}, flagged`], [C.dim, `${o.ok}, left alone`]]);
const f = n => n < 10 ? (Math.round(n * 10) / 10) : Math.round(n);
function draw() {
  const B = 1000 * sb.value / 100, tp = B * sh.value / 100, fp = (1000 - B) * sf.value / 100, q = tp / (tp + fp || 1), nb = Math.round(B), nt = Math.round(tp), nf = Math.round(fp);
  order.forEach((k, i) => { const bad = i < nb, flag = bad ? i < nt : i < nb + nf; K.set(dots[k], {r:flag || bad ? 3.4 : 2.2, fill:bad ? (flag ? C.s2 : "none") : flag ? C.s1 : C.dim, "fill-opacity":bad || flag ? 1 : .55, stroke:bad && !flag ? C.s2 : "none", "stroke-width":1.6}); });
  const w = 326 * q; K.set(bA, {x:7, width:Math.max(0, w - 1)}); K.set(bB, {x:7 + w + 1, width:Math.max(0, 325 - w)});
  r.innerHTML = `Of 1,000: <b>${f(tp + fp)}</b> flagged, of which <b>${f(tp)}</b> deserve it.<br>So a flag is right <b>${f(q * 100)}%</b> of the time.`;
  if (moved && o.target && q * 100 >= o.target) K.solved();
}
const on = () => { moved = true; draw(); }, pc = v => v + "%";
const sb = K.slider({label:`${o.bad} among all`, min:.5, max:50, step:.5, value:o.base, fmt:pc, on, color:C.s2}), sh = K.slider({label:`${o.bad} it catches`, min:50, max:100, step:1, value:o.hit, fmt:pc, on, color:C.s2}), sf = K.slider({label:`${o.ok} it flags by mistake`, min:0, max:20, step:.1, value:o.fa, fmt:pc, on, color:C.s1});
draw();
