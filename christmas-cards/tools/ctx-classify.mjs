// heuristic line classifier (ESTIMATE): node tools/ctx-classify.mjs file...
import fs from 'fs';
let T={};for(const f of process.argv.slice(2)){const c={code:0,hist:0,uniq:0,other:0};let tot=0;
for(const l of fs.readFileSync(f,'utf8').split('\n')){const n=l.length+1;if(!l.trim())continue;tot+=n;
let k='other';
if(/owner[^"]{0,40}"|"[^"]{25,}"|\bowed\b|\bopen\b|awaiting|TODO|unconfirmed|owner-level|Run:|node checks/i.test(l))k='uniq';
else if(/^#+ .*(\d{4}-\d\d-\d\d|round|r\d+|\d\d:\d\d)|\b(was|were) (changed|renamed|moved|added|fixed)|\bbuilt\b|\bapplied\b|\bfixed\b|\bdone\b|\bnow\b|->|→|\.m?js:\d+|\bFiles?:|\(\d+ checks\)|\d+\/\d+|\bpass\b/i.test(l))k=/\.m?js:\d+|->|→|Files?:|checks\)|\d+\/\d+|pass/i.test(l)?'code':'hist';
c[k]+=n}
console.log(f.replace(/.*christmas-cards\//,'')+` | ${tot}B | restates-code/diff ${Math.round(100*c.code/tot)}% | history ${Math.round(100*c.hist/tot)}% | decisions/open/quotes/run ${Math.round(100*c.uniq/tot)}% | other ${Math.round(100*c.other/tot)}%`)}
