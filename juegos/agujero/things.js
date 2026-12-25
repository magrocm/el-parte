/* El Agujero — everything the hole can swallow.
   Each thing is a small model made of boxes, cylinders and balls with flat colours.
   need = how wide the hole must be (radius), h = height, coins = what it pays,
   k = kind, used by the size bar, the daily errand and the headlines. */
import * as T from "./three.min.js";

const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), S = new T.Vector3(), C = new T.Color();
const BOX = new T.BoxGeometry(1, 1, 1).toNonIndexed(), PLANE = new T.PlaneGeometry(1, 1).toNonIndexed();
const cylCache = {}, ballCache = {};

export class Build {
  constructor() { this.p = []; this.n = []; this.c = []; this.g = []; }
  add(geo, color, x, y, z, sx, sy, sz, o = {}) {
    E.set(o.rx || 0, o.ry || 0, o.rz || 0); Q.setFromEuler(E);
    M.compose(P.set(x, y, z), Q, S.set(sx, sy, sz));
    const pos = geo.attributes.position; C.set(color);
    const v = new T.Vector3(), tri = [];
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(M); tri.push(v.x, v.y, v.z);
      this.c.push(C.r, C.g, C.b); this.g.push(o.glow || 0);
    }
    for (let i = 0; i < tri.length; i += 9) { // flat normals
      const ax = tri[i + 3] - tri[i], ay = tri[i + 4] - tri[i + 1], az = tri[i + 5] - tri[i + 2];
      const bx = tri[i + 6] - tri[i], by = tri[i + 7] - tri[i + 1], bz = tri[i + 8] - tri[i + 2];
      let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const l = Math.hypot(nx, ny, nz) || 1;
      nx /= l; ny /= l; nz /= l; this.n.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    }
    for (const t of tri) this.p.push(t);
    return this;
  }
  /* y is always the bottom of the piece, except for ball (its centre) */
  box(x, y, z, w, h, d, c, o) { return this.add(BOX, c, x, y + h / 2, z, w, h, d, o); }
  cyl(x, y, z, r0, r1, h, seg, c, o) {
    const g = cylCache[`${r0}|${r1}|${h}|${seg}`] ||= new T.CylinderGeometry(r1, r0, h, seg).toNonIndexed();
    return this.add(g, c, x, y + h / 2, z, 1, 1, 1, o);
  }
  ball(x, y, z, r, c, o = {}) {
    const g = ballCache[o.d || 0] ||= (g => g.index ? g.toNonIndexed() : g)(new T.IcosahedronGeometry(1, o.d || 0));
    return this.add(g, c, x, y, z, r, r * (o.sq || 1), r, o);
  }
  /* a flat panel on side s (0 front, 1 right, 2 back, 3 left) of a w×d body */
  panel(s, w, d, u, y, pw, ph, c, out = .04, glow = 0) {
    const a = s * Math.PI / 2, sn = Math.round(Math.sin(a)), cs = Math.round(Math.cos(a)), half = (s % 2 ? w : d) / 2 + out;
    return this.add(PLANE, c, sn * half + cs * u, y + ph / 2, cs * half - sn * u, pw, ph, 1, {ry: a, glow});
  }
  /* a box sticking out of side s */
  ledge(s, w, d, u, y, lw, lh, ld, c, o) {
    const a = s * Math.PI / 2, sn = Math.round(Math.sin(a)), cs = Math.round(Math.cos(a)), half = (s % 2 ? w : d) / 2 + ld / 2;
    return this.box(sn * half + cs * u, y, cs * half - sn * u, s % 2 ? ld : lw, lh, s % 2 ? lw : ld, c, o);
  }
  geo() {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute("normal", new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(this.c, 3));
    g.setAttribute("aG", new T.Float32BufferAttribute(this.g, 1));
    return g;
  }
}
const B = () => new Build();
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

const GLASS = "#33506b", LIT = "#ffd98a", ROOF = "#c8623f", STONE = "#e9dfca", GRANITE = "#b9b3a8", IRON = "#2f3b40", GREEN = "#4f9a4b", GREEN2 = "#6db352", TRUNK = "#7a5236";

/* ---------- buildings ---------- */
function windows(b, w, d, y, n, o = {}) {
  for (let s = 0; s < 4; s++) {
    const L = s % 2 ? d : w, k = o.n || Math.max(2, Math.round(L / 2.5)), step = L / k;
    for (let i = 0; i < k; i++) for (let f = 0; f < n; f++) {
      const u = -L / 2 + step * (i + .5), yy = y + f * (o.fh || 2.7) + .55, lit = rnd() < .5;
      if (o.shut) b.panel(s, w, d, u, yy - .08, 1.75, 1.75, o.shut, .03);
      b.panel(s, w, d, u, yy, .95, 1.6, lit ? "#466684" : GLASS, .06);
      if (lit) b.panel(s, w, d, u, yy + .1, .8, 1.4, "#58779a", .08, -1.1);
      if (o.balcony && s % 2 === 0 && (f + i) % 2 === 0) b.ledge(s, w, d, u, yy - .2, 1.7, .14, .5, STONE).ledge(s, w, d, u, yy - .06, 1.7, .62, .06, IRON);
    }
  }
}
function shops(b, w, d, awn) {
  for (let s = 0; s < 4; s++) {
    const L = s % 2 ? d : w;
    for (const u of [-L / 4, L / 4]) {
      b.panel(s, w, d, u, .25, L / 2 - .9, 2, "#3b4f5e", .05).panel(s, w, d, u, .35, L / 2 - 1.2, 1.7, "#56707f", .07, -1);
      b.ledge(s, w, d, u, 2.35, L / 2 - .6, .28, .75, awn[(s + (u > 0 ? 1 : 0)) % awn.length]);
    }
  }
}
function roofHip(b, w, d, y, h, c = ROOF) {
  const g = new T.CylinderGeometry(.25, .7071, 1, 4).toNonIndexed(); g.rotateY(Math.PI / 4);
  b.box(0, y, 0, w + .7, .35, d + .7, STONE);
  return b.add(g, c, 0, y + .35 + h / 2, 0, w + .5, h, d + .5);
}
function roofFlat(b, w, d, y, c = "#a59c8d") {
  b.box(0, y, 0, w + .4, .5, d + .4, STONE).box(0, y + .45, 0, w - .4, .1, d - .4, c);
  b.box(-w / 5, y + .5, -d / 5, 2, 1.5, 2, "#d8cdb8").box(w / 4, y + .5, d / 5, 1.2, .8, .9, "#c9d2d6").cyl(w / 4, y + .5, -d / 4, .06, .04, 2.4, 4, IRON).box(w / 4, y + 2.4, -d / 4, 1, .05, .05, IRON);
}
function block({w = 8, d = 8, floors = 4, wall = "#fff", shut, balcony = true, roof = "hip", awn = ["#c5452f", "#2f6f8f", "#3e8a5a", "#e0a23a"]}) {
  const b = B(), h = 2.9 + floors * 2.7 + .4;
  b.box(0, 0, 0, w, 2.9, d, "#d9cdb6").box(0, 2.9, 0, w, h - 2.9, d, wall).box(0, 2.75, 0, w + .3, .22, d + .3, STONE);
  shops(b, w, d, awn); windows(b, w, d, 3.1, floors, {shut, balcony});
  roof === "hip" ? roofHip(b, w, d, h, 1.7) : roofFlat(b, w, d, h);
  return b;
}
function office(w, d, floors, wall, glass) {
  const b = B(), h = 3 + floors * 2.6;
  b.box(0, 0, 0, w, h, d, wall);
  for (let s = 0; s < 4; s++) for (let f = 0; f < floors; f++) {
    const L = (s % 2 ? d : w) - .8; b.panel(s, w, d, 0, 3.1 + f * 2.6, L, 1.7, glass, .05);
    const n = 4; for (let i = 0; i < n; i++) if (rnd() < .5) b.panel(s, w, d, -L / 2 + L / n * (i + .5), 3.2 + f * 2.6, L / n - .25, 1.5, "#6b8ea3", .08, -1.1);
  }
  for (let s = 0; s < 4; s++) b.panel(s, w, d, 0, .2, (s % 2 ? d : w) - 1.4, 2.3, "#53707f", .05);
  roofFlat(b, w, d, h, "#8f9aa0"); return b;
}

/* ---------- vehicles (length along x) ---------- */
function wheels(b, xs, z, r = .36) { for (const x of xs) for (const s of [-1, 1]) b.cyl(x, r - .14, s * z, r, r, .28, 8, "#22262a", {rx: Math.PI / 2}); return b; }
function car(taxi) {
  const b = B(); wheels(b, [-1.15, 1.15], .82);
  b.box(0, .34, 0, 3.7, .62, 1.75, "#fff").box(-.15, .96, 0, 2.05, .58, 1.5, "#2b3b48").box(-.15, 1.5, 0, 1.8, .1, 1.4, "#fff");
  b.box(1.84, .52, .55, .08, .22, .36, "#fff3c4", {glow: 1.5}).box(1.84, .52, -.55, .08, .22, .36, "#fff3c4", {glow: 1.5}).box(-1.84, .52, .55, .08, .2, .36, "#d3392c", {glow: 1}).box(-1.84, .52, -.55, .08, .2, .36, "#d3392c", {glow: 1});
  if (taxi) b.box(-.15, 1.6, 0, .3, .2, .8, "#3ecf6a", {glow: 1.5}).add(BOX, "#c8202f", .1, .66, 0, .34, .66, 1.79, {rz: .5});
  return b;
}
function van() {
  const b = B(); wheels(b, [-1.4, 1.4], .92, .4);
  return b.box(-.5, .4, 0, 3.5, 1.9, 1.95, "#fff").box(1.75, .4, 0, 1.1, 1, 1.9, "#fff").box(1.5, 1.4, 0, .9, .75, 1.75, "#2b3b48").box(-.5, 1.1, 0, 2.2, .5, 2, "#e2b04a").box(2.32, .6, 0, .06, .24, 1.5, "#fff3c4", {glow: 1.3});
}
function bus() {
  const b = B(); wheels(b, [-2.9, 2.8], 1.14, .48);
  b.box(0, .4, 0, 9.2, 2.6, 2.4, "#1f6fc0").box(0, 1.5, 0, 9.26, .95, 2.46, "#22384a").box(0, 3, 0, 8.8, .12, 2.2, "#f2f4f5").box(-1, 3.1, 0, 2.2, .3, 1.4, "#d6dde0");
  for (let i = -3; i <= 3; i++) b.box(i * 1.25, 1.62, 0, .95, .7, 2.5, "#8aa7b5", {glow: .7});
  return b.box(4.62, 2.5, 0, .06, .36, 1.7, "#ffb347", {glow: 1.5}).box(4.62, .7, 0, .06, .24, 2, "#fff3c4", {glow: 1.3});
}
function moto() {
  const b = B(); for (const x of [-.55, .55]) b.cyl(x, .16, 0, .3, .3, .16, 8, "#22262a", {rx: Math.PI / 2});
  return b.box(0, .4, 0, .8, .32, .34, "#fff").box(-.3, .7, 0, .62, .14, .3, "#2a2a2a").box(.42, .4, 0, .16, .75, .3, "#fff", {rz: .25}).box(.36, 1.08, 0, .08, .08, .7, "#333");
}

/* ---------- street furniture, people, plants ---------- */
function person(top, legs, hair, extra) {
  const b = B(); b.box(-.1, 0, 0, .15, .5, .18, legs).box(.1, 0, 0, .15, .5, .18, legs).box(0, .48, 0, .44, .52, .28, top).box(-.28, .52, 0, .11, .44, .16, top).box(.28, .52, 0, .11, .44, .16, top);
  b.box(0, 1.03, 0, .3, .3, .28, "#e8b48c").box(0, 1.24, -.03, .34, .13, .33, hair).box(0, 1.08, -.13, .33, .2, .08, hair); extra?.(b); return b;
}
function tree(h, r, c1, c2) {
  return B().cyl(0, 0, 0, .2, .13, h * .5, 6, TRUNK).ball(0, h * .62, 0, r, c1, {d: 1, sq: .95}).ball(r * .5, h * .8, r * .2, r * .68, c2, {d: 1}).ball(-r * .45, h * .76, -r * .3, r * .62, c1, {d: 1});
}
function lamp() { return B().cyl(0, 0, 0, .22, .14, .5, 6, IRON).cyl(0, .5, 0, .07, .06, 3.6, 5, IRON).cyl(0, 4.1, 0, .16, .3, .5, 6, "#fff0c0", {glow: 1.8}).cyl(0, 4.6, 0, .36, .05, .25, 6, IRON); }
function chulapa(b) { b.cyl(0, 0, 0, .34, .2, .56, 7, "#fff").box(.12, 1.34, .1, .12, .12, .12, "#d8322a"); }

/* ---------- Madrid's own ---------- */
function osoMadrono() {
  const b = B(); b.box(0, 0, 0, 3.4, .9, 2.4, GRANITE).box(0, .9, 0, 2.9, .3, 2, "#cfc8ba");
  b.cyl(.75, 1.2, 0, .18, .12, 2, 6, "#4b5a48").ball(.75, 3.6, 0, .95, "#4c7a4a", {d: 1}).ball(1.2, 4.2, .2, .55, "#5b8b52", {d: 1});
  for (const [x, y, z] of [[.3, 3.9, .75], [1.2, 3.5, .75], [.8, 4.35, .5], [.2, 3.3, .7]]) b.ball(x, y, z, .15, "#d8432f");
  const f = "#5d4a3a"; return b.box(-.75, 1.2, -.3, .36, .8, .36, f).box(-.75, 1.2, .3, .36, .8, .36, f).box(-.6, 1.9, 0, .85, 1.3, .95, f, {rz: -.25}).box(-.05, 2.7, -.3, .9, .26, .26, f, {rz: .3}).box(-.05, 2.7, .3, .9, .26, .26, f, {rz: .3}).ball(-.3, 3.45, 0, .42, f, {d: 1}).box(.08, 3.3, 0, .36, .24, .26, "#7a6350").ball(-.45, 3.85, .25, .14, f).ball(-.45, 3.85, -.25, .14, f);
}
function correos() {
  const b = B(), w = 19, d = 12; b.box(0, 0, 0, w, 3.4, d, "#d8cbb2").box(0, 3.4, 0, w, 6, d, "#c96f4f").box(0, 3.3, 0, w + .4, .3, d + .4, STONE).box(0, 9.2, 0, w + .6, .6, d + .6, STONE);
  windows(b, w, d, 3.5, 2, {n: 7, balcony: true, shut: STONE, fh: 2.8});
  for (let s = 0; s < 4; s++) { const L = s % 2 ? d : w; for (let i = 0; i < (s % 2 ? 3 : 7); i++) { const k = s % 2 ? 3 : 7; b.panel(s, w, d, -L / 2 + L / k * (i + .5), .2, 1.4, 2.4, "#4a4238", .05); } }
  b.add(new T.CylinderGeometry(.35, .7071, 1, 4).toNonIndexed().rotateY(Math.PI / 4), "#7d7468", 0, 10.6, 0, w - .4, 1.6, d - .4);
  b.box(0, 9.8, 3.6, 4.6, 3.4, 3.6, STONE).box(0, 13.2, 3.6, 5, .35, 4, "#cfc2a8").box(0, 13.5, 3.6, 2.8, 2.6, 2.8, "#c96f4f");
  for (const s of [0, 1, 2, 3]) { const a = s * Math.PI / 2, x = Math.sin(a) * 1.44, z = 3.6 + Math.cos(a) * 1.44; b.add(new T.CircleGeometry(1.05, 20).toNonIndexed(), "#fffbe9", x, 14.8, z, 1, 1, 1, {ry: a, glow: 1}); b.add(PLANE, "#222", x + Math.sin(a) * .03, 15.12, z + Math.cos(a) * .03, .13, .7, 1, {ry: a}).add(PLANE, "#222", x + Math.sin(a) * .03 , 14.95, z + Math.cos(a) * .03, .12, .5, 1, {ry: a, rz: .5}); }
  b.box(0, 16.1, 3.6, 3.2, .3, 3.2, STONE); for (const x of [-1, 1]) for (const z of [-1, 1]) b.cyl(x, 16.4, 3.6 + z, .09, .09, 1.5, 4, IRON);
  return b.ball(0, 17.4, 3.6, .55, "#d9a531", {d: 1}).cyl(0, 17.9, 3.6, 1.6, .1, 1.3, 4, IRON).cyl(0, 19, 3.6, .06, .03, 1.6, 4, IRON).box(-4.4, 9.9, 5.4, .08, 3, .08, IRON).box(-3.75, 11.9, 5.4, 1.2, .8, .05, "#d8322a").box(4.4, 9.9, 5.4, .08, 3, .08, IRON).box(5.05, 11.9, 5.4, 1.2, .8, .05, "#c0202f").box(5.05, 12.15, 5.4, 1.21, .32, .06, "#f0c02f");
}
function alcala() {
  const b = B(), g = "#d9d2c2", s = "#efe9da", W = 17, D = 3.6;
  const xs = [-8.1, -5, -1.95, 1.95, 5, 8.1]; for (const x of xs) b.box(x, 0, 0, x === -8.1 || x === 8.1 ? 1.1 : 1.35, 6.6, D, g);
  for (const [x, w, y] of [[-6.55, 2.4, 5.2], [-3.45, 2.2, 5.6], [0, 2.8, 5.9], [3.45, 2.2, 5.6], [6.55, 2.4, 5.2]]) { b.box(x, y, 0, w, 6.7 - y, D, g); for (const k of [-1, 1]) b.box(x + k * w * .38, y - .5, 0, w * .26, .6, D - .1, g, {rz: k * .7}); }
  for (const x of xs) for (const z of [-1, 1]) b.cyl(x, .4, z * (D / 2 + .2), .3, .26, 5.8, 7, s).box(x, 6.1, z * (D / 2 + .2), .8, .4, .7, s);
  b.box(0, 6.6, 0, W + .9, .8, D + 1, s).box(0, 7.4, 0, W, .9, D, g).box(0, 8.3, 0, 6.4, 1.9, D - .2, g).box(0, 10.2, 0, 7, .3, D + .2, s);
  b.add(new T.CylinderGeometry(.05, .7071, 1, 4).toNonIndexed().rotateY(Math.PI / 4), s, 0, 11.1, 0, 7, 1.4, D);
  b.panel(0, 6.4, D - .2, 0, 8.6, 4.6, 1.2, "#b7ad97", .05); for (const x of [-7.6, -5.4, 5.4, 7.6]) b.cyl(x, 8.3, 0, .35, .2, .9, 6, s).ball(x, 9.4, 0, .34, s);
  return b.ball(0, 12.1, 0, .5, s);
}
function cristal() {
  const b = B(), g = "#9fd0d4", f = "#f4f7f4"; b.box(0, 0, 0, 17, .8, 9, STONE).box(0, 0, 4, 8, .8, 6, STONE);
  const hall = (x, z, w, d, h) => { b.box(x, .8, z, w, h, d, g); for (let i = 0; i <= Math.round(w / 1.6); i++) for (const k of [-1, 1]) b.box(x - w / 2 + i * w / Math.round(w / 1.6), .8, z + k * d / 2, .16, h, .16, f); b.box(x, .8 + h, z, w + .3, .25, d + .3, f).box(x, .8 + h * .55, z, w + .12, .12, d + .12, f); };
  hall(0, 0, 15, 6.4, 4.4); hall(0, 2.6, 6.4, 6, 5.6);
  const v = new T.CylinderGeometry(1, 1, 1, 12, 1, false, 0, Math.PI).toNonIndexed(); v.rotateZ(Math.PI / 2); v.rotateX(-Math.PI / 2);
  b.add(v, "#b9dfe0", 0, 5.4, 0, 15, 2, 3.1).cyl(0, 6.4, 1.4, 3.3, 3.1, 1.6, 10, g).cyl(0, 8, 1.4, 3.4, 3.4, .22, 10, f);
  b.ball(0, 8.1, 1.4, 3.1, "#b9dfe0", {d: 2, sq: .85}); for (let i = 0; i < 5; i++) b.add(new T.TorusGeometry(3.13, .07, 4, 16, Math.PI).toNonIndexed(), f, 0, 8.1, 1.4, 1, .86, 1, {ry: i * Math.PI / 5});
  return b.cyl(0, 10.6, 1.4, .5, .3, 1, 6, f).cyl(0, 11.6, 1.4, .06, .03, 1.4, 4, f).box(0, .8, 5.6, 2, 3.2, .2, "#5e8f95");
}
function metropolis() {
  const b = B(), w = "#f1ead9"; b.cyl(0, 0, 0, 6.4, 6.4, 3.4, 12, "#dcd0b8"); b.cyl(0, 3.4, 0, 6.1, 6.1, 11, 12, w);
  for (let i = 0; i < 12; i++) { const a = (i + .5) * Math.PI / 6, r = 6.0, sn = Math.sin(a), cs = Math.cos(a); for (let f = 0; f < 4; f++) b.add(PLANE, f % 2 ? "#466684" : GLASS, sn * r, 5 + f * 2.6, cs * r, 1.3, 1.7, 1, {ry: a}).add(PLANE, "#58779a", sn * (r + .03), 5 + f * 2.6, cs * (r + .03), 1.05, 1.45, 1, {ry: a, glow: rnd() < .7 ? -1.2 : 0}); b.add(PLANE, "#56707f", sn * 6.3, 1.5, cs * 6.3, 2.1, 2.1, 1, {ry: a, glow: -1.1}); const e = i * Math.PI / 6; b.cyl(Math.sin(e) * 6.35, 8.6, Math.cos(e) * 6.35, .26, .22, 5.6, 6, "#fffaf0"); }
  b.cyl(0, 3.2, 0, 6.8, 6.8, .4, 12, STONE).cyl(0, 14.3, 0, 7, 7, .7, 12, STONE).cyl(0, 15, 0, 4.6, 4.4, 2.8, 12, w).cyl(0, 17.7, 0, 4.9, 4.9, .4, 12, STONE);
  b.ball(0, 18, 0, 4.2, "#3d4650", {d: 2, sq: 1.05}); for (let i = 0; i < 6; i++) b.add(new T.TorusGeometry(4.24, .13, 4, 20, Math.PI).toNonIndexed(), "#dba93a", 0, 18, 0, 1, 1.06, 1, {ry: i * Math.PI / 6, glow: .5});
  b.cyl(0, 22.2, 0, .9, .7, 1, 8, "#dba93a", {glow: .5}).box(0, 23.2, 0, .5, 1.5, .4, "#3f5a55").ball(0, 25, 0, .32, "#3f5a55");
  return b.box(-.95, 23.9, -.1, 1.7, .9, .12, "#3f5a55", {rz: -.5}).box(.95, 23.9, -.1, 1.7, .9, .12, "#3f5a55", {rz: .5});
}
function capitol() {
  const b = B(), w = "#e6dccb"; b.box(0, 0, -2, 14, 22, 9, w).cyl(0, 0, 2.6, 4.6, 4.6, 27, 14, w);
  for (let f = 0; f < 8; f++) { const y = 3.4 + f * 2.5; b.cyl(0, y, 2.6, 4.68, 4.68, 1.3, 14, GLASS).cyl(0, y + 1.3, 2.6, 4.85, 4.85, .3, 14, "#f6efe1"); for (const s of [0, 1, 2, 3]) b.panel(s, 14, 9, 0, y, (s % 2 ? 9 : 14) - 1, 1.3, GLASS, .05); }
  for (let i = 0; i < 26; i++) { const a = -1.2 + rnd() * 2.4, f = Math.floor(rnd() * 8); b.add(PLANE, "#58779a", Math.sin(a) * 4.75, 4.05 + f * 2.5, 2.6 + Math.cos(a) * 4.75, .95, 1.1, 1, {ry: a, glow: -1.2}); }
  b.cyl(0, 27, 2.6, 3.4, 3.4, 2, 14, w).cyl(0, 29, 2.6, 2.4, 2.4, 1.4, 14, w);
  return b.box(0, 22.4, 7.4, 6.4, 3.4, .3, "#1d2430").box(0, 24.5, 7.6, 5.6, .3, .1, "#ff4d4d", {glow: 3}).box(0, 23, 7.6, 5.6, .3, .1, "#ffcf3f", {glow: 3}).box(-2, 23.75, 7.6, 1, .6, .1, "#46e0c0", {glow: 3}).box(0, 23.75, 7.6, 1, .6, .1, "#ff4d4d", {glow: 3}).box(2, 23.75, 7.6, 1, .6, .1, "#5fa8ff", {glow: 3});
}
function cibeles() {
  const b = B(); b.cyl(0, 0, 0, 5, 5, .7, 18, GRANITE).cyl(0, .55, 0, 4.6, 4.6, .2, 18, "#6cc3dc").box(0, .7, 0, 3, .7, 1.8, "#cfc8ba");
  const s = "#f3efe6"; b.box(-.6, 1.4, 0, 1.5, .5, 1.3, s).box(-1.2, 1.9, 0, .3, 1.3, 1.3, s).box(-.6, 1.9, 0, .7, .7, .7, s).box(-.7, 2.5, 0, .5, .8, .6, s).ball(-.7, 3.6, 0, .3, s).cyl(-.7, 3.8, 0, .2, .28, .35, 6, s);
  for (const z of [-.95, .95]) b.cyl(-.7, 1.05, z, .55, .55, .16, 10, "#ddd6c8", {rx: Math.PI / 2});
  for (const z of [-.5, .5]) { b.box(1.9, 1.3, z, 1.3, .6, .5, s).ball(2.7, 1.95, z, .42, "#e6dcc6", {d: 1}); for (const x of [1.4, 2.4]) b.box(x, .8, z, .22, .6, .3, s); }
  return b;
}
function kio(dir) {
  const b = B(), h = 26, lean = .27, g = new T.BoxGeometry(1, 1, 1, 1, 9, 1).toNonIndexed();
  const sk = (geo, c, x, y, w, H, d, glow) => { const q = geo.clone(), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const yy = p.getY(i) * H + y + H / 2; p.setXYZ(i, p.getX(i) * w + x + dir * yy * lean, yy, p.getZ(i) * d); } b.add(q, c, 0, 0, 0, 1, 1, 1, {glow}); };
  sk(g, "#46535c", 0, 0, 8, h, 8); for (let i = 1; i < 10; i++) sk(BOX, i % 2 ? "#c9ced0" : "#8c989f", 0, i * 2.6, 8.12, .32, 8.12); for (let i = 0; i < 9; i++) for (const z of [-1, 1]) if (rnd() < .8) sk(BOX, "#58779a", -3 + rnd() * 6, i * 2.6 + .8, 1.1, 1.3, 8.1, -1.1);
  sk(BOX, "#c8323a", 0, 0, .8, h, 8.2); sk(BOX, "#dfe3e4", 0, h, 8.3, .6, 8.3);
  sk(BOX, "#aeb7bb", dir * -2.6, h + .6, 3, .3, 3); return b;
}
function torre(kind) {
  const b = B();
  if (kind === 0) { b.box(0, 0, 0, 9, 34, 6.5, "#5e7f95"); for (let i = 1; i < 13; i++) b.box(0, i * 2.6, 0, 9.1, .25, 6.6, "#c4d3da"); b.box(-3.9, 0, 0, 1.4, 38, 6.9, "#dfe5e6").box(3.9, 0, 0, 1.4, 38, 6.9, "#dfe5e6").box(0, 36, 0, 9, 2, 6.6, "#dfe5e6"); }
  if (kind === 1) { for (let i = 0; i < 14; i++) b.box(0, i * 2.6, 0, 7.6, 2.3, 7.6, i % 2 ? "#6d92a6" : "#5c8299", {ry: i * .075}).box(0, i * 2.6 + 2.3, 0, 7.8, .3, 7.8, "#d6e2e6", {ry: i * .075}); }
  if (kind === 2) { b.cyl(0, 0, 0, 4.4, 3.9, 30, 6, "#49697d").cyl(0, 30, 0, 3.9, .8, 9, 6, "#8fb3c2"); for (let i = 1; i < 12; i++) b.cyl(0, i * 2.6, 0, 4.5 - i * .035, 4.5 - i * .035, .22, 6, "#a9c3ce"); }
  for (let i = 0; i < 34; i++) { const s = Math.floor(rnd() * 4), r = kind === 1 ? 4.05 : 3.4; if (kind !== 2 && kind !== 1) b.panel(s, 9, 6.5, (rnd() - .5) * 4.6, 1 + Math.floor(rnd() * 12) * 2.6, 1.1, 1.3, "#6b8ea3", .1, -1.1); }
  return b.box(0, 0, 0, 10, .5, 9, "#cfd4d4");
}
function bernabeu() {
  const b = B(), N = 28, rx = 13.4, rz = 11.4, seg = (R, y, h, dp, c, o) => { for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, x = Math.cos(a) * rx * R, z = Math.sin(a) * rz * R, t = Math.atan2(Math.cos(a) * rz, -Math.sin(a) * rx), len = Math.hypot(Math.sin(a) * rx, Math.cos(a) * rz) * R * Math.PI * 2 / N * 1.08; b.box(x, y, z, len, h, dp, typeof c === "function" ? c(i) : c, {ry: -t, ...o}); } };
  b.cyl(0, 0, 0, 9, 9, .3, 20, "#4fa04c"); for (let i = -3; i <= 3; i += 2) b.box(i * 1.7, .3, 0, 1.7, .03, 9, "#62b35a"); b.box(0, .34, 0, .16, .03, 9, "#fff").add(new T.RingGeometry(1.5, 1.68, 20).toNonIndexed(), "#fff", 0, .4, 0, 1, 1, 1, {rx: -Math.PI / 2});
  seg(.68, 0, 2.2, 1.8, i => i % 2 ? "#e9ecf2" : "#d5dae6"); seg(.8, 0, 4.4, 1.8, i => i % 3 ? "#e9ecf2" : "#4562a8"); seg(.91, 0, 6.8, 1.8, i => i % 2 ? "#dfe3ec" : "#f3f5f8");
  for (let k = 0; k < 6; k++) seg(1 + Math.sin(k / 5 * Math.PI) * .04, k * 1.6, 1.45, 1.1, k % 2 ? "#c3cbd2" : "#dde3e7", {glow: .15});
  seg(.93, 9.6, .7, 4, "#eef2f4"); seg(.8, 9.9, .4, 1, "#aab6c0");
  return b;
}
function ventas() {
  const b = B(), N = 24, seg = (r, y, h, d, c) => { for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2; b.box(Math.sin(a) * r, y, Math.cos(a) * r, r * Math.PI * 2 / N * 1.06, h, d, typeof c === "function" ? c(i) : c, {ry: a}); } };
  b.cyl(0, 0, 0, 5, 5, .25, 24, "#e6bd74"); seg(5.4, 0, 1.2, .3, "#b8352a"); seg(6.6, 0, 2.6, 1.7, "#d9cbb1"); seg(8, 0, 4.6, 1.5, i => i % 2 ? "#cdbd9f" : "#d9cbb1"); seg(9.1, 0, 7, 1, "#b8583a"); seg(9.2, 7, .5, 1.3, STONE);
  for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2; for (const y of [1, 4]) b.add(PLANE, "#5b2f22", Math.sin(a) * 9.65, y + 1, Math.cos(a) * 9.65, 1.1, 2, 1, {ry: a}); }
  for (const x of [-2.6, 2.6]) b.box(x, 0, 9.4, 2, 10.4, 2, "#b8583a").add(new T.CylinderGeometry(.1, .7071, 1, 4).toNonIndexed().rotateY(Math.PI / 4), "#6d3a2a", x, 11, 9.4, 2.4, 1.3, 2.4); b.box(0, 0, 9.7, 3.6, 7.6, 1.2, "#c46a48").box(0, .1, 10.3, 2, 4.4, .1, "#4a2a20"); return b;
}

/* ---------- the list ---------- */
const CARS = ["#e4572e", "#2e86ab", "#f2c14e", "#f5f2ea", "#3c4a57", "#7fb069", "#b7c4cf", "#a23b52", "#f5f2ea"], WALLS = ["#f0c987", "#e8a07c", "#f3e3c3", "#e6b79a", "#d9d2c0", "#eccb9a", "#d98f74", "#f5ead3"];
const def = (id, k, one, many, need, h, coins, geo, o = {}) => ({id, k, one, many, need, h, coins, geo, ...o});
export const THINGS = [
  def("paloma", "paloma", "una paloma", "palomas", .32, .5, 1, () => B().box(0, .1, 0, .42, .24, .24, "#8c95a3").ball(.22, .42, 0, .11, "#6d7787").box(.35, .38, 0, .1, .05, .05, "#e8a13a").box(-.26, .18, 0, .2, .08, .18, "#6d7787").box(0, 0, 0, .05, .1, .12, "#d9765a"), {move: "bird"}),
  def("bolardo", "bolardo", "un bolardo", "bolardos", .4, .9, 1, () => B().cyl(0, 0, 0, .17, .14, .75, 7, IRON).ball(0, .82, 0, .17, IRON, {d: 1}).cyl(0, .55, 0, .17, .17, .09, 7, "#d9dee0")),
  def("cono", "cono", "un cono", "conos de obra", .42, .7, 1, () => B().box(0, 0, 0, .5, .08, .5, "#d9541e").cyl(0, .08, 0, .2, .04, .66, 8, "#f26a21").cyl(0, .3, 0, .145, .115, .15, 8, "#fff")),
  def("maceta", "maceta", "una maceta", "macetas", .5, .9, 1, () => B().cyl(0, 0, 0, .24, .34, .42, 7, "#c4633f").ball(0, .62, 0, .36, GREEN2).ball(.14, .84, .1, .1, "#e8455f").ball(-.16, .78, .16, .1, "#f7d046").ball(0, .82, -.2, .1, "#e8455f")),
  def("papelera", "papelera", "una papelera", "papeleras", .5, 1, 2, () => B().cyl(0, 0, 0, .28, .34, .9, 8, "#3f6b56").cyl(0, .9, 0, .37, .37, .1, 8, "#2c4a3c")),
  def("caja", "caja", "una caja de fruta", "cajas de fruta", .5, .6, 2, () => { const b = B().box(0, 0, 0, .8, .4, .6, "#c79a5b"); for (let i = 0; i < 6; i++) b.ball(-.24 + (i % 3) * .24, .44, i < 3 ? -.13 : .13, .14, "#fff"); return b; }, {tints: ["#ffb27a", "#ffd0a0", "#e6f09a", "#ffc2b0"]}),
  def("silla", "terraza", "una silla de terraza", "sillas de terraza", .48, .9, 1, () => B().box(0, .42, 0, .46, .06, .46, "#fff").box(0, .48, -.2, .46, .45, .06, "#fff").box(-.18, 0, -.18, .05, .42, .05, "#889").box(.18, 0, -.18, .05, .42, .05, "#889").box(-.18, 0, .18, .05, .42, .05, "#889").box(.18, 0, .18, .05, .42, .05, "#889"), {tints: ["#d8432f", "#f2ead8", "#2f7fa8"]}),
  def("vecino", "vecino", "un vecino", "vecinos", .45, 1.4, 2, () => person("#d8432f", "#34495e", "#3b2a20"), {move: "walk"}),
  def("vecina", "vecino", "una vecina", "vecinos", .45, 1.4, 2, () => person("#3f8fb8", "#e9dfca", "#8a4b22", b => b.box(.34, .4, .05, .1, .3, .26, "#e0a23a")), {move: "walk"}),
  def("abuelo", "vecino", "un jubilado", "vecinos", .45, 1.4, 3, () => person("#6f7f5a", "#5a5148", "#d9d6cf", b => b.cyl(.38, 0, .12, .03, .03, .75, 4, "#7a5236").cyl(0, 1.3, 0, .26, .2, .12, 8, "#5a5148")), {move: "walk"}),
  def("chulapa", "vecino", "una chulapa", "vecinos", .5, 1.4, 4, () => person("#f2ead8", "#d8432f", "#2a1d18", chulapa), {move: "walk", tints: ["#ffffff", "#ffd9d2", "#d9ecff"]}),
  def("mesa", "terraza", "una mesa con cañas", "mesas de terraza", .7, 1, 4, () => B().cyl(0, 0, 0, .26, .06, .1, 7, "#778").cyl(0, .08, 0, .05, .05, .64, 5, "#778").cyl(0, .7, 0, .55, .55, .06, 10, "#e9eef0").cyl(.18, .76, .1, .07, .08, .24, 6, "#f2b632").cyl(-.18, .76, -.12, .07, .08, .24, 6, "#f2b632").cyl(.18, 1, .1, .085, .085, .06, 6, "#fff").cyl(-.18, 1, -.12, .085, .085, .06, 6, "#fff").cyl(-.1, .76, .22, .16, .16, .04, 7, "#c4633f")),
  def("patinete", "patinete", "un patinete", "patinetes", .6, 1.1, 3, () => B().box(0, .12, 0, 1, .08, .22, "#3b444b").cyl(-.45, 0, 0, .13, .13, .08, 7, "#222", {rx: Math.PI / 2}).cyl(.5, 0, 0, .13, .13, .08, 7, "#222", {rx: Math.PI / 2}).box(.5, .15, 0, .07, 1, .07, "#35c47a", {rz: .12}).box(.43, 1.1, 0, .06, .06, .5, "#222")),
  def("senal", "senal", "una señal", "señales", .6, 2.4, 3, () => B().cyl(0, 0, 0, .05, .05, 2.2, 5, "#9aa3a8").cyl(0, 1.75, .06, .4, .4, .05, 14, "#d8322a", {rx: Math.PI / 2}).box(0, 1.93, .11, .52, .14, .03, "#fff")),
  def("buzon", "buzon", "un buzón", "buzones", .6, 1.4, 5, () => B().cyl(0, 0, 0, .3, .3, 1.15, 9, "#f4c622").cyl(0, 1.15, 0, .36, .2, .22, 9, "#f4c622").box(0, .9, .3, .34, .08, .06, "#2a3a55").cyl(0, 0, 0, .34, .34, .12, 9, "#2a3a55")),
  def("valla", "obra", "una valla de obra", "vallas de obra", .75, 1.1, 3, () => B().box(0, .5, 0, 1.7, .5, .08, "#f4c622").box(-.45, .5, 0, .3, .5, .09, "#d8432f").box(.45, .5, 0, .3, .5, .09, "#d8432f").box(-.7, 0, 0, .08, .55, .5, "#777").box(.7, 0, 0, .08, .55, .5, "#777")),
  def("bici", "bici", "una bici", "bicis", .75, 1.1, 4, () => { const b = B(); for (const x of [-.55, .55]) b.add(new T.TorusGeometry(.32, .04, 4, 12).toNonIndexed(), "#222", x, .36, 0, 1, 1, 1); return b.box(0, .55, 0, .9, .07, .06, "#fff").box(-.25, .4, 0, .07, .5, .06, "#fff", {rz: .3}).box(.42, .5, 0, .07, .6, .06, "#fff", {rz: .3}).box(-.32, .85, 0, .3, .07, .15, "#222").box(.34, 1.02, 0, .06, .06, .5, "#222").box(0, .3, 0, .6, .07, .06, "#fff", {rz: .5}); }, {tints: ["#37c0dd", "#ff7d5e", "#f4f4f4"]}),
  def("banco", "banco", "un banco", "bancos", .85, .9, 4, () => B().box(0, .42, 0, 1.8, .1, .55, "#a9713f").box(0, .6, -.26, 1.8, .4, .08, "#a9713f").box(-.7, 0, 0, .1, .45, .5, IRON).box(.7, 0, 0, .1, .45, .5, IRON)),
  def("seto", "arbol", "un seto", "árboles y setos", .85, .9, 3, () => B().box(0, 0, 0, 1.9, .85, .8, GREEN).box(0, .1, 0, 1.7, .9, .62, GREEN2)),
  def("sombrilla", "terraza", "una sombrilla", "sombrillas", .9, 2.4, 5, () => B().cyl(0, 0, 0, .3, .3, .1, 7, "#888").cyl(0, .1, 0, .05, .05, 2, 5, "#eee").cyl(0, 1.95, 0, 1.25, .06, .55, 8, "#fff"), {tints: ["#d8432f", "#f3e3c3", "#2f7fa8", "#e8a63a"]}),
  def("semaforo", "farola", "un semáforo", "semáforos", .85, 3.2, 5, () => B().cyl(0, 0, 0, .09, .07, 2.4, 5, IRON).box(0, 2.2, 0, .4, 1.05, .32, "#222b2e").ball(0, 3, .18, .12, "#e8392c", {glow: 2}).ball(0, 2.7, .18, .12, "#8a6a1c").ball(0, 2.4, .18, .12, "#1f6b3a")),
  def("moto", "moto", "una moto", "motos", .85, 1.2, 6, moto, {tints: CARS}),
  def("farola", "farola", "una farola", "farolas", .9, 4.9, 6, lamp),
  def("barca", "barca", "una barca del Retiro", "barcas", 1.15, .8, 8, () => B().box(0, .05, 0, 2, .4, .95, "#fff").box(0, .42, 0, 1.75, .06, .7, "#a9713f").box(1.1, .1, 0, .5, .35, .6, "#fff").box(.2, .5, 0, .2, .1, .9, "#7a5236").box(-.3, .55, .8, .08, .06, 1.2, "#7a5236", {ry: .4}).box(-.3, .55, -.8, .08, .06, 1.2, "#7a5236", {ry: -.4}), {tints: ["#4f9ad0", "#f3f0e6", "#e0634a"]}),
  def("arbolito", "arbol", "un arbolito", "árboles y setos", 1.1, 3.2, 6, () => tree(3, .95, GREEN, GREEN2)),
  def("cipres", "arbol", "un ciprés", "árboles y setos", 1.1, 5.4, 7, () => B().cyl(0, 0, 0, .16, .14, .6, 5, TRUNK).cyl(0, .5, 0, .75, .5, 2, 7, "#3d7a4b").cyl(0, 2.4, 0, .6, .08, 3, 7, "#468754")),
  def("contenedor", "obra", "un saco de obra", "vallas de obra", 1.2, 1.2, 8, () => B().box(0, 0, 0, 1.5, 1.05, 1.5, "#e8e4d8").box(0, .95, 0, 1.3, .22, 1.3, "#c2a06a").ball(0, 1.12, 0, .55, "#c2a06a", {sq: .5})),
  def("arbol", "arbol", "un árbol", "árboles y setos", 1.5, 5, 9, () => tree(4.8, 1.5, "#458f48", "#66aa4e")),
  def("pino", "arbol", "un pino", "árboles y setos", 1.6, 6.4, 10, () => B().cyl(0, 0, 0, .24, .15, 4, 6, "#8a5a3c").ball(0, 4.9, 0, 1.75, "#3f8050", {d: 1, sq: .55}).ball(.8, 5.4, .3, 1.1, "#4b915a", {d: 1, sq: .6})),
  def("quiosco", "puesto", "un quiosco de prensa", "quioscos y puestos", 1.75, 3, 18, () => { const b = B().box(0, 0, 0, 2.5, 2.3, 1.9, "#2f6b57").box(0, 2.3, 0, 3, .22, 2.5, "#214c3e").cyl(0, 2.5, 0, 1.1, .2, .6, 6, "#2f6b57").panel(0, 2.5, 1.9, 0, .9, 2, 1.1, "#ffe9b0", .05, .8); for (let i = 0; i < 5; i++) b.box(-.95 + i * .47, .35, 1, .38, .5, .06, ["#fff", "#e8553c", "#f4c622", "#fff", "#4f9ad0"][i]); return b; }),
  def("churros", "puesto", "un puesto de churros", "quioscos y puestos", 1.75, 3, 20, () => { const b = B().box(0, .4, 0, 2.9, 1.9, 1.7, "#f7efdd").box(0, .5, 0, 2.95, .4, 1.75, "#d8432f").panel(0, 2.9, 1.7, 0, 1.15, 2.2, .8, "#ffe2a0", .05, 1.2); for (let i = 0; i < 6; i++) b.box(-1.2 + i * .48, 2.05, 1.15, .48, .12, .9, i % 2 ? "#fff" : "#d8432f", {rx: .35}); wheels(b, [-.8, .8], .8, .34); return b.add(new T.TorusGeometry(.42, .13, 5, 10).toNonIndexed(), "#d99a45", 0, 2.85, 0, 1, 1, 1); }),
  def("metro", "puesto", "una boca de metro", "quioscos y puestos", 1.8, 3, 20, () => { const b = B().box(0, .02, 0, 3, .05, 1.9, "#39424a"); for (let i = 0; i < 4; i++) b.box(-1.1 + i * .6, .06, 0, .3, .03, 1.6, "#8c959b"); b.box(0, 0, -1, 3.1, 1, .14, GRANITE).box(0, 0, 1, 3.1, 1, .14, GRANITE).box(-1.5, 0, 0, .14, 1, 2.1, GRANITE).cyl(1.5, 0, 1, .07, .07, 2.4, 5, "#c5ccd0"); return b.box(1.5, 2.1, 1, .95, .95, .14, "#d8322a", {rz: Math.PI / 4}).box(1.5, 2.44, 1, 1.35, .3, .18, "#2457a6"); }),
  def("coche", "coche", "un coche", "coches", 1.95, 1.7, 16, () => car(false), {tints: CARS, move: "drive"}),
  def("taxi", "taxi", "un taxi", "taxis", 1.95, 1.8, 20, () => car(true), {move: "drive"}),
  def("furgoneta", "furgoneta", "una furgoneta", "furgonetas", 2.5, 2.4, 28, van, {tints: ["#fff", "#cfe0ea", "#f6e2b8"], move: "drive"}),
  def("estatua", "monumento", "una estatua ecuestre", "monumentos", 2.4, 5.4, 45, () => { const g = "#5f7d70", b = B().box(0, 0, 0, 3.2, .4, 2, GRANITE).box(0, .4, 0, 2.5, 1.9, 1.3, STONE); for (const [x, z] of [[-.7, .25], [-.7, -.25], [.6, .25]]) b.box(x, 2.3, z, .2, .9, .2, g); return b.box(.95, 2.8, -.25, .6, .2, .2, g).box(0, 3.1, 0, 1.9, .75, .7, g).box(1, 3.6, 0, .5, 1, .42, g, {rz: -.45}).box(1.35, 4.3, 0, .7, .35, .34, g).box(-1.05, 3, 0, .2, .8, .2, g, {rz: -.4}).box(0, 3.8, 0, .5, .8, .5, g).ball(0, 4.85, 0, .24, g).box(.45, 4.4, .3, .8, .12, .12, g, {rz: .5}); }),
  def("oso", "monumento", "el Oso y el Madroño", "monumentos", 2.3, 4.8, 90, osoMadrono, {star: 1}),
  def("fuente", "monumento", "una fuente", "monumentos", 2.9, 3, 45, () => B().cyl(0, 0, 0, 2.7, 2.7, .6, 12, GRANITE).cyl(0, .5, 0, 2.4, 2.4, .15, 12, "#6cc3dc").cyl(0, .6, 0, .4, .3, 1.2, 8, STONE).cyl(0, 1.7, 0, .5, 1.2, .3, 10, STONE).cyl(0, 1.95, 0, 1.05, 1.05, .1, 10, "#8fd6e8").cyl(0, 2, 0, .12, .3, .9, 6, "#c9eef6")),
  def("bus", "bus", "un autobús", "autobuses", 3.3, 3.3, 60, bus, {move: "drive"}),
  def("grua", "obra", "una grúa", "vallas de obra", 3.2, 19, 90, () => { const y = "#f0b323", b = B().box(0, 0, 0, 2.6, .8, 2.6, GRANITE); for (const x of [-.5, .5]) for (const z of [-.5, .5]) b.box(x, .8, z, .16, 15.5, .16, y); for (let i = 0; i < 10; i++) b.box(0, 1.4 + i * 1.5, i % 2 ? .5 : -.5, 1.4, .1, .1, y, {rz: i % 2 ? .8 : -.8}).box(i % 2 ? .5 : -.5, 1.4 + i * 1.5, 0, .1, .1, 1.4, y, {rx: .8}); return b.box(.7, 16.3, 0, 1.1, 1.2, 1.1, "#e9eef0").box(3.6, 17.2, 0, 13, .3, .5, y).box(-3.6, 16.2, 0, 1.4, 1.3, 1, GRANITE).cyl(0, 17.4, 0, .3, .06, 1.8, 4, y).box(7.5, 11.2, 0, .05, 6, .05, "#333").box(7.5, 10.6, 0, 1.2, .6, .6, "#c4633f"); }),
  def("cibeles", "monumento", "la Cibeles", "monumentos", 4.4, 4.2, 220, cibeles, {star: 1}),
  def("casa", "edificio", "una casa", "edificios", 4.6, 10.5, 110, () => block({floors: 2, shut: "#5f8a68"}), {tints: WALLS}),
  def("bloque", "edificio", "un bloque de pisos", "edificios", 5, 15.5, 160, () => block({floors: 4, shut: "#efe4cf"}), {tints: WALLS}),
  def("bloque2", "edificio", "un edificio entero", "edificios", 5.4, 18.5, 200, () => block({w: 8.2, d: 8.2, floors: 5, roof: "flat", shut: "#7a4b3a", awn: ["#24506b", "#b5452f"]}), {tints: WALLS}),
  def("oficina", "edificio", "un edificio de oficinas", "edificios", 5.8, 21, 240, () => office(8.2, 8.2, 6, "#fff", "#4b6f86"), {tints: ["#e8e4da", "#cfd8db", "#d9c9b0", "#c9d3c9"]}),
  def("rascacielos", "edificio", "una torre de oficinas", "edificios", 6.6, 34, 380, () => office(8.4, 8.4, 11, "#fff", "#3f6680"), {tints: ["#cfd9de", "#dcd6c8", "#aebdc6"]}),
  def("alcala", "monumento", "la Puerta de Alcalá", "monumentos", 6.8, 12.6, 900, alcala, {star: 2}),
  def("correos", "monumento", "el reloj de la Puerta del Sol", "monumentos", 5, 20, 700, correos, {star: 2}),
  def("cristal", "monumento", "el Palacio de Cristal", "monumentos", 7.4, 13, 1200, cristal, {star: 2}),
  def("ventas", "monumento", "la plaza de Las Ventas", "monumentos", 8.4, 12, 1500, ventas, {star: 2}),
  def("capitol", "monumento", "el edificio Capitol", "monumentos", 8, 30.5, 1600, capitol, {star: 2}),
  def("metropolis", "monumento", "el edificio Metrópolis", "monumentos", 8, 25.5, 2200, metropolis, {star: 2}),
  def("kioA", "monumento", "una de las torres KIO", "monumentos", 8.4, 27, 1800, () => kio(1), {star: 2}),
  def("kioB", "monumento", "la otra torre KIO", "monumentos", 8.4, 27, 1800, () => kio(-1), {star: 2}),
  def("torre1", "monumento", "la Torre de las Dos Columnas", "monumentos", 8.8, 38, 2400, () => torre(0), {star: 2}),
  def("torre2", "monumento", "la Torre Girada", "monumentos", 8.8, 37, 2400, () => torre(1), {star: 2}),
  def("torre3", "monumento", "la Torre Afilada", "monumentos", 8.8, 39, 2400, () => torre(2), {star: 2}),
  def("bernabeu", "monumento", "el Santiago Bernabéu", "monumentos", 11.5, 10.5, 5000, bernabeu, {star: 2}),
  def("reloj", "reloj", "un reloj de oro", "relojes", .7, 1.6, 0, () => B().cyl(0, .4, 0, .62, .62, .24, 16, "#f5b82e", {rx: Math.PI / 2, glow: .5}).cyl(0, .4, 0, .5, .5, .3, 16, "#fffbe9", {rx: Math.PI / 2, glow: .4}).box(0, .55, .16, .07, .34, .04, "#333").box(.1, .5, .16, .24, .07, .04, "#333").cyl(0, 1.12, 0, .1, .1, .2, 6, "#f5b82e", {glow: .5}), {move: "spin", hide: true}),
];
THINGS.forEach((t, i) => { t.i = i; });
export const BY = Object.fromEntries(THINGS.map(t => [t.id, t]));
const geos = {};
export const geoOf = t => { seed = 7 + t.i * 131; return geos[t.id] ||= t.geo().geo(); };

/* what the size bar announces: "now cars fit" */
export const STEPS = [[.4, "Palomas y bolardos"], [.9, "Bancos y farolas"], [1.5, "Árboles"], [1.95, "Coches"], [2.5, "Furgonetas"], [3.3, "Autobuses"], [4.6, "Casas"], [5.4, "Edificios enteros"], [6.6, "Torres de oficinas"], [8, "Grandes monumentos"], [8.8, "Rascacielos"], [11.5, "Estadios"]];
