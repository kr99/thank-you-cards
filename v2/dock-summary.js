/* dock-summary.js: pure one-line collapsed-accordion summaries (see plans/ux-bottom-dock.md s3). UMD: DockSummary. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DockSummary = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var SHORT = { lettersRotate: 'rotate', slidingLanes: 'lanes', lightSweep: 'sweep', tightSpacing: 'tight', revealMsg2: 'msg2' };
  var LONG_LINK = 2000, MAX_PHASES = 3;
  var sep = ' . ';
  function clip(s, n) { return s.length > n ? s.slice(0, n) + '...' : s; }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
  function sec(n) { return +n.toFixed(2) + 's'; }
  function lines(a) { return a.filter(Boolean); }

  function message(m) {
    var ls = String(m.msg || '').split('\n'), extra = ls.length - 1;
    var l1 = '"' + clip(ls[0], 30) + '"' + (extra > 0 ? ' +' + plural(extra, 'line') : '');
    var p = [];
    if (m.msg2) p.push('+ secondary: ' + m.mode2 + ', ' + plural(m.msg2.length, 'char'));
    if (m.notes) p.push('! ' + plural(m.notes, 'note'));
    return { lines: lines([l1, clip(p.join(sep), 40)]), chips: [] };
  }
  function look(l) {
    var feats = l.features && l.features.length ? l.features : ['all off'];
    return {
      lines: ['' + l.bg + (l.palette ? sep + l.palette : ''), ['grid ' + l.rows + 'x' + l.cols].concat(feats).join(sep)],
      chips: l.circuit ? l.colors.slice(0, 3) : []
    };
  }
  function motion(m) {
    var ph = m.phases.slice(0, MAX_PHASES).map(function (p) { return (SHORT[p.tag] || String(p.tag).slice(0, 8)) + ' ' + sec(p.sec); });
    var more = m.phases.length - MAX_PHASES;
    var total = m.phases.reduce(function (a, p) { return a + p.sec; }, 0);
    var l1 = ph.join(sep) + (more > 0 ? ' +' + more : '') + ' = ' + sec(total);
    var o = [];
    if (m.speed && m.speed !== 1) o.push('speed ' + m.speed + 'x');
    if (m.crawl) o.push('crawl');
    if (m.blur) o.push('blur ' + m.blur + 'px');
    return { lines: lines([l1, o.join(sep)]), chips: [] };
  }
  function share(s) {
    if (s.status !== 'copied') return { lines: ['link not copied', 'hides controls for recipients'], chips: [] };
    var long = s.chars > LONG_LINK, n = s.chars.toLocaleString('en-US') + ' chars';
    return { lines: [(long ? 'long link (' : 'link copied (') + n + ')'], chips: [], warn: long };
  }
  function summarize(st) {
    return { message: message(st.message), look: look(st.look), motion: motion(st.motion), share: share(st.share) };
  }
  return { summarize: summarize, SHORT: SHORT };
});
