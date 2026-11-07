/* phase-plan.js: motion-phase tag list -> what the card schedules (seconds on the play clock). UMD: PhasePlan.
   derive(tags) -> {lanes:{t0,T}|null, letters:[[t0,t1]..], sweepAt, tight:{t0,revertAt}|null, msg2At, total}; absent effect = null/[].
   parallaxShift / radialWave are accepted by the grammar but not scheduled yet. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./motion-phases.js'));
  else root.PhasePlan = factory(root.MotionPhases);
})(typeof self !== 'undefined' ? self : this, function (MP) {
  'use strict';
  /* one 10 s phase with every effect = the pre-phases defaults (lanes off); post-lock effects start at lock, since phase time is an earliest start */
  var DEFAULT = ['phase:10s', 'lettersRotate', 'lightSweep', 'tightSpacing', 'revealMsg2'];
  function derive(tags) {
    var p = { lanes: null, letters: [], sweepAt: null, tight: null, msg2At: null, total: MP.totalDuration(tags) };
    MP.phasesToTimeline(tags).forEach(function (e) {
      if (e.effect === 'lettersRotate') p.letters.push([e.t0, e.t1]);
      else if (e.effect === 'slidingLanes' && !p.lanes) p.lanes = { t0: e.t0, T: e.t1 - e.t0 };
      else if (e.effect === 'lightSweep' && p.sweepAt === null) p.sweepAt = e.t0;
      else if (e.effect === 'tightSpacing' && !p.tight) p.tight = { t0: e.t0, revertAt: e.revertAt };
      else if (e.effect === 'revealMsg2' && p.msg2At === null) p.msg2At = e.t0;
    });
    return p;
  }
  function lettersOn(p, ms) { return p.letters.some(function (r) { return ms >= r[0] * 1000 && ms < r[1] * 1000; }); }
  /* new tag list where the phase holding the first slidingLanes lasts T s (0.5..10); unchanged without lanes */
  function setLanesDur(tags, T) {
    var list = MP.normalize(tags), dur = 'phase:' + Math.round(Math.max(0.5, Math.min(10, T)) * 10) / 10 + 's', at = -1, i;
    for (i = 0; i < list.length; i++) {
      if (list[i].indexOf('phase:') === 0) at = i;
      else if (list[i] === 'slidingLanes') { var out = list.slice(); if (at >= 0) out[at] = dur; else out.unshift(dur); return MP.normalize(out); }
    }
    return list;
  }
  /* phase boundaries in seconds: [0, end of phase 1, ..., total]; [] without phases. These are the scrub tick marks */
  function bounds(tags) {
    var ph = MP.buildPhases(tags);
    return ph.length ? [0].concat(ph.map(function (x) { return x.t1; })) : [];
  }
  /* bounds -> window starting t0 (s) lasting T (s): relative, clipped to [0,T], with both edges */
  function windowBounds(b, t0, T) {
    var out = [0]; b.forEach(function (x) { var r = x - t0; if (r > 0 && r < T) out.push(r); });
    return out.concat(T > 0 ? [T] : []);
  }
  return { bounds: bounds, windowBounds: windowBounds, DEFAULT: DEFAULT, derive: derive, lettersOn: lettersOn, setLanesDur: setLanesDur };
});
