/* timeline.js: Timeline (gantt) edit ops. Pure, immutable: every op returns a NEW timeline sorted by start (stable on ties).
   Unknown id -> the input timeline is returned unchanged. No snapping. UMD: Timeline.
   Rules (one-per-kind, caps, reveal) live in timeline-rules.js. Design: plans/timeline-design/DESIGN.md. STUB: signatures only. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./timeline-rules.js'));
  else root.Timeline = factory(root.TimelineRules);
})(typeof self !== 'undefined' ? self : this, function (R) {
  'use strict';
  function notImplemented() { throw new Error('not implemented'); }

  /** @param {function():number} [rng] @returns {string} 5 chars [A-Za-z0-9_-] (ChipPlan.newId format) */
  function newId(rng) { return notImplemented(); }

  /**
   * Add a chip; id assigned (unique). Throws Error(reason) when R.canPlace fails.
   * Placing at start >= endOfStream (drop "after") is legal unless a rule forbids the kind.
   * @param {object[]} timeline @param {{kind:string, lane:'m'|'s', start:number, duration:number}} chip @param {function():number} [rng]
   * @returns {object[]}
   */
  function add(timeline, chip, rng) { return notImplemented(); }

  /** @param {object[]} timeline @param {string} id @returns {object[]} */
  function remove(timeline, id) { return notImplemented(); }

  /** Middle drag: start = max(0, start), duration kept; reveal clamp applies. @returns {object[]} */
  function moveStart(timeline, id, start) { return notImplemented(); }

  /** Start-edge drag: end fixed; start clamped to [0, end - MIN_DURATION]. @returns {object[]} */
  function dragStartEdge(timeline, id, start) { return notImplemented(); }

  /** End-edge drag: start fixed; end >= start + MIN_DURATION; reveal clamp applies. @returns {object[]} */
  function dragEndEdge(timeline, id, end) { return notImplemented(); }

  /** Typed start box. start >= 0 behaves like moveStart. Negative -> throws Error('needs-rebase') (UI confirms, then calls rebase). */
  function typeStart(timeline, id, start) { return notImplemented(); }

  /**
   * What a typed negative start would do, for the confirmation box. Every chip shifts by `shift` = -start,
   * so the typed chip lands at 0 and all relative offsets (to its typed position) are kept.
   * @param {object[]} timeline @param {string} id @param {number} start (< 0)
   * @returns {{shift:number, timeline:object[]}}
   */
  function previewRebase(timeline, id, start) { return notImplemented(); }

  /** Commit the rebase: equals previewRebase(...).timeline. @returns {object[]} */
  function rebase(timeline, id, start) { return notImplemented(); }

  /** Stable sort by start (ties keep input order). @returns {object[]} new array */
  function sortByStart(timeline) { return notImplemented(); }

  /** max(start + duration) over chips in `lane` (both lanes when lane omitted); 0 when empty. Drop-"after" anchor. */
  function endOfStream(timeline, lane) { return notImplemented(); }

  /** Card total duration (Loop, strip): max end across BOTH lanes. One clock, not one per lane. */
  function cardTotal(timeline) { return notImplemented(); }

  return { newId: newId, add: add, remove: remove, moveStart: moveStart, dragStartEdge: dragStartEdge, dragEndEdge: dragEndEdge,
    typeStart: typeStart, previewRebase: previewRebase, rebase: rebase, sortByStart: sortByStart,
    endOfStream: endOfStream, cardTotal: cardTotal };
});
