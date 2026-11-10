const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const D = require('../dock.js');
const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
test('toggle / gear', () => {
  assert.equal(D.toggle(true), false); assert.equal(D.toggle(false), true);
  assert.equal(D.gearVisible(true), false); assert.equal(D.gearVisible(false), true);
});
test('keyAction', () => {
  assert.equal(D.keyAction({ key: 'c', tag: 'BODY' }, false, false), 'toggle');
  assert.equal(D.keyAction({ key: 'c', tag: 'TEXTAREA' }, false, false), null);
  assert.equal(D.keyAction({ key: 'c', ctrlKey: true }, false, false), null);
  assert.equal(D.keyAction({ key: 'c' }, false, true), null);
  assert.equal(D.keyAction({ key: 'Escape' }, true, false), 'close');
  assert.equal(D.keyAction({ key: 'Escape' }, false, false), null);
});
test('wiring: settings close button, dock.js loaded, app uses Dock; no fixed bottom shell', () => {
  const html = rd('index.html'), app = rd('app.js'), css = rd('controls.css');
  assert.ok(/<script src="dock\.js"/.test(html));
  assert.ok(/id="settings-close"/.test(html) && /class="settings"/.test(html));
  assert.ok(/Dock\.keyAction/.test(app) && /\$\('settings-close'\)/.test(app));
  assert.ok(!/position:\s*fixed/.test(css));
});
