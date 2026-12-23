// Find a hidden exponent in 7 tries: first with ordinary powers (each try halves the search), then on a 97-hour clock (each try removes one).
const {C, el} = K, M = 96, MAX = 7, p = 97, s = K.svg(214, "Your guesses, and which exponents are still possible"), X = x => 12 + (x - .5) / M * 316, Y = v => 158 - v * 108;
const mod = [1]; for (let i = 1; i <= M; i++) mod.push(mod[i - 1] * 5 % p);
const sup = n => String(n).replace(/\d/g, d => "⁰¹²³⁴⁵⁶⁷⁸⁹"[d]);
const head = el(s, "text", {x:12, y:15, "font-size":14, "font-weight":700, fill:C.ink}), pips = [...Array(MAX)].map((_, i) => el(s, "circle", {cx:328 - (MAX - 1 - i) * 13, cy:10, r:4.5}));
el(s, "line", {x1:12, x2:328, y1:158, y2:158, stroke:C.dim});
const axis = el(s, "text", {x:12, y:34, "font-size":12, fill:C.muted}), ghost = el(s, "g"), aim = el(s, "line", {x1:12, x2:328, stroke:C.s1, "stroke-width":2, "stroke-dasharray":"6 4"}), pts = el(s, "g"), cur = el(s, "line", {y1:44, y2:184, stroke:C.ink2, "stroke-width":1.5});
const aimT = el(s, "text", {x:12, "font-size":12.5, "font-weight":600, fill:C.ink, stroke:C.card, "stroke-width":4, "paint-order":"stroke"});
const cells = [...Array(M)].map((_, i) => el(s, "rect", {x:X(i + 1) - 1.4, y:168, width:2.8, height:16}));
el(s, "text", {x:12, y:202, "font-size":12, fill:C.muted}, "1"); el(s, "text", {x:328, y:202, "font-size":12, "text-anchor":"end", fill:C.muted}, "96"); el(s, "text", {x:170, y:202, "font-size":12, "text-anchor":"middle", fill:C.muted}, "Exponents still possible");
const r = K.read(); let round = 1, secret, tried, alive, over, msg;
const h = i => round === 1 ? i / M : mod[i] / p;
function begin(n) { round = n; secret = 6 + Math.floor(Math.random() * 86); if (secret > 45 && secret < 52) secret += 9; tried = []; alive = new Set(Array.from({length:M}, (_, i) => i + 1)); over = "";
  msg = n === 1 ? `I raised 5 to a hidden exponent from 1 to 96. Which one? After each try I'll say if yours is too big or too small.` : `Same game on a 97-hour clock. 5 to some power lands on <b>${mod[secret]}</b>. Which power?`; ghost.replaceChildren(); draw(); }
function draw() {
  head.textContent = round === 1 ? "Round 1: ordinary powers" : "Round 2: on the clock";
  pips.forEach((c, i) => K.set(c, {fill:i < tried.length ? C.s2 : "none", stroke:i < tried.length ? C.s2 : C.dim, "stroke-width":1.5}));
  axis.textContent = round === 1 ? "↑ Digits in your result" : "↑ Hour it lands on";
  // in round 1 the line would give the answer away, so it waits until the round is over
  const y = Y(h(secret)), show = round === 2; K.set(aim, {y1:y, y2:y, "stroke-opacity":show ? 1 : 0}); aimT.textContent = show && !over ? `target: hour ${mod[secret]}` : ""; K.set(aimT, {y:y < 66 ? y + 17 : y - 7});
  pts.replaceChildren(); tried.forEach((i, k) => el(pts, "circle", {cx:X(i), cy:Y(h(i)), r:k === tried.length - 1 ? 7 : 5, fill:C.s2, stroke:C.card, "stroke-width":2}));
  if (round === 1 && tried.length && !over) { const i = tried[tried.length - 1], up = i < secret, right = i > 48; el(pts, "text", {x:X(i) + (right ? -13 : 13), y:Y(h(i)) + 5, "font-size":13, "font-weight":600, "text-anchor":right ? "end" : "start", fill:C.ink, stroke:C.card, "stroke-width":4, "paint-order":"stroke"}, up ? "too small →" : "← too big"); }
  cells.forEach((c, i) => K.set(c, {fill:alive.has(i + 1) ? C.s1 : C.grid})); K.set(cur, {x1:X(g.value), x2:X(g.value), "stroke-opacity":over ? 0 : .7});
  r.innerHTML = msg; go.textContent = over === "won" && round === 1 ? "Now the clock" : over === "lost" ? "New number" : over ? "Play again" : "Try " + g.value;
}
function attempt() {
  if (over) return begin(over === "won" && round === 1 ? 2 : 1);
  const i = g.value; if (tried.includes(i)) { msg = `You've already tried ${i}.`; return draw(); }
  tried.push(i); const hit = i === secret, left = MAX - tried.length;
  if (round === 1) {
    if (hit) { over = "won"; msg = tried.length === 1 ? `<b>Found it: 5${sup(i)}</b>, first try. Pure luck.` : `<b>Found it: 5${sup(i)}</b>, in ${tried.length} tries. The powers climb steadily, so every miss pointed the way.`; alive = new Set([i]); for (let k = 1; k <= M; k++) el(ghost, "circle", {cx:X(k), cy:Y(h(k)), r:2.2, fill:C.dim}); }
    else { for (const a of [...alive]) if (i > secret ? a >= i : a <= i) alive.delete(a); msg = `5${sup(i)} is <b>too ${i > secret ? "big" : "small"}</b>. ${alive.size} left.`; if (!left) { over = "lost"; msg += ` Out of tries: it was ${secret}. Aim for the middle of the blue.`; } }
  } else {
    alive.delete(i); if (hit) alive = new Set([i]); msg = `5${sup(i)} lands on <b>${mod[i]}</b>, not ${mod[secret]}. ${alive.size} of 96 left.`;
    if (hit || !left) { over = "end"; for (let k = 1; k <= M; k++) el(ghost, "circle", {cx:X(k), cy:Y(mod[k] / p), r:2.4, fill:k === secret ? C.s1 : C.dim}); el(ghost, "circle", {cx:X(secret), cy:Y(mod[secret] / p), r:8, fill:"none", stroke:C.s1, "stroke-width":2.5});
      msg = hit ? `<b>Found it: ${i}</b>, but by luck. The grey dots show where every power lands.` : `It was <b>${secret}</b>. Seven tries ruled out seven exponents. The grey dots show where every power lands: no slope to follow.`; K.solved(); }
  }
  draw();
}
const g = K.slider({label:"Your exponent", min:1, max:M, value:20, on:() => over || draw(), color:C.s2});
const nudge = d => () => { if (over) return; g.value = Math.max(1, Math.min(M, g.value + d)); draw(); };
K.button("−1", nudge(-1)); K.button("+1", nudge(1)); const go = K.button("Try", attempt, true);
begin(1);
