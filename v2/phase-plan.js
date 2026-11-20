/* phase-plan.js: motion-phase tag list -> what the card schedules (seconds on the play clock). UMD: PhasePlan.
   derive(tags) -> {lanes:{t0,T}|null, letters:[[t0,t1]..], sweepAt, sweepEnd, tight:{t0,t1,revertAt}|null, msg2At, msg2End, anchor, total}; anchor = ms-clock s where letters are locked (lanes end, else last letters end, else 0); absent effect = null/[].
   parallaxShift / radialWave are accepted by the grammar but not scheduled yet. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./motion-phases.js'));
  else root.PhasePlan = factory(root.MotionPhases);
})(typeof self !== 'undefined' ? self : this, function (MP) {
  'use strict';
  /* strict clock: every effect spans exactly its phase [t0,t1]; card length = sum of phases */
  var DEFAULT = ['phase:4s', 'lettersRotate', 'slidingLanes', 'phase:1s', 'lightSweep', 'phase:1.5s', 'tightSpacing', 'revealMsg2'];
  var SPANNED = { cubesRotate: 'cubes', crawl: 'crawl', blurBg: 'blurBg' };  // effect chips -> derive() field (replace the old global S.cubes/crawl/blur)
  function derive(tags) {
    var p = { lanes: null, letters: [], sweepAt: null, sweepEnd: null, tight: null, msg2At: null, msg2End: null, cubes: null, crawl: null, blurBg: null, anchor: 0, total: MP.totalDuration(tags) };
    MP.phasesToTimeline(tags).forEach(function (e) {
      if (e.effect === 'lettersRotate') p.letters.push([e.t0, e.t1]);
      else if (e.effect === 'slidingLanes' && !p.lanes) p.lanes = { t0: e.t0, T: e.t1 - e.t0 };
      else if (e.effect === 'lightSweep' && p.sweepAt === null) { p.sweepAt = e.t0; p.sweepEnd = e.t1; }
      else if (e.effect === 'tightSpacing' && !p.tight) p.tight = { t0: e.t0, t1: e.t1, revertAt: e.revertAt };
      else if (SPANNED[e.effect] && !p[SPANNED[e.effect]]) p[SPANNED[e.effect]] = { t0: e.t0, t1: e.t1, params: e.params };
      else if (e.effect === 'revealMsg2' && p.msg2At === null) { p.msg2At = e.t0; p.msg2End = e.t1; }
    });
    p.anchor = p.lanes ? p.lanes.t0 + p.lanes.T : p.letters.length ? p.letters[p.letters.length - 1][1] : 0;
    return p;
  }
  function lettersOn(p, ms) { return p.letters.some(function (r) { return ms >= r[0] * 1000 && ms < r[1] * 1000; }); }
  /* new tag list where 0-based phase i lasts `sec` s (clamped 0.5..10); a leading-effect (implicit) phase gets an explicit tag; bad i = unchanged */
  function setPhaseDur(tags, i, sec) {
    var list = MP.normalize(tags), dur = 'phase:' + Math.round(Math.max(0.5, Math.min(10, sec)) * 10) / 10 + 's', n = -1, k;
    if (list.length && list[0].indexOf('phase:') !== 0) { list.unshift('phase:3s'); }
    for (k = 0; k < list.length; k++) if (list[k].indexOf('phase:') === 0 && ++n === i) { list[k] = dur; return MP.normalize(list); }
    return MP.normalize(tags);
  }
  /* the phase holding the first slidingLanes lasts T s; unchanged without lanes */
  function setLanesDur(tags, T) {
    var list = MP.normalize(tags), at = -1, i;
    for (i = 0; i < list.length; i++) {
      if (list[i].indexOf('phase:') === 0) at++;
      else if (list[i] === 'slidingLanes') return setPhaseDur(list, Math.max(at, 0), T);
    }
    return list;
  }
  /* one row per effect: {effect, phase (0-based), t0, t1} */
  function stages(tags) {
    return MP.phasesToTimeline(tags).map(function (e) { return { effect: e.effect, phase: e.phase - 1, t0: e.t0, t1: e.t1 }; });
  }
  /* strict clock -> card-timing.timeline() opts: every stage span is its phase span, anchored at p.anchor (never the sim lock) */
  function clockOpts(p, dec) {
    var a = p.anchor * 1000, ms = function (x) { return Math.round(x * 1000); };
    return { lockedAt: a,
      lockedHoldMs: p.sweepAt === null ? 100 : Math.max(0, ms(p.sweepAt) - a),
      cubesFadeMs: p.sweepAt === null ? 400 : ms(p.sweepEnd - p.sweepAt),
      slideMs: p.tight ? ms(p.tight.t1 - p.tight.t0) : 1000,
      secondaryDelayMs: p.msg2At === null ? 0 : Math.max(0, ms(p.msg2At) - a),
      secondaryMs: p.msg2At === null ? (dec ? 1600 : 900) : ms(p.msg2End - p.msg2At),
      tightStartMs: p.tight ? ms(p.tight.t0) : 0, tightRevertMs: p.tight && p.tight.revertAt !== null ? ms(p.tight.revertAt) : null };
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
  return { bounds: bounds, windowBounds: windowBounds, DEFAULT: DEFAULT, derive: derive, lettersOn: lettersOn, setLanesDur: setLanesDur, setPhaseDur: setPhaseDur, stages: stages, clockOpts: clockOpts };
});
