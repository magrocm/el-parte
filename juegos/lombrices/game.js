/* Lombrices — drawing, thumb control, sound, shop and screens. The rules and bots are in sim.js.
   Progress lives in localStorage "ep.lombrices" on this phone only.
   three.js and the little model builder are shared with El Agujero. */
import * as T from "../agujero/three.min.js";
import { Build } from "../agujero/things.js";
import { World, LAYERS, SKINS, COLORS, HOLD, rOf } from "./sim.js";

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const num = n => Math.round(n).toLocaleString("es-ES"), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), pick = a => a[Math.floor(Math.random() * a.length)], esc = s => String(s).replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- what is saved ---------- */
const KEY = "ep.lombrices", fresh = () => ({v: 1, coins: 0, up: {}, skins: ["rosa"], skin: "rosa", name: "", best: {}, layer: 0, runs: 0, kills: 0, topRun: 0, mute: false, day: null});
let save = fresh(); try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v === 1) save = Object.assign(fresh(), s); } catch {}
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {} };
const isOpen = i => i === 0 || !!save.best[LAYERS[i - 1].id]?.goal, lvl = id => save.up[id] || 0;
const LIFE = [0, .4, .6, .8];
const UPS = [
  {id: "birth", name: "Nacer largo", what: "empiezas con más cuerpo", max: 12, base: 100, k: 1.5, show: l => 10 + l * 14 + " cm"},
  {id: "gut", name: "Digestión", what: "todo te engorda más", max: 15, base: 160, k: 1.48, show: l => "+" + l * 6 + " %"},
  {id: "mag", name: "Aspirar", what: "comes desde más lejos", max: 10, base: 120, k: 1.55, show: l => "+" + l * 10 + " %"},
  {id: "turbo", name: "Turbo", what: "gasta menos cuerpo", max: 10, base: 120, k: 1.55, show: l => "−" + l * 7 + " %"},
  {id: "turn", name: "Cintura", what: "giras más cerrado", max: 8, base: 150, k: 1.65, show: l => "+" + l * 4 + " %"},
  {id: "life", name: "Otra vida", what: "revives una vez por partida", max: 3, costs: [1500, 6000, 20000], show: l => l ? "con el " + LIFE[l] * 100 + " %" : "no"},
];
const cost = u => u.costs ? u.costs[lvl(u.id)] : Math.round(u.base * u.k ** lvl(u.id) / 10) * 10;

/* ---------- scene ---------- */
const canvas = $("#c"); let renderer;
try { renderer = new T.WebGLRenderer({canvas, antialias: true, powerPreference: "high-performance"}); } catch (e) { document.body.classList.add("nogl"); throw e; }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(45, 1, 4, 700), sun = new T.DirectionalLight("#fff", 2.4), amb = new T.HemisphereLight("#fff", "#888", 1.7);
sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.001; sun.shadow.normalBias = .05; scene.add(sun, sun.target, amb);
const TILT = 1.13, UPDOWN = 1 / Math.sin(TILT); // the camera looks down at an angle; evened out so a worm goes exactly where the finger points

const PALS = [
  {a: "#86c552", b: "#6fb045", out: "#2f6b3a", sun: "#fff3d8", si: 2.4, amb: "#e4f4e0", ag: "#6b8a4a", ai: 1.8, glow: .28, fence: ["#ffffff", "#e23b34"]},
  {a: "#94623f", b: "#7d4f33", out: "#3d2419", sun: "#ffe3b8", si: 2.3, amb: "#e8d2bc", ag: "#5e3d2a", ai: 1.7, glow: .4, fence: ["#ffd23f", "#33271f"]},
  {a: "#b5553a", b: "#99432f", out: "#451a1a", sun: "#ffd2a6", si: 2.2, amb: "#e8b8a8", ag: "#6a2e28", ai: 1.6, glow: .45, fence: ["#fff3df", "#2f6fc0"]},
  {a: "#2f3a62", b: "#262f52", out: "#0e1228", sun: "#b8ccff", si: 1.9, amb: "#8fa0e8", ag: "#2a2450", ai: 1.75, glow: .8, fence: ["#2fd6ff", "#7d4dff"]},
];
const gu = {uA: {value: new T.Color()}, uB: {value: new T.Color()}, uO: {value: new T.Color()}, uR: {value: 90}};
const groundMat = new T.MeshLambertMaterial(); groundMat.onBeforeCompile = s => {
  Object.assign(s.uniforms, gu);
  s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vQ;").replace("#include <project_vertex>", "#include <project_vertex>\nvQ = (modelMatrix * vec4(transformed, 1.)).xz;");
  s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
    uniform vec3 uA, uB, uO; uniform float uR; varying vec2 vQ;
    float h2(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.31); }
    float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }`)
    .replace("#include <color_fragment>", `float n = vn(vQ * .11) * .65 + vn(vQ * .35) * .35, d = length(vQ);
      diffuseColor.rgb = mix(uA, uB, smoothstep(.47, .5, n)); diffuseColor.rgb *= 1. - .1 * smoothstep(.62, .65, vn(vQ * .8 + 40.));
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * .72, smoothstep(uR - 7., uR, d)); diffuseColor.rgb = mix(diffuseColor.rgb, uO, step(uR + .4, d));`);
};
const floor = new T.Mesh(new T.CircleGeometry(330, 48), groundMat); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

const mkInst = (geo, mat, n, shadow) => { const m = new T.InstancedMesh(geo, mat, n); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = !!shadow; m.setColorAt(0, new T.Color("#fff")); m.instanceMatrix.array.fill(0); for (let i = 0; i < n; i++) m.instanceMatrix.array[i * 16 + 15] = 1; m.count = 0; scene.add(m); return m; };
/* the shiny skin of worms and matter */
const jelly = new T.MeshLambertMaterial(); jelly.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace("#include <opaque_fragment>", "vec3 jn = normalize(vNormal); outgoingLight += vec3(.34) * pow(max(dot(jn, normalize(vec3(-.38, .62, .68))), 0.), 22.); outgoingLight *= .8 + .2 * smoothstep(-.1, .75, jn.z);\n#include <opaque_fragment>"); };
const MAXS = 3600, MAXF = 2600, segs = mkInst(new T.IcosahedronGeometry(1, 2), jelly, MAXS, true), foods = mkInst(new T.IcosahedronGeometry(1, 1), jelly, MAXF, false);
const eyes = mkInst(new T.IcosahedronGeometry(1, 2), new T.MeshLambertMaterial({color: "#ffffff", emissive: "#777777"}), 80), pupils = mkInst(new T.IcosahedronGeometry(1, 1), new T.MeshBasicMaterial({color: "#1b1420"}), 80);
const halo = (() => { const n = 14, p = [], c = [], ix = []; p.push(0, 0, 0); c.push(1, 1, 1); const rings = [[.3, .45], [.55, .13], [.78, .03], [1, 0]]; for (const [r, k] of rings) for (let i = 0; i < n; i++) { const a = i / n * 6.28319; p.push(Math.cos(a) * r, 0, -Math.sin(a) * r); c.push(k, k, k); } for (let i = 0; i < n; i++) { const j = (i + 1) % n; ix.push(0, 1 + i, 1 + j); for (let q = 0; q < 3; q++) { const o = 1 + q * n, u = o + n; ix.push(o + i, u + i, u + j, o + i, u + j, o + j); } } const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(p, 3)); g.setAttribute("color", new T.Float32BufferAttribute(c, 3)); g.setIndex(ix); return g; })();
const haloMat = new T.MeshBasicMaterial({vertexColors: true, transparent: true, blending: 2, depthWrite: false}), halos = mkInst(halo, haloMat, MAXF);
const crown = new T.Mesh((() => { const b = new Build().cyl(0, 0, 0, .62, .7, .34, 8, "#ffc928"); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; b.cyl(Math.sin(a) * .62, .3, Math.cos(a) * .62, .17, .02, .5, 4, "#ffd95c"); if (i % 2) b.ball(Math.sin(a) * .68, .17, Math.cos(a) * .68, .11, "#e23b34"); } return b.geo(); })(), new T.MeshLambertMaterial({vertexColors: true, emissive: "#5a3c00"})); crown.castShadow = true; scene.add(crown);
const waves = Array.from({length: 6}, () => { const m = new T.Mesh(new T.RingGeometry(.86, 1, 40), new T.MeshBasicMaterial({color: "#fff", transparent: true, opacity: 0, depthWrite: false})); m.rotation.x = -Math.PI / 2; m.position.y = .12; m.visible = false; scene.add(m); return m; }); let waveI = 0;
function wave(x, z, r, color) { const m = waves[waveI = (waveI + 1) % 6]; m.position.x = x; m.position.z = z; m.userData = {t: 0, r}; m.material.color.set(color); m.visible = true; }

/* things half buried in each layer */
const B = () => new Build(), DECOR = [
  [() => B().cyl(-.2, 0, 0, .12, .01, .55, 4, "#5c9c3a", {rz: .3}).cyl(.05, 0, .1, .13, .01, .7, 4, "#69ab42").cyl(.25, 0, -.05, .12, .01, .5, 4, "#5c9c3a", {rz: -.35}), () => { const b = B(); for (let i = 0; i < 6; i++) { const a = i * 1.047; b.cyl(Math.sin(a) * .26, .12, Math.cos(a) * .26, .17, .17, .05, 6, "#fff"); } return b.cyl(0, .12, 0, .17, .14, .12, 7, "#ffc928"); }, () => B().ball(0, .08, 0, .4, "#a7a59a", {sq: .5})],
  [() => B().ball(0, .05, 0, .6, "#b59a80", {sq: .45}).ball(.55, .02, .3, .3, "#a08468", {sq: .5}), () => B().cyl(0, 0, 0, .1, .1, 2.6, 5, "#5b3724", {rz: 1.57}).cyl(.6, 0, .35, .07, .05, 1.1, 5, "#5b3724", {rx: 1.57}), () => B().cyl(0, 0, 0, .34, .34, .1, 12, "#d9b04a").cyl(0, .09, 0, .24, .24, .03, 12, "#f0cd6a")],
  [() => B().box(0, 0, 0, .95, .12, .95, "#f4f1e6", {rx: .08}).box(0, .1, 0, .45, .05, .45, "#2f6fc0", {ry: .78}), () => B().cyl(0, .02, 0, .11, .11, 1.3, 6, "#f3e6cf", {rz: 1.57}).ball(-.66, .66, .12, .18, "#f3e6cf").ball(-.66, .66, -.12, .18, "#f3e6cf").ball(.66, .66, .12, .18, "#f3e6cf").ball(.66, .66, -.12, .18, "#f3e6cf"), () => B().ball(0, .05, 0, .65, "#7d3527", {sq: .45})],
  [() => B().cyl(0, -.1, 0, .22, .03, 1.1, 5, "#5fe3ff", {rz: .3}).cyl(.3, -.1, .1, .16, .02, .75, 5, "#a58bff", {rz: -.4}), () => B().ball(0, .05, 0, .8, "#46517e", {sq: .4}).ball(.6, .02, -.3, .4, "#3b456e", {sq: .5}), () => { const b = B(); for (let i = 0; i < 14; i++) { const a = i * .55, r = .12 + i * .05; b.ball(Math.sin(a) * r, .05, Math.cos(a) * r, .07 + i * .008, "#7d88b5", {sq: .5}); } return b; }],
];
const plain = new T.MeshLambertMaterial({vertexColors: true}); let decor = [], fence = null; const M = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), S = new T.Vector3(), UP = new T.Vector3(0, 1, 0), C = new T.Color();
function dress(i) {
  for (const m of decor) { scene.remove(m); m.geometry.dispose(); m.dispose(); } decor = [];
  const p = PALS[i], R = LAYERS[i].R; gu.uA.value.set(p.a); gu.uB.value.set(p.b); gu.uO.value.set(p.out); gu.uR.value = R; scene.background = new T.Color(p.out); sun.color.set(p.sun); sun.intensity = p.si; amb.color.set(p.amb); amb.groundColor.set(p.ag); amb.intensity = p.ai;
  DECOR[i].forEach((f, k) => { const n = [260, 110, 70][k], m = new T.InstancedMesh(f().geo(), plain, n); m.receiveShadow = true; for (let j = 0; j < n; j++) { const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * (R - 2), s = .7 + Math.random() * .8; m.setMatrixAt(j, M.compose(V.set(Math.cos(a) * d, 0, Math.sin(a) * d), Q.setFromAxisAngle(UP, Math.random() * 6.283), S.set(s, s, s))); } m.frustumCulled = false; scene.add(m); decor.push(m); });
  const n = Math.round(2 * Math.PI * R / 2.7 / 2) * 2, m = new T.InstancedMesh(new Build().box(0, 0, 0, 2.7, 1.5, .5, "#fff").box(0, 1.5, 0, 2.7, .18, .7, "#ddd").geo(), plain, n); for (let j = 0; j < n; j++) { const a = j / n * 6.28319; m.setMatrixAt(j, M.compose(V.set(Math.sin(a) * (R + .4), 0, Math.cos(a) * (R + .4)), Q.setFromAxisAngle(UP, a), S.set(1, 1, 1))); m.setColorAt(j, C.set(p.fence[j % 2])); } m.castShadow = true; m.frustumCulled = false; scene.add(m); decor.push(m);
}

/* ---------- sound ---------- */
let AC, out, noise, wind;
function wake() {
  if (AC) { if (AC.state !== "running") AC.resume().catch(() => {}); return; } const X = window.AudioContext || window.webkitAudioContext; if (!X) return;
  AC = new X(); out = AC.createGain(); out.gain.value = save.mute ? 0 : .5; out.connect(AC.createDynamicsCompressor()).connect(AC.destination); noise = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = AC.createBufferSource(), q = AC.createBiquadFilter(); wind = AC.createGain(); wind.gain.value = 0; s.buffer = noise; s.loop = true; q.type = "bandpass"; q.frequency.value = 700; q.Q.value = .8; s.connect(q).connect(wind).connect(out); s.start();
}
function tone(f0, f1, len, vol, type = "sine", at = 0) { if (!AC || save.mute) return; const t = AC.currentTime + at, o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + .02); }
function thud(len, vol, f) { if (!AC || save.mute) return; const t = AC.currentTime, s = AC.createBufferSource(), q = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = noise; q.type = "lowpass"; q.frequency.setValueAtTime(f, t); q.frequency.exponentialRampToValueAtTime(60, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(q).connect(g).connect(out); s.start(t); s.stop(t + len); }
let popT = 0; const NOTE = [0, 2, 4, 7, 9], sfx = {
  eat(n, big) { const now = performance.now(); if (now - popT < 38) return; popT = now; const k = Math.min(n, 29), f = (big ? 300 : 380) * 2 ** ((NOTE[k % 5] + 6 * Math.floor(k / 5)) / 12); tone(f, f * 1.5, .07, big ? .3 : .17); },
  kill(n) { thud(.5, .8, 900); [0, 4, 7, 12].slice(0, 2 + n).forEach((s, i) => tone(440 * 2 ** (s / 12), 440 * 2 ** (s / 12), .28, .22, "triangle", .05 + i * .07)); }, die() { thud(.7, 1, 500); [0, -3, -6, -12].forEach((s, i) => tone(330 * 2 ** (s / 12), 300 * 2 ** (s / 12), .28, .25, "sawtooth", i * .17)); },
  goal() { [0, 4, 7, 12, 16].forEach((s, i) => tone(523 * 2 ** (s / 12), 523 * 2 ** (s / 12), .3, .22, "triangle", i * .09)); }, buy() { tone(660, 990, .1, .3, "triangle"); tone(990, 1320, .14, .3, "triangle", .08); }, no() { tone(180, 140, .12, .25, "square"); }, top() { tone(784, 784, .15, .2, "triangle"); tone(1047, 1047, .22, .2, "triangle", .1); },
};

/* ---------- a game ---------- */
let W = null, li = 0, mode = "home", paused = false, over = 0, run = null, camX = 0, camZ = 0, half = 14, shake = 0, clock = 0;
function begin(i, real) {
  li = i; const P = real ? {name: save.name || "Tu lombriz", skin: Math.max(0, SKINS.findIndex(s => s.id === save.skin)), m: 10 + lvl("birth") * 14, mag: 1 + lvl("mag") * .1, save: 1 - lvl("turbo") * .07, turn: 1 + lvl("turn") * .04, gut: 1 + lvl("gut") * .06} : null;
  W = new World(LAYERS[i], P); dress(i); over = 0; shake = 0; waves.forEach(w => { w.visible = false; }); run = {eaten: 0, lives: lvl("life") ? 1 : 0, killT: -9, multi: 0, streak: 0, streakT: 0, goal: false, wasTop: false, news: []}; clock = 0;
  if (!real) for (let k = 0; k < 90; k++) W.step(1 / 30); const f = W.p || W.rank[0]; camX = f.x; camZ = f.z; half = 0;
}
const WHAM = ["Merendado", "A criar malvas", "Hecho compost", "Fuera", "Partido en dos", "Al hoyo"];
function events() {
  for (const e of W.ev) {
    if (e.t === "eat") { run.eaten += e.v; run.streak = clock - run.streakT < .7 ? run.streak + 1 : 0; run.streakT = clock; if (mode === "play") sfx.eat(run.streak, e.big); }
    else if (e.t === "die") {
      const c = SKINS[e.w.skin].pat[0]; if (Math.abs(e.w.x - camX) < half * 2.5 && Math.abs(e.w.z - camZ) < half * 4) wave(e.w.x, e.w.z, 5 + e.w.r * 6, c);
      if (!W.p) continue;
      if (e.by === W.p && !W.p.dead) { run.multi = clock - run.killT < 7 ? run.multi + 1 : 1; run.killT = clock; shake = .8; sfx.kill(run.multi); say(run.multi > 1 ? ["", "", "¡Doble!", "¡Triple!", "¡Cuádruple!"][run.multi] || "¡Imparable!" : pick(WHAM), `${e.w.name}, ${num(e.w.m)} cm. ¡Cómete su cuerpo!`, "hot"); }
      if (e.w === W.p) { over = .001; shake = 1.4; sfx.die(); lift(); navigator.vibrate?.(60); }
    }
  }
  W.ev.length = 0;
}
function step(dt) {
  clock += dt; W.step(dt); events(); const p = W.p; if (!p) return;
  if (!p.dead) {
    const top = W.rank[0] === p; if (top && !run.wasTop) { sfx.top(); if (!run.goal) say("¡Eres el número 1!", save.best[LAYERS[li].id]?.goal ? "" : "Aguanta " + HOLD + " segundos en total", ""); } run.wasTop = top;
    if (!run.goal && W.top >= HOLD) { run.goal = true; const b = save.best[LAYERS[li].id] ||= {}; if (!b.goal) { b.goal = true; store(); sfx.goal(); const n = LAYERS[li + 1]; run.news.push(n ? ["Capa nueva", n.name] : ["Reina del subsuelo", "Has dominado las cuatro capas"]); say(n ? "¡Capa nueva!" : "¡Reina del subsuelo!", n ? n.name + " te espera. Sigue creciendo" : "Has dominado las cuatro capas", "hot"); if (n) save.next = li + 1; } }
  } else if (over) { over += dt; if (over > 1.5 && run.lives) { run.lives = 0; over = 0; W.revive(p.m * LIFE[lvl("life")]); camX = W.p.x; camZ = W.p.z; say("¡Otra vida!", "Tu cuerpo anterior sigue ahí, para quien llegue antes", "hot"); sfx.goal(); } else if (over > 2) { over = 0; hooks.end(); } }
}

/* ---------- picture ---------- */
let VW = 1, VH = 1, dpr = Math.min(devicePixelRatio || 1, 2), quality = 0;
function resize() { VW = innerWidth; VH = innerHeight; renderer.setPixelRatio(dpr); renderer.setSize(VW, VH, false); cam.aspect = VW / VH; cam.updateProjectionMatrix(); half = 0; } addEventListener("resize", resize);
const LIN = COLORS.map(c => { const k = new T.Color(c); return [k.r, k.g, k.b]; }), P = [0, 0], labels = Array.from({length: 14}, () => { const e = document.createElement("span"); $("#names").append(e); return e; });
const put = (m, i, x, y, z, s, sy = s) => { const a = m.instanceMatrix.array, o = i * 16; a[o] = s; a[o + 5] = sy; a[o + 10] = s; a[o + 12] = x; a[o + 13] = y; a[o + 14] = z; }, tint = (m, i, c, k = 1) => { const a = m.instanceColor.array, o = i * 3; a[o] = c[0] * k; a[o + 1] = c[1] * k; a[o + 2] = c[2] * k; };
const flush = (m, n) => { m.count = n; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; };
function draw(dt) {
  if (!W) return; const f = W.p || (W.look && !W.look.dead ? W.look : W.look = W.rank[0]), home = !W.p;
  const want = home ? 21 : 8.6 + f.r * 6.4, k = dt && half ? 1 - Math.exp(-2.5 * dt) : 1; half += (want - half) * k;
  if (home) { const q = 1 - Math.exp(-3 * dt); camX += (f.x - camX) * q; camZ += (f.z - camZ) * q; } else if (!f.dead) { camX = f.x; camZ = f.z; } // locked on the head: no swing
  const th = Math.tan(cam.fov * Math.PI / 360), D = cam.aspect < 1 ? half / (th * cam.aspect) : half * 1.25 / th, sh = calm ? 0 : shake; shake = Math.max(0, shake - dt * 2.8);
  const lift = home && cam.aspect < 1 ? D * .3 : 0, sx = Math.sin(clock * 61) * sh * .4, sz = Math.cos(clock * 77) * sh * .4;
  cam.position.set(camX + sx, D * Math.sin(TILT), camZ + D * Math.cos(TILT) + lift + sz); cam.lookAt(camX + sx, 0, camZ + lift + sz);
  const hw = half * Math.max(1, cam.aspect * 1.4) * 1.35 + 4, hh = (cam.aspect < 1 ? half / cam.aspect : half * 1.4) * 1.35 + 4, cz = camZ + lift, S2 = 2 ** Math.ceil(Math.log2(Math.max(hw, hh)) * 2 / 2 * 1), px = S2 * 2 / 1024 * 8, c = sun.shadow.camera;
  sun.target.position.set(Math.round(camX / px) * px, 0, Math.round(cz / px) * px); sun.position.set(sun.target.position.x - 26, 70, sun.target.position.z + 22); if (c.right !== S2) { c.left = c.bottom = -S2; c.right = c.top = S2; c.near = 1; c.far = 260; c.updateProjectionMatrix(); }
  const inView = (x, z, m) => x > camX - hw - m && x < camX + hw + m && z > cz - hh - m && z < cz + hh * .85 + m;
  // worms, tail first so heads sit on top
  let n = 0, e = 0, L = 0; crown.visible = false;
  for (const w of W.worms) {
    if (w.dead) continue; const sk = SKINS[w.skin], gap = w.r * .56, N = Math.floor(w.len / gap), blink = w.inv > 0 && Math.sin(clock * 18) > 0 ? 1.5 : 1;
    for (let i = N; i >= 0 && n < MAXS; i--) { w.at(i * gap, P); if (!inView(P[0], P[1], w.r)) continue; const u = i / N, r = w.r * (i ? u > .78 ? 1 - (u - .78) * 2.6 : 1 : 1.14); put(segs, n, P[0], w.r * .82 + (i ? 0 : w.r * .1), P[1], r); tint(segs, n++, LIN[sk.at + Math.floor(i / sk.run) % sk.pat.length], blink * (w.fast ? 1.12 + .45 * Math.max(0, Math.sin(i * .45 - clock * 26)) : 1)); }
    if (!inView(w.x, w.z, 2)) continue;
    const ca = Math.cos(w.a), sa = Math.sin(w.a), la = Math.cos(w.want), lb = Math.sin(w.want); for (const s of [-1, 1]) { if (e >= 80) break; const x = w.x + ca * w.r * .5 - sa * s * w.r * .52, z = w.z + sa * w.r * .5 + ca * s * w.r * .52, y = w.r * 1.62; put(eyes, e, x, y, z, w.r * .48); put(pupils, e++, x + la * w.r * .16, y + w.r * .27, z + lb * w.r * .16, w.r * .27); }
    if (W.rank[0] === w) { crown.visible = true; crown.position.set(w.x - ca * w.r * .3, w.r * 1.93, w.z - sa * w.r * .3); crown.scale.setScalar(w.r * .95); crown.rotation.y = clock; }
    if (!w.player && !home && L < labels.length) { V.set(w.x, w.r * 2, w.z).project(cam); const b = labels[L++]; if (b.textContent !== w.name) b.textContent = w.name; b.style.transform = `translate(${((V.x + 1) / 2 * VW).toFixed(1)}px,${((1 - V.y) / 2 * VH - 26 - w.r * 5).toFixed(1)}px) translate(-50%,-50%)`; b.hidden = false; }
  }
  for (; L < labels.length; L++) labels[L].hidden = true;
  flush(segs, n); flush(eyes, e); flush(pupils, e);
  // matter: crumbs, and what is left of the dead
  let m = 0; const g = PALS[li].glow; for (let i = 0; i < W.fn && m < MAXF; i++) { const x = W.fx[i], z = W.fz[i]; if (!inView(x, z, 1)) continue; const age = W.t - W.fb[i], big = W.fm[i], pop = age < .35 ? Math.sin(age / .35 * 1.9) * 1.06 : 1, r = (.2 + .17 * Math.sqrt(W.fv[i])) * pop * (1 + .1 * Math.sin(clock * 4 + i * 1.7)), c = LIN[W.fc[i]]; put(foods, m, x, r * .9 + (big ? Math.max(0, Math.sin(Math.min(1, age / .5) * Math.PI)) * 2.2 : 0), z, r); tint(foods, m, c, 1.12); put(halos, m, x, .07 + (i % 9) * .004, z, r * (big ? 3.4 : 3.2)); tint(halos, m++, c, g * (big ? .75 : 1.5)); }
  flush(foods, m); flush(halos, m);
  for (const w of waves) if (w.visible) { const u = w.userData; u.t += dt * 1.9; w.scale.setScalar(.2 + u.r * (1 - (1 - u.t) ** 3)); w.material.opacity = .75 * (1 - u.t); if (u.t >= 1) w.visible = false; }
  renderer.render(scene, cam);
}

/* ---------- words over the picture ---------- */
let bT; function say(a, b, cls = "") { if (mode !== "play") return; const e = $("#banner"); e.className = ""; void e.offsetWidth; e.innerHTML = `<b>${esc(a)}</b><span>${esc(b)}</span>`; e.className = "on " + cls; clearTimeout(bT); bT = setTimeout(() => { e.className = ""; }, 2300); }
const last = {}, text = (id, v) => { if (last[id] !== v) { last[id] = v; $("#" + id).textContent = v; } }; let hudT = 0; const mc = $("#map").getContext("2d");
function hud(dt) {
  const p = W.p; if (!p) return; text("size", num(p.m)); $("#turbo").classList.toggle("on", !!p.fast); $("#turbo").classList.toggle("off", p.m <= 12);
  const edge = clamp((Math.hypot(p.x, p.z) - W.R + 13) / 10, 0, 1) * (p.dead ? 0 : 1); if (last.edge !== edge) $("#edge").style.opacity = last.edge = edge;
  if ((hudT -= dt) > 0) return; hudT = .2;
  const me = W.rank.indexOf(p), row = (w, i) => `<li class="${w === p ? "me" : ""}"><i>${i + 1}</i><span>${esc(w.name)}</span><b>${num(w.m)}</b></li>`; $("#rank").innerHTML = W.rank.slice(0, 5).map(row).join("") + (me > 4 ? row(p, me) : "");
  const done = save.best[LAYERS[li].id]?.goal; text("goal", done ? `Número 1 durante ${Math.floor(W.top)} s` : `Sé el número 1: ${Math.min(HOLD, Math.floor(W.top))} de ${HOLD} s`); $("#bar").style.transform = `scaleX(${done ? 1 : clamp(W.top / HOLD, .02, 1)})`;
  const s = 168, k = s / 2 / (W.R + 3); mc.clearRect(0, 0, s, s); mc.fillStyle = "#1c141acc"; mc.beginPath(); mc.arc(s / 2, s / 2, s / 2 - 1, 0, 7); mc.fill(); mc.lineWidth = 3; mc.strokeStyle = "#ffffff70"; mc.stroke();
  for (const w of W.worms) { if (w.dead) continue; const top = w === W.rank[0], mine = w === p; mc.strokeStyle = mine ? "#fff" : top ? "#ffd23f" : "#ff93a6a0"; mc.lineWidth = Math.max(3, w.r * 2.6); mc.lineCap = "round"; mc.beginPath(); for (let d = 0; d <= w.len; d += Math.max(4, w.len / 12)) { w.at(d, P); mc[d ? "lineTo" : "moveTo"](s / 2 + P[0] * k, s / 2 + P[1] * k); } mc.stroke(); }
  if (!p.dead) { mc.fillStyle = "#fff"; mc.beginPath(); mc.arc(s / 2 + p.x * k, s / 2 + p.z * k, 7, 0, 7); mc.fill(); }
}

/* ---------- control: first finger steers from a centre that never moves; any other finger is turbo ---------- */
const stick = $("#stick"), REACH = 46, DEAD = 7, keys = {}; let anchor = null, tapped = -1e9, dbl = false; const extra = new Set();
const boost = () => { if (W?.p) W.p.boost = mode === "play" && (dbl || extra.size > 0 || !!keys[" "]); };
function aim(x, y) { const dx = x - anchor.x, dy = y - anchor.y, d = Math.hypot(dx, dy), s = d ? Math.min(d, REACH) / d : 0; if (d > DEAD && W.p && !W.p.dead) W.p.want = Math.atan2(dy * UPDOWN, dx); stick.style.transform = `translate(${anchor.x}px,${anchor.y}px)`; stick.firstElementChild.style.transform = `translate(${dx * s}px,${dy * s}px)`; }
const hover = e => { if (mode === "play" && W.p && !W.p.dead) W.p.want = Math.atan2((e.clientY - VH / 2) * UPDOWN, e.clientX - VW / 2); };
canvas.addEventListener("pointerdown", e => { wake(); if (mode !== "play" || paused) return; try { canvas.setPointerCapture(e.pointerId); } catch {} if (e.pointerType === "mouse") { hover(e); extra.add(e.pointerId); return boost(); }
  if (anchor) { extra.add(e.pointerId); return boost(); } dbl = performance.now() - tapped < 300; anchor = {x: e.clientX, y: e.clientY, id: e.pointerId, t: performance.now()}; stick.classList.add("on"); aim(e.clientX, e.clientY); boost(); $("#teach").classList.remove("on"); });
canvas.addEventListener("pointermove", e => { if (mode !== "play" || paused) return; if (e.pointerType === "mouse") { $("#teach").classList.remove("on"); return hover(e); } if (anchor?.id === e.pointerId) aim(e.clientX, e.clientY); });
const lift = e => { if (!e) { extra.clear(); anchor = null; dbl = false; } else if (anchor?.id === e.pointerId) { tapped = performance.now() - anchor.t < 260 ? performance.now() : -1e9; anchor = null; dbl = false; } else extra.delete(e.pointerId); if (!anchor) stick.classList.remove("on"); boost(); };
for (const k of ["pointerup", "pointercancel"]) { canvas.addEventListener(k, lift); $("#turbo").addEventListener(k, lift); }
$("#turbo").addEventListener("pointerdown", e => { wake(); if (paused) return; extra.add(e.pointerId); try { e.target.setPointerCapture(e.pointerId); } catch {} boost(); });
document.addEventListener("touchmove", e => { if (!e.target.closest(".scroll")) e.preventDefault(); }, {passive: false}); document.addEventListener("gesturestart", e => e.preventDefault()); document.addEventListener("dblclick", e => e.preventDefault()); document.addEventListener("contextmenu", e => e.preventDefault());
const DIR = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1]};
addEventListener("keydown", e => { if (mode !== "play" || e.target.matches?.("input")) return; if (e.key === "Escape") return pause(!paused); if (!DIR[e.key] && e.key !== " ") return; e.preventDefault(); keys[e.key] = 1; turn(); }); addEventListener("keyup", e => { keys[e.key] = 0; turn(); });
function turn() { let x = 0, z = 0; for (const k in DIR) if (keys[k]) { x += DIR[k][0]; z += DIR[k][1]; } if ((x || z) && W?.p) { W.p.want = Math.atan2(z * UPDOWN, x); $("#teach").classList.remove("on"); } boost(); }

/* ---------- screens ---------- */
function show(m) { mode = m; document.body.dataset.mode = m; for (const s of $$(".screen")) s.classList.toggle("on", s.id === m); for (const k in keys) keys[k] = 0; lift(); if (m !== "play") for (const l of labels) l.hidden = true; }
function pause(v) { if (mode !== "play" || W.p.dead) return; paused = v; $("#paused").classList.toggle("on", v); lift(); }
const beads = s => `<span class="beads">${Array.from({length: 9}, (_, i) => `<i style="background:${s.pat[Math.floor(i / Math.min(s.run, 2)) % s.pat.length]}"></i>`).join("")}</span>`;
function wallet() {
  for (const e of $$("[data-wallet]")) e.textContent = num(save.coins);
  const ups = UPS.map(u => { const l = lvl(u.id), full = l >= u.max, c = cost(u); return `<button data-up="${u.id}" class="${full ? "full" : save.coins >= c ? "can" : ""}"><b>${u.name}</b><small>${u.what}</small><i>${u.show(l)}${full ? "" : ` <em>› ${u.show(l + 1)}</em>`}</i><span>${full ? "Máximo" : `<u></u>${num(c)}`}</span></button>`; }).join(""); for (const e of $$(".ups")) e.innerHTML = ups;
  $("#skins").innerHTML = SKINS.map(s => { const own = save.skins.includes(s.id), on = save.skin === s.id; return `<button data-skin="${s.id}" class="${on ? "on" : own ? "own" : save.coins >= s.price ? "can" : ""}" aria-pressed="${on}">${beads(s)}<b>${s.name}</b><span>${on ? "Puesta" : own ? "Ponértela" : `<u></u>${num(s.price)}`}</span></button>`; }).join("");
}
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const ERRANDS = [["kills", 8, "cárgate a 8 gusanos"], ["eaten", 1500, "come 1.500 cm de materia"], ["top", 40, "pasa 40 s de número 1"], ["runs", 5, "juega 5 partidas"], ["kills", 12, "cárgate a 12 gusanos"], ["peak", 350, "llega a medir 350 cm"]], prize = () => Math.max(200, Math.round(save.topRun * .8 / 10) * 10);
function errand() { const d = today(); if (save.day?.d !== d) { const [k, n, name] = ERRANDS[[...d].reduce((a, c) => a * 31 + c.charCodeAt(0) >>> 0, 11) % ERRANDS.length]; save.day = {d, k, n, name, got: 0, done: false}; } return save.day; }
function home() {
  if (!isOpen(save.layer)) save.layer = 0; paused = false; $("#paused").classList.remove("on"); show("home"); begin(save.layer, false);
  $("#layers").innerHTML = LAYERS.map((l, i) => { const b = save.best[l.id] || {}, o = isOpen(i); return `<button data-layer="${i}" class="${o ? "" : "locked"}" aria-pressed="${i === save.layer}" style="--c:${PALS[i].b}"><b>${l.name}</b><strong>${b.peak ? num(b.peak) + " cm" : ""}</strong><small>${o ? l.line : `Se abre siendo el número 1 en ${LAYERS[i - 1].name.toLowerCase()}`}</small><em>${o ? b.goal ? "✓ Dominada" : `Sé el número 1 durante ${HOLD} s` : "Cerrada"}</em></button>`; }).join(""); $("#layers").children[save.layer].scrollIntoView({inline: "center", block: "nearest"});
  const e = errand(); $("#errand").innerHTML = e.done ? "<b>Encargo de hoy, hecho.</b> Mañana hay otro." : `<b>Encargo de hoy:</b> ${e.name} <span>${num(Math.min(e.got, e.n))}/${num(e.n)} · paga ${num(prize())}</span>`; $("#name").value = save.name; wallet();
}
function play() { wake(); show("play"); begin(save.layer, true); paused = false; for (const k in last) delete last[k]; hudT = 0; $("#banner").className = ""; $("#teach").classList.toggle("on", save.runs < 3); hud(1); }

/* the end: a death notice in the paper */
const hooks = {end: () => finish(false)};
function settle(alive) {
  const p = W.p, L = LAYERS[li], b = save.best[L.id] ||= {}, coins = Math.round((Math.max(0, p.peak - 10 - lvl("birth") * 14) * .5 + p.kills * 15 + W.top) * L.pay), news = run.news, rec = p.peak > (b.peak || 0) && !!b.peak; b.peak = Math.max(b.peak || 0, Math.round(p.peak)); save.runs++; save.kills += p.kills;
  const e = errand(); if (!e.done) { const got = {kills: p.kills, eaten: run.eaten, top: W.top, runs: 1, peak: p.peak}[e.k]; e.got = e.k === "peak" ? Math.max(e.got, got) : e.got + got; if (e.got >= e.n) { e.done = true; const c = prize(); save.coins += c; news.push(["Encargo cumplido", `+${num(c)} monedas`]); } }
  save.coins += coins; save.topRun = Math.max(save.topRun, coins); store(); return {coins, rec, news, alive};
}
function finish(alive) {
  const p = W.p, s = settle(alive), age = Math.round(p.t), min = Math.floor(age / 60), old = (min ? `${min} min ` : "") + `${age % 60} s`, eaters = W.mourners ? [...W.mourners].filter(i => i !== p.id).length : 0, name = p.name;
  const how = alive ? "se retira en plena forma y con el estómago lleno" : p.by ? `chocó contra «${p.by.name}»` : "se estampó contra la valla, que llevaba ahí todo el rato";
  $("#card").className = alive ? "alive" : ""; $("#card .k").textContent = alive ? "Ecos de sociedad" : "Esquelas"; $("#card h1").textContent = name; $("#card .d").textContent = alive ? "Se jubila" : "D. E. P. (Descanse En Pedacitos)";
  $("#card .t").textContent = alive ? `A los ${old} de edad y con ${num(p.m)} cm de largo, ${how}.` : `Nos dejó a los ${old} de edad, con ${num(p.m)} cm de largo. ${cap(how)}.`;
  $("#card .s").textContent = alive ? pick(["Deja huerto, dos túneles y muchas enemistades.", "Dice que ahora se dedicará a la petanca."]) : eaters ? `${eaters === 1 ? "Un vecino asistió" : eaters + " vecinos asistieron"} al sepelio y ${eaters === 1 ? "se la comió" : "se la comieron"}.` : pick(["No se admiten flores: ya no queda nada que adornar.", "La familia ruega una oración y un poco de compost.", "Sus restos, en perfecto estado, se reparten por orden de llegada.", "Siempre decía que tenía preferencia."]);
  $("#card .w").innerHTML = beads(SKINS[p.skin]); $("#stats").innerHTML = [[num(s.coins), "monedas"], [num(p.peak), s.rec ? "cm, récord" : "cm de largo"], [p.kills, p.kills === 1 ? "víctima" : "víctimas"], [Math.floor(W.top) + " s", "de número 1"]].map(([a, b]) => `<div><b>${a}</b><small>${b}</small></div>`).join("");
  $("#news").innerHTML = s.news.map(([a, b]) => `<p><b>${a}</b> ${b}</p>`).join(""); $("#again").textContent = save.next ? "A " + LAYERS[save.next].name.toLowerCase() : "Otra vez"; show("end"); wallet(); const c = $("#card"); c.classList.remove("in"); void c.offsetWidth; c.classList.add("in"); $("#end .scroll").scrollTop = 0;
}
const cap = s => s[0].toUpperCase() + s.slice(1);

/* ---------- buttons ---------- */
document.addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return; wake(); const no = () => { sfx.no(); b.classList.remove("nope"); void b.offsetWidth; b.classList.add("nope"); };
  if (b.dataset.up) { const u = UPS.find(x => x.id === b.dataset.up); if (lvl(u.id) >= u.max) return; const c = cost(u); if (save.coins < c) return no(); save.coins -= c; save.up[u.id] = lvl(u.id) + 1; store(); sfx.buy(); return wallet(); }
  if (b.dataset.skin) { const s = SKINS.find(x => x.id === b.dataset.skin); if (!save.skins.includes(s.id)) { if (save.coins < s.price) return no(); save.coins -= s.price; save.skins.push(s.id); } save.skin = s.id; store(); sfx.buy(); const x = $("#skins").scrollLeft; wallet(); $("#skins").scrollLeft = x; return; }
  if (b.dataset.layer) { const i = +b.dataset.layer; if (!isOpen(i)) return no(); if (i !== save.layer) { save.layer = i; store(); home(); } return; }
  if (b.dataset.tab) { for (const x of $$("[data-tab]")) x.setAttribute("aria-pressed", x === b); $("#home .ups").hidden = b.dataset.tab !== "ups"; $("#closet").hidden = b.dataset.tab !== "closet"; return; }
  const go = () => { if (save.next) { save.layer = save.next; delete save.next; store(); } };
  ({go: play, again() { go(); play(); }, tohome() { go(); home(); }, pausebtn: () => pause(true), resume: () => pause(false), quit() { paused = false; $("#paused").classList.remove("on"); finish(true); }, mute() { save.mute = !save.mute; if (out) out.gain.value = save.mute ? 0 : .5; store(); sound(); }})[b.id]?.();
});
$("#name").addEventListener("input", e => { save.name = e.target.value.trim().slice(0, 18); store(); }); $("#name").addEventListener("keydown", e => { if (e.key === "Enter") e.target.blur(); }); $("#name").addEventListener("blur", () => scrollTo(0, 0));
const sound = () => { $("#mute").setAttribute("aria-pressed", save.mute); };
document.addEventListener("visibilitychange", () => { if (document.hidden) { if (mode === "play") pause(true); AC?.suspend?.(); } else AC?.resume?.(); });

/* ---------- loop ---------- */
let prev = 0, slow = 0, frames = 0, manual = false;
function frame(now) {
  requestAnimationFrame(frame); if (manual || document.hidden) { prev = now; return; } const raw = (now - prev) / 1000, dt = Math.min(.05, raw || .016); prev = now; if (paused || mode === "end") return;
  if (dt > .026) { step(dt / 2); if (mode !== "end") step(dt / 2); } else step(dt); if (mode === "end") return; draw(dt); if (mode === "play") hud(dt); if (wind) wind.gain.setTargetAtTime(mode === "play" && W.p.fast && !W.p.dead ? .22 : 0, AC.currentTime, .06);
  if (mode === "play" && raw < .3 && ++frames > 40) { slow = Math.max(0, slow + (raw > .026 ? 1 : -1)); if (slow > 70 && quality < 3) { quality++; slow = 0; frames = 0; if (quality < 3) { dpr = quality === 1 ? Math.min(dpr, 1.5) : 1.1; resize(); } else sun.castShadow = false; } }
}
if (window.top !== window) $("#exit").hidden = true;
resize(); home(); sound(); document.body.classList.add("ready"); requestAnimationFrame(frame);

window.Lombrices = { // for tools/check.js
  get W() { return W; }, get save() { return save; }, get mode() { return mode; }, get paused() { return paused; }, get info() { return renderer.info.render; }, LAYERS, SKINS, UPS, step, draw, hud, play, home, begin, finish, settle, hooks, cost, lvl, manual(v) { manual = v; }, set(s) { Object.assign(save, s); },
};
