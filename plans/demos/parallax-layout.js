// Pure parallax math (no DOM). cell=r*cols+c; layout[cell]=die id. Dice carry no message until reveal.
(function (root) {
  const clamp = (v) => Math.min(1, Math.max(0, v));
  const smooth = (v) => v * v * (3 - 2 * v);
  const mod = (a, n) => ((a % n) + n) % n;

  function rng(seed) { // mulberry32
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function tierMap({ cols, rows, period, phase }) {
    const out = [];
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++)
        out.push(Math.floor(mod(c + r * phase, 2 * period) / period));
    return out;
  }

  // Demo A. near die c -> c+P, far die c -> c-P. Collisions -> filler; edge 'exit' pairs exit/enter.
  function tierSwapPlan({ cols, rows, period, phase, edge }) {
    const tier = tierMap({ cols, rows, period, phase });
    const moves = [];
    for (let r = 0; r < rows; r++) {
      const taken = new Set(), exits = [], late = [];
      for (let c = 0; c < cols; c++) {
        const from = r * cols + c, z = tier[from];
        const dx = z ? period : -period, tc = c + dx;
        if ((tc < 0 || tc >= cols) && edge === 'exit') { exits.push({ from, dx, z }); continue; }
        const to = mod(tc, cols);
        if (taken.has(to)) { late.push({ from, c, z }); continue; }
        taken.add(to);
        moves.push({ die: from, from, to: r * cols + to, kind: 'slide', dx, dy: 0, z });
      }
      const free = () => [...Array(cols).keys()].filter((c) => !taken.has(c));
      for (const l of late) { // nearest free cell, tie -> lower col
        const t = free().sort((a, b) => Math.abs(a - l.c) - Math.abs(b - l.c) || a - b)[0];
        taken.add(t);
        moves.push({ die: l.from, from: l.from, to: r * cols + t, kind: 'filler', dx: t - l.c, dy: 0, z: l.z });
      }
      for (const e of exits) { // exit one side, enter at far free cell on the other
        const f = free().sort((a, b) => (e.dx > 0 ? a - b : b - a))[0];
        taken.add(f);
        moves.push({ die: e.from, from: e.from, to: null, kind: 'exit', dx: e.dx, dy: 0, z: e.z });
        moves.push({ die: e.from, from: null, to: r * cols + f, kind: 'enter', dx: e.dx, dy: 0, z: e.z });
      }
    }
    return { moves };
  }

  // Demo B. rowDepth[r] in 0..1 nearness; row r rotates by round(K*nearness) cells.
  function rowTorusPlan({ cols, rows, rowDepth, K }) {
    const moves = [];
    for (let r = 0; r < rows; r++) {
      const k = Math.round(K * rowDepth[r]);
      for (let c = 0; c < cols; c++)
        moves.push({ die: r * cols + c, from: r * cols + c, to: r * cols + mod(c + k, cols), kind: 'slide', dx: k, dy: 0, z: rowDepth[r] });
    }
    return { moves };
  }

  function applyPlan(layout, plan) {
    const next = Array(layout.length).fill(null);
    for (const m of plan.moves) if (m.to !== null) next[m.to] = m.kind === 'enter' ? m.die : layout[m.from];
    return next;
  }

  function checkPlan(layout, plan) {
    const ok = (v, m) => { if (!v) throw new Error('checkPlan: ' + m); };
    const outs = plan.moves.filter((m) => m.from !== null);
    ok(new Set(outs.map((m) => m.from)).size === layout.length, 'every die moves exactly once');
    const ex = plan.moves.filter((m) => m.kind === 'exit'), en = plan.moves.filter((m) => m.kind === 'enter');
    ok(ex.length === en.length && en.every((e) => ex.some((x) => x.die === e.die)), 'exit/enter pairing');
    const fin = applyPlan(layout, plan);
    ok(fin.every((d) => d !== null) && new Set(fin).size === layout.length, 'bijection / no shared cell');
  }

  // Offsets in cells relative to the die's from-cell (enter: relative to its to-cell, starts at -dx).
  function offsetsAt(plan, t, o = {}) {
    const s = o.stagger || 0, yaw = o.yaw || 0, light = o.light || 20;
    return plan.moves.map((m) => {
      const e = smooth(clamp((t - s * (1 - m.z)) / (1 - s)));
      return {
        die: m.die, kind: m.kind, z: m.z,
        x: m.dx * e - (m.kind === 'enter' ? m.dx : 0),
        y: m.dy * e + (m.kind === 'filler' ? -0.6 * Math.sin(Math.PI * e) : 0),
        rotX: m.kind === 'filler' ? 90 * e : 0, rotY: yaw * Math.sin(Math.PI * t),
        scale: 1 + 0.08 * m.z, blur: 2 * (1 - m.z),
        shadowX: m.z * (light - yaw * Math.sin(Math.PI * t)) * 0.3, shadowY: m.z * 4,
      };
    });
  }

  const api = { rng, tierMap, tierSwapPlan, rowTorusPlan, applyPlan, offsetsAt, checkPlan };  if (typeof module !== 'undefined') module.exports = api; else root.PL = api;
})(typeof window !== 'undefined' ? window : globalThis);
