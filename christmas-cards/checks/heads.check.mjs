// Component D checks (design/D.md "Checks"). Run: node checks/heads.check.mjs — node only; check 8 also needs
// JSDOM_DIR=<a dir whose node_modules has jsdom, outside public/> and is skipped without it.
// Geometry comes from C's real rigGeom; expected values are worked out here from the page, not read back from heads.js.
import fs from "node:fs";
import { createRequire } from "node:module";
import { rigGeom, createCycle } from "../public/page.js";
import { smoother } from "../public/svg.js";
import { HEADS, ink, headRig, headBox, createHead } from "../public/heads.js";
import { heads as D, cycle as C } from "../public/cfg.js";

let failed = 0;
function check(name, fn) {
  try { const note = fn(); console.log(`PASS ${name}${note ? ` (${note})` : ""}`); }
  catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); }
}
const ok = (cond, msg) => { if (!cond) throw new Error(msg); };
const TAU = 2 * Math.PI, KINDS = Object.keys(HEADS), FEEDS = Object.keys(C.feeds), STRIKE = ["crank", "clamshell", "emboss"];
const SCREENS = [[390, 844], [1280, 900]], HS = [150, 200, 260, 320, 380, 450, 520];
const within = (p, [a, b]) => p <= a ? 0 : p >= b ? 1 : (p - a) / (b - a);
const phAt = p => Object.fromEntries(Object.entries(C.phases).map(([k, w]) => [k, within(p, w)]));
const PH = (t, o = {}) => ({ feed: t, print: t, stamp: 0, turn: 0, fold: t, drop: 0, ...o });
const feedsOf = kind => HEADS[kind].feeds ?? FEEDS;

// The signature set in a proportional face, centred in the text box: glyph boxes (page-local) and, as card.js
// measures them, the right edge of every non-space glyph. Two rows if it doesn't fit.
const SIGN = "With love, the Robinsons";
const adv = ch => ch === " " ? 6 : ch === "," ? 5 : /[A-Z]/.test(ch) ? 16 : /[il]/.test(ch) ? 7 : 11;
function setLine(M, text = SIGN) {
  const total = [...text].reduce((s, c) => s + adv(c), 0), lines = total <= M.pW ? [text] : [text.slice(0, 10), text.slice(11)];
  const glyphs = [];
  lines.forEach((ln, r) => {
    let x = M.pLeft + (M.pW - [...ln].reduce((s, c) => s + adv(c), 0)) / 2;
    for (const c of ln) { if (c !== " ") glyphs.push({ left: x, right: x + adv(c), row: r }); x += adv(c); }
  });
  return { glyphs, rows: lines.length, edges: glyphs.map(g => g.right) };
}

// M as card.js measures a page in its flow stage (C5 §3): stageW = vw, the rig rigUp px above the stage top, page 8 px in. The type wheel's edges too.
function measure(vw, vh, H, kind) {
  const W = Math.min(vw - 32, 620), pad = vw <= 420 ? [20, 20] : [30, 24], pH = H - 2 * pad[1];
  const M = { stageW: vw, stageH: C.rigUp + H + 16, vh, top: C.rigUp + 8, left: (vw - W) / 2, W, H, pLeft: pad[0], pTop: pad[1],
              pW: W - 2 * pad[0], pH, rows: Math.max(1, Math.round(pH / 29)), chars: 120 };
  if (kind === "typewheel") { const S = setLine(M); Object.assign(M, { edges: S.edges, rows: S.rows, chars: S.edges.length }); M.sign = S; }
  return M;
}
// Every page: [M, G] per screen, height and allowed feed.
function* pages(kind, feeds = feedsOf(kind)) {
  for (const [vw, vh] of SCREENS) for (const H of HS) for (const feed of feeds) {
    const M = measure(vw, vh, H, kind), G = rigGeom(M, feed);
    yield { M, G, feed, tag: `${kind} ${vw}x${vh} H${H} ${feed}` };
  }
}
const Q = (M, G, pose) => [[M.pLeft, M.pTop], [M.pLeft + M.pW, M.pTop], [M.pLeft + M.pW, M.pTop + M.pH], [M.pLeft, M.pTop + M.pH]].map(([x, y]) => G.proj(x, y, pose));
const near = (a, b, tol = .5) => Math.hypot(a[0] - b[0], a[1] - b[1]) <= tol;
// Type wheel strike times, from the Geneva law: the driver turns once per glyph, from the start of the first dwell to
// the end of the last, and strikes at mid-dwell (driver half a turn from the pin's deepest point).
const BE = Math.PI / 2 - Math.PI / D.geneva.n;
const strikeTimes = k => Array.from({ length: k }, (_, j) => (Math.PI + TAU * j - BE) / (TAU * k - 2 * BE));
function contacts(kind, M) {
  if (STRIKE.includes(kind)) return [D.contact];
  if (kind === "musicbox") return Array.from({ length: M.rows }, (_, i) => (i + 1) / M.rows);
  if (kind === "typewheel") return strikeTimes(M.edges.length);
  return null;
}

check("1 ink contract: per kind and feed, ph step .001: monotone in 0..1, exactly 0 before first contact, 1 at and after the last, changing only at contacts", () => {
  let n = 0;
  for (const kind of KINDS) for (const { M, G, tag } of pages(kind)) {
    const ts = contacts(kind, M);
    let prev = -1, prevT = -1;
    for (let i = 0; i <= 1000; i++) {
      const t = i / 1000, { f, axis, from } = ink(kind, PH(t), G.L);
      ok(f >= 0 && f <= 1 && f >= prev, `${tag} t ${t}: f ${f} after ${prev}`);
      ok(axis === "x" || axis === "y", `${tag}: axis ${axis}`);
      ok(from === "start" || from === "end", `${tag}: from ${from}`);
      if (ts) {
        if (t < ts[0]) ok(f === 0, `${tag} t ${t}: f ${f} before first contact ${ts[0]}`);
        if (t >= ts.at(-1)) ok(f === 1, `${tag} t ${t}: f ${f} at/after last contact ${ts.at(-1)}`);
        if (f !== prev && prev >= 0) ok(ts.some(c => c > prevT && c <= t), `${tag}: f changed between ${prevT} and ${t} with no contact`);
      }
      prev = f; prevT = t; n++;
    }
    if (!ts) ok(ink(kind, PH(0), G.L).f === 0 && ink(kind, PH(1), G.L).f === 1, `${tag}: wipe not 0..1`);
  }
  return `${n} samples`;
});

check("2 strike fit: crank, clamshell, emboss die face = Q within 0.5 px at contact, and clear of it either side", () => {
  let worst = 0;
  for (const kind of STRIKE) for (const { M, G, tag } of pages(kind)) {
    const rig = headRig(kind, G), q = Q(M, G), face = rig.at(PH(D.contact)).probe.face;
    face.forEach((p, i) => { worst = Math.max(worst, Math.hypot(p[0] - q[i][0], p[1] - q[i][1])); ok(near(p, q[i]), `${tag}: corner ${i} ${p} vs ${q[i]}`); });
    for (const t of [D.contact - .15, D.contact + .15, 0, 1]) { // a crank dwells near bottom dead centre
      const f = rig.at(PH(t)).probe.face;
      ok(f.some((p, i) => q[i][1] - p[1] > 2), `${tag}: die still on the paper at print ${t}`);
      ok(f.every((p, i) => p[1] <= q[i][1] + 1e-9), `${tag}: die below the paper at print ${t}`);
    }
  }
  return `worst ${worst.toExponential(1)} px`;
});

check("3 wipe (pages 2, 7; H to 520): the ink edge sits on the roller line within 0.5 px; nothing inked before the text reaches it; roller turn·r = sheet travel", () => {
  let worst = 0, edges = 0;
  for (const { M, G, feed, tag } of pages("cylinder")) {
    const rig = headRig("cylinder", G), yR = feed === "bottom" ? M.H : 0, line = G.proj(M.W / 2, yR)[1], x = M.pLeft + M.pW / 2;
    const fy = u => G.poseAt({ feed: u, turn: 0 }).fy;
    for (let i = 0; i <= 1000; i++) {
      const u = i / 1000, ph = PH(u), { f, from } = ink("cylinder", ph, G.L), pose = G.poseAt(ph), pr = rig.at(ph).probe;
      ok(Math.abs(pr.line - line) < 1e-6, `${tag}: roller drawn at ${pr.line}, line ${line}`);
      ok(from === (feed === "bottom" ? "start" : "end"), `${tag}: wipes from the ${from}`);
      const lead = G.proj(x, feed === "bottom" ? M.pTop : M.pTop + M.pH, pose)[1]; // leading edge of the text
      if (f === 0) ok(feed === "bottom" ? lead >= line - .5 : lead <= line + .5, `${tag} u ${u}: text edge ${lead} past the roller ${line} but no ink`);
      if (f > 0 && f < 1) {
        const yl = from === "start" ? M.pTop + f * M.pH : M.pTop + M.pH - f * M.pH, Y = G.proj(x, yl, pose)[1];
        worst = Math.max(worst, Math.abs(Y - line)); edges++;
        ok(Math.abs(Y - line) <= .5, `${tag} u ${u}: ink edge at ${Y}, roller line ${line}`);
      }
      ok(Math.abs(pr.theta * pr.r - Math.abs(fy(0) - fy(u))) < 1e-6, `${tag} u ${u}: roller surface ${pr.theta * pr.r} vs sheet ${Math.abs(fy(0) - fy(u))}`);
    }
  }
  return `${edges} edges, worst ${worst.toExponential(1)} px`;
});

check("4 music box: ink steps 1/rows exactly when the hammers land on that row; hammers up whenever the carriage moves", () => {
  let strikes = 0;
  for (const { M, G, tag } of pages("musicbox")) {
    const rig = headRig("musicbox", G), R = M.rows, rowY = r => M.pTop + (r + .5) * M.pH / R;
    for (let i = 1; i <= R; i++) {
      const t = i / R, at = rig.at(PH(t)).probe;
      ok(ink("musicbox", PH(t), G.L).f - ink("musicbox", PH(t - 1e-9), G.L).f > 1 / R - 1e-9, `${tag}: no ink step at strike ${i}`);
      ok(at.h.every(h => h === 0), `${tag}: hammers ${at.h} not down at strike ${i}`);
      ok(rig.at(PH(t - 1e-4)).probe.h.every(h => h > 0), `${tag}: hammers down before strike ${i}, ink comes late`);
      at.contact.forEach(([X, Y], j) => ok(near([X, Y], G.proj(M.pLeft + M.pW * (j + .5) / D.musicbox.hammers, rowY(i - 1))), `${tag}: hammer ${j} lands at ${X},${Y}, not on row ${i - 1}`));
      strikes++;
    }
    let last = rig.at(PH(0)).probe;
    for (let k = 1; k <= 2000; k++) {
      const pr = rig.at(PH(k / 2000)).probe;
      if (pr.rho !== last.rho) ok(pr.h.every(h => h > 0) && last.h.every(h => h > 0), `${tag} t ${k / 2000}: carriage moved with a hammer on the paper`);
      ok(pr.h.every(h => h >= 0), `${tag}: hammer below the paper`);
      last = pr;
    }
  }
  return `${strikes} strikes`;
});

check("5 Geneva type wheel: driven angle monotone, continuous, still in dwell; pin on a slot centreline ±0.5 px; the wheel over each glyph at its strike; every clip edge between glyphs", () => {
  let n = 0, worst = 0;
  const signs = [...pages("typewheel")];
  // and a two-row signature (narrow text box): one row of ink per completed row
  const M2 = { ...measure(390, 844, 300, "typewheel") }; M2.pW = 150; Object.assign(M2, (({ edges, rows }) => ({ edges, rows }))(setLine(M2)));
  M2.sign = setLine(M2); M2.chars = M2.edges.length;
  signs.push({ M: M2, G: rigGeom(M2, "bottom"), tag: "typewheel two rows" });
  for (const { M, G, tag } of signs) {
    const rig = headRig("typewheel", G), S = M.sign, k = S.edges.length, ts = strikeTimes(k), rowY = r => M.pTop + (r + .5) * M.pH / S.rows;
    let last = rig.at(PH(0)).probe;
    ok(last.pos === 0 && !last.engaged, `${tag}: not dwelling on the first glyph at the start`);
    for (let i = 1; i <= 5000; i++) {
      const pr = rig.at(PH(i / 5000)).probe;
      ok(pr.pos >= last.pos - 1e-12 && pr.pos - last.pos < .05, `${tag} t ${i / 5000}: wheel ${last.pos} -> ${pr.pos}`);
      if (!pr.engaged && !last.engaged) ok(pr.pos === last.pos, `${tag}: wheel moved in dwell`);
      if (pr.engaged) { // pin centre on the nearest slot's centreline (slots at psi0 − π/n + 2πi/n, turned with the wheel)
        const P = [pr.D[0] + pr.a * Math.cos(pr.drv), pr.D[1] + pr.a * Math.sin(pr.drv)], v = [P[0] - pr.W[0], P[1] - pr.W[1]];
        const off = Math.min(...Array.from({ length: D.geneva.n }, (_, s) => {
          const u = pr.psi0 - Math.PI / D.geneva.n + TAU * s / D.geneva.n + pr.whl;
          return v[0] * Math.cos(u) + v[1] * Math.sin(u) > 0 ? Math.abs(v[0] * Math.sin(u) - v[1] * Math.cos(u)) : Infinity;
        }));
        worst = Math.max(worst, off);
        ok(off <= .5, `${tag} t ${i / 5000}: pin ${off.toFixed(2)} px off its slot`);
      }
      last = pr; n++;
    }
    ok(last.pos === k - 1 && !last.engaged, `${tag}: not dwelling on the last glyph at the end (${last.pos})`);
    ts.forEach((t, j) => {
      const pr = rig.at(PH(t)).probe, gl = S.glyphs[j];
      ok(!pr.engaged && Math.abs(pr.pos - j) < 1e-9 && Math.abs(pr.h) < 1e-9, `${tag}: strike ${j + 1} not at mid-dwell on glyph ${j} (pos ${pr.pos}, h ${pr.h})`);
      const [xl, yc] = G.proj(gl.left, rowY(gl.row)), xr = G.proj(gl.right, rowY(gl.row))[0];
      ok(pr.contact[0] > xl && pr.contact[0] < xr && Math.abs(pr.contact[1] - yc) < .5, `${tag}: strike ${j + 1} at ${pr.contact}, glyph ${xl}..${xr} @${yc}`);
      const { f, axis } = ink("typewheel", PH(t), G.L), next = S.glyphs[j + 1];
      if (S.rows === 1) {
        ok(axis === "x" || f === 1, `${tag}: one row but axis ${axis}`);
        const edge = M.pLeft + f * M.pW;
        ok(edge >= gl.right - .5 && (!next || edge <= next.left + .5), `${tag}: strike ${j + 1} clips at ${edge}, glyph ends ${gl.right}, next starts ${next?.left}`);
      } else {
        const done = S.glyphs.slice(0, j + 1).filter((g, i) => S.glyphs[i + 1]?.row !== g.row).length;
        ok(f === (done >= S.rows ? 1 : done / S.rows) && (f === 1 || axis === "y"), `${tag}: strike ${j + 1} f ${f} axis ${axis}, ${done} rows done`);
      }
    });
  }
  return `${n} samples, pin worst ${worst.toExponential(1)} px`;
});

check("6 exit: while a head shows during the turn, no head point is inside the page's projected box at G.poseAt(ph); it moves smoothly; opacity 0 at ph.drop = 1", () => {
  let n = 0;
  for (const kind of KINDS) for (const { M, G, tag } of pages(kind)) {
    const rig = headRig(kind, G), boxOf = r => r.prims.concat(rig.frame).flatMap(p => p.raw != null ? p.box : p.at || p.c ? [[(p.at ?? p.c)[0], (p.at ?? p.c)[1] + p.r]] : p.pts ?? (Array.isArray(p.d) ? p.d : []));
    let lastDy = rig.at(phAt(C.phases.print[1])).dy;
    for (let p = C.phases.print[1]; p <= 1 + 1e-9; p += .0005) {
      const ph = phAt(p), r = rig.at(ph);
      ok(Math.abs(r.dy - lastDy) < 10, `${tag} p ${p.toFixed(4)}: head jumps ${(r.dy - lastDy).toFixed(1)} px`);
      lastDy = r.dy;
      if (ph.drop >= 1) ok(r.o === 0, `${tag}: opacity ${r.o} at drop 1`);
      if (ph.turn <= 0 || r.o <= 0) continue;
      const pose = G.poseAt(ph), page = [[0, 0], [M.W, 0], [M.W, M.H], [0, M.H]].map(([x, y]) => G.proj(x, y, pose)), top = Math.min(...page.map(c => c[1]));
      const low = Math.max(...boxOf(r).map(([, y]) => y)) + r.dy;
      ok(low <= top, `${tag} p ${p.toFixed(4)}: head reaches ${low.toFixed(1)}, page top ${top.toFixed(1)}`);
      n++;
    }
    ok(rig.at(PH(1)).dy === 0 && rig.at(PH(1)).o === 1, `${tag}: head moved before the stamp`);
  }
  return `${n} turning samples`;
});

check("7 registry: index.html machines and feeds resolve; cylinder takes vertical feeds only; trains named for their drive; every head within Q's x-span + slack, and headBox bounds it", () => {
  const html = fs.readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
  const used = [...html.matchAll(/<p[^>]*data-machine="([^"]+)"[^>]*data-feed="([^"]+)"/g)];
  ok(used.length === 12, `${used.length} pages in index.html`); // DECISIONS-v4 D1; 12 since the kids split (2026-11-27)
  for (const [, m, f] of used) {
    ok(m in HEADS && f in C.feeds && (!HEADS[m].feeds || HEADS[m].feeds.includes(f)), `${m}/${f} does not resolve`);
    ok(HEADS[m].feed in C.feeds, `${m}: default feed ${HEADS[m].feed}`);
  }
  ok(HEADS.cylinder.feeds.every(f => C.feeds[f][0] === 0), `cylinder feeds ${HEADS.cylinder.feeds}`);
  ok(D.cylTrain.drive === "feed" && D.crankTrain.drive === "print", "train drives");
  for (const kind of KINDS) for (const { M, G, tag } of pages(kind)) {
    const q = Q(M, G), xs = q.map(p => p[0]), b = headBox(kind, G), rig = headRig(kind, G);
    ok(b.left >= Math.min(...xs) - D.slack - 1e-9 && b.right <= Math.max(...xs) + D.slack + 1e-9, `${tag}: head ${b.left.toFixed(1)}..${b.right.toFixed(1)}, Q ${Math.min(...xs).toFixed(1)}..${Math.max(...xs).toFixed(1)}`);
    ok(b.bottom <= G.stageH, `${tag}: head below the stage ${b.bottom}`);
    const st = rig.at({ ...PH(1), stamp: 1 }), lifted = Math.min(...st.prims.concat(rig.frame).flatMap(p => p.raw != null ? p.box : p.at || p.c ? [[0, (p.at ?? p.c)[1] - p.r]] : p.pts ?? (Array.isArray(p.d) ? p.d : [])).map(([, y]) => y)) + st.dy;
    ok(b.top <= lifted + 1e-9 && st.dy < 0, `${tag}: headBox top ${b.top} misses the stamp rise to ${lifted}`);
    for (let i = 0; i <= 50; i++) for (const p of rig.at(PH(Math.random())).prims) {
      const pts = p.at || p.c ? [[(p.at ?? p.c)[0] - p.r, (p.at ?? p.c)[1] - p.r], [(p.at ?? p.c)[0] + p.r, (p.at ?? p.c)[1] + p.r]] : p.pts ?? (Array.isArray(p.d) ? p.d : []);
      for (const [x, y] of pts) ok(x >= b.left - 1 && x <= b.right + 1 && y >= b.top - 1 && y <= b.bottom + 1, `${tag}: part at ${x},${y} outside headBox`);
    }
  }
});

const JSDOM_DIR = process.env.JSDOM_DIR;
if (!JSDOM_DIR) console.log("SKIP 8 createHead draws and updates (set JSDOM_DIR)");
else check("8 createHead: one group per head, finite markup, update moves parts and skips unchanged ph", () => {
  const { JSDOM } = createRequire(`${JSDOM_DIR}/`)("jsdom");
  const d = new JSDOM(`<svg class="rig front"></svg>`).window.document;
  for (const kind of KINDS) {
    const front = d.querySelector("svg"), M = measure(390, 844, 300, kind), G = rigGeom(M, HEADS[kind].feed);
    front.replaceChildren();
    const h = createHead(front, G, { kind });
    ok(front.children.length === 1 && !/NaN|Infinity|undefined/.test(front.innerHTML), `${kind}: markup ${front.innerHTML.slice(0, 120)}`);
    h.update(PH(.2)); const a = front.innerHTML;
    h.update(PH(.7)); const b = front.innerHTML;
    ok(a !== b, `${kind}: nothing moved between print .2 and .7`);
    h.update(PH(.7)); ok(front.innerHTML === b, `${kind}: unchanged ph rewrote the head`);
    h.update({ ...PH(1), stamp: 1, turn: 1, drop: 1 });
    ok(front.firstElementChild.getAttribute("opacity") === "0.00", `${kind}: still visible after the drop`);
  }
});

// D3 C11 RP1 (design/D3.md r4 §8.1, heads): the writer rebuilt from pose equals the pre-C11 writer (fixture recorded first,
// fixtures/three-card/head-trace.mjs) over 200 seeded (ph, tp) per page. Needs jsdom; without it (or with no pages) it fails.
// Instead of RP1 in three-card.check.mjs (C10's, in review) -> here, beside the heads' other checks.
await (async () => {
  const name = "RP1 heads pose seam: every head's DOM writes (root transform, opacity, each moving part) from pose equal the pre-C11 fixture over 200 seeded (ph, tp) per page (6 kinds, 390 and 1280, H 200 and 380, every allowed feed); head.pose = rig.pose(ph), plain numbers with dy and o; draw(pose) alone gives at(ph)'s prims";
  try {
    ok(JSDOM_DIR, "JSDOM_DIR not set: no cases ran");
    const { trace } = await import("./fixtures/three-card/head-trace.mjs");
    const want = JSON.parse(fs.readFileSync(new URL("fixtures/three-card/head-poses.json", import.meta.url), "utf8"));
    const got = await trace(new URL("../public/", import.meta.url), JSDOM_DIR), keys = Object.keys(want);
    ok(keys.length >= 6 && Object.keys(got).join() === keys.join(), `pages differ: ${Object.keys(got).length} vs ${keys.length}`);
    let n = 0;
    for (const k of keys) { ok(got[k].length === 200, `${k}: ${got[k].length} frames`); got[k].forEach((h, f) => { ok(h === want[k][f], `${k}: frame ${f} differs`); n++; }); }
    const plain = v => typeof v === "boolean" || Number.isFinite(v) || (Array.isArray(v) && v.length > 0 && v.every(Number.isFinite));
    const { JSDOM } = createRequire(`${JSDOM_DIR}/`)("jsdom");
    let m = 0;
    for (const kind of KINDS) {
      const front = new JSDOM(`<svg></svg>`).window.document.querySelector("svg"), M = measure(1280, 900, 300, kind), G = rigGeom(M, HEADS[kind].feed);
      const h = createHead(front, G, { kind }), rig = headRig(kind, G);
      ok(h.kind === kind && h.rig && h.pose && Number.isFinite(h.pose.dy) && Number.isFinite(h.pose.o), `${kind}: no pose before the first update`);
      for (let i = 0; i <= 40; i++) {
        const ph = PH(i / 40, { stamp: i % 5 ? 0 : i / 40, drop: i > 34 ? (i - 34) / 6 : 0 });
        h.update(ph, i / 7);
        const q = h.pose, r = rig.pose(ph), at = rig.at(ph);
        ok(Object.keys(q).length >= 3 && Object.values(q).every(plain), `${kind}: pose not plain numbers ${JSON.stringify(q)}`);
        ok(Object.isFrozen(q) && (!q.h || Object.isFrozen(q.h)), `${kind}: pose not frozen (C11 review nit)`);
        ok(JSON.stringify(q) === JSON.stringify(r), `${kind} ${i}: head.pose ≠ rig.pose(ph)`);
        ok(JSON.stringify(rig.draw(JSON.parse(JSON.stringify(r))).prims) === JSON.stringify(at.prims) && at.dy === r.dy && at.o === r.o, `${kind} ${i}: draw(pose) ≠ at(ph)`);
        m++;
      }
    }
    console.log(`PASS ${name} (${keys.length} pages × 200 = ${n} frames; ${m} pose samples)`);
  } catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); }
})();


// C5 §6: in the flow stage nothing may draw above the stage's rig top (Y 0), or it covers the page above. Every part of
// every head over p 0..1 (step .01), while visible (opacity > .01; a faded head draws nothing), at 360, 390 and 1280.
check("10 stage top: every head part has Y ≥ 0 over p 0..1 while visible (360, 390, 1280; H 70–520; every feed allowed)", () => {
  let n = 0, worst = Infinity, at = "";
  for (const [vw, vh] of [[360, 740], [390, 844], [1280, 900]]) for (const H of [70, 120, 200, 320, 450, 520]) for (const kind of KINDS) for (const feed of feedsOf(kind)) {
    const M = measure(vw, vh, H, kind), cyc = createCycle(M, feed), rig = headRig(kind, cyc.G);
    for (let i = 0; i <= 100; i++) {
      const p = i / 100, r = rig.at(cyc.at(p).ph);
      if (r.o <= .01) continue;
      for (const q of [...rig.frame, ...r.prims]) {
        const o = q.at ?? q.c, ys = q.raw != null ? [q.box.top] : o && q.r != null ? [o[1] - q.r] : (q.pts ?? (Array.isArray(q.d) ? q.d : [])).map(v => v[1]);
        for (const y of ys) { n++; if (y + r.dy < worst) { worst = y + r.dy; at = `${kind} ${vw} H${H} ${feed} p ${p}`; } }
      }
    }
  }
  ok(worst >= 0, `head part at Y ${worst.toFixed(1)} (${at})`);
  return `${n} points, highest Y ${worst.toFixed(1)} (${at})`;
});

// ---- 18–21. D4 headIcon (design/P.md §7, §9) ----
const { headIcon } = await import("../public/heads.js");
const PLATE = `<rect class="hi-body" x="8" y="56" width="48" height="4"/>`;
// Points of every shape: rects by corners, circles by centre ± r, paths by their M/L/H/V/A/C end and control points.
function iconShapes(svg) {
  const out = [];
  for (const m of svg.matchAll(/<(rect|circle|path)\b([^>]*)\/>/g)) {
    const at = n => { const v = new RegExp(`\\b${n}="([^"]*)"`).exec(m[2]); return v ? v[1] : null; }, num = n => +at(n);
    const cls = at("class"), raw = m[0];
    let pts;
    if (m[1] === "rect") pts = [[num("x"), num("y")], [num("x") + num("width"), num("y") + num("height")]];
    else if (m[1] === "circle") pts = [[num("cx") - num("r"), num("cy") - num("r")], [num("cx") + num("r"), num("cy") + num("r")]];
    else {
      pts = []; let x = 0, y = 0;
      for (const [, c, args] of at("d").matchAll(/([MLHVACZ])([^MLHVACZ]*)/g)) {
        const n = (args.match(/-?[\d.]+/g) ?? []).map(Number);
        if (c === "H") x = n[0]; else if (c === "V") y = n[0];
        else if (c === "A") { x = n[5]; y = n[6]; } else if (c === "C") { pts.push([n[0], n[1]], [n[2], n[3]]); x = n[4]; y = n[5]; }
        else if (c !== "Z") { x = n[0]; y = n[1]; }
        if (c !== "Z") pts.push([x, y]);
      }
    }
    out.push({ cls, raw, pts });
  }
  return out;
}
const bbox = pts => pts.reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [Infinity, Infinity, -Infinity, -Infinity]);

check("18 headIcon coverage: every HEADS kind, six different strings, unknown throws; hi-body outlines differ by ≥ 6 units on an edge pairwise", () => {
  const s = KINDS.map(k => headIcon(k));
  ok(s.every(v => typeof v === "string" && v.length > 0), "an empty icon");
  ok(new Set(s).size === KINDS.length, "two icons are the same string");
  let threw = false; try { headIcon("lathe"); } catch (e) { threw = /headIcon: unknown kind "lathe"/.test(e.message); }
  ok(threw, "an unknown kind does not throw the named error");
  // The shared base plate can't tell machines apart, so the outline is every hi-body shape but it.
  const boxes = KINDS.map(k => bbox(iconShapes(headIcon(k)).filter(p => p.cls === "hi-body" && p.raw !== PLATE).flatMap(p => p.pts)));
  let least = Infinity;
  for (let i = 0; i < KINDS.length; i++) for (let j = i + 1; j < KINDS.length; j++) {
    const d = Math.max(...boxes[i].map((v, e) => Math.abs(v - boxes[j][e])));
    least = Math.min(least, d);
    ok(d >= 6, `${KINDS[i]} and ${KINDS[j]} outlines differ by only ${d.toFixed(1)}`);
  }
  return `closest pair ${least.toFixed(1)} units`;
});

check("19 headIcon box: every shape inside [2, 62] on both axes (parses in a 64 viewBox where jsdom is available)", () => {
  for (const k of KINDS) {
    for (const p of iconShapes(headIcon(k))) for (const [x, y] of p.pts) ok(x >= 2 && x <= 62 && y >= 2 && y <= 62 && isFinite(x + y), `${k}: ${p.raw.slice(0, 50)} reaches ${x},${y}`);
    ok(!/NaN|Infinity/.test(headIcon(k)), `${k}: bad number`);
  }
  if (!process.env.JSDOM_DIR) return "parse skipped (set JSDOM_DIR)";
  const { JSDOM } = createRequire(`${process.env.JSDOM_DIR}/`)("jsdom");
  for (const k of KINDS) {
    const d = new JSDOM(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${headIcon(k)}</svg>`, { contentType: "image/svg+xml" }).window.document;
    ok(!d.querySelector("parsererror"), `${k} does not parse`);
    ok(d.querySelectorAll("rect, circle, path").length === iconShapes(headIcon(k)).length, `${k}: shapes lost in parsing`);
  }
  return "parsed as SVG";
});

check("20 headIcon contract: one eye at (32, 5); classes hi-body, hi-line, hi-eye only; no id, data-wk, data-label, script or style; memoised", () => {
  for (const k of KINDS) {
    const s = headIcon(k);
    ok((s.match(/class="hi-eye"/g) ?? []).length === 1 && /<circle class="hi-eye" cx="32" cy="5" r="3"\/>/.test(s), `${k}: eye`);
    const cls = new Set([...s.matchAll(/class="([^"]*)"/g)].map(m => m[1]));
    ok([...cls].every(c => ["hi-body", "hi-line", "hi-eye"].includes(c)), `${k}: classes ${[...cls]}`);
    ok(!/\bid=|data-wk|data-label|<script|style=/.test(s), `${k}: forbidden attribute`);
    ok(s.includes(PLATE), `${k}: base plate x 8–56, y 56–60`);
    ok(headIcon(k) === s, `${k}: not memoised`);
  }
});

check("21 heads.css: .hi .hi-body, .hi .hi-line, .hi .hi-eye", () => {
  const css = fs.readFileSync(new URL("../public/heads.css", import.meta.url), "utf8");
  for (const sel of [".hi .hi-body", ".hi .hi-line", ".hi .hi-eye"]) ok(new RegExp(`${sel.replace(/\./g, "\\.")}\\s*\\{`).test(css), `missing ${sel}`);
  ok(/\.hi\s*\{\s*--hi-tint:/.test(css), "missing .hi --hi-tint");
});

console.log(failed ? `\n${failed} D check(s) FAILED` : "\nall D checks passed");
process.exit(failed ? 1 : 0);
