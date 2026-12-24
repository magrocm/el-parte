// A tiny network that answered 1 too high. Tap the weight most to blame, then see the blame worked out backwards.
const {C, el} = K, G = [[1, 2, 1, 3, 1], [3, 1, 2, 1, -1], [1, 4, 1, 1, 2], [2, 1, 1, 1, -4], [3, -1, 1, 2, 1], [1, 3, -5, 2, 3]], f = n => String(n).replace("-", "−");
const s = K.svg(250, "A network with one input, two hidden units and one output"), P = [[30, 122], [170, 44], [170, 200], [306, 122]], E = [[0, 1], [0, 2], [1, 3], [2, 3]];
const edges = E.map(([a, b], i) => { const l = el(s, "line", {x1:P[a][0], y1:P[a][1], x2:P[b][0], y2:P[b][1]}), mx = (P[a][0] + P[b][0]) / 2, my = (P[a][1] + P[b][1]) / 2; const box = el(s, "rect", {x:mx - 26, y:my - 17, width:52, height:34, rx:10, fill:C.card, "stroke-width":2}), t = el(s, "text", {x:mx, y:my + 5.5, "font-size":16, "font-weight":700, "text-anchor":"middle", fill:C.ink}), bl = el(s, "text", {x:mx, y:my + (i % 2 ? 34 : -24), "font-size":13.5, "font-weight":700, "text-anchor":"middle", fill:C.ink, stroke:C.card, "stroke-width":4, "paint-order":"stroke"}); const hit = el(s, "rect", {x:mx - 38, y:my - 28, width:76, height:56, fill:"transparent", style:"cursor:pointer;outline:none", role:"button", tabindex:0, "aria-label":"Weight " + (i + 1)}); hit.addEventListener("click", () => tap(i)); hit.addEventListener("focus", () => { if (open && hit.matches(":focus-visible")) K.set(box, {stroke:C.ink}); }); hit.addEventListener("blur", () => { if (open) K.set(box, {stroke:C.dim}); }); hit.addEventListener("keydown", e => { if (e.key === "Enter") tap(i); }); return {l, box, t, bl}; });
const nodes = P.map(([x, y], i) => [el(s, "circle", {cx:x, cy:y, r:23, fill:C.card, stroke:C.s1, "stroke-width":2.5}), el(s, "text", {x, y:y + 6, "font-size":17, "font-weight":700, "text-anchor":"middle", fill:C.ink}), el(s, "text", {x, y:y + (i === 2 ? 40 : -30), "font-size":13, "font-weight":600, "text-anchor":"middle", fill:C.ink2})]);
el(s, "text", {x:30, y:162, "font-size":12, "text-anchor":"middle", fill:C.muted}, "input"); el(s, "text", {x:306, y:162, "font-size":12, "text-anchor":"middle", fill:C.muted}, "answer");
K.legend([[C.s1, "Values, going forwards", true], [C.s2, "Blame, coming back"]]);
const r = K.read(); let q = 0, streak = 0, open = true;
const work = () => { const [x, a, b, c, d] = G[q], h = a * x, k = b * x; return {v:[x, h, k, c * h + d * k], w:[a, b, c, d], n:[null, 2 * c, 2 * d, 2], b:[2 * c * x, 2 * d * x, 2 * h, 2 * k], src:[x, x, h, k], dn:[2 * c, 2 * d, 2, 2]}; };
function draw(sel = -1) {
  const o = work(), best = o.b.reduce((m, v, i) => Math.abs(v) > Math.abs(o.b[m]) ? i : m, 0);
  nodes.forEach(([, t, b], i) => { t.textContent = f(o.v[i]); b.textContent = !open && o.n[i] != null ? "blame " + f(o.n[i]) : ""; });
  edges.forEach((e, i) => { const big = !open && i === best; e.t.textContent = "×" + f(o.w[i]); K.set(e.l, {stroke:open ? C.dim : C.s2, "stroke-width":open ? 2 : 1 + Math.abs(o.b[i]) / 2, "stroke-opacity":open ? 1 : .55}); K.set(e.box, {stroke:big ? C.s2 : i === sel ? C.ink : C.dim, "stroke-width":big ? 3.5 : 2}); e.bl.textContent = open ? "" : f(o.b[i]); });
  return {o, best};
}
function tap(i) { if (!open) return; open = false; const {o, best} = draw(i), ok = i === best; streak = ok ? streak + 1 : 0;
  r.innerHTML = `${ok ? "<b>Right.</b>" : "Not that one, the black frame."} The orange frame's blame: <b>${f(o.src[best])}</b> came in, times <b>${f(o.dn[best])}</b> of blame where it leads, makes <b>${f(o.b[best])}</b>.${ok && streak === 1 ? " One more in a row." : ""}`; go.hidden = false; if (streak >= 2) K.solved(); }
const go = K.button("Next network", () => { q = (q + 1) % G.length; open = true; go.hidden = true; draw(); ask(); }, true); go.hidden = true;
const ask = () => r.innerHTML = `The answer should have been <b>${f(work().v[3] - 1)}</b>, so it's 1 too high. Tap the weight where a small nudge would change that most.`;
draw(); ask();
