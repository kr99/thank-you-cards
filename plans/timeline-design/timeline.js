/* timeline.js: Timeline (gantt) edit ops. Pure, immutable: every op returns a NEW timeline sorted by start (stable on ties).
   Unknown id -> the input timeline is returned unchanged. No snapping. ESM.
   Rules (one-per-kind, caps, reveal) live in timeline-rules.js. Design: plans/timeline-design/DESIGN.md. STUB: signatures only. */
import * as R from './timeline-rules.js';
  var ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-';
  var ID_LEN = 5;
  var SNAP_TOL_SEC = 0.25;

  /** Stable sort by start (ties keep input order). @returns {object[]} new array */
  function sortByStart(timeline) {
    return timeline.map(function (x, i) { return [x, i]; })
      .sort(function (a, b) { return (a[0].start - b[0].start) || (a[1] - b[1]); })
      .map(function (p) { return p[0]; });
  }

  /** Replace the chip with `id` using fn(chip); unknown id -> input returned unchanged. */
  function updateChip(timeline, id, fn) {
    if (!timeline.some(function (x) { return x.id === id; })) return timeline;
    return sortByStart(timeline.map(function (x) { return x.id === id ? fn(x) : x; }));
  }

  /** @param {function():number} [rng] @returns {string} 5 chars [A-Za-z0-9_-] (ChipPlan.newId format) */
  function newId(rng) {
    var next = rng || Math.random, id = '';
    for (var i = 0; i < ID_LEN; i++) id += ALPHABET[Math.floor(next() * ALPHABET.length)];
    return id;
  }

  /**
   * Add a chip; id assigned (unique). Throws Error(reason) when R.canPlace fails.
   * Placing at start >= endOfStream (drop "after") is legal unless a rule forbids the kind.
   * @param {object[]} timeline @param {{kind:string, lane:'m'|'s', start:number, duration:number}} chip @param {function():number} [rng]
   * @returns {object[]}
   */
  function add(timeline, chip, rng) {
    var check = R.canPlace(timeline, chip);
    if (!check.ok) throw new Error(check.reason);
    var id = newId(rng);
    while (timeline.some(function (x) { return x.id === id; })) id = newId(rng);
    return sortByStart(timeline.concat([{ id: id, kind: chip.kind, lane: chip.lane, start: chip.start, duration: chip.duration }]));
  }

  /** @param {object[]} timeline @param {string} id @returns {object[]} */
  function remove(timeline, id) {
    return timeline.filter(function (x) { return x.id !== id; });
  }

  /** Middle drag: start = max(0, start), duration kept; reveal clamp applies. @returns {object[]} */
  function moveStart(timeline, id, start) {
    return updateChip(timeline, id, function (x) {
      return R.clampForReveal(timeline, Object.assign({}, x, { start: Math.max(0, start) }), 'move');
    });
  }

  /** Start-edge drag: end fixed; start clamped to [0, end - MIN_DURATION]. @returns {object[]} */
  function dragStartEdge(timeline, id, start) {
    return updateChip(timeline, id, function (x) {
      var end = x.start + x.duration;
      var s = Math.min(Math.max(0, start), end - R.MIN_DURATION);
      return R.clampForReveal(timeline, Object.assign({}, x, { start: s, duration: end - s }), 'start');
    });
  }

  /** End-edge drag: start fixed; end >= start + MIN_DURATION; reveal clamp applies. @returns {object[]} */
  function dragEndEdge(timeline, id, end) {
    return updateChip(timeline, id, function (x) {
      var d = Math.max(end, x.start + R.MIN_DURATION) - x.start;
      return R.clampForReveal(timeline, Object.assign({}, x, { duration: d }), 'end');
    });
  }

  /** Typed start box. start >= 0 behaves like moveStart. Negative -> throws Error('needs-rebase') (UI confirms, then calls rebase). */
  function typeStart(timeline, id, start) {
    if (start < 0) throw new Error('needs-rebase');
    return moveStart(timeline, id, start);
  }

  /**
   * What a typed negative start would do, for the confirmation box. Every chip shifts by `shift` = -start,
   * so the typed chip lands at 0 and all relative offsets (to its typed position) are kept.
   * @param {object[]} timeline @param {string} id @param {number} start (< 0)
   * @returns {{shift:number, timeline:object[]}}
   */
  function previewRebase(timeline, id, start) {
    var shift = -start;
    var moved = timeline.map(function (x) { return x.id === id ? Object.assign({}, x, { start: start }) : x; });
    return { shift: shift, timeline: sortByStart(moved.map(function (x) { return Object.assign({}, x, { start: x.start + shift }); })) };
  }

  /** Commit the rebase: equals previewRebase(...).timeline. @returns {object[]} */
  function rebase(timeline, id, start) { return previewRebase(timeline, id, start).timeline; }

  /** max(start + duration) over chips in `lane` (both lanes when lane omitted); 0 when empty. Drop-"after" anchor. */
  function endOfStream(timeline, lane) {
    return timeline.reduce(function (m, x) {
      return lane === undefined || x.lane === lane ? Math.max(m, x.start + x.duration) : m;
    }, 0);
  }

  /** Card total duration (Loop, strip): max end across BOTH lanes. One clock, not one per lane. */
  function cardTotal(timeline) { return endOfStream(timeline); }

  /** Snap a dragged time to the nearest target within tolSec (seconds). Ties: earlier target wins.
   *  Caller passes targets (chip edges, 0, endOfStream) excluding the dragged chip's own edges; Alt-held is the caller's job.
   *  @param {number} time @param {number[]} targets @param {number} [tolSec=0.25] @returns {number} */
  function snap(time, targets, tolSec) {
    var tol = tolSec === undefined ? SNAP_TOL_SEC : tolSec;
    var best = null;
    targets.forEach(function (t) {
      var d = Math.abs(t - time);
      if (d > tol) return;
      if (best === null || d < best.d || (d === best.d && t < best.t)) best = { t: t, d: d };
    });
    return best === null ? time : best.t;
  }

  /**
   * Pointer drag step. sec = pointer seconds now, sec0 = pointer seconds at grab. Snaps to other Chips' edges and 0 unless alt.
   * @param {object[]} orig timeline at grab @param {string} id @param {'bar'|'handle-start'|'handle-end'} part
   * @param {number} sec @param {number} sec0 @param {boolean} alt
   * @returns {{timeline:object[], snapped:boolean}}
   */
  function dragChip(orig, id, part, sec, sec0, alt) {
    var chip = orig.find(function (x) { return x.id === id; });
    if (!chip) return { timeline: orig, snapped: false };
    var targets = [0].concat(orig.filter(function (x) { return x.id !== id; })
      .reduce(function (acc, x) { return acc.concat([x.start, x.start + x.duration]); }, []));
    var dt = sec - sec0;
    var sn = function (t) { return alt ? t : snap(t, targets); };
    var hit = function (t) { return sn(t) !== t; };
    if (part === 'handle-start') {
      var s0 = chip.start + dt;
      return { timeline: dragStartEdge(orig, id, sn(s0)), snapped: hit(s0) };
    }
    if (part === 'handle-end') {
      var e0 = chip.start + chip.duration + dt;
      return { timeline: dragEndEdge(orig, id, sn(e0)), snapped: hit(e0) };
    }
    var s = chip.start + dt, e = s + chip.duration;
    var ds = sn(s) - s, de = sn(e) - e;
    var shift = ds !== 0 ? ds : de;
    return { timeline: moveStart(orig, id, s + shift), snapped: hit(s) || hit(e) };
  }

export { newId, add, remove, moveStart, dragStartEdge, dragEndEdge, typeStart, previewRebase, rebase, sortByStart, endOfStream, cardTotal, snap, dragChip };
