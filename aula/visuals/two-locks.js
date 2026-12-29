// Old lock, new lock: both on one door, or a door each? Predict which vaults hold when a lock breaks.
const {C, el, set} = K, s = K.svg(214, "A vault with one or two doors, their locks, and a coin inside");
// doors: which locks sit on each door. broke: locks that fail. seen: doors whose locks have been shown. safe: the answer.
const Q = [
  {n:"One door, the old lock", doors:[["old"]], broke:["old"], seen:[0], safe:0, why:"The old lock is broken and in plain sight. That's Bitcoin's worry in one picture."},
  {n:"One door, both locks on it", doors:[["old", "new"]], broke:["old"], seen:[0], safe:1, why:"The thief opens the old lock, and the new one still holds the door. He needs <b>both</b>."},
  {n:"Two doors, a lock each", doors:[["old"], ["new"]], broke:["old"], seen:[0], safe:0, why:"He walks in by the old door. The new lock is perfect, and it's on the <b>other</b> door."},
  {n:"One door, both locks on it", doors:[["old", "new"]], broke:["new"], seen:[0], safe:1, why:"This time the newcomer had the flaw, and the old lock saved the coin. You didn't need to know which one would fail."},
  {n:"Two doors, a lock each", doors:[["old"], ["new"]], broke:["old"], seen:[], safe:1, why:"Neither door has been used, so both locks are still in their envelopes. He can't open a lock he hasn't seen. When you do pay, use the new door."},
  {n:"One door, both locks on it", doors:[["old", "new"]], broke:["old", "new"], seen:[0], safe:0, why:"Both gave way, so he's in. That's why it's best if the two rest on <b>different</b> maths: one idea shouldn't open both."}];
let todo = Q.map((_, i) => i), shown = false, ok = 0;
const NAME = {old:"Old lock", new:"New lock"}, COL = {old:C.s1, new:C.s2}, head = el(s, "text", {x:170, y:17, "text-anchor":"middle", "font-size":15, "font-weight":700, fill:C.ink}), g = el(s, "g");
function lock(x, y, k, broken) {
  el(g, "path", {d:`M${x - 9},${y - 8}v-9a9,9 0 0 1 18,0v${broken ? 1 : 9}`, fill:"none", stroke:COL[k], "stroke-width":4, transform:broken ? `rotate(24 ${x - 9} ${y - 8})` : null});
  el(g, "rect", {x:x - 15, y:y - 8, width:30, height:24, rx:5, fill:COL[k]});
  if (broken) el(g, "path", {d:`M${x - 2},${y - 9}l5,8l-7,6l5,12`, fill:"none", stroke:C.card, "stroke-width":3});
}
function envelope(x, y) { el(g, "rect", {x:x - 24, y:y - 16, width:48, height:34, rx:3, fill:C.card, stroke:C.ink2, "stroke-width":2}); el(g, "path", {d:`M${x - 24},${y - 15}l24,18l24,-18`, fill:"none", stroke:C.ink2, "stroke-width":2}); }
function draw() {
  g.replaceChildren(); const q = Q[todo[0]]; head.textContent = q.n;
  el(g, "rect", {x:30, y:28, width:280, height:136, rx:12, fill:C.grid});
  const two = q.doors.length > 1, w = two ? 104 : 130;
  q.doors.forEach((d, i) => {
    const cx = two ? 104 + i * 132 : 170, x = cx - w / 2, sealed = !q.seen.includes(i);
    const open = shown && !sealed && d.every(k => q.broke.includes(k));
    el(g, "rect", {x, y:40, width:w, height:112, rx:6, fill:open ? C.dim : C.card, stroke:C.ink2, "stroke-width":2});
    if (open) el(g, "path", {d:`M${x},40l-13,9v112l13,-9z`, fill:C.card, stroke:C.ink2, "stroke-width":2});
    d.forEach((k, j) => {
      const lx = d.length > 1 ? cx - 32 + j * 64 : cx, bad = q.broke.includes(k);
      if (open) el(g, "text", {x:lx, y:92, "text-anchor":"middle", "font-size":13, "font-weight":700, fill:C.ink}, d.length > 1 ? "" : "open");
      else sealed ? envelope(lx, 84) : lock(lx, 84, k, bad);
      el(g, "text", {x:lx, y:126, "text-anchor":"middle", "font-size":12, "font-weight":600, fill:C.ink}, NAME[k]);
      if (bad) el(g, "text", {x:lx, y:141, "text-anchor":"middle", "font-size":12, "font-weight":700, fill:C.down}, "broken");
    });
    if (open && d.length > 1) el(g, "text", {x:cx, y:92, "text-anchor":"middle", "font-size":13, "font-weight":700, fill:C.ink}, "open");
  });
  el(g, "text", {x:170, y:184, "text-anchor":"middle", "font-size":13, fill:C.ink2}, q.seen.length ? (two ? "You've paid by the old door before: its lock was seen." : "You've paid from here before, so it's all been seen.") : "Never used: every lock is still in its envelope.");
  el(g, "text", {x:170, y:204, "text-anchor":"middle", "font-size":13, "font-weight":700, fill:C.ink}, shown ? (q.safe ? "The coin is still there." : "The coin is gone.") : "Is the coin safe tonight?");
}
const r = K.read(); r.style.minHeight = "66px";
function say(guess) { if (shown) return; shown = true; const q = Q[todo[0]], hit = guess === q.safe; if (hit) ok++; r.innerHTML = `<b>${hit ? "Right." : "Not this time."}</b> ${q.why}${hit ? "" : " It'll come back."}`; draw(); bs(); if (ok === Q.length) { K.solved(); r.innerHTML += " <b>All six.</b>"; } }
function next() { const i = todo.shift(); if (r.textContent.startsWith("Not")) todo.push(i); if (!todo.length) { todo = Q.map((_, k) => k); ok = 0; } shown = false; r.textContent = `${ok} of ${Q.length} right so far.`; draw(); bs(); }
const a = K.button("Safe", () => say(1)), b = K.button("Stolen", () => say(0)), n = K.button("Next vault", next, true);
function bs() { a.style.display = b.style.display = shown ? "none" : ""; n.style.display = shown ? "" : "none"; n.textContent = ok === Q.length ? "Start again" : "Next vault"; }
r.textContent = "The thief opens any broken lock he has seen. One door is enough.";
draw(); bs();
