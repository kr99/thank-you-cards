/* circuitboard-pulse.js: pulse paths along routed nets. UMD: CBPulse.
   pulsePath(plan, startPinId, rng) -> {start, end, segs:[{layer, points, to}]} | null (no routed pin on that component;
   an unrouted pin fires from a random routed sibling, see result.start).
   Each seg is one single-layer polyline in travel order; seg.to = next via id ('v:x,y') or the net's end pin id.
   After arriving, with chance params.pulseChain (default .4) it hops on through another routed pin of the arrival component,
   never ending on the start component. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CBPulse = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var MAX_HOPS = 3;

  function index(plan) {
    if (plan._idx) return plan._idx;
    var pins = {}, compOf = {};
    plan.components.forEach(function (c) { c.pins.forEach(function (p) { pins[p.id] = p; compOf[p.id] = c; }); });
    var idx = { pins: pins, compOf: compOf, nets: {} };
    plan.nets.forEach(function (n) { idx.nets[n.id] = n; });
    Object.defineProperty(plan, '_idx', { value: idx, enumerable: false });
    return idx;
  }
  // one net traversed from pinId -> segs ending at the other pin
  function traverse(net, fromPin) {
    var fwd = net.a === fromPin, runs = fwd ? net.runs : net.runs.slice().reverse(), end = fwd ? net.b : net.a;
    return runs.map(function (r, i) {
      var pts = fwd ? r.points : r.points.slice().reverse();
      var to = i === runs.length - 1 ? end : 'v:' + pts[pts.length - 1][0] + ',' + pts[pts.length - 1][1];
      return { layer: r.layer, points: pts, to: to };
    });
  }
  function pulsePath(plan, startPinId, rng) {
    var ix = index(plan), p0 = ix.pins[startPinId];
    if (!p0) return null;
    var startComp = ix.compOf[startPinId];
    if (p0.net == null) { // unrouted pin: fire from a routed sibling pin instead
      var sib = startComp.pins.filter(function (q) { return q.net != null; });
      if (!sib.length) return null;
      startPinId = sib[Math.floor(rng() * sib.length)].id;
    }
    var chain = plan.params && plan.params.pulseChain != null ? plan.params.pulseChain : 0.4;
    var pin = startPinId, segs = [], end = null;
    for (var hop = 0; hop < MAX_HOPS; hop++) {
      var net = ix.nets[ix.pins[pin].net], hopSegs = traverse(net, pin), arrive = hopSegs[hopSegs.length - 1].to;
      if (ix.compOf[arrive] === startComp) { if (!end) return null; break; }
      segs = segs.concat(hopSegs); end = arrive;
      if (rng() >= chain) break;
      var next = ix.compOf[arrive].pins.filter(function (q) { return q.net != null && q.id !== arrive; });
      if (!next.length) break;
      pin = next[Math.floor(rng() * next.length)].id;
    }
    return { start: startPinId, end: end, segs: segs };
  }
  return { pulsePath: pulsePath };
});
