/* circuitboard-layout.js: random non-overlapping component placement on a cols x rows cell grid. UMD: CBLayout.
   placeComponents(cols, rows, rng, params) -> [{id, kind:'ic'|'tri'|'circle', x,y,w,h, rune?, pins:[{id,x,y,net:null}]}]
   Pin cells lie just OUTSIDE the component (access cell); params.gap = min cells between components. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./circuitboard-ic.js'));
  else root.CBLayout = factory(root.CBIc);
})(typeof self !== 'undefined' ? self : this, function (IC) {
  'use strict';
  var KINDS = ['ic', 'ic', 'tri', 'ic', 'ic', 'circle'];

  function sizeOf(kind, rng) {
    if (kind !== 'ic') return [3, 3];
    return [4 + Math.floor(rng() * 3), 4 + Math.floor(rng() * 2)];
  }
  function apart(a, b, gap) {
    return a.x + a.w + gap <= b.x || b.x + b.w + gap <= a.x || a.y + a.h + gap <= b.y || b.y + b.h + gap <= a.y;
  }
  // candidate access cells, one per edge cell (ic) or one per side midpoint (mystery)
  function pinCells(c, rng) {
    var out = [], i;
    if (c.kind !== 'ic') {
      var mx = c.x + 1, my = c.y + 1;
      return [[c.x - 1, my], [c.x + c.w, my], [mx, c.y - 1], [mx, c.y + c.h]].filter(function () { return rng() < 0.85; });
    }
    for (i = 0; i < c.h; i++) { out.push([c.x - 1, c.y + i]); out.push([c.x + c.w, c.y + i]); }
    for (i = 0; i < c.w; i++) { out.push([c.x + i, c.y - 1]); out.push([c.x + i, c.y + c.h]); }
    return out.filter(function (_, k) { return k % 3 !== 2; });
  }
  function placeComponents(cols, rows, rng, params) {
    var gap = params.gap == null ? 4 : params.gap, tries = params.placeTries == null ? 4000 : params.placeTries;
    var comps = [], t, n = 0;
    for (t = 0; t < tries; t++) {
      var kind = KINDS[n % KINDS.length], sz = sizeOf(kind, rng);
      var c = { id: 'c' + n, kind: kind, w: sz[0], h: sz[1], x: 0, y: 0 };
      c.x = 1 + Math.floor(rng() * Math.max(1, cols - c.w - 1));
      c.y = 1 + Math.floor(rng() * Math.max(1, rows - c.h - 1));
      if (c.x + c.w >= cols || c.y + c.h >= rows) continue;
      if (comps.some(function (o) { return !apart(c, o, gap); })) continue;
      if (kind === 'ic') c.rune = IC.makeRune(rng, params);
      c.pins = pinCells(c, rng).map(function (p, i) { return { id: c.id + '.' + i, x: p[0], y: p[1], net: null }; });
      if (c.pins.length < 2) continue;
      comps.push(c); n++;
    }
    return comps;
  }
  return { placeComponents: placeComponents };
});
