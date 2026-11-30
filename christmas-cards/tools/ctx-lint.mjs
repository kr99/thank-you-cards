// node tools/ctx-lint.mjs [rootDir=..]  ->  path | bytes | ~tok | flags ; exit 1 if any threshold breached.
import fs from 'fs'; import path from 'path';
const CFG = {
  capBytes: [[/HANDOFF|IMPL-NOTES|NOTES|REVIEW|AUDIT|HARNESS/i, 5000], [/BRIEF/i, 3500], [/adr\//, 1500], [/./, 9000]], // first match wins
  dupSim: +process.env.DUP||0.6, dupMinChars: 120, histMax: 4, codeMax: 2, staleMax: +process.env.STALE||3,
};
const root = path.resolve(process.argv[2] || path.join(import.meta.dirname, '..'));
const repo = path.resolve(root, '..');
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.name.startsWith('.') || e.name === 'node_modules' ? [] :
  e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.md') ? [path.join(d, e.name)] : []);
const files = walk(root).concat(fs.existsSync(path.join(repo, 'README.md')) ? [path.join(repo, 'README.md')] : []);
const HIST = /\b(was changed|were changed|we then|then we|was renamed|was moved|previously|used to|round \d+|\br\d+\b (?:changed|added|fixed)|r\d+ (?:header|narration)|^#+.*\br\d+\b|in this round|this round|earlier version|has been (?:changed|updated|added))/gim;
const DIFFY = /\b[\w./-]+\.\w+:\d+[^\n]{0,60}(?:changed|->|→|was|now)\b/g;
const EDITCMD = /(python3?\b[^\n]*<<|sed -i|s\.replace\(|cat > [\w./-]+ <<)/;
const PATHRE = /`((?:[\w.-]+\/)*[\w.-]+\.(?:js|mjs|md|html|json|css|sh))(?::[\d~-]+)?`/g;
const bases = [root, repo, path.join(root, 'public'), path.join(root, 'checks'), path.join(root, 'design'), path.join(root, 'docs'), path.join(root, 'tools')];
const shingles = t => { const w = t.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(Boolean); const s = new Set(); for (let i = 0; i + 5 <= w.length; i++) s.add(w.slice(i, i + 5).join(' ')); return s; };
const jac = (a, b) => { let i = 0; for (const x of a) if (b.has(x)) i++; return i / (a.size + b.size - i || 1); };
const docs = files.map(f => { const t = fs.readFileSync(f, 'utf8'); return { f, t, bytes: Buffer.byteLength(t),
  paras: t.split(/\n\s*\n/).filter(p => p.length >= CFG.dupMinChars && !p.startsWith('```')).map(p => ({ p, s: shingles(p) })) }; });
let bad = 0, tot = 0; const out = [];
for (const d of docs) {
  const rel = path.relative(repo, d.f), fl = [];
  const cap = CFG.capBytes.find(([re]) => re.test(rel))[1];
  if (d.bytes > cap) fl.push(`SIZE>${cap}`);
  let dup = 0, dupWith = new Set();
  for (const o of docs) { if (o === d) continue; for (const a of d.paras) for (const b of o.paras) if (jac(a.s, b.s) >= CFG.dupSim) { dup++; dupWith.add(path.basename(o.f)); break; } }
  if (dup) fl.push(`DUP:${dup}(${[...dupWith].slice(0, 2).join(',')})`);
  const hist = (d.t.match(HIST) || []).length; if (hist > CFG.histMax) fl.push(`HIST:${hist}`);
  let code = (d.t.match(DIFFY) || []).length;
  for (const m of d.t.matchAll(/```(\w*)\n([\s\S]*?)```/g)) if (/^(sh|bash|python|py)?$/.test(m[1]) && EDITCMD.test(m[2])) code++;
  if (code > CFG.codeMax) fl.push(`CODE:${code}`);
  const miss = new Set(); for (const m of d.t.matchAll(PATHRE)) { const p = m[1]; if (!bases.some(b => fs.existsSync(path.join(b, p)))) miss.add(p); }
  if (miss.size > CFG.staleMax) fl.push(`STALE:${miss.size}(${[...miss].slice(0, 2).join(',')})`);
  tot += d.bytes; if (fl.length) bad++;
  out.push({ line: `${rel} | ${d.bytes} | ~${Math.round(d.bytes / 4)} | ${fl.join(' ') || '-'}`, bytes: d.bytes, n: fl.length });
}
out.sort((a, b) => b.n - a.n || b.bytes - a.bytes).forEach(o => console.log(o.line));
console.log(`TOTAL files=${docs.length} | ${tot} | ~${Math.round(tot / 4)} | flagged=${bad}`);
process.exit(bad ? 1 : 0);
