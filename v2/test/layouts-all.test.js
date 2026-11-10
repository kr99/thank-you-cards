const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
for (let n = 0; n <= 5; n++) test(`layout-${n}.css exists, in @layer layout, keeps essentials`, () => {
  const css = fs.readFileSync(path.join(__dirname, '..', 'layouts', `layout-${n}.css`), 'utf8');
  assert.ok(/@layer layout\s*\{/.test(css));
  assert.ok(!/(\.essentials|#msg2?|#replay)\b[^{}]*\{[^}]*display:\s*none/.test(css));
  assert.ok(!/\.layout-switch[^{}]*\{[^}]*display:\s*none/.test(css));
});
