#!/usr/bin/env node
// Entry: node scripts/adr-lint.mjs [--counts]
// Exits 1 on any violation. Output: file:line RULE ADR message.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import {
  CODE_SCOPE, TERM_RULES, EFFECT_KINDS, ADR_RULES, ADR_GENERIC_LABELS, LINE_RULE,
} from './adr-lint/rules.mjs';

const require = createRequire(import.meta.url);
const { tier } = require('../v2/tools/line-lint.js');

const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', '.claude']);
const EFFECT_KIND_RE = /\b(?:kind|tag|effect)\s*[:=]\s*['"`]([A-Za-z][\w-]*)['"`]/g;
const ALLOW_MARK = 'adr-lint-allow';

const toPosix = (p) => p.split(path.sep).join('/');

function walk(dir, root, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(e.name)) continue;
    const abs = path.join(dir, e.name);
    if (e.isDirectory()) walk(abs, root, out);
    else out.push(toPosix(path.relative(root, abs)));
  }
  return out;
}

const codeFiles = (root) => walk(root, root).filter((f) => CODE_SCOPE.test(f));

function scanLines(rel, lines, out) {
  lines.forEach((line, i) => {
    if (line.includes(ALLOW_MARK)) return;
    for (const r of TERM_RULES) {
      if (r.pattern.test(line) && !r.allow.test(line)) {
        out.push({ rule: r.id, adr: r.adr, file: rel, line: i + 1, msg: r.why });
      }
    }
    for (const m of line.matchAll(EFFECT_KIND_RE)) {
      const kind = m[1];
      if (kind === 'blur' || EFFECT_KINDS.includes(kind)) continue;
      out.push({ rule: 'EFFECT-UNKNOWN', adr: 'effect-states', file: rel, line: i + 1, msg: `effect kind '${kind}' not in state table` });
    }
  });
}

function scanCode(root, out) {
  for (const rel of codeFiles(root)) {
    const text = fs.readFileSync(path.join(root, rel), 'utf8');
    scanLines(rel, text.split('\n'), out);
    const n = text.endsWith('\n') ? text.split('\n').length - 1 : text.split('\n').length;
    if (tier(n) === 'superInsistentWarn') {
      out.push({ rule: LINE_RULE.id, adr: LINE_RULE.adr, file: rel, line: 1, msg: `${n} lines (limit 300): SPLIT THIS FILE NOW` });
    }
  }
}

function scanAdrs(root, out) {
  const dir = path.join(root, 'docs', 'adr');
  if (!fs.existsSync(dir)) return;
  const seen = new Map();
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.md')).sort()) {
    const rel = `docs/adr/${f}`;
    const m = /^(\d{4})-([a-z0-9]+(?:-[a-z0-9]+)*)\.md$/.exec(f);
    if (!m) {
      out.push({ rule: 'ADR-NAME-SEMANTIC', adr: '0013', file: rel, line: 1, msg: 'name must be NNNN-semantic-label.md' });
      continue;
    }
    const [, num, label] = m;
    if (!label.includes('-') || ADR_GENERIC_LABELS.includes(label)) {
      out.push({ rule: 'ADR-NAME-GENERIC', adr: '0014', file: rel, line: 1, msg: `label '${label}' is generic` });
    }
    seen.set(num, [...(seen.get(num) || []), rel]);
    const head = fs.readFileSync(path.join(dir, f), 'utf8');
    if (!/^Status:/m.test(head)) out.push({ rule: 'ADR-STATUS', adr: 'index', file: rel, line: 1, msg: 'missing Status: line' });
  }
  for (const [num, files] of seen) {
    if (files.length > 1) out.push({ rule: 'ADR-NUMBER-UNIQUE', adr: 'index', file: files.join(' + '), line: 1, msg: `ADR ${num} used ${files.length}x` });
  }
}

export function lint(root) {
  const out = [];
  scanCode(root, out);
  scanAdrs(root, out);
  return out;
}

const RULE_IDS = [...TERM_RULES.map((r) => r.id), 'EFFECT-UNKNOWN', LINE_RULE.id, ...ADR_RULES.map((r) => r.id)];

export function countsByRule(violations) {
  const c = Object.fromEntries(RULE_IDS.map((id) => [id, 0]));
  for (const v of violations) c[v.rule] = (c[v.rule] || 0) + 1;
  return c;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const violations = lint(root);
  if (process.argv.includes('--counts')) {
    for (const [id, n] of Object.entries(countsByRule(violations))) console.log(`${id}\t${n}`);
  } else {
    for (const v of violations) console.log(`${v.file}:${v.line}  ${v.rule}  ADR-${v.adr}  ${v.msg}`);
  }
  console.log(`adr-lint: ${violations.length} violation(s)`);
  process.exit(violations.length ? 1 : 0);
}
