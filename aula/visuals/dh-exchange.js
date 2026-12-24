// Diffie–Hellman with small numbers; then Eve tries every exponent. opts: {mode: "swap" | "attack"}
const {C, el} = K, pow = (b, e, m) => { let r = 1n; b = BigInt(b) % BigInt(m); e = BigInt(e); m = BigInt(m); while (e > 0n) { if (e & 1n) r = r * b % m; b = b * b % m; e >>= 1n; } return Number(r); }, sup = n => String(n).replace(/\d/g, d => "⁰¹²³⁴⁵⁶⁷⁸⁹"[d]);
if (K.opts.mode !== "attack") {
  const p = 23, g = 5, s = K.svg(236, "Nuria and Teo exchange numbers in public and reach the same secret");
  el(s, "rect", {x:112, y:6, width:116, height:224, rx:12, fill:C.paper, stroke:C.rule}); el(s, "text", {x:170, y:28, "text-anchor":"middle", "font-size":12.5, "font-weight":600, fill:C.ink2}, "Everyone sees");
  el(s, "text", {x:170, y:52, "text-anchor":"middle", "font-size":14, fill:C.ink}, "g = 5, p = 23");
  const col = (x, name, c) => { el(s, "circle", {cx:x, cy:24, r:7, fill:c}); el(s, "text", {x, y:50, "text-anchor":"middle", "font-size":15, "font-weight":700, fill:C.ink}, name); return {sec:el(s, "text", {x, y:76, "text-anchor":"middle", "font-size":13, fill:C.ink2}), key:el(s, "text", {x, y:216, "text-anchor":"middle", "font-size":30, "font-weight":700, fill:C.ink}), how:el(s, "text", {x, y:184, "text-anchor":"middle", "font-size":13, fill:C.ink2})}; };
  const A = col(52, "Nuria", C.s1), B = col(288, "Teo", C.s2);
  const arrow = (y, a, b, c) => { el(s, "line", {x1:a, x2:b, y1:y, y2:y, stroke:c, "stroke-width":2}); const d = b > a ? -7 : 7; el(s, "path", {d:`M${b},${y}l${d},-5v10z`, fill:c}); return el(s, "text", {x:170, y:y - 7, "text-anchor":"middle", "font-size":14, "font-weight":700, fill:C.ink, stroke:C.paper, "stroke-width":4, "paint-order":"stroke"}); };
  const ta = arrow(98, 52, 282, C.s1), tb = arrow(136, 288, 58, C.s2);
  el(s, "text", {x:170, y:184, "text-anchor":"middle", "font-size":12.5, fill:C.muted}, "Shared secret"); el(s, "text", {x:170, y:212, "text-anchor":"middle", "font-size":20, fill:C.muted}, "?");
  let moved = false;
  const draw = () => { const a = sa.value, b = sb.value, PA = pow(g, a, p), PB = pow(g, b, p); A.sec.textContent = `secret a = ${a}`; B.sec.textContent = `secret b = ${b}`; ta.textContent = `A = ${PA}`; tb.textContent = `B = ${PB}`; A.how.textContent = `Bᵃ = ${PB}${sup(a)}`; B.how.textContent = `Aᵇ = ${PA}${sup(b)}`; const k = pow(PB, a, p); A.key.textContent = k; B.key.textContent = pow(PA, b, p); if (moved && k === K.opts.target) K.solved(); };
  const go = () => { moved = true; draw(); };
  const sa = K.slider({label:"Nuria's secret", min:2, max:21, value:6, on:go, color:C.s1}), sb = K.slider({label:"Teo's secret", min:2, max:21, value:15, on:go, color:C.s2});
  draw();
} else {
  const sizes = [["2 digits", 23], ["5 digits", 10007], ["7 digits", 1000003], ["Real (617 digits)", 0]];
  let P = 23, target, i, x, t0, done, rate = 0;
  const s = K.svg(150, "Brasa tries exponents one after another"), big = el(s, "text", {x:170, y:62, "text-anchor":"middle", "font-size":40, "font-weight":700, fill:C.ink}, "0"), lab = el(s, "text", {x:170, y:88, "text-anchor":"middle", "font-size":13, fill:C.muted}, "exponents tried");
  el(s, "rect", {x:10, y:112, width:320, height:12, rx:6, fill:C.grid}); const bar = el(s, "rect", {x:10, y:112, width:0, height:12, rx:6, fill:C.s2}), r = K.read();
  const bs = sizes.map(([l, n], j) => { const b = K.button(l, () => pick(j)); b.setAttribute("aria-pressed", j === 0); return b; });
  function pick(j) { run.stop(); P = sizes[j][1]; bs.forEach((b, k) => b.setAttribute("aria-pressed", k === j)); reset(); }
  function reset() { i = 0; x = 1; done = false; rate = 0; big.textContent = "0"; K.set(bar, {width:0}); if (P) { const a = Math.floor(P * (.55 + Math.random() * .4)); target = pow(5, a, P); } r.innerHTML = P ? `Brasa hears <b>${target.toLocaleString("en")}</b> and wants the exponent behind it, with p = <b>${P.toLocaleString("en")}</b>.` : "Brasa hears a public number 617 digits long, and wants the exponent behind it."; go.disabled = false; }
  const run = K.loop(() => {
    const n = P === 23 ? 1 : P === 10007 ? 90 : P ? 9000 : 400000, M = P || 1000003;
    if (P === 23 && performance.now() - t0 < i * 140) return;
    for (let k = 0; k < n; k++) { x = x * 5 % M; i++; if (P && x === target) { done = true; break; } }
    big.textContent = i.toLocaleString("en"); if (P) K.set(bar, {width:Math.min(320, 320 * i / P)});
    if (done) { r.innerHTML = `Found it: 5<sup>${i.toLocaleString("en")}</sup> gives <b>${target.toLocaleString("en")}</b>. Secret broken.`; return false; }
    if (!P) { rate = i / ((performance.now() - t0) / 1000); r.innerHTML = `At this pace, trying them all takes about 10<sup><b>${Math.round(2048 * Math.log10(2) - Math.log10(rate * 3.156e7))}</b></sup> years. The universe is about 10<sup>10</sup> years old.`; if (performance.now() - t0 > 1500) K.solved(); }
  });
  const go = K.button("Let Brasa try", () => { if (run.on) return; reset(); go.disabled = true; t0 = performance.now(); run.start(); }, true);
  reset();
}
