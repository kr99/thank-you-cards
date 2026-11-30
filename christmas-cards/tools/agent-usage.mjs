// node agent-usage.mjs [subagentsDir]  -> one line per agent + total. files_read bytes = current on-disk size (estimate).
import fs from 'fs'; import path from 'path';
const dir = process.argv[2] || '/root/.claude/projects/-home-user-thank-you-cards/d9c943a6-789a-5cd0-bd18-ae0ce2f54b7e/subagents';
const BIG = 20000, REREAD = 3;
const size = p => { try { return fs.statSync(p).size } catch { return 0 } };
const cut = (s, n) => (s || '').replace(/\s+/g, ' ').slice(0, n);
const rows = []; const T = { i: 0, o: 0, c: 0, tc: 0, fr: 0, by: 0, fw: 0, rc: 0, s: 0 };
for (const f of fs.readdirSync(dir).filter(x => x.endsWith('.jsonl'))) {
  const id = f.replace(/^agent-|\.jsonl$/g, '');
  let meta = {}; try { meta = JSON.parse(fs.readFileSync(path.join(dir, `agent-${id}.meta.json`), 'utf8')) } catch {}
  let i = 0, o = 0, c = 0, tc = 0, rc = 0, model = meta.model || '?', t0, t1, last = '';
  const reads = {}, wrote = new Set();
  for (const ln of fs.readFileSync(path.join(dir, f), 'utf8').split('\n')) {
    if (!ln) continue; let r; try { r = JSON.parse(ln) } catch { continue }
    if (r.timestamp) { const t = Date.parse(r.timestamp); t0 ??= t; t1 = t }
    if (r.type !== 'assistant') continue;
    const m = r.message, u = m.usage || {};
    i += (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0); o += u.output_tokens || 0; c += u.cache_read_input_tokens || 0;
    if (m.model && m.model !== '<synthetic>') model = m.model;
    let txt = '';
    for (const b of m.content || []) {
      if (b.type === 'text') txt += b.text;
      if (b.type !== 'tool_use') continue; tc++;
      const a = b.input || {};
      if (b.name === 'Read') reads[a.file_path] = (reads[a.file_path] || 0) + 1;
      else if (b.name === 'Write' || b.name === 'Edit') wrote.add(a.file_path);
      else if (b.name === 'Bash') {
        const cmd = a.command || '';
        for (const x of cmd.matchAll(/\b(?:cat|nl|head|tail|sed -n '[^']*'|wc -c|wc -l)(?: -\w+)*\s+((?:\/|\.\/)?[\w./-]+\.\w+)/g)) {
          const p = x[1].startsWith('/') ? x[1] : path.resolve('/home/user/thank-you-cards/christmas-cards', x[1]);
          reads[p] = (reads[p] || 0) + 1;
        }
        for (const x of cmd.matchAll(/(?:>>?|tee|sed -i[^ ]*(?: '[^']*')?)\s+((?:\/|\.\/)?[\w./-]+\.\w+)/g)) wrote.add(x[1]);
        if (/python3?\b[^\n]*<</.test(cmd)) wrote.add('(python-heredoc)');
      }
    }
    if (txt) last = txt;
  }
  rc = last.length;
  const names = Object.keys(reads), by = names.reduce((s, p) => s + size(p), 0);
  const flags = [];
  for (const p of names) if (reads[p] >= REREAD) flags.push(`reread3x:${path.basename(p)}(${reads[p]})`);
  for (const p of names) if (size(p) > BIG) flags.push(`big:${path.basename(p)}(${size(p)})`);
  const secs = t0 ? Math.round((t1 - t0) / 1000) : 0;
  rows.push({ s: `${id.slice(0, 8)} | ${meta.agentType || '?'}/${cut(meta.description, 40)} | ${model.replace('claude-', '')} | ${i} | ${o} | ${c} | ${tc} | ${names.length}/${by} | ${wrote.size} | ${rc} | ${secs}s${flags.length ? ' | ' + [...new Set(flags)].join(' ') : ''}`, t0 });
  T.i += i; T.o += o; T.c += c; T.tc += tc; T.fr += names.length; T.by += by; T.fw += wrote.size; T.rc += rc; T.s += secs;
}
console.log('id | type/desc | model | in_tok(in+cache_create) | out_tok | cache_read | tool_calls | files_read(n/bytes~est) | files_written~ | reply_chars | secs | flags');
rows.sort((a, b) => a.t0 - b.t0).forEach(r => console.log(r.s));
console.log(`TOTAL agents=${rows.length} | in=${T.i} | out=${T.o} | cache_read=${T.c} | calls=${T.tc} | reads=${T.fr}/${T.by}B | written=${T.fw} | reply_chars=${T.rc} | ${T.s}s`);
