// TimelineDirector core (TL1). Pure: no DOM, no globals, no clock of its own. The host feeds time via advance(nowMs).
// Machine contract: { setProgress(p, dt?), span(from, to) -> natural seconds at speed 1 }.
const DT_MAX = 100; // ms; longer gaps (hidden tab, stall) are clamped
export const SPEED = 1.5; // global playback rate of every Segment (the one knob: 1.5 = 1.5x faster); multiplies each spec.speed

export function createTimelineDirector() {
  let active = [];            // playing segment nodes, play order
  const byMachine = new Map(); // machine -> its playing segment node
  const writes = new Map();    // machine -> p, since the last advance returned
  let queue = [];              // finished nodes whose `then` is due: { fn, carry }
  let deferred = [];           // `then`s of zero-duration (seek) finishes: moved into queue at the NEXT advance
  let deferring = false;
  let last = null;             // last nowMs; null = next advance is a fresh frame (dt 0)
  let stillFlag = false;
  let carryList = null;        // segments started inside a `then`, stepped with the carried overshoot

  const write = (m, p, dt) => { m.setProgress(p, dt); writes.set(m, p); };

  // End a node. state: done | cancelled | superseded. `then` runs on done only, and never while still.
  function finish(node, state, carry = 0) {
    if (node.state !== "playing") return;
    node.state = state;
    node.handle.state = state;
    if (state === "done" && node.then && !stillFlag) (deferring ? deferred : queue).push({ fn: node.then, carry });
    const par = node.parent;
    if (par && par.state === "playing") {
      if (state === "done") { if (++par.doneCount === par.n) finish(par, "done", carry); }
      else if (state === "superseded") finish(par, "superseded");
    }
  }

  function drop(seg) {
    active = active.filter(s => s !== seg);
    if (byMachine.get(seg.machine) === seg) byMachine.delete(seg.machine);
  }

  function mkNode(then, parent) {
    const node = { state: "playing", then, parent, handle: null, doneCount: 0, n: 0 };
    node.handle = {
      duration: 0, state: "playing",
      cancel() { cancelNode(node); },
    };
    return node;
  }

  function cancelNode(node) {
    if (node.state !== "playing") return;
    node.state = "cancelled";
    node.handle.state = "cancelled";
    if (node.seg) drop(node.seg);
    for (const c of node.kids || []) cancelNode(c);
    // a cancelled child never reports to its parent (parent is already not playing)
  }

  function startSeg(spec, parent) {
    const node = mkNode(spec.then, parent);
    const m = spec.machine, from = spec.from ?? 0, to = spec.to ?? 1, speed = (spec.speed ?? 1) * SPEED;
    const prev = byMachine.get(m);
    if (prev) { drop(prev); finish(prev.node, "superseded"); }
    const nat = from === to ? 0 : m.span(from, to);
    const seek = stillFlag || !(speed > 0) || !(nat > 0) || !Number.isFinite(nat);
    if (seek) {
      write(m, to);                    // instant seek (or still): one write of `to`
      node.handle.duration = 0;
      deferring = true;                // then dropped by finish when still; else runs on the NEXT advance
      try { finish(node, "done"); } finally { deferring = false; }
      return node;
    }
    write(m, from);                    // the start frame draws `from`
    const seg = { machine: m, from, to, speed, nat, el: 0, node };
    node.seg = seg;
    node.handle.duration = nat / speed;
    active.push(seg); byMachine.set(m, seg);
    if (carryList) carryList.push(seg);
    return node;
  }

  function startNode(spec, parent) {
    if (!spec.all) return startSeg(spec, parent);
    const node = mkNode(spec.then, parent);
    node.kids = []; node.n = spec.all.length;
    for (const s of spec.all) {
      if (node.state !== "playing") break;
      const kid = startNode(s, node);
      node.kids.push(kid);
      node.handle.duration = Math.max(node.handle.duration, kid.handle.duration);
    }
    if (node.n === 0) finish(node, "done");
    return node;
  }

  function step(seg, dt) {
    const m = seg.machine;
    seg.el += dt * seg.speed;
    if (seg.el >= seg.nat) {
      write(m, seg.to, dt);
      drop(seg);
      finish(seg.node, "done", (seg.el - seg.nat) / seg.speed);
    } else write(m, seg.from + (seg.to - seg.from) * (seg.el / seg.nat), dt);
  }

  // A `then` that throws escapes advance() (no catch): that call returns no writes (they stay buffered and come out of the
  // next advance), carry for that then is lost, thens still queued run at the next advance. The host decides whether to wrap.
  const td = {
    advance(nowMs /*, y, vh: unused in TL1 */) {
      const dt = last === null ? 0 : Math.min(Math.max(nowMs - last, 0), DT_MAX) / 1000;
      last = nowMs;
      for (const seg of active.slice()) step(seg, dt);
      queue.push(...deferred); deferred = [];
      while (queue.length) {
        const { fn, carry } = queue.shift();
        carryList = [];
        try { fn(); } finally { var started = carryList; carryList = null; }
        if (carry > 0) for (const seg of started) if (seg.node.state === "playing") step(seg, carry);
      }
      const out = [...writes];
      writes.clear();
      return out;
    },
    play(spec) { return startNode(spec, null).handle; },
    get still() { return stillFlag; },
    set still(v) {
      v = !!v;
      if (v === stillFlag) return;
      stillFlag = v; last = null;      // toggle = fresh frame, dt 0
      if (v) {
        for (const seg of active.slice()) { write(seg.machine, seg.to); drop(seg); finish(seg.node, "done"); }
        queue = []; deferred = [];     // no motion, no chain
      }
    },
  };
  return td;
}
