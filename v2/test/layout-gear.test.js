const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
test('layout.html has every id app.js fetches via $(...) and stubs are marked', () => {
  const html = rd('layout.html'), app = rd('app.js');
  const ids = new Set([...app.matchAll(/\$\('([\w-]+)'\)/g)].map(m => m[1]));
  ['sec', 'status'].forEach(i => ids.add(i));
  for (const g of ['message', 'look', 'motion', 'share']) ids.add('acc-sum-' + g);
  ids.delete('acc-sum-'); ids.delete('t-');
  for (const id of ids) assert.ok(new RegExp('id="' + id + '"').test(html), 'missing #' + id);
  assert.ok(/data-needs-logic="two-lanes"/.test(html));
  assert.ok(fs.existsSync(path.join(__dirname, '..', 'layouts', 'layout-gear.css')));
});
