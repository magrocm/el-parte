// A gas let loose, then time reversed. Positions are exact functions of time, so the reversal is exact too.
const {C} = K, B = {x:10, y:8, w:320, h:150}, cv = K.canvas(300, "Particles in a box, and how many are in the left half over time"), c = cv.ctx;
let N = 200, ps = [], t = 0, dir = 1, open = false, hist = [], tMax = 0, back = false;
const T = 30, fold = (u, L) => { u = ((u % (2 * L)) + 2 * L) % (2 * L); return u > L ? 2 * L - u : u; };
function seed() { ps = [...Array(N)].map(() => { const a = Math.random() * 2 * Math.PI, v = 26 + Math.random() * 40; return {x:4 + Math.random() * (B.w / 2 - 8), y:4 + Math.random() * (B.h - 8), vx:v * Math.cos(a), vy:v * Math.sin(a)}; }); t = 0; dir = 1; open = false; hist = []; tMax = 0; back = false; }
const left = () => ps.reduce((n, p) => n + (fold(p.x + p.vx * t, B.w) < B.w / 2), 0);
function draw() {
  c.clearRect(0, 0, 340, 300); c.strokeStyle = C.ink2; c.lineWidth = 1.5; c.strokeRect(B.x, B.y, B.w, B.h);
  if (!open) { c.lineWidth = 4; c.beginPath(); c.moveTo(170, B.y); c.lineTo(170, B.y + B.h); c.stroke(); } else { c.strokeStyle = C.rule; c.lineWidth = 1; c.setLineDash([4, 5]); c.beginPath(); c.moveTo(170, B.y); c.lineTo(170, B.y + B.h); c.stroke(); c.setLineDash([]); }
  c.fillStyle = C.s2; const R = N > 60 ? 2.4 : 5; for (const p of ps) { c.beginPath(); c.arc(B.x + fold(p.x + p.vx * t, B.w), B.y + fold(p.y + p.vy * t, B.h), R, 0, 7); c.fill(); }
  const y = v => 282 - v * 88, x = s => 40 + s / T * 290; c.font = "11.5px -apple-system,system-ui,sans-serif"; c.fillStyle = C.muted; c.textAlign = "left"; c.fillText("Share of particles in the left half", 10, 184); c.textAlign = "right";
  for (const v of [0, .5, 1]) { c.strokeStyle = C.grid; c.lineWidth = 1; c.beginPath(); c.moveTo(38, y(v)); c.lineTo(330, y(v)); c.stroke(); c.fillText(v * 100 + "%", 34, y(v) + 4); }
  c.strokeStyle = C.s2; c.lineWidth = 2; c.beginPath(); hist.forEach(([s, v], i) => i ? c.lineTo(x(s), y(v)) : c.moveTo(x(s), y(v))); c.stroke();
  const n = left(); c.fillStyle = C.ink; c.beginPath(); c.arc(x(Math.min(T, t)), y(n / N), 5, 0, 7); c.fill();
}
const say = () => { r.innerHTML = back ? `<b>All ${N} back on the left.</b> No law of motion was broken.` : !open ? `<b>${N}</b> particles, all on the left.` : `<b>${left()}</b> of ${N} on the left${dir < 0 ? ", every speed reversed" : ""}.`; };
const run = K.loop(dt => { if (!open) return false; t = Math.max(0, Math.min(T, t + dir * dt * 3)); if (dir > 0 && t > tMax) { hist.push([t, left() / N]); tMax = t; } if (dir < 0 && t === 0) { back = true; draw(); say(); K.solved(); rev.disabled = true; return false; } draw(); say(); if (t >= T && dir > 0) return false; });
cv.ondraw = () => ps.length && draw(); const r = K.read();
K.slider({label:"Particles", min:4, max:400, step:4, value:N, on:n => { N = n; run.stop(); seed(); ui(); draw(); say(); }, color:C.s2});
const op = K.button("Remove the wall", () => { if (open) { run.stop(); seed(); } else { open = true; hist = [[0, 1]]; run.start(); } ui(); draw(); say(); }, true), rev = K.button("Reverse time", () => { dir = -1; rev.disabled = true; run.start(); say(); });
function ui() { op.textContent = open ? "Start again" : "Remove the wall"; rev.disabled = !open; }
seed(); ui(); draw(); say();
