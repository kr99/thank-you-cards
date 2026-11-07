/* circuitboard-ic.js: seeded rng + blurred-rune IC symbols. UMD: CBIc.
   rngOf(seed) -> () => [0,1). makeRune(rng, params) -> {outer, inner|null}; lists customizable via params.outerSymbols/innerSymbols/innerChance. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CBIc = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var SYMBOLS_OUTER = ['ᚠ', 'ᚢ', 'ᚦ', 'ᚨ', 'ᚱ', 'ᚲ', 'ᚷ', 'ᚹ', 'ᚺ', 'ᚾ', 'ᛁ', 'ᛃ'];
  var SYMBOLS_INNER = ['·', '∴', '◦', '+', '×', '∘', '⁘', '∙'];

  function rngOf(seed) { // mulberry32
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function pick(rng, list) { return list[Math.floor(rng() * list.length)]; }

  function makeRune(rng, params) {
    var outer = pick(rng, params.outerSymbols || SYMBOLS_OUTER);
    var hasInner = rng() < (params.innerChance == null ? 0.5 : params.innerChance);
    return { outer: outer, inner: hasInner ? pick(rng, params.innerSymbols || SYMBOLS_INNER) : null };
  }
  return { SYMBOLS_OUTER: SYMBOLS_OUTER, SYMBOLS_INNER: SYMBOLS_INNER, rngOf: rngOf, pick: pick, makeRune: makeRune };
});
