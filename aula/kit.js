/* Aula visual kit. Every file in aula/visuals/ runs inside a sandboxed iframe with this
   kit loaded as `K`. No network, no storage, no access to the app. See SYSTEM.md, "Aula". */
const K = (() => {
  const NS = "http://www.w3.org/2000/svg", W = 340, root = document.getElementById("viz");
  const css = n => getComputedStyle(document.documentElement).getPropertyValue("--" + n).trim();
  const C = {};
  for (const n of ["ink", "ink2", "muted", "paper", "card", "rule", "grid", "accent", "up", "down", "dim", "s1", "s2", "s3"]) C[n] = css(n);
  const post = m => parent.postMessage({aula: 1, ...m}, "*");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let solvedOnce = false, row = null;
  const html = (tag, cls, text, to = root) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; to.appendChild(e); return e; };
  const set = (e, a) => { for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); return e; };
  function el(to, tag, attrs = {}, text) { const e = set(document.createElementNS(NS, tag), attrs); if (text != null) e.textContent = text; to.appendChild(e); return e; }
  function svg(h, label = "") { return set(el(root, "svg", {viewBox: `0 0 ${W} ${h}`, role: "img", "aria-label": label}), {}); }
  function canvas(h, label = "") {
    const cv = html("canvas"); set(cv, {role: "img", "aria-label": label});
    const o = {cv, ctx: cv.getContext("2d"), w: W, h, ondraw: null};
    const fit = () => { const w = cv.clientWidth || W, d = Math.min(3, devicePixelRatio || 1), k = w * d / W; cv.width = Math.round(W * k); cv.height = Math.round(h * k); o.ctx.setTransform(k, 0, 0, k, 0, 0); o.ondraw?.(); };
    cv.style.aspectRatio = `${W}/${h}`; new ResizeObserver(fit).observe(cv); fit(); return o;
  }
  // pointer position in the drawing's own units; the handle blocks page scrolling, nothing else does
  function drag(svgEl, handle, move) {
    handle.style.touchAction = "none"; handle.style.cursor = "grab";
    const at = e => { const r = svgEl.getBoundingClientRect(), k = r.width / W; move((e.clientX - r.left) / k, (e.clientY - r.top) / k); };
    handle.addEventListener("pointerdown", e => { e.preventDefault(); handle.setPointerCapture(e.pointerId); handle.dataset.on = 1; });
    handle.addEventListener("pointermove", e => { if (handle.dataset.on) at(e); });
    for (const n of ["pointerup", "pointercancel"]) handle.addEventListener(n, () => delete handle.dataset.on);
  }
  function slider({label, min, max, step = 1, value, fmt = v => v, on, color}) {
    const l = html("label", "sl"), top = html("span", "st", null, l), name = html("span", "", label, top), out = html("b", "", fmt(value), top);
    const i = html("input", "", null, l); set(i, {type: "range", min, max, step}); i.value = value; if (color) i.style.setProperty("--c", color);
    const upd = () => { out.textContent = fmt(+i.value); i.setAttribute("aria-valuetext", fmt(+i.value)); };
    i.addEventListener("input", () => { upd(); on?.(+i.value); }); upd();
    return {get value() { return +i.value; }, set value(v) { i.value = v; upd(); }, el: l, name};
  }
  function button(label, on, primary) {
    if (!row || row !== root.lastElementChild) row = html("div", "btns");
    const b = html("button", primary ? "p" : "", label, row); b.type = "button"; b.addEventListener("click", on); return b;
  }
  const read = () => { const e = html("p", "read"); e.setAttribute("aria-live", "polite"); return e; };
  const legend = items => { const l = html("div", "leg"); for (const [c, t, ring] of items) { const s = html("span", "", null, l), i = html("i", "", null, s); ring ? i.style.border = `2px solid ${c}` : i.style.background = c; s.append(t); } return l; };
  const caption = t => html("p", "cap", t);
  function loop(fn) { // fn(seconds since the last frame)
    let on = false, last = 0;
    const f = t => { if (!on) return; const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; if (fn(dt) === false) on = false; else requestAnimationFrame(f); };
    return {start() { if (!on) { on = true; last = performance.now(); requestAnimationFrame(f); } }, stop() { on = false; }, get on() { return on; }};
  }
  function sha256(str) { // hex fingerprint of a text (FIPS 180-4); crypto.subtle isn't available in the sandbox
    if (!sha256.k) { const f = x => (x - Math.floor(x)) * 2 ** 32 | 0; sha256.k = []; sha256.h = []; for (let n = 2; sha256.k.length < 64; n++) { let q = true; for (let d = 2; d * d <= n; d++) if (n % d === 0) { q = false; break; } if (q) { if (sha256.h.length < 8) sha256.h.push(f(Math.sqrt(n))); sha256.k.push(f(Math.cbrt(n))); } } }
    const k = sha256.k, H = sha256.h.slice(), b = [...new TextEncoder().encode(str)], len = b.length * 8, w = new Int32Array(64), r = (x, n) => x >>> n | x << 32 - n; b.push(128); while (b.length % 64 !== 56) b.push(0); for (let i = 7; i >= 0; i--) b.push(Math.floor(len / 2 ** (8 * i)) & 255);
    for (let o = 0; o < b.length; o += 64) {
      for (let i = 0; i < 64; i++) w[i] = i < 16 ? b[o + 4 * i] << 24 | b[o + 4 * i + 1] << 16 | b[o + 4 * i + 2] << 8 | b[o + 4 * i + 3] : w[i - 16] + (r(w[i - 15], 7) ^ r(w[i - 15], 18) ^ w[i - 15] >>> 3) + w[i - 7] + (r(w[i - 2], 17) ^ r(w[i - 2], 19) ^ w[i - 2] >>> 10) | 0;
      let [a, B, c, d, e, f, g, h] = H;
      for (let i = 0; i < 64; i++) { const t1 = h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + (e & f ^ ~e & g) + k[i] + w[i] | 0, t2 = (r(a, 2) ^ r(a, 13) ^ r(a, 22)) + (a & B ^ a & c ^ B & c) | 0; h = g; g = f; f = e; e = d + t1 | 0; d = c; c = B; B = a; a = t1 + t2 | 0; }
      [a, B, c, d, e, f, g, h].forEach((v, i) => H[i] = H[i] + v | 0);
    }
    return H.map(v => (v >>> 0).toString(16).padStart(8, "0")).join("");
  }
  /* A talk is a drawing that depends only on the second it's given: draw(g) runs for every frame. The page owns the voice
     and sends the time. Cues are the keys of the spoken lines, so the drawing stays in step if the voice is recorded again. */
  function talk(draw, h = 250) {
    const o = canvas(h, "Animation for the spoken explanation"), c = o.ctx, L = (window.AULA_OPTS || {}).lines || [], cue = Object.fromEntries(L.map(l => [l.k, l.at])), F = "-apple-system,BlinkMacSystemFont,'SF Pro Text','Segoe UI',system-ui,sans-serif";
    let t = 0, probe = null;
    const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = x => x * x * (3 - 2 * x), mix = (a, b, p) => a + (b - a) * p;
    const at = (k, f = 0) => { if (Array.isArray(k)) [k, f] = k; if (!cue[k]) throw new Error("talk: no line called " + k); return mix(cue[k][0], cue[k][1], f); };
    const faded = (a, fn) => { if (a <= .004) return; const b = c.globalAlpha; c.globalAlpha = b * a; fn(); c.globalAlpha = b; };
    const parts = s => { const out = []; let m; const re = /([\^_])\{([^}]*)\}|([^^_]+|[\^_])/g; while ((m = re.exec(s))) out.push(m[1] ? [m[2], m[1]] : [m[3], ""]); return out; };
    const g = {W, h, C, clamp, ease, mix, at, get t() { return t; }, ctx: c,
      p: (k, f = 0, d = .7) => ease(clamp((t - at(k, f)) / d)),                 // 0→1 from a cue (a fraction f into its line), over d seconds
      lin: (a, b) => clamp((t - at(a)) / (at(b) - at(a))),                      // steady 0→1 between two cues: "key" or ["key", fraction]
      part(from, to, fn) { const a = from == null ? 1 : clamp((t - at(from)) / .45), b = to == null ? 1 : clamp((at(to) - t) / .35); faded(ease(Math.min(a, b)), () => fn(from == null ? t : t - at(from))); },
      fade: faded, rand: i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); },
      text(s, x, y, {size = 14, color = C.ink, weight = 500, align = "center", a = 1, halo, italic} = {}) { // x^{2} and a_{1} work
        if (s === "" || s == null) return;
        faded(a, () => {
          const P = parts(String(s)), f = k => `${italic ? "italic " : ""}${weight} ${k ? size * .68 : size}px ${F}`; let w = 0;
          for (const q of P) { c.font = f(q[1]); q[2] = c.measureText(q[0]).width; w += q[2]; }
          let X = align === "center" ? x - w / 2 : align === "right" ? x - w : x; c.textAlign = "left"; c.textBaseline = "alphabetic";
          if (probe && c.globalAlpha > .45) { const r = [X, y - size * .74, X + w, y + size * .2, String(s)]; if (r[0] < -4 || r[2] > W + 4 || r[1] < -4 || r[3] > h + 4) probe.warn.push(`"${s}" is cut off`); if (size < 11) probe.warn.push(`"${s}" is smaller than 11`); for (const b of probe.box) if (r[0] < b[2] - 1 && b[0] < r[2] - 1 && r[1] < b[3] - 1 && b[1] < r[3] - 1) probe.warn.push(`"${s}" overlaps "${b[4]}"`); probe.box.push(r); }
          for (const [u, k, uw] of P) { c.font = f(k); const Y = y + (k === "^" ? -size * .36 : k === "_" ? size * .2 : 0); if (halo) { c.strokeStyle = C.card; c.lineWidth = 5; c.lineJoin = "round"; c.strokeText(u, X, Y); } c.fillStyle = color; c.fillText(u, X, Y); X += uw; }
        });
      },
      curve(pts, {color = C.s1, w = 2.5, p = 1, a = 1, dash, fill, close} = {}) { // p draws it on, from 0 to 1
        if (p <= 0 || pts.length < 2) return; faded(a, () => {
          const n = (pts.length - 1) * clamp(p), k = Math.floor(n); c.beginPath(); c.moveTo(...pts[0]); for (let i = 1; i <= k; i++) c.lineTo(...pts[i]);
          if (k < pts.length - 1 && n > k) c.lineTo(mix(pts[k][0], pts[k + 1][0], n - k), mix(pts[k][1], pts[k + 1][1], n - k)); if (close) c.closePath();
          if (fill) { c.fillStyle = fill; c.fill(); } if (w) { c.strokeStyle = color; c.lineWidth = w; c.lineCap = c.lineJoin = "round"; c.setLineDash(dash || []); c.stroke(); c.setLineDash([]); }
        });
      },
      line(x1, y1, x2, y2, q = {}) { g.curve([[x1, y1], [x2, y2]], q); },
      arrow(x1, y1, x2, y2, q = {}) {
        const {p = 1, color = C.ink, w = 2.5, a = 1} = q; if (p <= .02) return; const X = mix(x1, x2, p), Y = mix(y1, y2, p), d = Math.atan2(y2 - y1, x2 - x1), k = Math.min(6 + w * 1.6, Math.hypot(X - x1, Y - y1));
        g.line(x1, y1, X - Math.cos(d) * k * .7, Y - Math.sin(d) * k * .7, {...q, p: 1, color, w}); g.curve([[X, Y], [X - k * Math.cos(d - .42), Y - k * Math.sin(d - .42)], [X - k * Math.cos(d + .42), Y - k * Math.sin(d + .42)]], {fill: color, w: 0, a, close: true});
      },
      dot(x, y, r, {color = C.s1, ring, w = 2, a = 1} = {}) { if (r <= 0) return; faded(a, () => { c.beginPath(); c.arc(x, y, r, 0, 7); if (color) { c.fillStyle = color; c.fill(); } if (ring) { c.strokeStyle = ring; c.lineWidth = w; c.stroke(); } }); },
      box(x, y, bw, bh, {color, fill, w = 1.5, r = 8, a = 1} = {}) { if (bw <= 0 || bh <= 0) return; faded(a, () => { c.beginPath(); c.roundRect(x, y, bw, bh, Math.min(r, bw / 2, bh / 2)); if (fill) { c.fillStyle = fill; c.fill(); } if (color) { c.strokeStyle = color; c.lineWidth = w; c.stroke(); } }); },
    };
    o.ondraw = () => { c.globalAlpha = 1; c.clearRect(0, 0, W, h); draw(g); };
    addEventListener("message", e => {
      if (e.source !== parent || typeof e.data?.t !== "number") return; t = e.data.t;
      if (e.data.check) { probe = {box: [], warn: []}; o.ondraw(); post({checked: e.data.check, warn: [...new Set(probe.warn)]}); probe = null; } else o.ondraw();
    });
    o.ondraw();
  }
  addEventListener("error", e => post({error: e.message || "error"}));
  addEventListener("unhandledrejection", e => post({error: String(e.reason)}));
  new ResizeObserver(() => post({h: Math.ceil(root.getBoundingClientRect().height)})).observe(root);
  return {W, C, root, opts: window.AULA_OPTS || {}, still, el, set, html, svg, canvas, drag, slider, button, read, legend, caption, loop, talk, sha256,
    solved() { if (!solvedOnce) { solvedOnce = true; post({solved: 1}); } }};
})();
