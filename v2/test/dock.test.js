const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const D = require('../dock.js');
const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
test('toggle / gear / mode', () => {
  assert.equal(D.toggle(true), false); assert.equal(D.toggle(false), true);
  assert.equal(D.gearVisible(true), false); assert.equal(D.gearVisible(false), true);
  assert.equal(D.mode(899), 'overlay'); assert.equal(D.mode(900), 'push');
});
test('keyAction', () => {
  assert.equal(D.keyAction({ key: 'c', tag: 'BODY' }, false, false), 'toggle');
  assert.equal(D.keyAction({ key: 'c', tag: 'TEXTAREA' }, false, false), null);
  assert.equal(D.keyAction({ key: 'c', ctrlKey: true }, false, false), null);
  assert.equal(D.keyAction({ key: 'c' }, false, true), null);
  assert.equal(D.keyAction({ key: 'Escape' }, true, false), 'close');
  assert.equal(D.keyAction({ key: 'Escape' }, false, false), null);
});
test('wiring: dock header+close, dock.js loaded, app uses Dock, 980 cap', () => {
  const html = rd('index.html'), app = rd('app.js'), css = rd('controls.css');
  assert.ok(/<script src="dock\.js"/.test(html));
  assert.ok(/id="dockclose"/.test(html) && /id="dock-head"/.test(html));
  assert.ok(/role="region"/.test(html.match(/<section id="controls"[^>]*>/)[0]));
  assert.ok(/Dock\.keyAction/.test(app) && /\$\('dockclose'\)/.test(app));
  assert.ok(/position:\s*fixed/.test(css.match(/#controls\s*\{[^}]*\}/g).join('')));
  assert.ok(/980px/.test(css) && /min-width:\s*900px/.test(css));
});
