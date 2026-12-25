/* El Agujero — the game. things.js has the models, city.js the barrios.
   step(dt) moves the world and draw() paints it, so tools/check.js and the balance bot can play without a screen.
   Progress lives in localStorage "ep.agujero" on this phone only. */
import * as T from "./three.min.js";
import { THINGS, BY, STEPS, geoOf } from "./things.js";
import { CITIES, buildCity, rng } from "./city.js";

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const num = n => Math.round(n).toLocaleString("es-ES"), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), pick = a => a[Math.floor(Math.random() * a.length)];
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- what is saved ---------- */
const KEY = "ep.agujero";
const fresh = () => ({v: 1, coins: 0, up: {}, best: {}, eaten: {}, runs: 0, rentAt: Date.now(), mute: false, city: 0, topRun: 0, day: null, seen: {}});
let save = fresh();
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v === 1) save = Object.assign(fresh(), s); } catch {}
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {} };
const isOpen = i => i === 0 || !!save.best[CITIES[i - 1].id]?.goal;

/* ---------- upgrades ---------- */
const UPS = [
  {id: "size", name: "Boca", what: "más ancha al empezar", max: 20, base: 300, k: 1.46, show: l => (2 * startR(l)).toFixed(1).replace(".", ",") + " m"},
  {id: "speed", name: "Prisa", what: "te mueves más rápido", max: 12, base: 400, k: 1.75, show: l => "+" + l * 4 + " %"},
  {id: "time", name: "Horas extra", what: "más segundos", max: 15, base: 450, k: 1.6, show: l => 60 + l * 2 + " s"},
  {id: "mag", name: "Imán", what: "atrae lo que cabe", max: 12, base: 400, k: 1.7, show: l => l ? "+" + l * 20 + " cm" : "no"},
  {id: "grow", name: "Apetito", what: "creces más al tragar", max: 20, base: 500, k: 1.48, show: l => "+" + l * 6 + " %"},
  {id: "coin", name: "Caja", what: "más monedas", max: 20, base: 600, k: 1.46, show: l => "+" + l * 10 + " %"},
];
const lvl = id => save.up[id] || 0;
const startR = l => 1 + l * .07;
const cost = u => Math.round(u.base * u.k ** lvl(u.id) / 50) * 50;

/* ---------- renderer and shared materials ---------- */
const canvas = $("#c");
let renderer;
try { renderer = new T.WebGLRenderer({canvas, antialias: true, powerPreference: "high-performance"}); }
catch (e) { document.body.classList.add("nogl"); throw e; }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
const U = {uHole: {value: new T.Vector3(0, 0, 1)}, uNight: {value: 0}, uFade: {value: 1}};
const thingMat = new T.MeshLambertMaterial({vertexColors: true});
thingMat.onBeforeCompile = s => {
  Object.assign(s.uniforms, U);
  s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float aG; varying float vG; varying vec3 vW; varying float vF;")
    .replace("#include <project_vertex>", `#include <project_vertex>
      vec4 wP = vec4(transformed, 1.); vF = 0.;
      #ifdef USE_INSTANCING
      wP = instanceMatrix * wP; vF = step(instanceMatrix[3].y, -.02); // already falling
      #endif
      vW = (modelMatrix * wP).xyz; vG = aG;`);
  s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 uHole; uniform float uNight, uFade; varying float vG, vF; varying vec3 vW;")
    // buildings between the camera and the hole turn into a mesh, so you never lose sight of it
    .replace("#include <clipping_planes_fragment>", `if (uFade > .5 && vF < .5 && vW.y > 2. && vW.z - uHole.y > uHole.z * .92) {
        vec3 d = vW - cameraPosition; vec2 q = cameraPosition.xz - d.xz * cameraPosition.y / d.y;
        float e = distance(q, uHole.xy) - uHole.z - 1.6 - uHole.z * .25;
        if (e < 0.) { vec2 c = mod(floor(gl_FragCoord.xy / 2.), 2.); if (c.x + c.y > .5) discard; }
      }`)
    .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += (vG < 0. ? vec3(1., .66, .27) * -vG : vColor.rgb * vG) * uNight;")
    .replace("#include <opaque_fragment>", "outgoingLight *= smoothstep(-1.7 * uHole.z - .6, .0, vW.y) * .92 + .08 * step(-.01, vW.y);\n#include <opaque_fragment>");
};
const groundMat = new T.MeshLambertMaterial({vertexColors: true});
groundMat.onBeforeCompile = s => {
  Object.assign(s.uniforms, U);
  s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vQ;").replace("#include <project_vertex>", "#include <project_vertex>\nvQ = (modelMatrix * vec4(transformed, 1.)).xz;");
  s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 uHole; varying vec2 vQ;").replace("#include <clipping_planes_fragment>", "if (distance(vQ, uHole.xy) < uHole.z) discard;");
};

const scene = new T.Scene(), cam = new T.PerspectiveCamera(50, 1, 4, 900);
const sun = new T.DirectionalLight("#fff", 2.5), amb = new T.HemisphereLight("#fff", "#ccc", 1.7);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .06; scene.add(sun, sun.target, amb);

/* the hole: a shaft cut through the layers under the street, and its rim */
const shaft = (() => {
  const layers = [["#8d8a86", .05], ["#4a4745", .06], ["#c79a62", .13], ["#a8683f", .14], ["#7a4a3a", .13], ["#4d3036", .14], ["#2a1c28", .15], ["#120c16", .2]];
  const p = [], c = [], n = 56, a = new T.Color(), at = (i, y) => [Math.sin(i / n * 6.28319), y, Math.cos(i / n * 6.28319)]; let y = 0;
  for (const [hex, h] of layers) { a.set(hex); for (let i = 0; i < n; i++) { const A = at(i, y), B = at(i + 1, y), C = at(i, y - h), D = at(i + 1, y - h), k = .8 + .3 * Math.cos((i / n - .42) * 6.28); p.push(...A, ...C, ...B, ...B, ...C, ...D); for (let q = 0; q < 6; q++) c.push(a.r * k, a.g * k, a.b * k); } y -= h; }
  a.set("#0a0610"); for (let i = 0; i < n; i++) { p.push(0, y, 0, ...at(i, y), ...at(i + 1, y)); for (let q = 0; q < 3; q++) c.push(a.r, a.g, a.b); }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(p, 3)); g.setAttribute("color", new T.Float32BufferAttribute(c, 3));
  const m = new T.Mesh(g, new T.MeshBasicMaterial({vertexColors: true, side: T.DoubleSide})); m.frustumCulled = false; return m;
})();
const rim = new T.Mesh(new T.RingGeometry(.985, 1.07, 64), new T.MeshBasicMaterial({color: "#fff"})); rim.rotation.x = -Math.PI / 2;
scene.add(shaft, rim);

/* dust and confetti */
const PUFFS = 140, puffMesh = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), new T.MeshLambertMaterial(), PUFFS), puffs = Array.from({length: PUFFS}, () => ({l: 0})); let puffI = 0;
puffMesh.frustumCulled = false; puffMesh.instanceMatrix.setUsage(T.DynamicDrawUsage); scene.add(puffMesh);
for (let i = 0; i < PUFFS; i++) puffMesh.setColorAt(i, new T.Color("#fff"));
const tmpC = new T.Color();
function puff(x, y, z, vx, vy, vz, s, l, color, g = 0) { const i = puffI = (puffI + 1) % PUFFS; Object.assign(puffs[i], {x, y, z, vx, vy, vz, s, l, L: l, g}); puffMesh.setColorAt(i, tmpC.set(color)); puffMesh.instanceColor.needsUpdate = true; }

/* ---------- sound: all made here, no files ---------- */
let AC, out, noiseBuf;
function wakeAudio() {
  if (AC) { if (AC.state !== "running") AC.resume().catch(() => {}); return; }
  const X = window.AudioContext || window.webkitAudioContext; if (!X) return;
  AC = new X(); out = AC.createGain(); out.gain.value = save.mute ? 0 : .5; const comp = AC.createDynamicsCompressor(); out.connect(comp).connect(AC.destination);
  noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
function tone(f0, f1, len, vol, type = "sine", at = 0) {
  if (!AC || save.mute) return; const t = AC.currentTime + at, o = AC.createOscillator(), g = AC.createGain(); o.type = type;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + .02);
}
function rumble(len, vol, f = 260) { if (!AC || save.mute) return; const t = AC.currentTime, s = AC.createBufferSource(), q = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = noiseBuf; s.loop = true; q.type = "lowpass"; q.frequency.setValueAtTime(f, t); q.frequency.exponentialRampToValueAtTime(50, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(q).connect(g).connect(out); s.start(t); s.stop(t + len); }
const SCALE = [0, 2, 4, 7, 9]; let popAt = 0;
const sfx = {
  pop(need, combo) { const now = performance.now(); if (now - popAt < 28) return; popAt = now; const st = Math.min(combo, 24), f = (need < 1 ? 420 : need < 2.6 ? 270 : 170) * 2 ** ((SCALE[st % 5] + 12 * Math.floor(st / 5) * .5) / 12); tone(f * 1.7, f * .8, .1, .32); if (need > 1.9) rumble(.25 + need * .09, Math.min(.9, .14 * need)); },
  big() { rumble(1.6, 1, 420); tone(130, 30, 1.2, .6); [0, 4, 7, 12].forEach((s, i) => tone(392 * 2 ** (s / 12), 392 * 2 ** (s / 12), .5, .2, "triangle", .35 + i * .09)); },
  step() { [0, 4, 7].forEach((s, i) => tone(523 * 2 ** (s / 12), 523 * 2 ** (s / 12), .16, .2, "triangle", i * .07)); },
  tick(last) { tone(last ? 1250 : 900, last ? 1200 : 860, .06, .25, "square"); },
  end() { tone(500, 60, .7, .4, "triangle"); }, buy() { tone(660, 990, .1, .3, "triangle"); tone(990, 1320, .14, .3, "triangle", .08); }, no() { tone(180, 140, .12, .25, "square"); },
  coins() { for (let i = 0; i < 6; i++) tone(1000 + i * 130, 1100 + i * 130, .08, .16, "triangle", i * .06); }, clock() { [0, 5, 9].forEach((s, i) => tone(784 * 2 ** (s / 12), 784 * 2 ** (s / 12), .18, .25, "sine", i * .06)); },
};

/* ---------- a run ---------- */
const GROW = {sol: .04, retiro: .021, granvia: .0195, castellana: .019}; // how much a barrio feeds you
let G = null, meshes = [], ground = null, skirt = null;
const mat = new T.Matrix4(), q1 = new T.Quaternion(), q2 = new T.Quaternion(), vP = new T.Vector3(), vS = new T.Vector3(), UP = new T.Vector3(0, 1, 0), ax = new T.Vector3();

function place(o) {
  q1.setFromAxisAngle(UP, o.ry);
  if (o.tilt) { q2.setFromAxisAngle(ax.set(o.ax, 0, o.az), o.tilt); q1.premultiply(q2); }
  const m = meshes[o.t.i]; m.setMatrixAt(o.i, mat.compose(vP.set(o.x, o.y, o.z), q1, vS.set(o.s, o.s, o.s))); m.instanceMatrix.needsUpdate = true;
}
function setup(ci, attract) {
  for (const m of meshes) if (m) { scene.remove(m); m.dispose(); }
  if (ground) { scene.remove(ground, skirt); ground.geometry.dispose(); skirt.geometry.dispose(); }
  const c = CITIES[ci], w = buildCity(c), p = c.pal; meshes = [];
  ground = new T.Mesh(w.ground, groundMat); ground.receiveShadow = true; ground.frustumCulled = false; scene.add(ground);
  const X = w.W + 15, Z = w.D + 15, sk = []; for (const [a, b, d, e] of [[-X, Z, X, Z], [X, Z, X, -Z], [X, -Z, -X, -Z], [-X, -Z, -X, Z]]) sk.push(a, -.06, b, a, -16, b, d, -.06, e, d, -.06, e, a, -16, b, d, -16, e);
  const sg = new T.BufferGeometry(); sg.setAttribute("position", new T.Float32BufferAttribute(sk, 3)); skirt = new T.Mesh(sg, new T.MeshBasicMaterial({color: new T.Color("#9a6a48").multiplyScalar(1 - p.night * .6)})); scene.add(skirt);
  const n = THINGS.map(() => 0); for (const o of w.objs) o.i = n[o.t.i]++;
  THINGS.forEach((t, i) => { if (!n[i]) { meshes[i] = null; return; } const m = new T.InstancedMesh(geoOf(t), thingMat, n[i]); m.frustumCulled = false; m.castShadow = t.need > .45; m.receiveShadow = t.need > 1.4; if (t.move) m.instanceMatrix.setUsage(T.DynamicDrawUsage); meshes[i] = m; scene.add(m); });
  let mass = 0;
  for (const o of w.objs) { o.tilt = 0; o.wob = 0; o.ph = Math.random() * 6; meshes[o.t.i].setColorAt(o.i, tmpC.set(o.tint)); place(o); if (o.t.id !== "reloj") mass += o.t.need ** 2; }
  scene.background = new T.Color(p.sky); sun.color.set(p.sun); sun.intensity = p.sunI; amb.color.set(p.amb); amb.groundColor.set(p.amb2); amb.intensity = p.ambI; U.uNight.value = p.night;
  const r = attract ? 3.4 : startR(lvl("size")), time = 60 + lvl("time") * 2;
  G = {c, ci, attract, objs: w.objs, live: w.objs, fall: [], W: w.W, D: w.D, mass, ate: 0, x: w.start[0], z: w.start[1], vx: 0, vz: 0, R: r, R0: r, m: 0, rt: r, left: time, t: 0, on: attract, over: false, n: 0, count: {}, coins: 0, combo: 0, comboT: 0, best: 0, next: 50, frenzy: 0, slow: 0, shake: 0, big: null, photoIn: 0, photo: null, view: 0, stepI: STEPS.findIndex(s => s[0] > r), cm: 1 + lvl("coin") * .1, gm: 1 + lvl("grow") * .06, sp: 1 + lvl("speed") * .04, mag: attract ? .5 : .15 + lvl("mag") * .2, goal: w.objs.find(o => o.t.id === c.goal), said: 0, close: 0, tick: 11};
  if (G.stepI < 0) G.stepI = STEPS.length;
  view(0); return G;
}

const input = {x: 0, z: 0};
const SAY = {
  taxi: ["¡Que está libre!", "¿Le pongo el taxímetro?"], bus: ["Próxima parada: abajo", "¡Pique el billete!"], coche: ["¡Mi coche!", "¡Estaba en doble fila!", "¡Cinco minutos solo!"], vecino: ["¡Ostras!", "¡Otra zanja!", "¡Aaaah!", "Será por las obras", "¿Esto es el metro?"],
  terraza: ["¡La cuenta!", "¡Mis bravas!"], moto: ["¡Mi moto!"], edificio: ["Bajo interior, 1.200 €", "¡Con ascensor y todo!", "Obra menor"], puesto: ["¡Una de churros!"], paloma: ["¡Cucurrucú!"], obra: ["Plazo: 2 semanas", "Disculpen las molestias"], arbol: ["¡Tronco va!"], barca: ["¡Hombre al agujero!"], farola: ["¿Quién apagó la luz?"], banco: ["Banco intervenido"],
};

function eat(o) {
  const t = o.t, dx = G.x - o.x, dz = G.z - o.z, d = Math.hypot(dx, dz) || 1;
  o.st = 1; o.vy = 0; o.vx = 0; o.vz = 0; o.ax = dz / d; o.az = -dx / d; if (Math.abs(o.tilt) < .15) o.tilt = 0; o.w = .4; o.age = 0; G.fall.push(o);
  if (t.id === "reloj") { G.left += 5; G.tick = 11; if (!G.attract) { float(o, "+5 s", "clock"); sfx.clock(); } return; }
  G.n++; G.count[t.id] = (G.count[t.id] || 0) + 1; G.ate += t.need ** 2; G.m += t.need ** 2 * GROW[G.c.id] * G.gm;
  G.combo++; G.comboT = 1.1; G.best = Math.max(G.best, G.combo);
  const mult = multi(), c = t.coins * mult * G.cm * (G.frenzy > 0 ? 1.5 : 1); G.coins += c;
  if (t.need > 1.8) for (let i = 0, k = Math.min(12, 3 + t.need * 1.3); i < k; i++) { const a = Math.random() * 6.28, r = G.R * (.9 + Math.random() * .25); puff(G.x + Math.sin(a) * r, .3, G.z + Math.cos(a) * r, Math.sin(a) * 2.5, 1.5 + Math.random() * 2, Math.cos(a) * 2.5, .25 + t.need * .11, .7 + Math.random() * .4, G.c.pal.walk); }
  if (t.need > 3) G.shake = Math.min(1.2, G.shake + t.need * .07);
  if (G.attract) return;
  sfx.pop(t.need, G.combo);
  if (t.coins >= 6 && t.need > G.R * .3) float(o, "+" + num(c), t.coins > 90 ? "huge" : "");
  if (G.t - G.said > 2.4 && SAY[t.k] && Math.random() < (t.need > 1.8 ? .3 : .1)) { G.said = G.t; float(o, pick(SAY[t.k]), "say"); }
  const rank = t.need + (t.star || 0) * 20; if (!G.big || rank > G.big.rank) { G.big = {rank, t}; if (t.need >= .8) G.photoIn = t.need > 3 ? .3 : .14; }
  if (G.combo >= G.next) { G.next += 100 + (G.fz = (G.fz || 0) + 1) * 50; G.frenzy = 6; banner("¡Frenesí!", "Más rápido y con más imán", "hot"); sfx.step(); }
  if (t.star === 2) { G.slow = 1.5; G.shake = 1.4; sfx.big(); const goal = t.id === G.c.goal; if (goal) G.goalDone = true; banner(cap(t.one), goal ? "Objetivo cumplido. Ahora vive en Madrid de Abajo" : "Una pieza menos en el mapa", "hot"); for (let i = 0; i < 46; i++) { const a = Math.random() * 6.28, v = 4 + Math.random() * 9; puff(G.x, 1, G.z, Math.sin(a) * v, 12 + Math.random() * 14, Math.cos(a) * v, .22 + G.R * .045, 1.8, pick(["#f6b91f", "#e4432c", "#fbfaf3", "#2f6fc0"]), 22); } }
  else if (t.star) banner(cap(t.one), "Pieza única para Madrid de Abajo");
}
const cap = s => s[0].toUpperCase() + s.slice(1), multi = () => 1 + Math.min(1, Math.floor(G.combo / 20) * .2);

function step(dt) {
  if (!G) return;
  if (G.slow > 0) { G.slow -= dt; dt *= .35; }
  G.t += dt;
  if (G.attract) bot(dt, true); 
  if (G.on && !G.over && !G.attract && G.slow <= 0) { G.left -= dt; if (G.left <= 0) { G.left = 0; G.over = true; G.close = 0; hooks.over(); } }
  if (G.over) G.close += dt;
  if (G.frenzy > 0) G.frenzy -= dt;
  if (G.comboT > 0 && G.slow <= 0) { G.comboT -= dt; if (G.comboT <= 0) { G.combo = 0; G.next = 50; } }
  // move and grow
  const sp = (8.5 + 1.3 * G.R) * G.sp * (G.frenzy > 0 ? 1.3 : 1) * (G.attract ? .45 : 1), k = 1 - Math.exp(-(G.attract ? 11 : input.x || input.z ? 24 : 34) * dt), go = G.over ? 0 : 1;
  G.vx += (input.x * sp * go - G.vx) * k; G.vz += (input.z * sp * go - G.vz) * k;
  const lx = G.W + 3 - G.R * .55, lz = G.D + 3 - G.R * .55; G.x = clamp(G.x + G.vx * dt, -lx, lx); G.z = clamp(G.z + G.vz * dt, -lz, lz);
  G.rt = Math.sqrt(G.R0 ** 2 + G.m); if (G.attract) G.rt = Math.min(G.rt, 6.6);
  G.R += (G.rt - G.R) * (1 - Math.exp(-5 * dt));
  if (!G.attract && G.stepI < STEPS.length && G.rt >= STEPS[G.stepI][0]) { while (G.stepI < STEPS.length && G.rt >= STEPS[G.stepI][0]) G.stepI++; if (!G.over) { banner("Nuevo en el menú", STEPS[G.stepI - 1][1], "", 1); sfx.step(); G.pulse = 1; } }
  if (!G.attract && !G.told && !G.goal.st && G.rt >= G.goal.t.need) { G.told = 1; banner("¡Ya cabe!", cap(G.goal.t.one) + ". Sigue la flecha", "hot"); }

  const mag = G.mag * (G.frenzy > 0 ? 2.2 : 1) + G.R * .04, R = G.R; let gone = 0;
  for (const o of G.objs) {
    if (o.st) { gone++; continue; }
    const t = o.t, mv = t.move; let dirty = false;
    let dx = G.x - o.x, dz = G.z - o.z, d2 = dx * dx + dz * dz;
    if (mv && G.on) {
      if (o.drive) { const v = o.drive.v * o.drive.dir * dt, a = o.drive.axis ? "z" : "x"; o[a] += v; if (Math.abs(o[a]) > o.drive.lim) o[a] = -o.drive.lim * Math.sign(o[a]); dirty = true; }
      else if (mv === "walk") {
        const near = d2 < (R + 3.5) ** 2 && !G.over; let v = 1.1;
        if (near) { o.ry = Math.atan2(-dx, -dz) + Math.sin(G.t * 7 + o.ph) * .35; v = 3.4; o.run = 1.2; }
        else if (o.run > 0) { o.run -= dt; v = 3; }
        else if (Math.abs(o.x - o.home[0]) > o.home[2] || Math.abs(o.z - o.home[1]) > o.home[2]) o.ry = Math.atan2(o.home[0] - o.x, o.home[1] - o.z);
        else if (Math.random() < dt * .4) o.ry += Math.random() * 2 - 1;
        o.x = clamp(o.x + Math.sin(o.ry) * v * dt, -G.W, G.W); o.z = clamp(o.z + Math.cos(o.ry) * v * dt, -G.D, G.D); o.y = Math.abs(Math.sin(G.t * v * 3.4 + o.ph)) * .05 * v; dirty = true;
      } else if (mv === "spin") { o.ry += dt * 2.6; o.y = .25 + Math.sin(G.t * 3 + o.ph) * .15; dirty = true; }
    }
    const reach = R + mag + t.need + 1;
    if (d2 < reach * reach && !G.over) {
      const d = Math.sqrt(d2);
      if (t.need <= R) {
        if (d < R - t.need * .32) { eat(o); continue; }
        if (d < R + mag + Math.min(t.need, 1) * .3 && t.need < 3.6) { const v = (2.5 + G.mag * 3.4 + R * .5) * dt / d; o.x += dx * v; o.z += dz * v; if (d < R + .1) { o.ax = dz / d; o.az = -dx / d; o.tilt = Math.min(.5, (o.tilt || 0) + dt * 3); } dirty = true; }
      } else if (d < R + t.need * .4) o.wob = Math.min(1, o.wob + dt * 5);
    }
    if (o.wob > 0) { o.wob = Math.max(0, o.wob - dt * 2); o.ax = .7; o.az = .7; o.tilt = Math.sin(G.t * 34 + o.ph) * o.wob * .05 / Math.max(1, t.need * .3); if (o.wob === 0) o.tilt = 0; dirty = true; }
    if (dirty) place(o);
  }
  if (gone > 300 && gone > G.objs.length / 2) G.objs = G.objs.filter(o => !o.st);

  // things on their way down
  for (let i = G.fall.length - 1; i >= 0; i--) {
    const o = G.fall[i], t = o.t, big = t.need > 3; o.age += dt;
    const g = (20 + t.h * 2.6) * (big ? Math.min(1, .08 + o.age * 1.5) : 1); o.vy -= g * dt; o.y += o.vy * dt;
    const lim = Math.max(0, R - Math.min(t.need, R) * .72), dx = G.x - o.x, dz = G.z - o.z, d = Math.hypot(dx, dz);
    const pull = 1 - Math.exp(-(big ? 2.6 : 5) * dt); o.x += dx * pull; o.z += dz * pull;
    if (o.y < -.2 && d > lim && d > 0) { const e = (d - lim) / d * Math.min(1, dt * 16); o.x += dx * e; o.z += dz * e; }
    o.w += (t.h > R * 1.2 ? (big ? .9 : 3.5) : 5) * dt; o.tilt = Math.min(o.tilt + o.w * dt, big ? .62 : 2.6);
    if (o.y < -Math.max(t.h + 1, 2.1 * R)) { o.st = 2; o.s = 0; G.fall.splice(i, 1); }
    place(o);
  }
  if (!G.attract && G.on && !G.over && gone >= G.objs.length && G.objs.length < 60 && G.ate > G.mass * .995) { G.clean = Math.floor(G.left); G.coins += G.clean * 60; G.over = true; hooks.over(); }
}

/* plays by itself: on the start screen, and to balance the game */
function bot(dt, lazy) {
  G.bt = (G.bt || 0) - dt;
  if (!G.tg || G.tg.st || G.bt < 0) { let b = -1; G.bt = .5; for (const o of G.objs) { if (o.st || o.t.need > G.R * .97) continue; const d = Math.hypot(o.x - G.x, o.z - G.z); const v = (o.t.need ** 1.6 + (o.t.id === G.c.goal ? 60 : 0)) / (d + 2 + G.R * .3) ** 1.25; if (v > b) { b = v; G.tg = o; } } }
  if (!G.tg) return; const dx = G.tg.x - G.x, dz = G.tg.z - G.z, d = Math.hypot(dx, dz) || 1, m = Math.min(1, d / 1.2); input.x = dx / d * m; input.z = dz / d * m;
  if (lazy && G.ate > G.mass * .45) { const c = G.ci; setup(c, true); }
}

/* ---------- picture ---------- */
let W = 1, H = 1, dpr = Math.min(devicePixelRatio || 1, 2), quality = 0;
function resize() { W = innerWidth; H = innerHeight; renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); if (G) view(0); }
addEventListener("resize", resize);
const camAt = new T.Vector3(); let camD = 40;
function view(dt) {
  const half = G.attract ? 24 : 5.2 + G.R * 2.55, th = Math.tan(cam.fov * Math.PI / 360), want = Math.max(half / (th * Math.min(cam.aspect, 1)), half * 1.15 / th) * (cam.aspect > 1 ? .8 : 1) ;
  const k = dt ? 1 - Math.exp(-3 * dt) : 1, f = dt ? 1 - Math.exp(-16 * dt) : 1; camD += (want - camD) * k;
  const lift = G.attract && cam.aspect < 1 ? camD * .3 : camD * .03;
  camAt.x += (G.x - camAt.x) * f; camAt.z += (G.z - camAt.z) * f;
  const sh = calm ? 0 : G.shake, t = G.t * 60, sx = Math.sin(t * .9) * sh * G.R * .07, sy = Math.cos(t * 1.3) * sh * G.R * .07; G.shake = Math.max(0, G.shake - dt * 2.6);
  const a = 1.02; // how steeply we look down (UPDOWN depends on it)
  cam.position.set(camAt.x + sx, camD * Math.sin(a), camAt.z + camD * Math.cos(a) + lift + sy); cam.lookAt(camAt.x + sx, 0, camAt.z + lift + sy);
  // sunlight follows, in steps, so shadows don't shimmer
  const S = 2 ** (Math.ceil(Math.log2(camD * .72) * 2) / 2), px = S * 2 / 2048 * 8, d = G.c.pal.dir, L = 140, c = sun.shadow.camera, tz = camAt.z - camD * .06;
  sun.target.position.set(Math.round(camAt.x / px) * px, 0, Math.round(tz / px) * px); sun.position.set(sun.target.position.x + d[0] * L, d[1] * L, sun.target.position.z + d[2] * L);
  if (c.right !== S) { c.left = c.bottom = -S; c.right = c.top = S; c.near = 1; c.far = 420; c.updateProjectionMatrix(); }
}
function draw(dt) {
  if (!G) return; view(dt);
  let r = G.R * (1 + (G.pulse > 0 ? Math.sin(G.pulse * 9) * .06 * G.pulse : 0)); if (G.pulse > 0) G.pulse = Math.max(0, G.pulse - dt * 2);
  if (G.over) r *= Math.max(.001, 1 - (G.close / .7) ** 3);
  U.uHole.value.set(G.x, G.z, r); U.uFade.value = 1;
  shaft.position.set(G.x, 0, G.z); shaft.scale.set(r * 1.004, r * 2.3, r * 1.004); rim.position.set(G.x, .09, G.z); rim.scale.set(r, r, 1);
  rim.material.color.set(G.frenzy > 0 && Math.sin(G.t * 22) > 0 ? "#ffd23f" : G.c.pal.night > .8 ? "#ffd9a0" : "#fff8e6");
  let any = false; for (let i = 0; i < PUFFS; i++) { const p = puffs[i]; if (p.l <= 0 && !p.on) continue; p.l -= dt; p.on = p.l > 0; any = true; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const s = p.on ? p.s * Math.sin(Math.PI * Math.min(1, p.l / p.L * .9 + .05)) : 0; q1.setFromAxisAngle(UP, p.l * 5); puffMesh.setMatrixAt(i, mat.compose(vP.set(p.x, p.y, p.z), q1, vS.set(s, s, s))); }
  if (any) puffMesh.instanceMatrix.needsUpdate = true;
  if (G.photoIn > 0) { G.photoIn -= dt; if (G.photoIn <= 0) photo(); }
  renderer.render(scene, cam);
}
function photo() { // the newspaper's front-page picture: one extra frame with nothing see-through
  U.uFade.value = 0; renderer.render(scene, cam); U.uFade.value = 1;
  const c = G.photo ||= document.createElement("canvas"); c.width = 720; c.height = 440; const p = new T.Vector3(G.x, 0, G.z).project(cam), k = renderer.domElement.width / W, w = Math.min(W, H) * .94 * k, h = w * 440 / 720;
  const x = (p.x + 1) / 2 * W * k - w / 2, y = (1 - p.y) / 2 * H * k - h * .62; try { c.getContext("2d").drawImage(renderer.domElement, clamp(x, 0, W * k - w), clamp(y, 0, H * k - h), w, h, 0, 0, 720, 440); } catch {}
}
for (const m of [puffMesh]) for (let i = 0; i < PUFFS; i++) m.setMatrixAt(i, mat.makeScale(0, 0, 0));

/* ---------- words over the picture ---------- */
const floats = Array.from({length: 16}, () => { const e = document.createElement("b"); $("#floats").append(e); return e; }); let fi = 0;
function float(o, text, cls = "") { const p = vP.set(o.x, Math.min(o.t.h, 6), o.z).project(cam), e = floats[fi = (fi + 1) % floats.length]; e.className = ""; void e.offsetWidth; e.textContent = text; e.style.left = clamp((p.x + 1) / 2 * W, 50, W - 50) + "px"; e.style.top = clamp((1 - p.y) / 2 * H, 130, H - 60) + "px"; e.className = "go " + cls; }
let bT, bUntil = 0;
function banner(a, b, cls = "", soft = 0) { const now = performance.now(); if (soft && now < bUntil) return; bUntil = now + (soft ? 900 : 1900); const e = $("#banner"); e.className = ""; void e.offsetWidth; e.innerHTML = "<b></b><span></span>"; e.firstChild.textContent = a; e.lastChild.textContent = b; e.className = "on " + cls; clearTimeout(bT); bT = setTimeout(() => e.className = "", soft ? 1500 : 2300); }
const last = {}; const put = (id, v) => { if (last[id] !== v) { last[id] = v; $("#" + id).textContent = v; } };
function hud() {
  if (!G || G.attract) return;
  const s = Math.ceil(G.left); put("time", s); put("coins", num(G.coins)); put("pct", Math.floor(G.ate / G.mass * 100) + " %");
  const low = s <= 10 && G.on; if (last.low !== low) { last.low = low; $("#time").classList.toggle("low", low); }
  if (G.on && !G.over && s <= 10 && s < G.tick) { G.tick = s; sfx.tick(s <= 3); }
  const i = G.stepI, a = i ? STEPS[i - 1][0] : 0, b = STEPS[i]?.[0]; const base = Math.max(a, i && G.R0 > a ? G.R0 : a);
  put("next", b ? STEPS[i][1] : "Ya cabe todo"); $("#bar").style.transform = `scaleX(${b ? clamp((G.R - base) / (b - base), .02, 1) : 1})`;
  const c = G.combo >= 6; $("#combo").classList.toggle("on", c); if (c) { put("cn", G.combo); put("cx", "×" + String(multi() * (G.frenzy > 0 ? 1.5 : 1)).replace(".", ",").slice(0, 4)); $("#cb").style.transform = `scaleX(${clamp(G.comboT / 1.1, 0, 1)})`; }
  // arrow to the monument once it fits
  const g = G.goal, A = $("#arrow"); let show = false;
  if (!g.st && G.rt >= g.t.need * .92 && !G.over) { const p = vP.set(g.x, 3, g.z).project(cam), x = p.x, y = -p.y; if (Math.abs(x) > .86 || Math.abs(y) > .8) { show = true; const dx = (g.x - G.x), dy = (g.z - G.z) * .85, an = Math.atan2(dy, dx), rx = W / 2 - 44, ry = H / 2 - 130, k = Math.min(rx / Math.abs(Math.cos(an) || .001), ry / Math.abs(Math.sin(an) || .001)); A.style.transform = `translate(${W / 2 + Math.cos(an) * k}px,${H / 2 + Math.sin(an) * k}px) rotate(${an}rad)`; } }
  A.classList.toggle("on", show);
}

/* ---------- thumb control: the centre stays where you first touch, however far the finger drifts ---------- */
let anchor = null; const stick = $("#stick"), REACH = 46, DEAD = 5;
const UPDOWN = 1 / Math.sin(1.02); // the camera looks down at an angle, which shortens up and down: this evens it out, so the hole goes exactly where the finger points
function aim(x, y) {
  const dx = x - anchor.x, dy = y - anchor.y, d = Math.hypot(dx, dy), m = d < DEAD ? 0 : Math.min(1, (d - DEAD) / (REACH - DEAD)) ** .8, ux = d ? dx / d : 0, uy = d ? dy / d : 0, show = Math.min(d, REACH);
  input.x = ux * m; input.z = uy * m * UPDOWN; if (m) begin();
  stick.style.transform = `translate(${anchor.x}px,${anchor.y}px)`; stick.firstElementChild.style.transform = `translate(${ux * show}px,${uy * show}px)`;
}
canvas.addEventListener("pointerdown", e => { wakeAudio(); if (mode !== "play" || paused || anchor) return; anchor = {x: e.clientX, y: e.clientY, id: e.pointerId}; try { canvas.setPointerCapture(e.pointerId); } catch {} stick.classList.add("on"); aim(e.clientX, e.clientY); });
canvas.addEventListener("pointermove", e => { if (mode === "below") return; if (anchor && anchor.id === e.pointerId) aim(e.clientX, e.clientY); });
const lift = e => { if (anchor && (!e || anchor.id === e.pointerId)) { anchor = null; input.x = input.z = 0; stick.classList.remove("on"); } };
canvas.addEventListener("pointerup", lift); canvas.addEventListener("pointercancel", lift);
document.addEventListener("touchmove", e => { if (!e.target.closest(".scroll")) e.preventDefault(); }, {passive: false});
document.addEventListener("gesturestart", e => e.preventDefault()); document.addEventListener("dblclick", e => e.preventDefault());
const keys = {}; const KEYS = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1]};
function keyAim() { let x = 0, z = 0; for (const k in keys) if (keys[k]) { x += KEYS[k][0]; z += KEYS[k][1]; } const l = Math.hypot(x, z) || 1; input.x = x / l; input.z = z / l * UPDOWN; if (x || z) begin(); }
addEventListener("keydown", e => { if (e.key === "Escape" && mode === "play") return pause(!paused); if (mode !== "play" || !KEYS[e.key]) return; e.preventDefault(); keys[e.key] = 1; wakeAudio(); keyAim(); });
addEventListener("keyup", e => { if (KEYS[e.key]) { keys[e.key] = 0; if (mode === "play") keyAim(); } });
function begin() { if (!G.on && !G.attract) { G.on = true; $("#teach").classList.remove("on"); } }

/* ---------- screens ---------- */
let mode = "home", paused = false;
function show(m) { mode = m; document.body.dataset.mode = m; for (const s of $$(".screen")) s.classList.toggle("on", s.id === m); lift(); for (const k in keys) keys[k] = 0; input.x = input.z = 0; }
function pause(p) { if (mode !== "play" || G.over) return; paused = p; $("#paused").classList.toggle("on", p); lift(); }
const upsHTML = () => UPS.map(u => { const l = lvl(u.id), full = l >= u.max, c = cost(u); return `<button data-up="${u.id}" class="${full ? "full" : save.coins >= c ? "can" : ""}" aria-label="${u.name}: ${u.what}. ${full ? "Al máximo" : "Cuesta " + c + " monedas"}"><b>${u.name}</b><small>${u.what}</small><i>${u.show(l)}${full ? "" : ` <em>› ${u.show(l + 1)}</em>`}</i><span>${full ? "Máximo" : `<u></u>${num(c)}`}</span></button>`; }).join("");
function wallet() { for (const e of $$("[data-wallet]")) e.textContent = num(save.coins); for (const e of $$(".ups")) e.innerHTML = upsHTML(); const r = rent(); for (const e of $$("[data-rent]")) e.textContent = num(r.now); $("#belowbtn").classList.toggle("ready", r.now >= 20); }

function home() {
  if (!isOpen(save.city)) save.city = 0;
  setup(save.city, true); show("home"); paused = false; $("#paused").classList.remove("on");
  $("#cities").innerHTML = CITIES.map((c, i) => { const b = save.best[c.id] || {}, open = isOpen(i), p = Math.floor((b.pct || 0) * 100); return `<button data-city="${i}" class="${open ? "" : "locked"}" aria-pressed="${i === save.city}"><b>${c.name}</b><small>${open ? c.line : "Se abre al cumplir el objetivo de " + CITIES[i - 1].name}</small><span class="meter"><i style="width:${p}%"></i></span><em>${open ? `${b.goal ? "✓ " : ""}${b.goal ? cap(BY[c.goal].one) : c.goalText}` : "Cerrado"}</em><strong>${open ? p + " %" : ""}</strong></button>`; }).join("");
  $("#cities").children[save.city].scrollIntoView({inline: "center", block: "nearest"}); mission(); wallet();
}
function play() { wakeAudio(); setup(save.city, false); show("play"); paused = false; Object.keys(last).forEach(k => delete last[k]); $("#banner").className = ""; $("#combo").classList.remove("on"); $("#goal").textContent = save.best[G.c.id]?.goal ? "Récord: " + Math.floor(save.best[G.c.id].pct * 100) + " %" : G.c.goalText; $("#teach").classList.add("on"); hud(); }

/* today's errand, the same all day */
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const ERRANDS = [["taxi", 20, "taxis"], ["paloma", 60, "palomas"], ["farola", 50, "farolas y semáforos"], ["bolardo", 160, "bolardos"], ["arbol", 60, "árboles y setos"], ["vecino", 80, "vecinos"], ["moto", 40, "motos"], ["coche", 35, "coches"], ["terraza", 40, "mesas, sillas y sombrillas"], ["papelera", 45, "papeleras"], ["bici", 40, "bicis"], ["banco", 30, "bancos"]];
function errand() { const d = today(); if (save.day?.d !== d) { const e = ERRANDS[Math.floor(rng([...d].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 5))() * ERRANDS.length)]; save.day = {d, k: e[0], n: e[1], name: e[2], got: 0, done: false}; } return save.day; }
const prize = () => Math.max(150, Math.round(save.topRun * .8 / 10) * 10);
function mission() { const e = errand(); $("#errand").innerHTML = e.done ? `<b>Encargo de hoy, hecho.</b> Mañana hay otro.` : `<b>Encargo de hoy:</b> trágate ${e.n} ${e.name} <span>${Math.min(e.got, e.n)}/${e.n} · paga ${num(prize())}</span>`; }

/* the end: a front page about what you did */
function headline() {
  const n = id => G.count[id] || 0, kind = k => THINGS.reduce((a, t) => a + (t.k === k ? n(t.id) : 0), 0), b = G.c.name === "Sol" ? "Sol" : G.c.name, has = id => n(id) > 0, donde = {sol: "la Puerta del Sol", retiro: "el Retiro", granvia: "la Gran Vía", castellana: "la Castellana"}[G.c.id];
  const L = [["bernabeu", "El Bernabéu se hunde, y esta vez no es por el resultado"], ["metropolis", "El Metrópolis baja de categoría: ahora es subterráneo"], ["alcala", "Mírala, mírala: la Puerta de Alcalá ya no está"], ["cristal", "El Palacio de Cristal cae al agujero sin romper un vidrio"], ["capitol", "La Gran Vía se apaga: el Capitol brilla ahora bajo tierra"], ["ventas", "Las Ventas, por fin con sombra en todos los tendidos"], ["torre2", "Las torres de la Castellana pasan a ser sótanos de lujo"], ["torre1", "Las torres de la Castellana pasan a ser sótanos de lujo"], ["torre3", "Las torres de la Castellana pasan a ser sótanos de lujo"], ["kioA", "Las KIO dejan de inclinarse: caen del todo"], ["kioB", "Las KIO dejan de inclinarse: caen del todo"], ["correos", "Este año no hay campanadas: el reloj de Sol está bajo tierra"], ["cibeles", "La Cibeles se muda abajo y se lleva los leones"]].find(x => has(x[0]));
  const e = kind("edificio"), t = n("taxi"), c = n("coche") + n("furgoneta"), v = kind("vecino"), B = n("bus");
  const main = L ? L[1] : e > 5 ? `Un agujero se traga ${e} edificios en ${donde}` : B > 1 ? `${B} autobuses llegan tarde: están en un agujero` : t > 5 ? `${t} taxis desaparecen en ${donde} con el taxímetro en marcha` : c > 5 ? `Por fin hay sitio para aparcar en ${donde}` : has("oso") ? "El Oso se va con el Madroño y no deja nota" : v > 12 ? `${v} vecinos caen en una zanja y dicen que ya estaban acostumbrados` : n("bolardo") > 25 ? `Alguien ha robado ${n("bolardo")} bolardos en ${donde}` : `Aparece un pequeño agujero en ${donde}`;
  const sub = pick(["El Ayuntamiento lo llama «obra menor» y promete taparlo en dos semanas.", "Los vecinos preguntan si, ya que está, le van a poner metro.", "Una inmobiliaria ya lo anuncia como «bajo exterior con mucha profundidad».", "Los expertos piden calma. El agujero pide postre.", "Nadie ha resultado herido: todos viven ahora en Madrid de Abajo, y pagan menos.", "«Yo solo bajé a por el pan», cuenta un testigo desde el fondo."]);
  return [main, sub];
}
const hooks = {over() { sfx.end(); lift(); if (!hooks.quiet) setTimeout(finish, 950); }};
function settle() { // coins, records, the city below, today's errand
  const c = G.c, b = save.best[c.id] ||= {pct: 0, goal: false}, pct = Math.min(1, G.ate / G.mass), news = [], i = G.ci;
  const coins = Math.round(G.coins), rec = pct > b.pct + .004 && save.runs > 0 && b.pct > 0; rent(true);
  if (pct > b.pct) b.pct = pct; if (G.goalDone && !b.goal) { b.goal = true; if (CITIES[i + 1]) { news.push(["Barrio nuevo", CITIES[i + 1].name]); save.next = i + 1; } else news.push(["Has llegado al final", "Ahora, a por el 100 % de cada barrio"]); }
  const first = Object.keys(G.count).filter(k => !save.eaten[k]); for (const k in G.count) save.eaten[k] = (save.eaten[k] || 0) + G.count[k];
  if (first.length) news.push(["Madrid de Abajo", first.length === 1 ? "Llega algo nuevo: " + BY[first[0]].one : `Llegan ${first.length} cosas nuevas`]);
  const e = errand(); if (!e.done) { e.got += THINGS.reduce((a, t) => a + (t.k === e.k ? G.count[t.id] || 0 : 0), 0); if (e.got >= e.n) { e.done = true; const p = prize(); save.coins += p; news.push(["Encargo cumplido", `+${num(p)} monedas`]); } }
  if (G.clean) news.push(["Barrio limpio", `+${num(G.clean * 60)} por ${G.clean} s de sobra`]);
  save.coins += coins; save.topRun = Math.max(save.topRun, coins); save.runs++; store(); return {coins, pct, rec, news};
}
function finish() {
  const s = settle(), [h, sub] = headline(); show("end");
  $("#front h1").textContent = h; $("#front .sub").textContent = sub; $("#front time").textContent = new Date().toLocaleDateString("es-ES", {day: "numeric", month: "short", year: "numeric"});
  const box = $("#front .photo"); box.innerHTML = ""; if (!G.photo) photo(); box.append(G.photo); box.dataset.cap = G.big ? cap(G.big.t.one) + ", en el momento de caer." : "El lugar de los hechos.";
  $("#stats").innerHTML = [[num(s.coins), "monedas"], [Math.floor(s.pct * 100) + " %", s.rec ? "del barrio, récord" : "del barrio"], [num(G.n), "cosas"], [G.best, "mejor racha"]].map(([a, b]) => `<div><b>${a}</b><small>${b}</small></div>`).join("");
  $("#news").innerHTML = s.news.map(([a, b]) => `<p><b>${a}</b> ${b}</p>`).join(""); const nx = save.next; $("#again").textContent = nx ? "Ir a " + CITIES[nx].name : "Otra vez"; wallet(); sfx.coins(); $("#front").classList.remove("in"); void $("#front").offsetWidth; $("#front").classList.add("in"); $("#end .scroll").scrollTop = 0;
}

/* ---------- Madrid de Abajo: everything you've swallowed, and the rent it pays ---------- */
const rate = () => Object.entries(save.eaten).reduce((a, [k, n]) => a + (BY[k]?.coins || 0) * Math.sqrt(n) * .45, 0); // an hour
function rent(collect) { const h = Math.min(8, Math.max(0, (Date.now() - save.rentAt) / 36e5)), now = Math.floor(rate() * h); if (collect === true) { save.coins += now; save.rentAt = Date.now(); } return {now, rate: rate(), full: h >= 8}; }
let low = null, spin = 0, spinV = .1, thumbs = {};
function below() {
  const s2 = new T.Scene(); s2.background = new T.Color("#0f2a33"); const L = new T.DirectionalLight("#ffe2b0", 2.3), A = new T.HemisphereLight("#5f9aa8", "#3a2418", 2); s2.add(L, L.target, A);
  L.position.set(20, 90, 30); L.castShadow = true; L.shadow.mapSize.set(2048, 2048); L.shadow.bias = -.0008; L.shadow.normalBias = .08;
  const items = []; for (const [k, n] of Object.entries(save.eaten)) { const t = BY[k]; if (!t || !n) continue; const c = t.star === 2 || t.star ? 1 : Math.min(t.need > 4 ? 9 : 14, Math.ceil(Math.log2(n + 1) * (t.need > 4 ? 1.1 : 1.6))); for (let i = 0; i < c; i++) items.push(t); }
  const R = rng(99); items.sort((a, b) => (b.need > 4 ? b.need : 0) - (a.need > 4 ? a.need : 0) || R() - .5);
  const used = [], put = []; let far = 7; for (const t of items) { const r = (t.need > 4 ? (t.star ? t.need * 1.12 : t.need * .98) : t.need * 1.02) + .15; for (let i = 0; i < 6000; i++) { const a = i * 2.39996, d = .52 * Math.sqrt(i) * (t.need > 4 ? 1.7 : 1), x = Math.sin(a) * d, z = Math.cos(a) * d; if (used.every(u => (u[0] - x) ** 2 + (u[1] - z) ** 2 > (u[2] + r) ** 2)) { used.push([x, z, r]); put.push([t, x, z, a]); far = Math.max(far, d + r); break; } } }
  const by = new Map(); for (const p of put) (by.get(p[0]) || by.set(p[0], []).get(p[0])).push(p);
  for (const [t, ps] of by) { const m = new T.InstancedMesh(geoOf(t), thingMat, ps.length); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; ps.forEach(([, x, z, a], i) => { q1.setFromAxisAngle(UP, t.need > 4 ? Math.round(a / 1.5708) * 1.5708 : a); m.setMatrixAt(i, mat.compose(vP.set(x, 0, z), q1, vS.set(1, 1, 1))); m.setColorAt(i, tmpC.set(t.tints ? t.tints[i % t.tints.length] : "#fff")); }); s2.add(m); }
  const disc = (r0, r1, y, h, c) => { const m = new T.Mesh(new T.CylinderGeometry(r0, r1, h, 48), new T.MeshLambertMaterial({color: c})); m.position.y = y; m.receiveShadow = true; s2.add(m); };
  disc(far + 3, far + 2, -.6, 1.2, "#b98a5c"); disc(far + 2.4, far - 1, -3.2, 4, "#8c5c44"); disc(far - 1, far * .4, -9, 8, "#5d3b3a");
  const ray = new T.Mesh(new T.CylinderGeometry(4 + far * .12, far * .8, 70, 40, 1, true), new T.MeshBasicMaterial({color: "#ffe9b8", transparent: true, opacity: .07, side: T.DoubleSide, depthWrite: false})); ray.position.y = 35; s2.add(ray);
  const c = L.shadow.camera, S = far + 5; c.left = c.bottom = -S; c.right = c.top = S; c.near = 5; c.far = 200; c.updateProjectionMatrix();
  low = {s2, far, L}; spin = .5; show("below");
  const n = THINGS.filter(t => !t.hide), got = n.filter(t => save.eaten[t.id]).length, v = THINGS.reduce((a, t) => a + (t.k === "vecino" ? save.eaten[t.id] || 0 : 0), 0);
  $("#people").textContent = v ? `${num(v)} ${v === 1 ? "vecino" : "vecinos"} · ${got} de ${n.length} piezas` : "Todavía no vive nadie. Trágate algo y vuelve."; drawRent();
  $("#shelf").innerHTML = [...n].sort((a, b) => !!save.eaten[b.id] - !!save.eaten[a.id] || b.need - a.need).map(t => `<figure class="${save.eaten[t.id] ? "" : "no"}"><img alt="" data-th="${t.id}"><figcaption>${save.eaten[t.id] ? cap(t.one.replace(/^(un|una|el|la|los|las) /, "")) : "¿?"}<b>${save.eaten[t.id] ? "×" + num(save.eaten[t.id]) : ""}</b></figcaption></figure>`).join("");
  setTimeout(makeThumbs, 60);
}
function drawRent() { const r = rent(); $("#rentline").textContent = r.rate ? `Pagan ${num(r.rate)} monedas a la hora${r.full ? ". La hucha está llena" : ", hasta 8 horas"}` : "Cuando vivan aquí, pagarán renta aunque no juegues"; $("#collect").textContent = r.now ? `Cobrar ${num(r.now)}` : "Nada que cobrar aún"; $("#collect").disabled = !r.now; }
function makeThumbs() {
  if (!thumbs.done) try {
    const cv = document.createElement("canvas"), r = new T.WebGLRenderer({canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true}), s = new T.Scene(), c = new T.PerspectiveCamera(24, 1, .1, 600), l = new T.DirectionalLight("#fff3dc", 2.8), m = new T.MeshLambertMaterial({vertexColors: true}); r.setSize(132, 132, false); l.position.set(3, 6, 5); s.add(l, new T.HemisphereLight("#e8f2f6", "#b99a80", 1.9));
    for (const t of THINGS) { if (t.hide) continue; const g = geoOf(t).clone(); if (t.tints) { const a = g.attributes.color, k = new T.Color(t.tints[0]); for (let i = 0; i < a.count; i++) a.setXYZ(i, a.getX(i) * k.r, a.getY(i) * k.g, a.getZ(i) * k.b); } g.computeBoundingSphere(); const b = g.boundingSphere, o = new T.Mesh(g, m), d = b.radius / Math.sin(.2094) * .98; s.add(o); c.position.set(b.center.x + d * .52, b.center.y + d * .42, b.center.z + d * .745); c.lookAt(b.center); r.render(s, c); thumbs[t.id] = cv.toDataURL(); s.remove(o); g.dispose(); }
    r.dispose(); r.forceContextLoss(); thumbs.done = true;
  } catch (e) { console.warn(e); }
  for (const i of $$("[data-th]")) if (thumbs[i.dataset.th]) i.src = thumbs[i.dataset.th];
}
function drawBelow(dt) {
  if (!twist) { spinV += (.1 - spinV) * Math.min(1, dt); spin += spinV * dt * (calm ? 0 : 1); }
  const th = Math.tan(cam.fov * Math.PI / 360), d = Math.max((low.far + 2) / (th * Math.min(1, cam.aspect)) * .97, 24), a = .62; cam.position.set(Math.sin(spin) * d * Math.cos(a), d * Math.sin(a), Math.cos(spin) * d * Math.cos(a)); cam.lookAt(0, -d * .11, 0);
  U.uFade.value = 0; U.uHole.value.set(0, 0, 50); const n = U.uNight.value; U.uNight.value = .85; renderer.render(low.s2, cam); U.uNight.value = n;
}
let twist = null; canvas.addEventListener("pointerdown", e => { if (mode === "below") twist = {x: e.clientX, s: spin}; }); canvas.addEventListener("pointermove", e => { if (twist) { const s = twist.s - (e.clientX - twist.x) * .008; spinV = clamp((s - spin) * 30, -3, 3); spin = s; } }); for (const k of ["pointerup", "pointercancel"]) canvas.addEventListener(k, () => { twist = null; });

/* ---------- buttons ---------- */
document.addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return; wakeAudio();
  if (b.dataset.up) { const u = UPS.find(x => x.id === b.dataset.up), c = cost(u); if (lvl(u.id) >= u.max) return; if (save.coins < c) { sfx.no(); b.classList.remove("nope"); void b.offsetWidth; b.classList.add("nope"); return; } save.coins -= c; save.up[u.id] = lvl(u.id) + 1; store(); sfx.buy(); wallet(); $$(`[data-up="${u.id}"]`).forEach(x => x.classList.add("got")); return; }
  if (b.dataset.city) { const i = +b.dataset.city; if (!isOpen(i)) { sfx.no(); return; } if (i !== save.city) { save.city = i; store(); home(); } return; }
  const act = {go: play, again() { if (save.next) { save.city = save.next; delete save.next; store(); } play(); }, tohome() { if (save.next) save.city = save.next; delete save.next; store(); home(); }, belowbtn: below, belowback: home, pausebtn: () => pause(true), resume: () => pause(false), quit() { paused = false; $("#paused").classList.remove("on"); G.on ? (G.over = true, hooks.over()) : home(); },
    collect() { const r = rent(true); if (r.now) { store(); sfx.coins(); wallet(); drawRent(); } }, mute() { save.mute = !save.mute; if (out) out.gain.value = save.mute ? 0 : .5; store(); sound(); }}[b.id]; act?.();
});
const sound = () => { $("#mute").setAttribute("aria-pressed", save.mute); $("#mute").setAttribute("aria-label", save.mute ? "Activar el sonido" : "Quitar el sonido"); };
document.addEventListener("visibilitychange", () => { if (document.hidden) { if (mode === "play" && G.on) pause(true); AC?.suspend?.(); } else AC?.resume?.(); });

/* ---------- loop ---------- */
let prev = 0, slowN = 0, frames = 0, manual = false;
function frame(now) {
  requestAnimationFrame(frame); if (manual || document.hidden) { prev = now; return; }
  const raw = (now - prev) / 1000, dt = Math.min(.05, raw || .016); prev = now;
  if (mode === "below") return drawBelow(dt);
  if (!paused && mode !== "end") { step(dt); draw(dt); hud(); }
  // slow phone: fewer pixels first, then no shadows
  if (mode === "play" && raw < .3 && ++frames > 40) { slowN += raw > .026 ? 1 : -1; slowN = Math.max(0, slowN); if (slowN > 70 && quality < 3) { quality++; slowN = 0; frames = 0; if (quality < 3) { dpr = quality === 1 ? Math.min(dpr, 1.5) : 1.1; resize(); } else { sun.castShadow = false; } } }
}
if (window.top !== window) $("#exit").hidden = true; // opened outside El Parte: nowhere to go back to
resize(); home(); sound(); document.body.classList.add("ready"); requestAnimationFrame(frame);

window.Agujero = { // for tools/check.js and balancing
  get G() { return G; }, get save() { return save; }, get info() { return renderer.info.render; }, get mode() { return mode; }, get paused() { return paused; }, step, draw, hud, setup, bot, play, home, below, finish, settle, input, UPS, CITIES, cost, lvl, begin, hooks,
  manual(v) { manual = v; }, reset() { save = fresh(); store(); }, set(s) { Object.assign(save, s); },
};
