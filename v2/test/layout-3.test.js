const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const css = fs.readFileSync(path.join(__dirname, '..', 'layouts', 'layout-3.css'), 'utf8');
test('layout-3 css: in @layer layout, never hides essentials', () => {
  assert.ok(/@layer layout\s*\{/.test(css) && css.length > 400);
  assert.ok(!/(\.essentials|#msg2?|#replay)\b[^{}]*\{[^}]*display:\s*none/.test(css));
  assert.ok(!/\.layout-switch[^{}]*\{[^}]*display:\s*none/.test(css));
});
