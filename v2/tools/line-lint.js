// Warn-only file-size lint. Always exits 0.
const fs = require('node:fs');
const path = require('node:path');

const TIERS = [
  ['superInsistentWarn', 300, (m) => m.replace(/^\w+/, (t) => t.toUpperCase()) + ' !!! SPLIT THIS FILE NOW'],
  ['insistentWarn', 200, (m) => `${m} -- VERY HIGH, split it`],
  ['warn', 100, (m) => m],
];

const tier = (n) => (TIERS.find(([, t]) => n > t) || [null])[0];

const walk = (dir) =>
  fs.existsSync(dir)
    ? fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) return ['node_modules', '.git'].includes(e.name) ? [] : walk(p);
        return /\.(js|html|css)$/.test(e.name) ? [p] : [];
      })
    : [];

if (require.main === module) {
  const root = path.resolve(__dirname, '..');
  const files = [...walk(root), ...walk(path.join(root, '..', 'plans', 'demos'))];
  const counts = { warn: 0, insistentWarn: 0, superInsistentWarn: 0 };
  for (const f of files) {
    const n = fs.readFileSync(f, 'utf8').split('\n').length - (fs.readFileSync(f, 'utf8').endsWith('\n') ? 1 : 0);
    const t = tier(n);
    if (!t) continue;
    const [, limit, fmt] = TIERS.find(([name]) => name === t);
    counts[t]++;
    console.log(fmt(`${t}: ${path.relative(root, f)} has ${n} lines (limit ${limit})`));
  }
  console.log(`summary: warn=${counts.warn} insistentWarn=${counts.insistentWarn} superInsistentWarn=${counts.superInsistentWarn}`);
}

module.exports = { tier };
