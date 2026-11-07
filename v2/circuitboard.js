/* circuitboard.js: two-layer circuit board plan (components, routed traces, vias). UMD: CircuitBoard. NOT wired into the card.
   planBoard({w,h,seed,params}) -> {cols,rows,cell,params,components,nets,traces,vias,stats:{coverage}}
   params: cell(10) coverage(.68 target) gap(4) outerSymbols innerSymbols innerChance(.5) pulseChain(.4) extraTries(1500)
   Deps (load order in browser): circuitboard-ic, -layout, -route, -pulse. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./circuitboard-ic.js'), require('./circuitboard-layout.js'), require('./circuitboard-route.js'), require('./circuitboard-pulse.js'));
  } else root.CircuitBoard = factory(root.CBIc, root.CBLayout, root.CBRoute, root.CBPulse);
})(typeof self !== 'undefined' ? self : this, function (IC, Layout, Route, Pulse) {
  'use strict';
  var DEFAULTS = { cell: 10, coverage: 0.68, extraTries: 1500, pulseChain: 0.4 };

  function shuffle(a, rng) {
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function addCells(set, points) {
    set.add(points[0][0] + ',' + points[0][1]);
    for (var i = 1; i < points.length; i++) {
      var p = points[i - 1], q = points[i], dx = Math.sign(q[0] - p[0]), dy = Math.sign(q[1] - p[1]);
      for (var x = p[0], y = p[1]; x !== q[0] || y !== q[1];) { x += dx; y += dy; set.add(x + ',' + y); }
    }
  }
  function compCells(set, c) {
    for (var x = c.x; x < c.x + c.w; x++) for (var y = c.y; y < c.y + c.h; y++) set.add(x + ',' + y);
  }

  function planBoard(o) {
    var params = Object.assign({}, DEFAULTS, o.params || {}), rng = IC.rngOf(o.seed);
    var cols = Math.floor(o.w / params.cell), rows = Math.floor(o.h / params.cell);
    var comps = Layout.placeComponents(cols, rows, rng, params);
    var grid = Route.createGrid(cols, rows, comps), compOf = {}, nets = [], occ = new Set();
    comps.forEach(function (c) { compCells(occ, c); c.pins.forEach(function (p) { compOf[p.id] = c; }); });

    // try to connect pin pa to a free pin on another component (farthest-biased); returns true on success
    function tryNet(pa) {
      if (pa.net != null) return false;
      var cands = [];
      comps.forEach(function (c) { if (c !== compOf[pa.id]) c.pins.forEach(function (q) { if (q.net == null) cands.push(q); }); });
      shuffle(cands, rng);
      cands = cands.slice(0, 10).sort(function (p, q) {
        return (Math.abs(q.x - pa.x) + Math.abs(q.y - pa.y)) - (Math.abs(p.x - pa.x) + Math.abs(p.y - pa.y));
      });
      for (var i = 0; i < Math.min(cands.length, 6); i++) {
        var id = nets.length + 1, r = Route.routeNet(grid, id, pa, cands[i]);
        if (!r) continue;
        pa.net = cands[i].net = id;
        nets.push({ id: id, a: pa.id, b: cands[i].id, runs: r.runs, vias: r.vias });
        r.runs.forEach(function (run) { addCells(occ, run.points); });
        return true;
      }
      return false;
    }
    shuffle(comps.slice(), rng).forEach(function (c) { // phase 1: every component gets a net
      if (c.pins.some(function (p) { return p.net != null; })) return;
      var pins = shuffle(c.pins.slice(), rng);
      for (var i = 0; i < pins.length && !tryNet(pins[i]); i++);
    });
    comps = comps.filter(function (c) { return c.pins.some(function (p) { return p.net != null; }); });
    occ.clear(); // dropped (unroutable) components no longer count
    comps.forEach(function (c) { compCells(occ, c); });
    nets.forEach(function (n) { n.runs.forEach(function (r) { addCells(occ, r.points); }); });
    var all = [].concat.apply([], comps.map(function (c) { return c.pins; }));
    for (var t = 0; t < params.extraTries && occ.size / (cols * rows) < params.coverage; t++) { // phase 2: densify
      var free = all.filter(function (p) { return p.net == null; });
      if (!free.length) break;
      tryNet(free[Math.floor(rng() * free.length)]);
    }
    return finish(cols, rows, params, comps, nets, occ);
  }

  function finish(cols, rows, params, comps, nets, occ) {
    var traces = [], vias = [];
    nets.forEach(function (n) {
      n.runs.forEach(function (r) { traces.push({ net: n.id, layer: r.layer, points: r.points }); });
      n.vias.forEach(function (v) { vias.push({ x: v[0], y: v[1], net: n.id }); });
    });
    return { cols: cols, rows: rows, cell: params.cell, params: params, components: comps, nets: nets, traces: traces, vias: vias,
      stats: { coverage: occ.size / (cols * rows) } };
  }

  return { planBoard: planBoard, pulsePath: Pulse.pulsePath, rngOf: IC.rngOf, SYMBOLS_OUTER: IC.SYMBOLS_OUTER, SYMBOLS_INNER: IC.SYMBOLS_INNER };
});
