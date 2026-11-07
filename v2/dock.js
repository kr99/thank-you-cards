/* dock.js: pure state for the bottom dock shell. UMD: Dock. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Dock = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var PUSH_MIN = 900;
  function toggle(open) { return !open; }
  /* gear hidden on locked pages only */
  function gearVisible(locked) { return !locked; }
  /* >= 900px the page is pushed up by the dock; below, the dock overlays it */
  function mode(width) { return width >= PUSH_MIN ? 'push' : 'overlay'; }
  /* 'c' key: ignore modifiers, locked pages, and typing in fields */
  function keyAction(e, open, locked) {
    if (locked) return null;
    if (e.key === 'Escape') return open ? 'close' : null;
    if (e.key !== 'c' || e.ctrlKey || e.metaKey || e.altKey) return null;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.tag || '')) return null;
    return 'toggle';
  }
  return { PUSH_MIN: PUSH_MIN, toggle: toggle, gearVisible: gearVisible, mode: mode, keyAction: keyAction };
});
