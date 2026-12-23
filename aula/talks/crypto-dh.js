// Paint pots swapped in public, then the same thing with powers.
K.talk(g => {
  const {C, p, lin, part, text, line, arrow, dot, box, curve, mix} = g, YE = "#EDBE35", RE = "#D2504A", BL = "#3D74D9", OR = "#E07F3C", GR = "#6E9E58", BR = "#7A5546";
  const face = (x, y, name, col, a = 1) => { dot(x, y - 13, 12, {color:col, a}); curve([...Array(17)].map((_, i) => { const u = Math.PI + i / 16 * Math.PI; return [x + 22 * Math.cos(u), y + 26 + 22 * Math.sin(u)]; }), {fill:col, w:0, a, close:true}); text(name, x, y + 46, {size:13.5, weight:600, a}); };
  const pot = (x, y, col, a = 1, s = 1) => { box(x - 26 * s, y - 20 * s, 52 * s, 44 * s, {fill:col, r:9 * s, a}); g.fade(a, () => line(x - 29 * s, y - 20 * s, x + 29 * s, y - 20 * s, {color:C.ink2, w:3})); };
  const drop = (x, y, col, a = 1) => { dot(x, y, 11, {color:col, ring:C.card, a}); };
  part(null, "idea", () => {
    face(56, 96, "Alice", C.s1); face(284, 96, "Bob", C.s3); line(90, 100, 250, 100, {color:C.grid, w:3, dash:[2, 7]});
    for (let i = 0; i < 7; i++) { const a = p("open", .55 + i * .05, .3), x = 74 + i * 32, y = 196 + (i % 2) * 14; dot(x, y, 8, {color:C.dim, a}); curve([[x - 7, y - 18], [x, y - 26], [x + 7, y - 18]], {color:C.dim, w:2, a}); }
    text("everyone is listening", 170, 240, {size:13, color:C.ink2, a:p("open", .6)});
    const q = lin(["courier", .25], ["courier", .95]), a = p("courier", .2), x = mix(98, 242, q); box(x - 17, 76, 34, 24, {fill:C.s2, r:5, a}); text("key", x, 92, {size:12.5, weight:700, color:C.card, a});
  });
  part("idea", "paint", () => { text("1976", 170, 112, {size:54, weight:700}); text("Agree on the key out loud", 170, 152, {size:17, weight:600, color:C.s1, a:p("idea", .82)}); });
  part("paint", "common", () => {
    const q = p("paint", .28, 1); dot(mix(96, 170, q), 92, 32, {color:YE}); dot(mix(244, 170, q), 92, 32, {color:BL, a:1 - q}); dot(170, 92, 32, {color:GR, a:q});
    const a = p("paint", .62); arrow(146, 134, 104, 178, {color:C.ink2, p:a}); arrow(194, 134, 236, 178, {color:C.ink2, p:a}); dot(96, 200, 18, {color:null, ring:C.dim, a}); dot(244, 200, 18, {color:null, ring:C.dim, a}); text("?", 96, 206, {size:18, weight:700, color:C.ink2, a}); text("?", 244, 206, {size:18, weight:700, color:C.ink2, a});
  });
  part("common", "real", () => {
    box(122, 34, 96, 196, {fill:C.grid, r:14, a:.6}); text("in public", 170, 54, {size:12.5, color:C.ink2}); text("Alice", 60, 28, {size:15, weight:700, color:C.s1}); text("Bob", 280, 28, {size:15, weight:700, color:C.s3});
    const s = p("private", .35, .8), s2 = p("private", .75, .8), w = p("swap", .15, 1.6), f = p("finish", .1, .9), f2 = p("finish", .3, .9), xa = mix(60, 280, w), xb = mix(280, 60, w), ya = 146 - 34 * Math.sin(Math.PI * w), yb = 146 + 34 * Math.sin(Math.PI * w);
    pot(170, 92, YE, p("common", .2) * (1 - p("private", 0)), .7); pot(xa, ya, YE, p("common", .3)); pot(xb, yb, YE, p("common", .3)); pot(xa, ya, OR, s); pot(xb, yb, GR, s2); pot(xa, ya, BR, f2); pot(xb, yb, BR, f);
    const da = p("private", .15), db = p("private", .6); drop(60, mix(80, 124, g.ease(Math.min(1, s * 1.2))), RE, da * (1 - s) + p("swap", .7) * (1 - f)); drop(280, mix(80, 124, g.ease(Math.min(1, s2 * 1.2))), BL, db * (1 - s2) + p("swap", .7) * (1 - f2));
    text("secret", 60, 196, {size:12.5, color:C.ink2, a:da * (1 - p("swap", 0))}); text("secret", 280, 196, {size:12.5, color:C.ink2, a:db * (1 - p("swap", 0))});
    const e = p("finish", .52); text("the same three colours", 170, 214, {size:14.5, weight:700, a:e, halo:true}); text("=", 170, 154, {size:30, weight:700, a:e});
  });
  part("real", "eve", () => {
    text("Alice", 60, 28, {size:15, weight:700, color:C.s1}); text("Bob", 280, 28, {size:15, weight:700, color:C.s3}); box(122, 34, 96, 196, {fill:C.grid, r:14, a:.6}); text("in public", 170, 54, {size:12.5, color:C.ink2});
    pot(170, 84, YE, 1 - p("real", .72), .7); text("g", 170, 86, {size:24, weight:700, color:C.s2, a:p("real", .78)}); const ca = p("raise", .08), cb = p("raise", .52); text("secret a", 60, 62, {size:14, a:ca}); text("secret b", 280, 62, {size:14, a:cb});
    const sa = p("raise", .3, .8), sb = p("raise", .8, .8), m = p("meet", .02, 1.1); text("g^{a}", mix(mix(60, 170, sa), 280, m), 124, {size:24, weight:700, color:C.s1, a:p("raise", .18), halo:true}); text("g^{b}", mix(mix(280, 170, sb), 60, m), 158, {size:24, weight:700, color:C.s3, a:p("raise", .66), halo:true});
    const e = p("meet", .45); box(20, 184, 84, 40, {color:C.s2, w:2, a:e}); box(236, 184, 84, 40, {color:C.s2, w:2, a:e}); text("g^{ab}", 62, 212, {size:23, weight:700, a:e}); text("g^{ab}", 278, 212, {size:23, weight:700, a:e}); text("=", 170, 212, {size:26, weight:700, a:e});
  });
  part("eve", "flaw", () => {
    text("the listener has", 170, 30, {size:13, color:C.ink2}); text("g^{a}", 90, 76, {size:32, weight:700, color:C.s1}); text("g^{b}", 250, 76, {size:32, weight:700, color:C.s3}); text("and would need", 170, 122, {size:13, color:C.ink2, a:p("eve", .4)});
    const a = p("eve", .42); arrow(90, 92, 90, 176, {color:C.dim, p:a}); arrow(250, 92, 250, 176, {color:C.dim, p:a}); text("a", 90, 206, {size:32, weight:700, color:C.dim, a}); text("b", 250, 206, {size:32, weight:700, color:C.dim, a});
    const n = p("eve", .7); for (const x of [90, 250]) { line(x - 11, 124, x + 11, 146, {color:C.s2, w:5, p:n}); line(x + 11, 124, x - 11, 146, {color:C.s2, w:5, p:n}); } text("no fast way", 170, 206, {size:14.5, weight:700, color:C.s2, a:n});
  });
  part("flaw", "end", () => {
    face(70, 90, "Alice", C.s1); const q = p("flaw", .4); face(270, 90, "", C.s3, 1 - q); face(270, 90, "", C.dim, q); text("Bob?", 270, 136, {size:14, weight:700}); text("g^{ab}", 170, 70, {size:20, weight:700}); line(104, 88, 236, 88, {color:C.s2, w:4});
    const s = p("flaw", .8); box(80, 178, 180, 42, {color:C.s3, w:2, a:s}); text("+ a signature", 170, 205, {size:16, weight:700, a:s});
  });
  part("end", null, () => {
    box(46, 44, 248, 166, {color:C.ink2, fill:C.card, w:2, r:14}); line(46, 80, 294, 80, {color:C.ink2, w:1.5}); for (let i = 0; i < 3; i++) dot(64 + i * 15, 62, 4, {color:C.dim}); box(118, 52, 160, 20, {fill:C.grid, r:10});
    const q = p("end", .5); box(131, 126, 78, 56, {fill:C.s1, r:10}); curve([...Array(21)].map((_, i) => { const a = Math.PI + i / 20 * Math.PI; return [170 + 22 * Math.cos(a), mix(108, 124, q) + 20 * Math.sin(a)]; }), {color:C.s1, w:7}); text("g^{ab}", 170, 161, {size:20, weight:700, color:C.card});
  });
});
