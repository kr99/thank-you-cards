/* slot-letters.js: letters belong to grid slots, cubes are anonymous. UMD: SlotLetters.
   finalSlots(plan) -> Map cubeId -> slot index (y*C+x) of the packed grid at t=T (cubes that left the board are absent).
   revealDelayTicks(T, tickMs) -> sim startDelay so the reveal cascade starts when the lanes window ends (0 when no lanes). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./lanes4.js'));
  else root.SlotLetters = factory(root.Lanes4);
})(typeof self !== 'undefined' ? self : this, function (L4) {
  'use strict';
  function finalSlots(plan) {
    var m = new Map();
    L4.sampleLanes4(plan, plan.T).forEach(function (o) { m.set(o.id, Math.round(o.y) * plan.C + Math.round(o.x)); });
    return m;
  }
  function revealDelayTicks(T, tickMs) { return T > 0 ? Math.ceil(T * 1000 / tickMs) : 0; }
  return { finalSlots: finalSlots, revealDelayTicks: revealDelayTicks };
});
