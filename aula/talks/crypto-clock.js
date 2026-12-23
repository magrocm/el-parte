// A 23-hour clock, powers of 5 on it, why a miss tells you nothing, and the squaring shortcut.
const pw = [1]; for (let i = 1; i < 23; i++) pw.push(pw[i - 1] * 5 % 23);
K.talk(g => {
  const {C, p, lin, part, text, line, arrow, dot, box, curve, mix, at} = g, X = 170, Y = 126, R = 96;
  const pos = (h, r = R) => { const a = h / 23 * 2 * Math.PI - Math.PI / 2; return [X + r * Math.cos(a), Y + r * Math.sin(a)]; };
  part(null, "clock", () => {
    ["Start from 5", "Clock with 23 hours", "Lands on 8"].forEach((s, i) => { const a = p("secret", .3 + i * .13); box(20, 48 + i * 52, 158, 38, {color:C.s1, a}); text(s, 99, 72 + i * 52, {size:14, a}); });
    const a = p("secret", .75); box(212, 78, 104, 82, {color:C.s2, fill:C.card, w:2, a}); text("?", 264, 136, {size:46, color:C.s2, weight:700, a}); text("how many times", 264, 182, {size:12.5, color:C.ink2, a}); text("public", 99, 34, {size:12.5, color:C.ink2, a:p("secret", .3)}); text("secret", 264, 66, {size:12.5, color:C.ink2, a});
  });
  part("clock", "grow", () => {
    dot(X, Y, R, {color:null, ring:C.grid, w:2});
    const walk = lin(["clock", .5], ["clock", .98]) * 23, on = g.t < at("five") ? Math.floor(walk) % 23 : -1;
    const hop = [["five", .3], ["five", .78], ["jump", .16], ["jump", .27], ["jump", .38], ["jump", .49]]; let now = 0;
    hop.forEach(([k, f], i) => { const q = p(k, f, .5), [a, b] = [pos(pw[i], R - 14), pos(pw[i + 1], R - 14)]; if (q > .5) now = i + 1; curve([...Array(21)].map((_, j) => { const u = j / 20, m = 1 - 1.1 * u * (1 - u); return [X + (mix(a[0], b[0], u) - X) * m, Y + (mix(a[1], b[1], u) - Y) * m]; }), {color:C.s1, w:2.5, p:q, a:.9}); });
    const cur = g.t < at("five") ? on : pw[now], asked = p("ask", .15);
    for (let h = 0; h < 23; h++) { const [x, y] = pos(h), hot = h === cur; dot(x, y, hot ? 12 : 9.5, {color:hot ? (asked > .5 ? C.s2 : C.s1) : C.card, ring:hot ? null : C.grid, w:1.2}); text(h, x, y + 4, {size:11, color:hot ? C.card : C.ink2, weight:hot ? 700 : 500}); }
    text("× 5", X, Y + 9, {size:26, weight:700, halo:true, a:p("five", .12) * (1 - asked)}); text("5^{?} = 8", X, Y + 9, {size:26, weight:700, color:C.s2, halo:true, a:asked});
  });
  const PX = i => 24 + i * 13.2;
  part("grow", "lost", () => {
    text("ordinary powers", 24, 28, {size:13, color:C.ink2, align:"left"}); line(20, 214, 322, 214, {color:C.grid});
    const n = lin("grow", ["grow", .55]) * 22; for (let i = 1; i <= 22; i++) if (i <= n + 1) { const hh = 4 + 168 * (i / 22) ** 2.6; box(PX(i) - 4.5, 214 - hh, 9, hh, {fill:i > 15 && p("grow", .66) > .5 ? C.dim : C.s1, r:2}); }
    const a = p("grow", .66), i = 16; dot(PX(i), 214 - 4 - 168 * (i / 22) ** 2.6 - 10, 6, {color:C.s2, a}); text("too high", PX(i) - 12, 112, {size:15, weight:700, color:C.s2, align:"right", a}); arrow(PX(i) - 14, 126, PX(i) - 84, 126, {color:C.s2, p:p("grow", .8)});
  });
  part("lost", "short", () => {
    text("powers on the clock", 24, 28, {size:13, color:C.ink2, align:"left"}); const V = v => 214 - v * 7.4; line(20, 214, 322, 214, {color:C.grid});
    line(20, V(8), 322, V(8), {color:C.s2, w:1.5, dash:[5, 4]}); text("8", 14, V(8) + 4, {size:12, color:C.s2, weight:700});
    const tries = [[15, .16], [4, .72], [18, .8], [9, .86], [21, .92], [2, .97]];
    for (let i = 1; i <= 22; i++) { const hit = tries.find(x => x[0] === i), q = hit ? p("lost", hit[1], .3) : 0; dot(PX(i), V(pw[i]), 4.5 + 2.5 * q, {color:q > .5 ? C.s2 : C.s1}); if (q > .5) { const x = PX(i), y = V(pw[i]); line(x - 3, y - 3, x + 3, y + 3, {color:C.card, w:2}); line(x - 3, y + 3, x + 3, y - 3, {color:C.card, w:2}); } }
    text("wrong. Higher? Lower?", 322, 28, {size:13.5, weight:700, color:C.s2, align:"right", a:p("lost", .3)});
  });
  part("short", "gap", () => {
    text("square, square, square…", 170, 30, {size:15, color:C.ink2, a:p("short", .75)});
    const walk = 1 - p("short", .74, .4); g.fade(walk, () => { for (let i = 0; i < 40; i++) dot(24 + i * 7.5, 124, 2.6, {color:lin("short", ["short", .5]) * 40 > i ? C.dim : C.grid}); text("one step at a time", 170, 96, {size:15, color:C.ink2}); line(100, 91, 240, 91, {color:C.s2, w:3.5, p:p("short", .42)}); }); const e = [1, 2, 4, 8, 16, 32, 64, 128, 256, 512, 1024], f = [["short", .8], ["sq", .03], ["sq", .24], ["sq", .36], ["sq", .45], ["sq", .52], ["sq", .64], ["sq", .7], ["sq", .76], ["sq", .82], ["sq", .88]];
    const at2 = i => { const r = Math.floor(i / 4), c = i % 4; return [48 + (r % 2 ? 3 - c : c) * 81, 78 + r * 62]; };
    e.forEach((v, i) => { const q = p(...f[i], .4), [x, y] = at2(i), last = i === 10; if (i) { const [a, b] = at2(i - 1), d = Math.hypot(x - a, y - b); arrow(a + (x - a) * 27 / d, b + (y - b) * 18 / d, x - (x - a) * 28 / d, y - (y - b) * 19 / d, {color:C.dim, w:1.8, p:q}); } box(x - 26, y - 17, 52, 34, {fill:last ? C.s1 : C.card, color:C.s1, a:q}); text(`5^{${v}}`, x, y + 6, {size:16, weight:700, color:last ? C.card : C.ink, a:q}); });
  });
  part("gap", "honest", () => {
    text("Forwards", 20, 58, {size:15, weight:700, align:"left"}); box(20, 70, 26 * p("gap", .3), 26, {fill:C.s1, r:5}); text("a few thousand moves", 58, 88, {size:14, color:C.ink2, align:"left", a:p("gap", .4)});
    const a = p("size", .02), q = lin(["size", .1], ["size", .98]); text("Back", 20, 146, {size:15, weight:700, align:"left", a}); g.fade(a, () => { box(20, 158, 330 * q, 26, {fill:C.s2, r:5}); });
    text("no known method would finish", 20, 210, {size:14, color:C.ink2, align:"left", a:p("size", .62)});
  });
  part("honest", "end", () => {
    const q = lin(["honest", .3], ["honest", .95]); line(34, 130, 306, 130, {color:C.grid, w:4}); line(34, 130, 34 + 272 * q, 130, {color:C.s1, w:4}); dot(34 + 272 * q, 130, 8, {color:C.s1}); text("1976", 34, 160, {size:13, color:C.ink2}); text("today", 300, 160, {size:13, color:C.ink2});
    text("proved hard?  no", 170, 64, {size:17, weight:700, a:p("honest", .05)}); text("a fast way found?  no", 170, 92, {size:17, weight:700, a:p("honest", .5)});
  });
  part("end", null, () => {
    const q = p("end", .7, .6); curve([...Array(21)].map((_, i) => { const a = Math.PI + i / 20 * Math.PI; return [170 + 27 * Math.cos(a), mix(80, 104, q) + 30 * Math.sin(a)]; }), {color:C.ink, w:8}); if (q > .4) { line(143, 104, 143, 114, {color:C.ink, w:8}); line(197, 104, 197, 114, {color:C.ink, w:8}); }
    box(126, 112, 88, 70, {fill:C.s1, r:12}); dot(170, 140, 8, {color:C.card}); line(170, 142, 170, 160, {color:C.card, w:5});
    arrow(30, 128, 108, 128, {color:C.s3, w:5, p:p("end")}); text("easy", 66, 112, {size:16, weight:700, color:C.s3, a:p("end")}); arrow(310, 158, 232, 158, {color:C.s2, w:5, p:.45 * p("end", .22)}); text("hard", 276, 190, {size:16, weight:700, color:C.s2, a:p("end", .22)});
  });
});
