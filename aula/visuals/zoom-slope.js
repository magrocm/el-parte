// Zoom into y = x² until it's straight, then read its slope. He writes measurements down and hunts for a slope of 5.
const {C, el} = K, s = K.svg(236, "The curve y equals x squared, seen through a magnifying glass"), px = 120, py = 150, run = 100;
const grid = el(s, "g"), cur = el(s, "path", {fill:"none", stroke:C.s1, "stroke-width":3.5}), l1 = el(s, "line", {stroke:C.s2, "stroke-width":3}), l2 = el(s, "line", {stroke:C.s3, "stroke-width":3});
const lab = (c, a = "middle") => el(s, "text", {"font-size":13, "font-weight":600, fill:c, "text-anchor":a, stroke:C.card, "stroke-width":4, "paint-order":"stroke"}), t1 = lab(C.s2), t2 = lab(C.s3, "start");
el(s, "circle", {cx:px, cy:py, r:6.5, fill:C.ink, stroke:C.card, "stroke-width":2}); const head = el(s, "text", {x:10, y:18, "font-size":13, "font-weight":600, fill:C.ink2});
const r = K.read(), list = K.html("p", "read"), notes = []; const n2 = v => v.toFixed(2), sm = v => String(+v.toPrecision(3));
function draw(msg) {
  const x = xs.value, z = 10 ** zs.value, h = 1 / z, k = run / h, ky = k / 8, d = 2 * x + h; let p = "";
  for (let i = 0; i <= 90; i++) { const u = (-px + i / 90 * 340) / k, y = py - (2 * x * u + u * u) * ky; p += (p ? "L" : "M") + (px + u * k).toFixed(1) + "," + Math.max(-400, Math.min(640, y)).toFixed(1); }
  K.set(cur, {d:p}); grid.replaceChildren(); const f = 40 * 4 ** (Math.log(z) / Math.log(4) % 1); for (let g = px % f - f; g <= 340; g += f) el(grid, "line", {x1:g, x2:g, y1:0, y2:236, stroke:C.grid}); for (let g = py % f - f; g <= 236; g += f) el(grid, "line", {x1:0, x2:340, y1:g, y2:g, stroke:C.grid});
  const Y = py - d * h * ky; K.set(l1, {x1:px, x2:px + run, y1:py, y2:py}); K.set(l2, {x1:px + run, x2:px + run, y1:py, y2:Y}); K.set(t1, {x:px + run / 2, y:py + 18}); t1.textContent = "nudge " + sm(h); K.set(t2, {x:px + run + 8, y:(py + Y) / 2 + 4}); t2.textContent = "change " + +(d * h).toPrecision(3);
  head.textContent = `y = x², zoomed × ${z < 10 ? z.toFixed(1) : Math.round(z)}`;
  r.innerHTML = msg || `At x = <b>${n2(x)}</b>: change ÷ nudge = <b>${d.toFixed(3)}</b>${z < 100 ? ", but the curve still bends" : ""}`;
}
const xs = K.slider({label:"Where you look, x", min:.5, max:4, step:.05, value:1, fmt:n2, on:() => draw(), color:C.ink2}), zs = K.slider({label:"Zoom", min:0, max:3, step:.02, value:0, fmt:v => "× " + (v < 1 ? (10 ** v).toFixed(1) : Math.round(10 ** v)), on:() => draw(), color:C.s1});
K.button("Write it down", () => {
  const x = xs.value, h = 1 / 10 ** zs.value; if (h > .0101) return draw("<b>It still bends.</b> Zoom in at least 100 times, or you're measuring an average.");
  const v = (2 * x + h).toFixed(1); if (!notes.some(n => n[0] === x)) notes.push([x, v]); if (notes.length > 5) notes.shift(); list.innerHTML = "Your notes: " + notes.map(n => `x = ${n2(n[0])} → <b>${n[1]}</b>`).join(" · ");
  if (Math.abs(x - 2.5) < .001) { draw("<b>Slope 5, at x = 2.5.</b> Do you see the rule in your notes?"); K.solved(); } else draw(`At x = ${n2(x)} the slope is <b>${v}</b>. ${+v < 5 ? "Not steep enough yet." : "Too steep."}`);
}, true); draw();
