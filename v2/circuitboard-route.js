/* circuitboard-route.js: two-layer manhattan maze router (Dijkstra/A* with turn + via cost). UMD: CBRoute.
   createGrid(cols, rows, comps) -> grid (components + all pin cells blocked on both layers)
   routeNet(grid, netId>=1, pinA, pinB) -> {runs:[{layer,points}], vias:[[x,y]]} | null; commits cells to the grid on success. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CBRoute = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];
  var TURN = 1, VIA = 6, MAX_POPS = 12000;

  function createGrid(cols, rows, comps) {
    var owner = [new Int32Array(cols * rows), new Int32Array(cols * rows)];
    comps.forEach(function (c) {
      for (var y = c.y; y < c.y + c.h; y++) for (var x = c.x; x < c.x + c.w; x++) owner[0][y * cols + x] = owner[1][y * cols + x] = -1;
      c.pins.forEach(function (p) { owner[0][p.y * cols + p.x] = owner[1][p.y * cols + p.x] = -2; });
    });
    return { cols: cols, rows: rows, owner: owner };
  }

  function heapPush(h, item) { // item = [cost, state]; min-heap on cost
    h.push(item);
    for (var i = h.length - 1; i > 0;) {
      var p = (i - 1) >> 1;
      if (h[p][0] <= h[i][0]) break;
      var t = h[p]; h[p] = h[i]; h[i] = t; i = p;
    }
  }
  function heapPop(h) {
    var top = h[0], last = h.pop();
    if (h.length) {
      h[0] = last;
      for (var i = 0; ;) {
        var l = 2 * i + 1, r = l + 1, m = i;
        if (l < h.length && h[l][0] < h[m][0]) m = l;
        if (r < h.length && h[r][0] < h[m][0]) m = r;
        if (m === i) break;
        var t = h[m]; h[m] = h[i]; h[i] = t; i = m;
      }
    }
    return top;
  }

  function search(grid, net, a, b) {
    var cols = grid.cols, rows = grid.rows, N = cols * rows;
    var ok = function (l, x, y) {
      if (x < 0 || y < 0 || x >= cols || y >= rows) return false;
      var o = grid.owner[l][y * cols + x];
      return o === 0 || o === net || (x === a.x && y === a.y) || (x === b.x && y === b.y);
    };
    var dist = new Float64Array(N * 8).fill(Infinity), prev = new Int32Array(N * 8).fill(-1);
    var heap = [], enc = function (l, x, y, d) { return (((l * rows + y) * cols + x) << 2 | d); };
    var h0 = function (x, y) { return Math.abs(x - b.x) + Math.abs(y - b.y); };
    for (var l = 0; l < 2; l++) for (var d = 0; d < 4; d++) { var s = enc(l, a.x, a.y, d); dist[s] = 0; heapPush(heap, [h0(a.x, a.y), s]); }
    var pops = 0;
    while (heap.length && pops++ < MAX_POPS) {
      var it = heapPop(heap), cur = it[1]; if (it[2] > dist[cur]) continue;
      var d0 = cur & 3, cell = cur >> 2, x = cell % cols, y = ((cell / cols) | 0) % rows, ly = (cell / N) | 0;
      if (x === b.x && y === b.y) return unwind(prev, cur, cols, rows);
      var cd = dist[cur], moves = [];
      for (var k = 0; k < 4; k++) moves.push([ly, x + DX[k], y + DY[k], k, 1 + (k === d0 ? 0 : TURN)]);
      if (ok(1 - ly, x, y)) moves.push([1 - ly, x, y, d0, VIA]);
      for (var m = 0; m < moves.length; m++) {
        var mv = moves[m];
        if (!ok(mv[0], mv[1], mv[2])) continue;
        var ns = enc(mv[0], mv[1], mv[2], mv[3]), nc = cd + mv[4];
        if (nc < dist[ns]) { dist[ns] = nc; prev[ns] = cur; heapPush(heap, [nc + h0(mv[1], mv[2]), ns, nc]); }
      }
    }
    return null;
  }
  function unwind(prev, end, cols, rows) {
    var N = cols * rows, out = [];
    for (var s = end; s !== -1; s = prev[s]) { var c = s >> 2; out.push([c % cols, ((c / cols) | 0) % rows, (c / N) | 0]); }
    return out.reverse();
  }

  // [x,y,layer] cell list -> runs (corner-compressed polylines per layer) + via cells
  function toRuns(cells) {
    var runs = [], vias = [], cur = null;
    cells.forEach(function (c, i) {
      var last = cur && cur.cells[cur.cells.length - 1];
      if (cur && c[2] !== cur.layer) { vias.push([c[0], c[1]]); runs.push(cur); cur = null; }
      if (!cur) cur = { layer: c[2], cells: [] };
      if (!last || last[0] !== c[0] || last[1] !== c[1] || cur.cells.length === 0) cur.cells.push([c[0], c[1]]);
    });
    runs.push(cur);
    runs.forEach(function (r) { r.points = corners(r.cells); delete r.cells; });
    return { runs: runs, vias: vias, all: cells };
  }
  function corners(cs) {
    var out = [cs[0]];
    for (var i = 1; i < cs.length - 1; i++) {
      var p = cs[i - 1], n = cs[i + 1];
      if (n[0] - p[0] !== 0 && n[1] - p[1] !== 0) out.push(cs[i]);
    }
    if (cs.length > 1) out.push(cs[cs.length - 1]);
    return out;
  }

  function routeNet(grid, net, a, b) {
    var cells = search(grid, net, a, b);
    if (!cells) return null;
    var r = toRuns(cells);
    r.all.forEach(function (c) { grid.owner[c[2]][c[1] * grid.cols + c[0]] = net; });
    r.vias.forEach(function (v) { grid.owner[0][v[1] * grid.cols + v[0]] = grid.owner[1][v[1] * grid.cols + v[0]] = net; });
    delete r.all;
    return r;
  }
  return { createGrid: createGrid, routeNet: routeNet };
});
