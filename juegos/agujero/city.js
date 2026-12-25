/* El Agujero — the four barrios. Each is a grid of blocks, laid out the same way every time
   so you can learn it. Letters:
   M flats · T offices · P plaza (you start in S) · J garden · W pond · K market · O roadworks
   C car park · anything else is a monument from `marks`. */
import * as T from "./three.min.js";
import { BY, THINGS } from "./things.js";

export const PITCH = 38, SIDE = 30; // block to block, and the pavement of one block

export const CITIES = [
  { id: "sol", name: "Sol", line: "Empieza pequeño, como todas las obras.", goal: "correos", goalText: "Trágate el reloj de la Puerta del Sol",
    rows: ["MKM", "MRM", "MSM", "OMC"], marks: {R: "correos"}, extra: "oso", mix: ["casa", "bloque", "casa", "bloque"],
    pal: {sky: "#9fd6e8", road: "#6d7178", walk: "#d9cfbd", plaza: "#e4d3b4", plaza2: "#d3bf9c", grass: "#8fbf5c", sun: "#fff1d6", sunI: 2.5, amb: "#cfe6f2", amb2: "#c9a98a", ambI: 1.75, night: 0, dir: [-.55, 1, .45]} },
  { id: "retiro", name: "El Retiro", line: "Mucho árbol, una barca y ningún banco a salvo.", goal: "alcala", goalText: "Trágate la Puerta de Alcalá",
    rows: ["MAMM", "JJWJ", "JWGJ", "MJSJ", "MMJK"], marks: {A: "alcala", G: "cristal"}, extra: "estatua", mix: ["bloque", "bloque2", "casa"],
    pal: {sky: "#f6cf94", road: "#7a7671", walk: "#dccdb0", plaza: "#e6cd9c", plaza2: "#d8b980", grass: "#8dbb4f", sun: "#ffdf9e", sunI: 2.7, amb: "#e8e6cf", amb2: "#a9a05e", ambI: 1.55, night: .1, dir: [-.9, .85, .3]} },
  { id: "granvia", name: "Gran Vía", line: "De noche, con todos los neones encendidos.", goal: "metropolis", goalText: "Trágate el Metrópolis",
    rows: ["TMCM", "MHMK", "OMTM", "MSBM", "KMMT"], marks: {H: "capitol", B: "metropolis"}, extra: "cibeles", mix: ["bloque2", "bloque", "bloque2", "oficina"],
    pal: {sky: "#1b2350", road: "#4a4f6e", walk: "#8c8aa6", plaza: "#9c93ad", plaza2: "#857d9c", grass: "#4f8068", sun: "#b9c4ff", sunI: 1.35, amb: "#7f8ce0", amb2: "#6a4a72", ambI: 1.7, night: 1, dir: [.5, 1, .5]} },
  { id: "castellana", name: "La Castellana", line: "Torres, tráfico y un estadio. Ven con hambre.", goal: "bernabeu", goalText: "Trágate el Bernabéu",
    rows: ["TXYZT", "MJTJM", "CLJNM", "TMSMK", "MTBTM", "KMOVM"], marks: {X: "torre1", Y: "torre2", Z: "torre3", L: "kioA", N: "kioB", B: "bernabeu", V: "ventas"}, extra: "fuente", mix: ["bloque2", "oficina", "bloque", "bloque2"],
    pal: {sky: "#ef9f86", road: "#736a78", walk: "#d6bfb4", plaza: "#e2c3ab", plaza2: "#cfa893", grass: "#86a85a", sun: "#ffc08f", sunI: 2.5, amb: "#e3c0d4", amb2: "#8c6a70", ambI: 1.7, night: .45, dir: [-1, .8, .25]} },
];

export function rng(seed) { let s = seed >>> 0 || 1; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* Returns {objs, ground, W, D, start}. objs: plain objects the game moves about. */
export function buildCity(c) {
  const R = rng([...c.id].reduce((a, x) => a * 31 + x.charCodeAt(0), 7)), pick = a => a[Math.floor(R() * a.length)];
  const nx = c.rows[0].length, nz = c.rows.length, W = nx * PITCH / 2 + 4, D = nz * PITCH / 2 + 4, objs = [], g = {p: [], c: []}, col = new T.Color(), pal = c.pal;
  const add = (id, x, z, ry = 0, o = {}) => {
    const t = BY[id], tint = t.tints ? pick(t.tints) : "#fff";
    const ob = {t, x, y: 0, z, ry, s: o.s || (t.k === "arbol" ? .85 + R() * .35 : 1), tint, home: o.home, drive: o.drive, st: 0}; objs.push(ob); return ob;
  };
  const quad = (x, z, w, d, y, color) => { col.set(color); const a = x - w / 2, b = x + w / 2, e = z - d / 2, f = z + d / 2; g.p.push(a, y, f, b, y, f, b, y, e, a, y, f, b, y, e, a, y, e); for (let i = 0; i < 6; i++) g.c.push(col.r, col.g, col.b); };
  const disc = (x, z, rx, rz, y, color, n = 28) => { col.set(color); for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832; g.p.push(x, y, z, x + Math.sin(a) * rx, y, z + Math.cos(a) * rz, x + Math.sin(b) * rx, y, z + Math.cos(b) * rz); for (let k = 0; k < 3; k++) g.c.push(col.r, col.g, col.b); } };
  const shade = (hex, k) => "#" + new T.Color(hex).multiplyScalar(k).getHexString();

  quad(0, 0, W * 2 + 30, D * 2 + 30, -.06, shade(pal.grass, .8)); quad(0, 0, W * 2 + 3, D * 2 + 3, -.03, shade(pal.walk, .86)); quad(0, 0, W * 2, D * 2, 0, pal.road);
  const cx = i => (i - (nx - 1) / 2) * PITCH, cz = j => (j - (nz - 1) / 2) * PITCH;
  let start = [0, 0];
  const line = night => night > .8 ? "#b9b7cf" : "#eee9dc", white = line(pal.night);

  // roads: dashes, zebra crossings, parked cars, traffic
  for (let i = 0; i <= nx; i++) { const x = cx(i) - PITCH / 2; for (let z = -D + 3; z < D; z += 5) if (Math.abs(((z + D - 4) % PITCH + PITCH) % PITCH - 0) > 7) quad(x, z, .18, 2, .015, white); }
  for (let j = 0; j <= nz; j++) { const z = cz(j) - PITCH / 2; for (let x = -W + 3; x < W; x += 5) if (Math.abs(((x + W - 4) % PITCH + PITCH) % PITCH) > 7) quad(x, z, 2, .18, .015, white); }
  const parkable = ["coche", "coche", "coche", "taxi", "furgoneta", "coche"];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = cx(i), z = cz(j);
    for (let k = -3; k <= 3; k++) { quad(x - 12.2, z + 19 + k * 1.1, 2.4, .55, .018, white); quad(x + 19 + k * 1.1, z - 12.2, .55, 2.4, .018, white); }
    for (const s of [0, 1, 2, 3]) for (let u = -7.5; u <= 12; u += 5) if (R() < .42) { const h = 16.1; const a = s * Math.PI / 2; add(pick(parkable), x + Math.sin(a) * h + Math.cos(a) * u, z + Math.cos(a) * h - Math.sin(a) * u, a + (R() < .5 ? 0 : Math.PI)); }
  }
  const drive = (axis, at, lim, dir) => { const id = R() < .16 ? "bus" : R() < .45 ? "taxi" : R() < .25 ? "furgoneta" : "coche", p = (R() * 2 - 1) * lim, lane = dir * 1.45; add(id, axis ? at - lane : p, axis ? p : at + lane, axis ? (dir > 0 ? -Math.PI / 2 : Math.PI / 2) : (dir > 0 ? 0 : Math.PI), {drive: {axis, dir, lim, v: 5 + R() * 4}}); };
  for (let i = 0; i <= nx; i++) for (const d of [1, -1]) if (i && i < nx || R() < .5) drive(1, cx(i) - PITCH / 2, D - 2, d);
  for (let j = 0; j <= nz; j++) for (const d of [1, -1]) if (j && j < nz || R() < .5) drive(0, cz(j) - PITCH / 2, W - 2, d);

  // blocks
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const ch = c.rows[j][i], x = cx(i), z = cz(j), used = [];
    const at = (id, dx, dz, ry, o) => { used.push([dx, dz, BY[id].need + .25]); return add(id, x + dx, z + dz, ry, o); };
    const free = (dx, dz, r) => used.every(u => Math.hypot(u[0] - dx, u[1] - dz) > u[2] + r);
    const scatter = (id, n, lim = 11.8, o) => { const r = BY[id].need; for (let k = 0; k < n; k++) for (let t = 0; t < 14; t++) { const dx = (R() * 2 - 1) * lim, dz = (R() * 2 - 1) * lim; if (free(dx, dz, r)) { at(id, dx, dz, R() * 6.28, o); break; } } };
    const people = (n, lim = 13.5) => { for (let k = 0; k < n; k++) add(pick(["vecino", "vecina", "vecino", "vecina", "abuelo", c.id === "sol" ? "chulapa" : "vecina"]), x + (R() * 2 - 1) * lim, z + (R() * 2 - 1) * lim, R() * 6.28, {home: [x, z, lim]}); };
    const terrace = (dx, dz) => { at("mesa", dx, dz); if (R() < .75) add("sombrilla", x + dx + .1, z + dz - .75); for (const [a, b, r] of [[1, 0, -1.57], [-1, 0, 1.57], [0, 1, 3.14]]) at("silla", dx + a * .95, dz + b * .95, r); };
    const flock = (dx, dz, n) => { for (let k = 0; k < n; k++) add("paloma", x + dx + (R() - .5) * 3.4, z + dz + (R() - .5) * 3.4, R() * 6.28); };
    quad(x, z, SIDE + .5, SIDE + .5, .02, shade(pal.walk, .82)); quad(x, z, SIDE, SIDE, .03, pal.walk);

    // pavement furniture along the four kerbs
    for (let s = 0; s < 4; s++) {
      const a = s * Math.PI / 2, sn = Math.sin(a), cs = Math.cos(a), edge = (id, u, h, ry = 0) => add(id, x + sn * h + cs * u, z + cs * h - sn * u, a + ry), kind = Math.floor(R() * 5);
      if (kind === 0) { for (let u = -13; u <= 13; u += 1.55) edge("bolardo", u, 14.4); edge("farola", -9, 13.4); edge("farola", 9, 13.4); edge("banco", 0, 13.4); }
      if (kind === 1) { for (let u = -12.5; u <= 13; u += 5) edge("arbolito", u, 13.8); for (let u = -10; u <= 11; u += 10) { edge("banco", u, 13.8, Math.PI); edge("papelera", u + 1.7, 13.8); } }
      if (kind === 2) { for (let u = -7; u <= 0; u += 1.05) edge("moto", u, 14, 1.35); for (let u = 3; u <= 8; u += .95) edge("bici", u, 14, 1.4); edge("farola", 11, 13.9); edge("farola", -11, 13.9); edge("senal", 1.6, 14.2); }
      if (kind === 3) { for (let u = -12; u <= 12; u += 3) edge(u % 2 ? "maceta" : "papelera", u, 14.1); for (let u = -10.5; u < 12; u += 6) edge("farola", u, 14); edge("buzon", 4, 13.6); edge("patinete", 6, 13.8, .4); edge("patinete", 7.3, 13.8, .3); }
      if (kind === 4) { for (let u = -12; u <= 12; u += 1.55) if (Math.abs(u) > 3) edge("bolardo", u, 14.4); edge(pick(["quiosco", "churros", "metro"]), 0, 13.2); edge("arbolito", -8, 13.6); edge("arbolito", 8, 13.6); }
      edge("semaforo", -14, 14.2);
    }
    const flats = mix => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if (!a && !b) continue; const id = pick(mix), ry = a ? a * Math.PI / 2 : b > 0 ? 0 : Math.PI; at(id, a * 8.3, b * 8.3, ry); } at("arbol", 0, 0); for (const [a, b] of [[-2, -2], [2, -2], [2, 2], [-2, 2]]) at(R() < .5 ? "seto" : "maceta", a, b); flock(0, 0, 4); people(6); };
    const tiles = (k = 6) => { const q = 25 / k; for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) quad(x - 12.5 + q * (a + .5), z - 12.5 + q * (b + .5), q, q, .04, (a + b) % 2 ? pal.plaza : pal.plaza2); };
    const lawn = () => { quad(x, z, 25, 25, .04, pal.grass); quad(x, z, 25, 2.6, .05, pal.plaza); quad(x, z, 2.6, 25, .052, pal.plaza); };

    if (ch === "M") flats(c.mix);
    else if (ch === "T") { tiles(5); for (const [a, b] of [[-6.6, -6.6], [6.6, 6.6], [-6.6, 6.6], [6.6, -6.6]]) at(R() < .4 ? "rascacielos" : "oficina", a, b); at("fuente", 0, 0); for (const [a, b] of [[0, -8], [0, 8], [-10.8, 0], [10.8, 0]]) at("arbol", a, b); people(9); scatter("maceta", 6); }
    else if (ch === "S") {
      tiles(8); start = [x, z + 3.5]; used.push([0, 3.5, 2.6]);
      at(c.extra, 0, -6.4, 0); terrace(-8.5, -8); terrace(-8.5, -4.2); terrace(-8.5, -.4); terrace(8.5, -8); terrace(8.5, -4.2); terrace(8.5, -.4);
      for (let k = 0; k < 14; k++) { const a = k / 14 * 6.2832; at("bolardo", Math.sin(a) * 4.6, 3.5 + Math.cos(a) * 4.6); }
      flock(-2.4, 3.2, 7); flock(2.6, 5.6, 7); flock(0, .6, 5); for (let k = -3; k <= 3; k++) at("maceta", k * 1.5, 10.6);
      at("churros", -9.5, 8.5, .6); at("metro", 9, 8.5, 0); at("farola", -4.8, 9.4); at("farola", 4.8, 9.4); at("reloj", 0, 12.4); scatter("banco", 4); scatter("papelera", 4); people(16, 12);
    }
    else if (ch === "J") { lawn(); at(R() < .5 ? "fuente" : "estatua", 0, 0, R() * 6); for (let k = -10; k <= 10; k += 4) if (k) { at("banco", k, -2, 0); at("banco", k, 2, Math.PI); at("seto", -2.2, k, 1.57); at("seto", 2.2, k, 1.57); } scatter("arbol", 7); scatter("pino", 4); scatter("cipres", 5); scatter("maceta", 7); flock(6, 6, 6); flock(-6, -7, 5); people(9); }
    else if (ch === "W") { quad(x, z, 25, 25, .04, pal.grass); disc(x, z, 11, 9.4, .05, pal.plaza); disc(x, z, 10, 8.4, .06, "#4fb0cf"); disc(x - 1.5, z - 1, 6.5, 4.6, .065, "#66c0da"); for (let k = 0; k < 9; k++) { const a = k * .7, r = 2 + k * .62; at("barca", Math.sin(a) * r, Math.cos(a) * r * .82, R() * 6.28); } for (const [a, b] of [[-11, -11], [11, -11], [-11, 11], [11, 11]]) { at("cipres", a, b); at("cipres", a * .84, b); at("cipres", a, b * .84); } people(6); flock(0, 10.8, 5); }
    else if (ch === "K") { tiles(5); for (let a = -9; a <= 9; a += 4.5) for (let b = -8; b <= 8; b += 5.4) { at("sombrilla", a, b); for (const [q, w] of [[-1, .3], [0, 1], [1, .3], [-.5, -.7], [.6, -.7]]) add("caja", x + a + q, z + b + w, R() * .6); } at("quiosco", 0, 11, 0); at("churros", -7, 11, 0); people(16, 12); flock(8, 11, 6); }
    else if (ch === "O") { quad(x, z, 25, 25, .04, "#c9a067"); quad(x + 3, z - 3, 13, 11, .05, "#b0864f"); at("grua", -4, -4, .5); for (let k = -11; k <= 11; k += 2.05) { at("valla", k, 11.6); at("valla", k, -11.6); at("valla", 11.6, k, 1.57); at("valla", -11.6, k, 1.57); } for (let k = 0; k < 14; k++) at("cono", -9 + (k % 7) * 3, k < 7 ? 9 : 7.4); scatter("contenedor", 8, 9); scatter("furgoneta", 2, 7); scatter("cono", 12, 10); people(6, 10); }
    else if (ch === "C") { quad(x, z, 25, 25, .04, shade(pal.road, 1.12)); for (let b = -8; b <= 8; b += 8) for (let a = -10; a <= 10; a += 2.9) { quad(x + a - 1.45, z + b, .12, 4.6, .05, white); if (R() < .82) at(R() < .2 ? "furgoneta" : R() < .2 ? "taxi" : "coche", a, b, Math.PI / 2); } for (const a of [-11.5, 0, 11.5]) for (const b of [-4, 4]) at("farola", a, b); scatter("cono", 8); people(5); }
    else { const id = c.marks[ch]; tiles(id === "bernabeu" || id === "ventas" ? 5 : 7); used.push([0, 0, BY[id].h > 12 && id !== "alcala" ? 9.5 : 9.5]); add(id, x, z); if (id !== "bernabeu") for (const [a, b] of [[-10.9, -10.9], [10.9, -10.9], [-10.9, 10.9], [10.9, 10.9]]) { at("arbolito", a, b); at("maceta", a * .84, b); at("maceta", a, b * .84); } for (const a of [-3.5, 0, 3.5]) at("banco", a, 12); people(8, 13.6); flock(6, 12, 5); if (R() < .75) at("reloj", -7, 12.2); }
  }
  // three gold clocks, always at the same corners
  for (const [i, j] of [[0, 0], [nx - 1, nz - 1]]) add("reloj", cx(i) + (i ? -19 : 19), cz(j) + (j ? -19 : 19));

  const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.Float32BufferAttribute(g.p, 3)); geo.setAttribute("color", new T.Float32BufferAttribute(g.c, 3));
  geo.setAttribute("normal", new T.Float32BufferAttribute(g.p.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
  return {objs, ground: geo, W, D, start};
}
