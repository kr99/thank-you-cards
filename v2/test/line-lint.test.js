const test = require('node:test');
const assert = require('node:assert');
const { tier } = require('../tools/line-lint');

test('tier boundaries', () => {
  assert.strictEqual(tier(100), null);
  assert.strictEqual(tier(101), 'warn');
  assert.strictEqual(tier(200), 'warn');
  assert.strictEqual(tier(201), 'insistentWarn');
  assert.strictEqual(tier(300), 'insistentWarn');
  assert.strictEqual(tier(301), 'superInsistentWarn');
});
