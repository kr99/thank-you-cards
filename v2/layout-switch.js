/* layout-switch.js: swaps <link id="layout-css"> between layouts/layout-N.css. Persists in localStorage, ?layout=N wins. UMD: LayoutSwitch. Never touches the card. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root);
  else root.LayoutSwitch = factory(root);
})(typeof self !== 'undefined' ? self : this, function (root) {
  'use strict';
  var COUNT = 6, KEY = 'layout';
  function valid(s) { return /^\d$/.test(String(s)) && +s < COUNT ? +s : null; }
  function resolve(search, stored) {
    var m = /[?&]layout=([^&]*)/.exec(search || ''), q = m ? valid(decodeURIComponent(m[1])) : null;
    if (q !== null) return q;
    var s = valid(stored); return s === null ? 0 : s;
  }
  function href(n) { return 'layouts/layout-' + n + '.css'; }
  function init(doc, win) {
    var link = doc.getElementById('layout-css'), ls = null;
    try { ls = win.localStorage; } catch (e) {}
    var cur = resolve(win.location.search, ls && ls.getItem(KEY));
    function set(n, save) {
      cur = n; link.setAttribute('href', href(n));
      if (save && ls) try { ls.setItem(KEY, String(n)); } catch (e) {}
      var b = doc.querySelectorAll('#layout-switch button');
      for (var i = 0; i < b.length; i++) b[i].setAttribute('aria-pressed', String(i === n));
    }
    set(cur, false);
    doc.addEventListener('DOMContentLoaded', function () {
      var nav = doc.getElementById('layout-switch'); if (!nav) return;
      nav.appendChild(doc.createTextNode('Layout '));
      for (var i = 0; i < COUNT; i++) {
        var b = doc.createElement('button'); b.type = 'button'; b.textContent = i; b.setAttribute('aria-label', 'Layout ' + i);
        b.addEventListener('click', set.bind(null, i, true)); nav.appendChild(b);
      }
      set(cur, false);
    });
    return { set: function (n) { if (valid(n) !== null) set(+n, true); }, current: function () { return cur; } };
  }
  var api = { COUNT: COUNT, KEY: KEY, resolve: resolve, href: href, init: init };
  if (typeof document !== 'undefined' && root.document === document) root.layoutSwitch = init(document, root);
  return api;
});
