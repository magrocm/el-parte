/* Lombrices — the rules and the bots. No drawing here, so it also runs in node for balancing.
   A worm is a head that never stops and a trail; its body is the last `len` of that trail.
   Hit someone's body with your head and you burst into matter that anyone can eat. */
export const SKINS = [ // pat: colour of each ring, repeated along the body; run: rings per colour
  {id: "rosa", name: "De huerto", price: 0, pat: ["#ff93a6", "#ff93a6", "#f0758d"], run: 2},
  {id: "menta", name: "Menta", price: 150, pat: ["#7fe0b0", "#4fc48e"], run: 3},
  {id: "abeja", name: "Abeja", price: 250, pat: ["#ffc928", "#33271f"], run: 3},
  {id: "chulapa", name: "Chulapa", price: 400, pat: ["#ffffff", "#ffffff", "#e23b34"], run: 1},
  {id: "taxi", name: "Taxi", price: 600, pat: ["#ffffff", "#ffffff", "#ffffff", "#ffffff", "#d8262c"], run: 2},
  {id: "tortilla", name: "Tortilla", price: 800, pat: ["#ffdb62", "#f2bd3a", "#a8642a"], run: 2},
  {id: "semaforo", name: "Semáforo", price: 1100, pat: ["#f04438", "#ffb52e", "#35c46a"], run: 4},
  {id: "tigre", name: "Tigre", price: 1500, pat: ["#ff8a2b", "#ff8a2b", "#2b1d18"], run: 2},
  {id: "sandia", name: "Sandía", price: 2000, pat: ["#ff5068", "#ff5068", "#ff5068", "#fff3df", "#3aa655"], run: 2},
  {id: "bus", name: "Autobús", price: 2600, pat: ["#2a7fe0", "#2a7fe0", "#ffffff"], run: 2},
  {id: "cebra", name: "Cebra", price: 3400, pat: ["#ffffff", "#2a2a33"], run: 2},
  {id: "hielo", name: "Hielo", price: 4500, pat: ["#dff8ff", "#a6e6ff", "#66c8f5", "#a6e6ff"], run: 2},
  {id: "neon", name: "Neón", price: 6000, pat: ["#ff3fa4", "#7d4dff", "#2fd6ff", "#7d4dff"], run: 2},
  {id: "arcoiris", name: "Arcoíris", price: 8000, pat: ["#ff5252", "#ff9a3c", "#ffe14d", "#5fd35f", "#4aa8ff", "#a06bff"], run: 2},
  {id: "lava", name: "Lava", price: 11000, pat: ["#3a1c1c", "#d8321f", "#ff8a1f", "#ffd84a", "#ff8a1f", "#d8321f"], run: 1},
  {id: "oro", name: "De oro", price: 16000, pat: ["#ffe58a", "#f7c02e", "#d99a12", "#f7c02e"], run: 1},
];
export const CRUMBS = ["#ffd23f", "#ff7a59", "#7ee081", "#5cc8ff", "#ff8fd0", "#fff1c9"]; // loose food
export const COLORS = []; for (const s of SKINS) { s.at = COLORS.length; COLORS.push(...s.pat); } const CRUMB_AT = COLORS.length; COLORS.push(...CRUMBS);

/* four layers under the city: more, bigger and smarter worms the deeper you go */
export const LAYERS = [
  {id: "jardin", name: "El jardín", line: "Lombrices tranquilas y miopes.", R: 88, bots: 15, skill: .25, big: 130, food: 720, pay: 1},
  {id: "tierra", name: "La tierra", line: "Aquí ya hay quien te corta el paso.", R: 104, bots: 19, skill: .5, big: 320, food: 900, pay: 1.7},
  {id: "arcilla", name: "La arcilla", line: "Más hondo, más hambre.", R: 120, bots: 23, skill: .72, big: 700, food: 1150, pay: 2.8},
  {id: "roca", name: "La roca", line: "Solo quedan las que nunca perdieron.", R: 134, bots: 27, skill: .95, big: 1500, food: 1400, pay: 4.5},
];
export const HOLD = 10; // seconds as number 1 that open the next layer

export const NAMES = ["Paquito el Largo", "Hacienda", "El Cuñado", "La Churrera", "Tu casero", "IVA al 21", "Abuela Turbo", "Croqueta", "Tortilla con", "Tortilla sin", "El del 3.º B", "Lunes", "Siesta", "Zanja", "El Becario", "Atasco M-30", "Gotelé", "Butanero", "Chulapo", "Bravas", "Órdago", "La Comunidad", "Doña Rosca", "Vermú", "Pepinillo", "Puente de Mayo", "Notario", "Manolo", "Bajo Interior", "Rebajas", "Calamar", "Fideo", "Espagueti", "Longaniza", "Sin Cobertura", "Reunión de 9 h", "Derrama", "La Jefa", "Chotis", "Tres Tenedores", "Ventolera", "Cañería", "Última Ronda", "Pasillo", "Bufanda", "Cinturón", "Regaliz", "Manguera", "Alcantarillo", "Don Metro"];

export const SP = .5, CAP = 2600, SPEED = 11, TURBO = 1.85;
export const rOf = m => .52 + .042 * Math.sqrt(m), lOf = m => 4 + 2.6 * m ** .62;
const TAU = Math.PI * 2, wrap = a => { a = (a + Math.PI) % TAU; return a < 0 ? a + Math.PI : a - Math.PI; }, rnd = Math.random, clamp = (x, a, b) => x < a ? a : x > b ? b : x;

let ids = 1;
class Worm {
  constructor(o) {
    Object.assign(this, {id: ids++, m: 10, x: 0, z: 0, a: 0, boost: false, dead: false, inv: 0, turn: 1, mag: 1, save: 1, gut: 1, t: 0, kills: 0, peak: 0, streak: 0}, o);
    this.want = this.a; this.peak = Math.max(this.peak, this.m); this.r = rOf(this.m); this.len = lOf(this.m); this.tx = new Float32Array(CAP); this.tz = new Float32Array(CAP); this.h = CAP - 1; this.acc = 0; this.n = CAP;
    for (let k = 0; k < CAP; k++) { const i = CAP - 1 - k; this.tx[i] = this.x - Math.cos(this.a) * k * SP; this.tz[i] = this.z - Math.sin(this.a) * k * SP; }
  }
  /* the point s behind the head */
  at(s, out) {
    if (s <= this.acc) { const f = this.acc ? s / this.acc : 0; out[0] = this.x + (this.tx[this.h] - this.x) * f; out[1] = this.z + (this.tz[this.h] - this.z) * f; return out; }
    const q = (s - this.acc) / SP, k = Math.min(CAP - 2, Math.floor(q)), f = q - k, i = (this.h - k + CAP) % CAP, j = (i - 1 + CAP) % CAP;
    out[0] = this.tx[i] + (this.tx[j] - this.tx[i]) * f; out[1] = this.tz[i] + (this.tz[j] - this.tz[i]) * f; return out;
  }
}

const CELL = 4, MAXF = 5200, MAXP = 16000, P = [0, 0];
export class World {
  constructor(layer, me) {
    this.L = layer; this.R = layer.R; this.t = 0; this.ev = []; this.worms = []; this.queue = []; this.rank = []; this.rankT = 0; this.top = 0; this.fn = 0;
    for (const k of ["fx", "fz", "fv", "fb", "fox", "foz"]) this[k] = new Float32Array(MAXF); this.fc = new Uint16Array(MAXF); this.fm = new Uint8Array(MAXF);
    this.N = Math.ceil(this.R * 2 / CELL) + 6; this.head = new Int32Array(this.N * this.N); this.next = new Int32Array(MAXP); this.gx = new Float32Array(MAXP); this.gz = new Float32Array(MAXP); this.gr = new Float32Array(MAXP); this.gw = new Int32Array(MAXP); this.gk = new Uint8Array(MAXP); this.gn = 0; this.maxR = 1;
    this.names = [...NAMES].sort(() => rnd() - .5);
    this.p = null; if (me) { const a = rnd() * TAU, d = this.R * .35 * rnd(); this.p = new Worm({player: true, x: Math.cos(a) * d, z: Math.sin(a) * d, a: rnd() * TAU, inv: 2.5, ...me}); this.worms.push(this.p); }
    for (let i = 0; i < layer.bots; i++) this.spawn(10 + layer.big * (i ? rnd() ** 3 : .9));
    while (this.fn < layer.food) this.crumb(); this.order(); this.index();
  }
  spawn(m) {
    let x, z; for (let t = 0; t < 30; t++) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * (this.R - 14); x = Math.cos(a) * d; z = Math.sin(a) * d; if (this.p && Math.hypot(x - this.p.x, z - this.p.z) < 40) continue; if (!this.gn || this.near(x, z, 5) === null) break; }
    const name = this.names.pop() || "Gusano"; const s = clamp(this.L.skill + (rnd() - .5) * .4, .05, 1);
    this.worms.push(new Worm({name, skin: Math.floor(rnd() * SKINS.length), m, x, z, a: Math.atan2(-z, -x) + (rnd() - .5) * 2, inv: 1.5, ai: {skill: s, greed: rnd(), hunt: rnd() * (.35 + this.L.skill), next: rnd() * .3, mood: rnd() * 9}}));
  }
  drop(x, z, v, c, fresh, ox = 0, oz = 0) { if (this.fn >= MAXF) return; const i = this.fn++; this.fx[i] = x; this.fz[i] = z; this.fv[i] = v; this.fc[i] = c; this.fb[i] = this.t; this.fm[i] = fresh; this.fox[i] = ox; this.foz[i] = oz; }
  crumb() { const a = rnd() * TAU, d = Math.sqrt(rnd()) * (this.R - 3); this.drop(Math.cos(a) * d, Math.sin(a) * d, .8 + rnd() * 1.6, CRUMB_AT + Math.floor(rnd() * CRUMBS.length), 0); }
  unfood(i) { const j = --this.fn; for (const k of ["fx", "fz", "fv", "fb", "fox", "foz", "fc", "fm"]) this[k][i] = this[k][j]; }

  /* every body, cut into circles, in a grid */
  index() {
    this.head.fill(-1); let n = 0; this.maxR = 1;
    const put = (x, z, r, w, k) => { if (n >= MAXP) return; const c = this.cell(x, z); this.gx[n] = x; this.gz[n] = z; this.gr[n] = r; this.gw[n] = w; this.gk[n] = k; this.next[n] = this.head[c]; this.head[c] = n++; };
    this.worms.forEach((w, wi) => { if (w.dead) return; if (w.r > this.maxR) this.maxR = w.r; const gap = Math.max(.6, w.r * .8); for (let s = 0; s < w.len; s += gap) { w.at(s, P); put(P[0], P[1], w.r * (s > w.len * .8 ? 1 - (s / w.len - .8) * 2.4 : 1), wi, s ? 0 : 1); }
      const v = SPEED * (w.boost ? TURBO : 1); for (let q = .12; q < .4; q += .1) put(w.x + Math.cos(w.a) * v * q, w.z + Math.sin(w.a) * v * q, w.r, wi, 2); }); // 2: where a head is about to be, only for bots
    this.gn = n;
  }
  cell(x, z) { const i = clamp(Math.floor((x + this.R) / CELL) + 3, 0, this.N - 1), j = clamp(Math.floor((z + this.R) / CELL) + 3, 0, this.N - 1); return j * this.N + i; }
  /* first circle of another worm touching (x, z, r); null if none */
  near(x, z, r, me = null, ghosts = false) {
    const q = r + this.maxR, a = clamp(Math.floor((x - q + this.R) / CELL) + 3, 0, this.N - 1), b = clamp(Math.floor((x + q + this.R) / CELL) + 3, 0, this.N - 1), c = clamp(Math.floor((z - q + this.R) / CELL) + 3, 0, this.N - 1), d = clamp(Math.floor((z + q + this.R) / CELL) + 3, 0, this.N - 1);
    for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) for (let k = this.head[j * this.N + i]; k >= 0; k = this.next[k]) { const w = this.worms[this.gw[k]]; if (w === me || this.gk[k] === 2 && !ghosts) continue; const dx = this.gx[k] - x, dz = this.gz[k] - z, s = this.gr[k] + r; if (dx * dx + dz * dz < s * s) return {w, k: this.gk[k]}; }
    return null;
  }

  step(dt) {
    this.t += dt; const {worms} = this;
    for (const w of worms) if (w.ai && !w.dead && (w.ai.next -= dt) <= 0) this.think(w);
    for (const w of worms) {
      if (w.dead) continue; w.t += dt; if (w.inv > 0) w.inv -= dt;
      const fast = w.boost && w.m > 12; w.fast = fast; if (fast) { const c = (2 + w.m * .028) * w.save * dt; w.m -= c; w.crumb = (w.crumb || 0) + c * .75; if (w.crumb > 1.4 + w.m * .004) { w.at(w.len, P); this.drop(P[0], P[1], w.crumb, SKINS[w.skin].at, 0); w.crumb = 0; } }
      const v = SPEED * (fast ? TURBO : 1), tr = 5 / (1 + (w.r - .6) * .55) * w.turn * dt; w.a = wrap(w.a + clamp(wrap(w.want - w.a), -tr, tr));
      w.x += Math.cos(w.a) * v * dt; w.z += Math.sin(w.a) * v * dt; w.acc += v * dt;
      while (w.acc >= SP) { w.acc -= SP; w.h = (w.h + 1) % CAP; w.tx[w.h] = w.x - Math.cos(w.a) * w.acc; w.tz[w.h] = w.z - Math.sin(w.a) * w.acc; }
      const k = Math.min(1, dt * 4); w.r += (rOf(w.m) - w.r) * k; w.len += (Math.min(lOf(w.m), (CAP - 4) * SP) - w.len) * k; if (w.m > w.peak) w.peak = w.m;
      // eat
      const pull = (w.r * 1.35 + 1.5) * w.mag, bite = w.r * .95; 
      for (let i = this.fn - 1; i >= 0; i--) { const dx = w.x - this.fx[i], dz = w.z - this.fz[i]; if (dx > pull || dx < -pull || dz > pull || dz < -pull) continue; const d = Math.hypot(dx, dz); if (d > pull || this.fm[i] && this.t - this.fb[i] < .22) continue;
        if (d < bite) { const g = this.fv[i] * w.gut; w.m += g; if (w.player) this.ev.push({t: "eat", v: g, c: this.fc[i], big: this.fm[i], x: this.fx[i], z: this.fz[i]}); if (this.fm[i] === 2) (this.mourners ||= new Set()).add(w.id); this.unfood(i); }
        else { const s = Math.min(d, (v + 9) * dt) / d; this.fx[i] += dx * s; this.fz[i] += dz * s; } }
    }
    this.index();
    for (const w of worms) {
      if (w.dead) continue; const c = Math.cos(w.a), s = Math.sin(w.a);
      if (Math.hypot(w.x, w.z) > this.R - w.r * .6) { this.die(w, null); continue; }
      if (w.inv > 0) continue; const h = this.near(w.x + c * w.r * .45, w.z + s * w.r * .45, w.r * .5, w);
      if (h && !(h.w.inv > 0) && !h.w.dead && !(h.k === 1 && w.m > h.w.m)) this.die(w, h.w);
    }
    if (worms.some(w => w.dead)) { for (const w of worms) if (w.dead && !w.player) { this.names.unshift(w.name); this.queue.push(this.t + 1 + rnd() * 2.5); } this.worms = worms.filter(w => !w.dead); this.index(); }
    while (this.queue.length && this.queue[0] < this.t) { this.queue.shift(); this.spawn(10 + this.L.big * .3 * rnd() ** 2); }
    if (this.fn < this.L.food) for (let i = 0; i < 3; i++) this.crumb();
    if ((this.rankT -= dt) < 0) { this.rankT = .3; this.order(); }
    if (this.p && !this.p.dead && this.rank[0] === this.p) this.top += dt;
  }
  /* second life: a shorter you, somewhere quiet */
  revive(m) { const o = this.p; let x = 0, z = 0; for (let t = 0; t < 60; t++) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * this.R * .75; x = Math.cos(a) * d; z = Math.sin(a) * d; if (!this.near(x, z, 9)) break; }
    this.p = new Worm({player: true, name: o.name, skin: o.skin, turn: o.turn, mag: o.mag, save: o.save, gut: o.gut, ai: o.ai, kills: o.kills, peak: o.peak, t: o.t, m: Math.max(10, m), x, z, a: Math.atan2(-z, -x), inv: 3}); this.worms.push(this.p); this.index(); }
  order() { this.rank = this.worms.filter(w => !w.dead).sort((a, b) => b.m - a.m); }
  die(w, by) {
    w.dead = true; w.by = by; if (by) { by.kills++; }
    const n = clamp(Math.round(w.len / (w.r * .85)), 8, 170), v = Math.max(8, w.m * .72) / n, s = SKINS[w.skin];
    for (let i = 0; i < n; i++) { w.at(w.len * (i + .5) / n, P); const a = rnd() * TAU, d = rnd() * w.r * 1.1, x = P[0] + Math.cos(a) * d, z = P[1] + Math.sin(a) * d, q = Math.hypot(x, z), f = q > this.R - 2.5 ? (this.R - 2.5) / q : 1; this.drop(x * f, z * f, v * (.8 + rnd() * .4), s.at + i % s.pat.length, w.player ? 2 : 1); }
    this.ev.push({t: "die", w, by});
  }

  /* how long (seconds, up to T) a head survives if it turns towards a, at the speed and turn it really has */
  clear(w, a, T, ghosts, v) {
    let x = w.x, z = w.z, h = w.a; const st = Math.min(.12, Math.max(.05, w.r * .9 / v)), tr = 5 / (1 + (w.r - .6) * .55) * w.turn * st * .92, lim = (this.R - w.r * 1.3 - .4) ** 2;
    for (let t = st; t <= T; t += st) { h += clamp(wrap(a - h), -tr, tr); x += Math.cos(h) * v * st; z += Math.sin(h) * v * st; if (x * x + z * z > lim) return t; if (this.near(x + Math.cos(h) * w.r * .4, z + Math.sin(h) * w.r * .4, w.r * .85 + .15, w, ghosts && t < .5)) return t; }
    return T;
  }
  think(w) {
    const A = w.ai, k = A.skill; A.next = .24 - k * .17 + rnd() * .06; w.boost = false;
    // what do I want? the best food around, or somebody's way
    let goal = null, best = 0; const reach = 26 + w.r * 8;
    for (let i = 0; i < this.fn; i++) { const dx = this.fx[i] - w.x, dz = this.fz[i] - w.z; if (dx > reach || dx < -reach || dz > reach || dz < -reach) continue; const d = Math.hypot(dx, dz), off = Math.abs(wrap(Math.atan2(dz, dx) - w.a)); if (off > 1.6 && d < 7) continue; const s = this.fv[i] * (this.fm[i] ? 1.5 : 1) / (d + 5) ** 1.4 * (1.3 - off * .25); if (s > best) { best = s; goal = Math.atan2(dz, dx); A.rich = this.fm[i] && this.fv[i] > 2 && d < 26; } }
    if (goal === null) goal = Math.atan2(-w.z, -w.x) + (rnd() - .5);
    let chase = false;
    if (A.hunt > .35 && w.m > 22) { let nd = 17 + w.r * 5, o = null; for (const e of this.worms) { if (e === w || e.dead || e.inv > 0) continue; if (e.player && (this.after || 0) > this.t && this.hunter !== w) continue; const d = Math.hypot(e.x - w.x, e.z - w.z); if (d < nd) { nd = d; o = e; } }
      if (o) { const lead = nd * .75 + o.r * 3 + 2, tx = o.x + Math.cos(o.a) * lead, tz = o.z + Math.sin(o.a) * lead, ahead = Math.cos(wrap(Math.atan2(w.z - o.z, w.x - o.x) - o.a)); if (ahead > -.35 && Math.sin(this.t * .35 + A.mood) < A.hunt * 1.2 - .1) { goal = Math.atan2(tz - w.z, tx - w.x); chase = nd < 14 + w.r * 3 && w.m > 40; if (o.player) { this.after = this.t + 1.2; this.hunter = w; } } } }
    // which way is open?
    const T = .55 + k * 1.05 + w.r * .12, ghosts = k > .35; let pick = w.a, top = -1e9, ok = 0;
    for (const o of [0, .3, -.3, .7, -.7, 1.2, -1.2, 1.9, -1.9, 2.9, -2.9]) { const a = o ? w.a + o : goal, c = this.clear(w, a, T, ghosts, SPEED), s = -Math.abs(wrap(goal - a)) - (c < T ? (1 - c / T) * 8 + 1.5 : 0) - (o ? .15 : 0); if (s > top) { top = s; pick = a; ok = c >= T; } }
    w.want = wrap(pick + (rnd() - .5) * (1 - k) * .35);
    if (ok && w.m > 30 && (chase || A.rich && A.greed > .35 && w.m > 45)) w.boost = this.clear(w, pick, T * .9, ghosts, SPEED * TURBO) >= T * .9 - .13;
  }
}
