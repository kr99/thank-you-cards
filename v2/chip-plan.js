/* chip-plan.js: pure two-lane chip model (no DOM). UMD: ChipPlan.
   plan = {m:[tag..], s:[tag..]} (m = Message lane, s = Sub-message lane). tag = '<id5>:<spec>', spec = MotionPhases tag ('phase:2s', 'blurBg;px=2').
   Rules: ids 5 chars [A-Za-z0-9_-], unique; one chip per kind per lane (lettersRotate and phases repeat); <= 6 phases per lane (implicit leading phase counts); <= 16 tags total.
   All functions return new plans; the input is never mutated. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./motion-phases.js'), require('./phase-plan.js'));
  else root.ChipPlan = factory(root.MotionPhases, root.PhasePlan);
})(typeof self !== 'undefined' ? self : this, function (MP, PP) {
  'use strict';
  var LANES = ['m', 's'], MAX_TAGS = 16, MAX_PHASES = 6, ID_LEN = 5, REPEATABLE = ['lettersRotate'];
  var ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', ID_RE = /^[A-Za-z0-9_-]{5}$/;
  var KINDS = ['phase'].concat(MP.EFFECTS);
  var DEFAULT_PARAMS = { crawl: { k: 0.01 }, blurBg: { px: 1.5 } };  // settings() fallbacks; the spec stays bare until edited
  var EMPTY = { m: [], s: [] };

  function newId(rng) {
    rng = rng || Math.random;
    var s = ''; for (var i = 0; i < ID_LEN; i++) s += ALPHA.charAt(Math.floor(rng() * 64) % 64);
    return s;
  }
  function split(tag) { var i = typeof tag === 'string' ? tag.indexOf(':') : -1; return i < 0 ? null : { id: tag.slice(0, i), spec: tag.slice(i + 1) }; }
  function kindOf(spec) { return spec.indexOf('phase:') === 0 ? 'phase' : spec.split(';')[0]; }
  function lane(plan, l) { return plan && Array.isArray(plan[l]) ? plan[l] : []; }
  function copy(plan) { return { m: lane(plan, 'm').slice(), s: lane(plan, 's').slice() }; }
  function freshId(used, rng) { var id; do { id = newId(rng); } while (used[id]); return id; }
  function usedIds(plan) { var u = {}; LANES.forEach(function (l) { lane(plan, l).forEach(function (t) { var s = split(t); if (s) u[s.id] = true; }); }); return u; }
  /* lane -> spec strings without ids (what MotionPhases/PhasePlan consume) */
  function specs(plan, l) { return lane(plan, l).map(function (t) { var s = split(t); return s ? s.spec : ''; }).filter(Boolean); }

  /* -> canonical plan: invalid tags dropped, bad/duplicate ids regenerated (rng), caps enforced (lane m fills the 16 first) */
  function normalize(plan, rng) {
    var used = {}, total = 0, out = { m: [], s: [] };
    LANES.forEach(function (l) {
      var kinds = {}, phases = 0, lead = false, seenPhase = false;
      lane(plan, l).forEach(function (tag) {
        var t = split(tag), spec = t && MP.normalize([t.spec])[0];
        if (!spec || total >= MAX_TAGS) return;
        var k = kindOf(spec);
        if (k !== 'phase' && REPEATABLE.indexOf(k) < 0 && kinds[k]) return;
        if (k === 'phase') { if (phases >= MAX_PHASES) return; phases++; seenPhase = true; }
        else if (!seenPhase && !lead) { if (phases >= MAX_PHASES) return; lead = true; phases++; }
        kinds[k] = true; total++;
        var id = ID_RE.test(t.id) && !used[t.id] ? t.id : freshId(used, rng);
        used[id] = true; out[l].push(id + ':' + spec);
      });
    });
    return out;
  }
  function counts(plan) {
    var n = normalize(plan), ph = function (l) { return MP.buildPhases(specs(n, l)).length; };
    return { tags: n.m.length + n.s.length, phases: { m: ph('m'), s: ph('s') } };
  }

  /* -> {ok:true} | {ok:false, reason: 'bad-lane'|'bad-kind'|'one-per-kind'|'phase-cap'|'tags-cap'} */
  function canAdd(plan, l, kind) {
    if (LANES.indexOf(l) < 0) return { ok: false, reason: 'bad-lane' };
    if (KINDS.indexOf(kind) < 0) return { ok: false, reason: 'bad-kind' };
    var c = counts(plan);
    if (c.tags >= MAX_TAGS) return { ok: false, reason: 'tags-cap' };
    if (kind === 'phase') return c.phases[l] >= MAX_PHASES ? { ok: false, reason: 'phase-cap' } : { ok: true };
    if (REPEATABLE.indexOf(kind) < 0 && specs(plan, l).some(function (s) { return kindOf(s) === kind; })) return { ok: false, reason: 'one-per-kind' };
    return { ok: true };
  }
  /* opts {at: index (default end), rng, dur (phase, default 3), params}. Throws Error(reason) when canAdd fails. */
  function add(plan, l, kind, opts) {
    opts = opts || {};
    var chk = canAdd(plan, l, kind); if (!chk.ok) throw new Error(chk.reason);
    var n = normalize(plan), params = opts.params || {};
    var spec = kind === 'phase' ? 'phase:' + (opts.dur || 3) + 's' : kind + Object.keys(params).map(function (k) { return ';' + k + '=' + params[k]; }).join('');
    var list = n[l].slice(), at = opts.at == null ? list.length : Math.max(0, Math.min(list.length, opts.at));
    list.splice(at, 0, freshId(usedIds(n), opts.rng) + ':' + spec);
    n[l] = list; return n;
  }
  function find(plan, id) {
    for (var a = 0; a < LANES.length; a++) { var L = lane(plan, LANES[a]); for (var j = 0; j < L.length; j++) { var s = split(L[j]); if (s && s.id === id) return { l: LANES[a], i: j, tag: L[j] }; } }
    return null;
  }
  function remove(plan, id) {
    var f = find(plan, id); if (!f) return plan;
    var n = copy(plan); n[f.l].splice(f.i, 1); return n;
  }
  /* replace the chip's params (phase: {dur}). Invalid result -> plan unchanged. */
  function setParams(plan, id, params) {
    var f = find(plan, id); if (!f) return plan;
    var t = split(f.tag), k = kindOf(t.spec);
    var spec = k === 'phase' ? 'phase:' + (params.dur == null ? t.spec.slice(6) : params.dur + 's') : k + Object.keys(params).map(function (p) { return ';' + p + '=' + params[p]; }).join('');
    if (!MP.normalize([spec]).length) return plan;
    var n = copy(plan); n[f.l][f.i] = id + ':' + spec; return normalize(n);
  }
  /* move chip to lane `to` at index; a rule violation -> plan unchanged */
  function move(plan, id, to, index) {
    var f = find(plan, id); if (!f || LANES.indexOf(to) < 0) return plan;
    var n = copy(plan); n[f.l].splice(f.i, 1);
    n[to].splice(Math.max(0, Math.min(n[to].length, index == null ? n[to].length : index)), 0, f.tag);
    return JSON.stringify(normalize(n)) === JSON.stringify(n) ? n : plan;
  }

  /* -> {m: PhasePlan.derive(..), s: PhasePlan.derive(..)}: each lane has its own clock */
  function derive(plan) { return { m: PP.derive(specs(plan, 'm')), s: PP.derive(specs(plan, 's')) }; }
  /* the old global switches as a view over chips (either lane): {cubes, crawl, crawlK, blur, blurPx} */
  function settings(plan) {
    var all = specs(plan, 'm').concat(specs(plan, 's'));
    function find1(kind) { return all.filter(function (x) { return kindOf(x) === kind; })[0]; }
    function get(kind, key) {
      var s = find1(kind); if (!s) return null;
      var m = new RegExp(';' + key + '=([-\\d.]+)').exec(s); return m ? +m[1] : DEFAULT_PARAMS[kind][key];
    }
    return { cubes: !!find1('cubesRotate'), crawl: !!find1('crawl'), crawlK: get('crawl', 'k'), blur: !!find1('blurBg'), blurPx: get('blurBg', 'px') };
  }

  var DEFAULT = { m: ['d0000:phase:4s', 'd0001:lettersRotate', 'd0002:slidingLanes', 'd0003:phase:1s', 'd0004:lightSweep', 'd0005:phase:1.5s', 'd0006:tightSpacing', 'd0007:revealMsg2'], s: [] };
  return { LANES: LANES, KINDS: KINDS, MAX_TAGS: MAX_TAGS, MAX_PHASES: MAX_PHASES, ID_LEN: ID_LEN, EMPTY: EMPTY, DEFAULT: DEFAULT,
    newId: newId, normalize: normalize, counts: counts, specs: specs, canAdd: canAdd, add: add, remove: remove, setParams: setParams, move: move, derive: derive, settings: settings };
});
