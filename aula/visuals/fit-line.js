// Fit a line by hand, then let gradient descent do it.
const {C, el} = K, D = [[.4, 1.5], [1, 1.2], [1.6, 2.4], [2.3, 2.1], [2.9, 3.3], [3.6, 2.9], [4.2, 4.3], [5, 4], [5.7, 5.3], [6.4, 4.9], [7.2, 6.3], [7.9, 6]], N = D.length;
const s = K.svg(220, "Twelve points and a line you can adjust"), X = x => 20 + x / 8.4 * 310, Y = y => 204 - y / 8 * 190;
el(s, "line", {x1:20, x2:332, y1:204, y2:204, stroke:C.dim}); el(s, "line", {x1:20, x2:20, y1:10, y2:204, stroke:C.dim});
const cp = el(s, "clipPath", {id:"c"}); el(cp, "rect", {x:20, y:0, width:314, height:204}); const g = el(s, "g", {"clip-path":"url(#c)"});
const res = D.map(([x]) => el(g, "line", {x1:X(x), x2:X(x), stroke:C.s2, "stroke-width":2.5, "stroke-opacity":.6})), ln = el(g, "line", {stroke:C.s1, "stroke-width":3});
D.forEach(([x, y]) => el(s, "circle", {cx:X(x), cy:Y(y), r:5, fill:C.ink, stroke:C.card, "stroke-width":2}));
const loss = (m, b) => D.reduce((a, [x, y]) => a + (m * x + b - y) ** 2, 0) / N, r = K.read(); let m = -.2, b = 5, n = 0, best = 0;
K.legend([[C.s1, "The model's line"], [C.s2, "Its misses"]]);
function draw() { D.forEach(([x, y], i) => K.set(res[i], {y1:Y(y), y2:Y(m * x + b)})); K.set(ln, {x1:X(0), y1:Y(b), x2:X(8.4), y2:Y(m * 8.4 + b)}); r.innerHTML = `Average squared miss: <b>${loss(m, b).toFixed(2)}</b>${n ? `, after <b>${n}</b> steps` : ""}`; if (loss(m, b) < .3) K.solved(); }
const f = v => v.toFixed(2).replace("-", "−");
const by = () => { run.stop(); n = 0; m = sm.value; b = sb.value; draw(); };
const sm = K.slider({label:"Weight (tilt)", min:-1, max:2, step:.02, value:m, fmt:f, on:by}), sb = K.slider({label:"Bias (height)", min:-1, max:7, step:.05, value:b, fmt:f, on:by});
const run = K.loop(() => { for (let k = 0; k < 2; k++) { let gm = 0, gb = 0; for (const [x, y] of D) { const e = m * x + b - y; gm += 2 * e * x / N; gb += 2 * e / N; } m -= .02 * gm; b -= .02 * gb; n++; if (Math.hypot(gm, gb) < .004) { sm.value = m; sb.value = b; draw(); return false; } } sm.value = m; sb.value = b; draw(); });
K.button("Let it learn", () => { if (n) { m = -.2; b = 5; } n = 0; run.start(); }, true);
draw();
