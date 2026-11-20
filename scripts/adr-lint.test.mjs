// node --test scripts/adr-lint.test.mjs
// One failing fixture per rule (temp tree, no committed fixtures) plus a clean pass.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { lint } from './adr-lint.mjs';

function tree(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'adr-lint-'));
  for (const [rel, body] of Object.entries(files)) {
    const abs = path.join(root, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, body);
  }
  return root;
}
const code = (body) => ({ 'v2/fixture.js': body });
const ids = (root) => lint(root).map((v) => v.rule);

test('TERM-CUBE fires on cube identifier', () => {
  assert.ok(ids(tree(code('const cubesRotate = 1;'))).includes('TERM-CUBE'));
});
test('TERM-PARALLAX fires on parallax', () => {
  assert.ok(ids(tree(code('const x = "parallax";'))).includes('TERM-PARALLAX'));
});
test('TERM-GANTT fires on gantt', () => {
  assert.ok(ids(tree(code('// gantt view'))).includes('TERM-GANTT'));
});
test('TERM-PHASE fires on phase', () => {
  assert.ok(ids(tree(code('const phaseList = [];'))).includes('TERM-PHASE'));
});
test('TERM-SLIDE-LANES fires on slidingLanes', () => {
  assert.ok(ids(tree(code("const t = 'slidingLanes';"))).includes('TERM-SLIDE-LANES'));
});
test('TERM-BLUR-EFFECT fires on effect kind blur', () => {
  assert.ok(ids(tree(code("const e = { kind: 'blur' };"))).includes('TERM-BLUR-EFFECT'));
});
test('TERM-BLUR-EFFECT ignores v2 blur bg boolean', () => {
  assert.ok(!ids(tree(code('const s = { blur: true };'))).includes('TERM-BLUR-EFFECT'));
});
test('TERM-LANE-STATE fires on laneState identifier', () => {
  assert.ok(ids(tree(code('const laneState = {};'))).includes('TERM-LANE-STATE'));
});
test('TERM-LANE-STATE fires on camelCase getLaneState', () => {
  assert.ok(ids(tree(code('P.getLaneState = function () {};'))).includes('TERM-LANE-STATE'));
});
test('GLOSSARY-AVOID-CHIPTYPE fires on chipType identifier', () => {
  assert.ok(ids(tree(code('const chipType = 1;'))).includes('GLOSSARY-AVOID-CHIPTYPE'));
});
test('GLOSSARY-AVOID-SHARE fires on shareBudget identifier', () => {
  assert.ok(ids(tree(code('const shareBudget = 1;'))).includes('GLOSSARY-AVOID-SHARE'));
});
test('GLOSSARY-AVOID-ALIAS fires on alias tail', () => {
  assert.ok(ids(tree(code('// drop in the tail'))).includes('GLOSSARY-AVOID-ALIAS'));
});
test('GLOSSARY-AVOID-CHIPTYPE fires on chip type', () => {
  assert.ok(ids(tree(code('// pick a chip type'))).includes('GLOSSARY-AVOID-CHIPTYPE'));
});
test('GLOSSARY-AVOID-SHARE fires on share budget', () => {
  assert.ok(ids(tree(code('// share budget'))).includes('GLOSSARY-AVOID-SHARE'));
});
test('EFFECT-UNKNOWN fires on kind not in state table', () => {
  assert.ok(ids(tree(code("const e = { kind: 'zoomPunch' };"))).includes('EFFECT-UNKNOWN'));
});
test('LINE-300 fires on file over 300 lines', () => {
  assert.ok(ids(tree(code('x;\n'.repeat(301)))).includes('LINE-300'));
});
test('ADR-NAME-SEMANTIC fires on name without NNNN prefix', () => {
  assert.ok(ids(tree({ 'docs/adr/snapping.md': 'Status: x\n' })).includes('ADR-NAME-SEMANTIC'));
});
test('ADR-NAME-GENERIC fires on one-word label', () => {
  assert.ok(ids(tree({ 'docs/adr/0014-snapping.md': 'Status: x\n' })).includes('ADR-NAME-GENERIC'));
});
test('ADR-NUMBER-UNIQUE fires on duplicate number', () => {
  const t = tree({ 'docs/adr/0001-a-b.md': 'Status: x\n', 'docs/adr/0001-c-d.md': 'Status: x\n' });
  assert.ok(ids(t).includes('ADR-NUMBER-UNIQUE'));
});
test('ADR-STATUS fires on ADR without Status line', () => {
  assert.ok(ids(tree({ 'docs/adr/0002-no-status-here.md': '# x\n' })).includes('ADR-STATUS'));
});
test('clean tree yields no violations', () => {
  const t = tree({ ...code('const die = { kind: "fadeDice" };'), 'docs/adr/0002-two-word-label.md': 'Status: ok\n' });
  assert.deepEqual(lint(t), []);
});
test('adr-lint-allow marker exempts a line', () => {
  assert.ok(!ids(tree(code('// parallax history adr-lint-allow'))).includes('TERM-PARALLAX'));
});
test('violations outside v2/ are ignored (v1 exempt)', () => {
  const root = tree({ 'index.js': 'const cubesRotate = 1;', 'plans/notes/a.js': '// gantt' });
  assert.deepEqual(ids(root).filter((r) => r.startsWith('TERM-')), []);
});
test('plans/timeline-design code is in scope', () => {
  assert.ok(ids(tree({ 'plans/timeline-design/a.js': '// gantt' })).includes('TERM-GANTT'));
});
