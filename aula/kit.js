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
  addEventListener("error", e => post({error: e.message || "error"}));
  addEventListener("unhandledrejection", e => post({error: String(e.reason)}));
  new ResizeObserver(() => post({h: Math.ceil(root.getBoundingClientRect().height)})).observe(root);
  return {W, C, root, opts: window.AULA_OPTS || {}, still, el, set, html, svg, canvas, drag, slider, button, read, legend, caption, loop,
    solved() { if (!solvedOnce) { solvedOnce = true; post({solved: 1}); } }};
})();
