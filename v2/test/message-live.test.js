'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const html = read('index.html'), js = read('app.js');

test('Set message / Hide controls / include-hide controls are gone', () => {
  for (const id of ['setmsg', 'hidectl', 'incclean']) {
    assert.ok(!html.includes('id="' + id + '"'), id + ' still in html');
    assert.ok(!js.includes(id), id + ' still in app.js');
  }
});
test('live message: 250ms debounce on msg/msg2 input, shared dirty check, finished-state jump', () => {
  assert.match(js, /function messagesDirty\(/);
  assert.match(js, /setTimeout\(function \(\) \{ if \(messagesDirty\(\)\) applyMessages\(true\); \}, 250\)/);
  assert.match(js, /\$\(id\)\.addEventListener\('input', liveMessage\)/);
  assert.match(js, /if \(finished\) jumpToFinished\(\)/);
});
test('share links always hide controls; controls start hidden', () => {
  assert.match(js, /hide: true \}/);
  assert.match(js, /setClean\(true\);/);
});
