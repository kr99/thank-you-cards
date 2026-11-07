/* dock-state.js: pure app facts -> DockSummary.summarize() input (plans/ux-bottom-dock.md s3). UMD: DockState. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DockState = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var NO_CIRCUIT = { wood: 1 };
  /* src: {msg,msg2,mode2,notes, bg,pal,colors[3],rows,cols,cubes,runes,cpulse, stages[{effect,t0,t1}],spd,crawl,blur,blurPx, share(chars|null)} */
  function build(s) {
    var circuit = !NO_CIRCUIT[s.bg], feats = [];
    if (s.cubes) feats.push('cubes rotate');
    if (s.runes) feats.push('runes');
    if (s.cpulse) feats.push('pulses');
    return {
      message: { msg: s.msg, msg2: s.msg2, mode2: s.mode2, notes: s.notes },
      look: { bg: s.bg, circuit: circuit, colors: s.colors, palette: circuit ? s.pal : '', rows: s.rows, cols: s.cols, features: feats },
      motion: { phases: s.stages.map(function (e) { return { tag: e.effect, sec: e.t1 - e.t0 }; }), speed: s.spd, crawl: s.crawl, blur: s.blur ? s.blurPx : 0 },
      share: s.share ? { status: 'copied', chars: s.share } : { status: 'none', chars: 0 }
    };
  }
  return { build: build };
});
