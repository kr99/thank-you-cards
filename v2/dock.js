/* dock.js: pure open/close state + key handling for the settings sidebar. UMD: Dock. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Dock = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  function toggle(open) { return !open; }
  /* gear hidden on locked pages only */
  function gearVisible(locked) { return !locked; }
  /* 'c' key: ignore modifiers, locked pages, and typing in fields */
  function keyAction(e, open, locked) {
    if (locked) return null;
    if (e.key === 'Escape') return open ? 'close' : null;
    if (e.key !== 'c' || e.ctrlKey || e.metaKey || e.altKey) return null;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.tag || '')) return null;
    return 'toggle';
  }
  return { toggle: toggle, gearVisible: gearVisible, keyAction: keyAction };
});
