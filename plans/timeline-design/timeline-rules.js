/* timeline-rules.js: placement rules for the Timeline (gantt) model. Pure, no DOM. UMD: TimelineRules.
   chip = {id, kind, lane: 'm'|'s', start: s >= 0, duration: s >= MIN_DURATION}; timeline = chip[] (sorted by start).
   Design: plans/timeline-design/DESIGN.md. STUB: signatures only. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../../v2/motion-phases.js'));
  else root.TimelineRules = factory(root.MotionPhases);
})(typeof self !== 'undefined' ? self : this, function (MP) {
  'use strict';
  var LANES = ['m', 's'];
  var KINDS = MP.EFFECTS.slice();              // 'phase' is gone: every chip has its own start + duration
  var MAX_CHIPS = 16;                          // total over both lanes (Link limit; was ChipPlan MAX_TAGS)
  var MIN_DURATION = 0.5;                      // seconds (was MotionPhases DUR_LO)
  var REPEATABLE = ['lettersRotate'];          // exempt from one-per-kind
  var ONE_PER_KIND_SCOPE = 'lane';             // NEEDS-DECISION: 'lane' (ChipPlan rule) | 'total'
  /* Chips at/after this point are "assign and reveal": Dice get their message. Earliest start of any of these, either lane.
     NEEDS-DECISION (flagged): is revealMsg2 a reveal point too, and is the point per lane or card-wide? */
  var REVEAL_KINDS = ['decode', 'revealMsg2'];
  /* ANSWERED (user): "chips that change x/y position permanently are disabled after reveal (or blocked from moving past a reveal chip)."
     Kinds that change x/y permanently. Unsure (flagged): tightSpacing (lasting compaction?), parallaxShift (retired).
     Not listed: radialWave (springs back), cubesRotate/lettersRotate (face/glyph, not x/y). */
  var UNAVAILABLE_AFTER_REVEAL = ['slidingLanes', 'tightSpacing'];

  /** @param {object[]} timeline @returns {number|null} start of the earliest REVEAL_KINDS chip, null when none */
  function revealAt(timeline) {
    var starts = timeline.filter(function (x) { return REVEAL_KINDS.indexOf(x.kind) !== -1; })
      .map(function (x) { return x.start; });
    return starts.length ? Math.min.apply(null, starts) : null;
  }

  /**
   * Can `chip` sit on `timeline`? A chip with an id already on the timeline is checked as moved (it does not collide with itself).
   * @param {object[]} timeline
   * @param {{id?:string, kind:string, lane:string, start:number, duration:number}} chip
   * @returns {{ok:true}|{ok:false, reason:'bad-lane'|'bad-kind'|'chips-cap'|'one-per-kind'|'after-reveal'}}
   *   'after-reveal': kind in UNAVAILABLE_AFTER_REVEAL and chip end > revealAt(timeline).
   */
  function canPlace(timeline, chip) {
    var others = timeline.filter(function (x) { return x.id !== chip.id; });
    if (LANES.indexOf(chip.lane) === -1) return { ok: false, reason: 'bad-lane' };
    if (KINDS.indexOf(chip.kind) === -1) return { ok: false, reason: 'bad-kind' };
    if (others.length >= MAX_CHIPS) return { ok: false, reason: 'chips-cap' };
    if (REPEATABLE.indexOf(chip.kind) === -1) {
      var clash = others.some(function (x) {
        return x.kind === chip.kind && (ONE_PER_KIND_SCOPE === 'total' || x.lane === chip.lane);
      });
      if (clash) return { ok: false, reason: 'one-per-kind' };
    }
    var reveal = revealAt(others);
    if (UNAVAILABLE_AFTER_REVEAL.indexOf(chip.kind) !== -1 && reveal !== null
        && chip.start + chip.duration > reveal) {
      return { ok: false, reason: 'after-reveal' };
    }
    return { ok: true };
  }

  /**
   * Drag/move clamp for the reveal rule; returns a new chip (input untouched).
   * UNAVAILABLE_AFTER_REVEAL kind: end clamped to <= revealAt (moveStart shifts start, keeping duration; edges trim).
   * REVEAL_KINDS chip: start clamped to >= latest end of UNAVAILABLE_AFTER_REVEAL chips.
   * @param {object[]} timeline @param {object} chip @param {'move'|'start'|'end'} edge @returns {object}
   */
  function clampForReveal(timeline, chip, edge) {
    var out = Object.assign({}, chip);
    if (UNAVAILABLE_AFTER_REVEAL.indexOf(chip.kind) !== -1) {
      var reveal = revealAt(timeline.filter(function (x) { return x.id !== chip.id; }));
      if (reveal === null || chip.start + chip.duration <= reveal) return out;
      if (edge === 'move') out.start = reveal - chip.duration;
      else out.duration = reveal - chip.start;
      return out;
    }
    if (REVEAL_KINDS.indexOf(chip.kind) !== -1) {
      var latest = timeline.filter(function (x) {
        return x.id !== chip.id && UNAVAILABLE_AFTER_REVEAL.indexOf(x.kind) !== -1;
      }).reduce(function (m, x) { return Math.max(m, x.start + x.duration); }, -Infinity);
      if (latest !== -Infinity && out.start < latest) out.start = latest;
    }
    return out;
  }

  return { LANES: LANES, KINDS: KINDS, MAX_CHIPS: MAX_CHIPS, MIN_DURATION: MIN_DURATION, REPEATABLE: REPEATABLE,
    ONE_PER_KIND_SCOPE: ONE_PER_KIND_SCOPE, REVEAL_KINDS: REVEAL_KINDS, UNAVAILABLE_AFTER_REVEAL: UNAVAILABLE_AFTER_REVEAL,
    revealAt: revealAt, canPlace: canPlace, clampForReveal: clampForReveal };
});
