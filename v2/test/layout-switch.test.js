const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const L = require('../layout-switch.js');
const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
test('resolve: ?layout wins, then stored, else 0; invalid ignored', () => {
  assert.equal(L.resolve('?layout=3', '1'), 3);
  assert.equal(L.resolve('', '4'), 4);
  assert.equal(L.resolve('', null), 0);
  assert.equal(L.resolve('?layout=9', '2'), 2);
  assert.equal(L.resolve('?layout=x', 'junk'), 0);
  assert.equal(L.resolve('?layout=-1', null), 0);
  assert.equal(L.resolve('?layout=1.5', null), 0);
});
test('href', () => { assert.equal(L.href(0), 'layouts/layout-0.css'); assert.equal(L.href(5), 'layouts/layout-5.css'); });
test('HTML contracts: one swappable link, files exist, essentials never in <details>', () => {
  const html = rd('index.html');
  assert.equal((html.match(/<link[^>]*id="layout-css"/g) || []).length, 1);
  assert.ok(/<link[^>]*href="layouts\/base\.css"/.test(html));
  for (let n = 0; n <= L.COUNT - 1; n++) assert.ok(fs.existsSync(path.join(__dirname, '..', 'layouts', 'layout-' + n + '.css')), 'layout-' + n);
  assert.ok(fs.existsSync(path.join(__dirname, '..', 'layouts', 'base.css')));
  const ess = html.match(/<header class="essentials"[\s\S]*?<\/header>/)[0];
  for (const id of ['msg', 'msg2', 'replay']) assert.ok(new RegExp('id="' + id + '"').test(ess), id);
  assert.ok(!/<details/.test(ess));
  const settings = html.slice(html.indexOf('class="settings"'));
  for (const id of ['msg', 'msg2', 'replay']) assert.ok(!new RegExp('id="' + id + '"').test(settings.replace(/<script[\s\S]*/, '')), id + ' duplicated in settings');
  assert.ok(!/<link[^>]*controls\.css/.test(html) && /controls\.css/.test(rd('layouts/base.css')));
  assert.ok(!/<style/.test(html));
});
test('no bottom-dock remnants', () => {
  assert.ok(!/position:\s*fixed;\s*left:\s*0/.test(rd('controls.css')));
  assert.ok(!/--dock-h|ResizeObserver\(function \(\) \{ sync/.test(rd('app.js') + rd('controls.css') + rd('layouts/base.css')));
});
test('layout-1 css: exists, in @layer layout, never hides essentials', () => {
  const css = rd('layouts/layout-1.css');
  assert.ok(/@layer layout\s*\{/.test(css) && css.length > 400);
  assert.ok(!/(\.essentials|#msg2?|#replay)\b[^{}]*\{[^}]*display:\s*none/.test(css));
});
