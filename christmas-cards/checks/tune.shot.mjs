// PT3 checks in Chrome (design/PT.md §4): TT4 and TT2's 3D part. Uses three-card.shot.mjs's server, Chrome and lab (SHOT_LIB).
// Run from /home/user: JSDOM_DIR=/home/user node /mnt/project-files/xmas-card/checks/tune.shot.mjs
// TT4: at 390×844 (and 1280×800) with ?labels=1 and every group open: the panel inside the viewport, nothing in it wider
//   than it, no horizontal page scroll (a sideways wheel leaves scrollX 0), and the switch and every .controls button still
//   hit-tested at their centres (not under the panel).
// TT2 (3D): in 3D at 1280×600 (dpr 1: SwiftShader frames cost seconds; the works show in the side margins), time frozen
//   (__probe.fix, moved .1 s a frame: card.js clamps dt to core.dtMax) and CSS animations paused, at set moments of a
//   replayed page's job. Each control is set through the panel (its own apply: live, rebuild, or gl = the 3D view
//   remounted) and the viewport shot (panel hidden) is compared with the shot after a no-op apply of that kind at the same
//   moment: more px must differ than between two no-op applies (the alt value, else the other side of the default).
//   Positions: page 1 (crank) at 1.5–6.2 s of its job (print, stamp, withdraw, drop and fades), each head kind's own page
//   at 1.5, 2.5, 3.2 s, the top (crown), the bottom (deck) and the map 5 s into its play. n/a: rates (plant.idle.*,
//   works.velTau, works.flywheel.k: nothing moves in a frozen frame), reload keys (map.*: read at load) and 2D-only keys
//   (cfg tune.views: plant.deck.lift); TT2's 2D part (jsdom) covers them.
// TT2 ladder (2D and 3D, 800×900): origami.arm.tight.reach, used on ladder pages only (none in jsdom's mocked layout).
// TUNE_SHOT_ONLY=tt4|3d|ladder runs one part (a debugging aid; the full run is the check).
process.env.SHOT_LIB = "1";
const { serve, launch, tab, LAB } = await import(new URL("three-card.shot.mjs", import.meta.url));
const { controlList } = await import(new URL("../public/tune.js", import.meta.url));
const sleep = ms => new Promise(r => setTimeout(r, ms));

const results = [];
const rec = (id, status, detail, cases = 1) => { results.push({ id, status, detail, cases }); console.log(`${status.padEnd(4)} ${id}: ${detail}`); };
const ok = (id, cond, detail, cases = 1) => rec(id, cond ? "pass" : "fail", detail, cases);

const list = controlList();
const alt = c => {
  if (c.type === "bool") return !c.def;
  if (c.type === "colour") return c.def.toLowerCase() === "#80c0ff" ? "#ff8040" : "#80c0ff";
  const span = c.max - c.min; let v = c.def + .3 * span;
  if (v > c.max) v = c.def - .3 * span;
  if (c.int) { v = Math.round(v); if (v === c.def) v = c.def + 1 <= c.max ? c.def + 1 : c.def - 1; }
  return +v.toPrecision(6);
};
// the frozen time is moved .1 s a frame up to F0 + s: card.js clamps a frame's dt to core.dtMax (.1 s), so one jump would
// move a job .1 s only
const ramp = (F0, s) => `(async () => { const end = ${F0} + ${Math.round(s * 1000)};
  while (__probe.fix < end) { __probe.fix = Math.min(end, __probe.fix + 100); await new Promise(r => requestAnimationFrame(r)); } return 1; })()`;
const lo = c => { if (c.type !== "num") return null; let v = c.def - .3 * (c.max - c.min); if (v < c.min) return null;
  if (c.int) v = Math.round(v); v = +v.toPrecision(6); return v === c.def || v === alt(c) ? null : v; };
const RATE = /^(plant\.idle\.|works\.velTau|works\.flywheel\.k)/;
const ONLY = process.env.TUNE_SHOT_ONLY, part = p => !ONLY || ONLY === p;
const LADDER = ["origami.arm.tight.reach"]; // used on ladder pages only (placer.js step 6): its own part below, 2D and 3D

const srv = await serve(), base = `http://127.0.0.1:${srv.address().port}`;
const B = await launch();
try {
  const lab = await tab(B, base, { w: 400, h: 300, dpr: 1, page: "favicon.ico" });
  await lab.ev(`(eval(${JSON.stringify(LAB)}), 1)`);

  // ---- TT4 ----
  if (part("tt4")) for (const S of [{ name: "390", w: 390, h: 844, dpr: 3 }, { name: "1280", w: 1280, h: 800, dpr: 2 }]) {
    const T = await tab(B, base, { ...S, query: "?labels=1" });
    await T.motion("3d");
    const r = await T.ev(`(() => { const p = document.querySelector(".tn-panel"); if (!p || p.hidden) return { err: "no panel" };
      for (const d of p.querySelectorAll("details")) d.open = true;
      const b = p.getBoundingClientRect(), wide = [...p.querySelectorAll("*")].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > b.right + .5 || r.left < b.left - .5); });
      const hit = [...document.querySelectorAll(".controls button, .lb-switch")].filter(e => e.offsetParent).map(e => { const q = e.getBoundingClientRect();
        const at = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); return { cls: e.className, ok: !!at && (at === e || e.contains(at)) }; });
      return { box: [b.left, b.top, b.right, b.bottom].map(Math.round), vw: innerWidth, vh: innerHeight, sw: p.scrollWidth, cw: p.clientWidth, sh: p.scrollHeight, ch: p.clientHeight,
               wide: wide.slice(0, 3).map(e => e.className || e.localName), hit }; })()`);
    if (r.err) { ok(`TT4 ${S.name}`, false, r.err); await T.close(); continue; }
    await T.cdp("Input.dispatchMouseEvent", { type: "mouseWheel", x: 20, y: 80, deltaX: 300, deltaY: 0 }); await sleep(400);
    const sx = await T.ev(`scrollX`);
    const inside = r.box[0] >= 0 && r.box[1] >= 0 && r.box[2] <= r.vw && r.box[3] <= r.vh;
    ok(`TT4 ${S.name}`, inside && r.sw <= r.cw && !r.wide.length && sx === 0 && r.hit.length >= 2 && r.hit.every(h => h.ok) && r.ch <= r.vh / 2 + 1,
      `panel ${r.box} in ${r.vw}×${r.vh} (height ${r.ch} ≤ 50vh, scrolls ${r.sh}); inner width ${r.sw}/${r.cw}, wider ${r.wide.join(",") || "none"}; scrollX ${sx}; reachable ${r.hit.map(h => `${h.cls.split(" ")[0]} ${h.ok}`).join(", ")}`);
    await T.close();
  }

  const diff = async (a, b) => lab.ev(`diff(${JSON.stringify(a)}, ${JSON.stringify(b)})`);
  // ---- TT2 (3D) ----
  if (part("3d")) {
  const T = await tab(B, base, { w: 1280, h: 600, dpr: 1, query: "?labels=1" });
  await T.motion("3d");
  await T.ev(`(document.head.insertAdjacentHTML("beforeend", "<style>*, *::before, *::after { animation-play-state: paused !important; transition: none !important; }</style>"), 1)`); // as below: CSS runs on the wall clock
  // several keys in one eval: the panel applies them in one frame, by the highest kind (tune.js schedule)
  const setMany = pairs => T.ev(`(() => { let n = 0; for (const [key, v] of ${JSON.stringify(pairs)}) {
    const el = document.querySelector('.tn-row[data-key="' + key + '"]')?.querySelector(".tn-num, .tn-check, .tn-colour"); if (!el) continue;
    if (el.type === "checkbox") el.checked = v; else el.value = String(v); el.dispatchEvent(new Event("change", { bubbles: true })); n++; } return n; })()`);
  const settle = async kind => {
    await T.frames(2);
    if (kind === "gl") for (let i = 0; i < 100; i++) { if (await T.ev(`!!document.querySelector("canvas.works3d") && document.documentElement.dataset.motion === "3d"`)) break; await sleep(100); }
    await T.frames(2);
  };
  // the panel stays hidden through the shots (its inputs still take the change events); a 3D frame costs seconds in
  // SwiftShader, so a key costs one apply and four frames
  await T.ev(`(document.querySelector(".tn-panel").hidden = true, 1)`);
  const shot = () => T.shot();
  // positions: [name, setup()] — each leaves time frozen
  const centre = async sel => { await T.ev(`(__probe.fix = null, 1)`); await T.ev(`(() => { const e = ${sel}; const r = e.getBoundingClientRect(); scrollTo(0, scrollY + r.top + r.height / 2 - innerHeight / 2); return 1; })()`); await sleep(1800); await T.frames(3); };
  const job = async (i, at) => {
    await centre(`document.querySelectorAll(".sheet")[${i}]`);
    const F0 = await T.ev(`(__probe.fix = Math.round(performance.now()), __probe.fix)`); await T.frames(2);
    await T.ev(`(document.querySelectorAll(".sheet")[${i}].querySelector("button.rp").click(), 1)`); await T.frames(3);
    return async s => { await T.ev(ramp(F0, s)); await T.frames(2); };
  };
  const pageOf = kind => T.ev(`[...document.querySelectorAll("#message .page > p")].findIndex(p => p.dataset.machine === "${kind}")`);
  const KIND = { crank: "crank", clamshell: "clamshell", emboss: "emboss", cylinder: "cylinder", musicbox: "musicbox", geneva: "typewheel" };
  // page 1's job (T 6.6 s for p 0 → turn[0] .72: feed to 2.75 s, print to 5.68, stamp 5.68–6.6, then the turn and the drop,
  // jobDrop over 6.6–7.6): the print, the withdraw, the
  // drop and fades, and the start; each head kind's own page at three moments of its print
  const P1 = [3.2, 4.5, 4.2, 4.3, 5.0, 5.5, 6.2, 1.5], PH = [3.2, 1.5, 2.5];
  // the stamp arm (orn.arm.*): off its park 5.91–6.6 s (wait .25 of the stamp), then fading with the drop. PT3 fix: instead of
  // 4.2–5.0 s (the arm parked there, so orn.arm.lift drew the default frame, n == z) -> these
  const OA = [6.0, 6.2, 6.5, 7.0];
  const heads = await Promise.all(Object.entries(KIND).filter(([k]) => k !== "crank").map(async ([k, m]) => [k, m, await pageOf(m)]));
  const still = (name, f) => [name, async () => { await T.ev(`(__probe.fix = null, 1)`); await f(); await T.ev(`(__probe.fix = Math.round(performance.now()), 1)`); await T.frames(3); }];
  const positions = [
    ...P1.slice(0, 2).map(t => [`page 1 · ${t} s`, async () => (await job(0))(t)]),
    still("top", async () => { await T.ev(`(scrollTo(0, 0), 1)`); await sleep(1800); }),
    still("bottom", async () => { await T.ev(`(scrollTo(0, document.documentElement.scrollHeight), 1)`); await sleep(2500); }),
    still("map · 5 s", async () => { await centre(`document.querySelector("figure.map")`); await sleep(5000); }),
    ...heads.map(([k, m, i]) => [`${m} page ${i + 1} · ${PH[0]} s`, async () => (await job(i))(PH[0]), k]),
    ...P1.slice(2).map(t => [`page 1 · ${t} s`, async () => (await job(0))(t)]),
    ...OA.filter(t => !P1.includes(t)).map(t => [`page 1 · ${t} s`, async () => (await job(0))(t)]),
    ...PH.slice(1).flatMap(t => heads.map(([k, m, i]) => [`${m} page ${i + 1} · ${t} s`, async () => (await job(i))(t), k]))
  ];
  const at1 = ts => ts.map(t => `page 1 · ${t} s`);
  const hint = c => { // positions to try, by key prefix
    const k = c.key, m = /^heads\.(clamshell|emboss|cylinder|musicbox|geneva)\./.exec(k);
    if (m) return positions.filter(p => p[2] === m[1]).map(p => p[0]);
    if (/^map\./.test(k)) return ["map · 5 s"];
    if (/^three\.deck\.|^plant\.deck\./.test(k)) return ["bottom"];
    if (/^plant\.crown\./.test(k)) return ["top"];
    if (/^orn\.arm\./.test(k)) return at1(OA);
    return [...at1(P1), "top", "bottom"];
  };
  const KEYS = process.env.TUNE_SHOT_KEYS?.split(/[ ,]+/).filter(Boolean); // a debugging aid: only these keys (the full run is the check)
  const todo = list.filter(c => c.views.includes("3d") && c.kind !== "reload" && !RATE.test(c.key) && !LADDER.includes(c.key) && (!KEYS || KEYS.includes(c.key))), na = list.filter(c => c.kind === "reload" || RATE.test(c.key) || !c.views.includes("3d"));
  const passed = new Map(), tried = new Map();
  // per position and apply kind: the default frame A (a no-op apply of that kind) and its noise Z (A against a second
  // no-op apply). Then per key one apply (the previous key back to its default and this one to alt, in one frame, so one
  // remount per key) and one shot, against A of the kind applied; more px than Z must differ.
  const RANK = { live: 0, rebuild: 1, gl: 2 }, NOOP = { live: "core.play.T", rebuild: "heads.crank.R", gl: "three.env.k" };
  const defOf = key => list.find(c => c.key === key).def;
  let noise = 0; const t0 = Date.now();
  for (const [name, setup] of positions) {
    const here = todo.filter(c => !passed.has(c.key) && hint(c).includes(name));
    if (!here.length) continue;
    await setup();
    const A = {}, Z = {}; let prev = null;
    const back = () => prev ? [[prev.key, prev.def]] : [];
    const baseline = async k => {
      await setMany([...back(), [NOOP[k], defOf(NOOP[k])]]); prev = null; await settle(k); A[k] = await shot();
      await setMany([[NOOP[k], defOf(NOOP[k])]]); await settle(k); Z[k] = await diff(A[k], await shot()); noise = Math.max(noise, Z[k]);
    };
    for (const c of here) {
      let k = prev && RANK[prev.kind] > RANK[c.kind] ? prev.kind : c.kind;
      if (!(k in A)) { await baseline(k); k = c.kind; if (!(k in A)) await baseline(k); }
      // the alt value, then (as TT2's 2D part) the other side of the default: a share like orn.arm.contact moves its
      // event later past the frozen moment on one side only
      for (const v of [alt(c), lo(c)].filter(v => v != null)) {
        await setMany([...back(), [c.key, v]]); prev = c; await settle(k);
        const n = await diff(A[k], await shot());
        tried.set(c.key, [...tried.get(c.key) ?? [], `${name} ${v}: ${n}/${Z[k]}`]);
        if (n > Z[k]) { passed.set(c.key, `${name}: ${n} px`); break; }
      }
    }
    if (prev) { await setMany(back()); await settle(prev.kind); prev = null; }
    console.error(`tune.shot 3D: ${name}: ${here.length} keys, ${passed.size} passed so far, ${Math.round((Date.now() - t0) / 1000)} s; open: ${todo.filter(c => !passed.has(c.key)).map(c => c.key).join(" ")}`);
  }
  const failedKeys = todo.filter(c => !passed.has(c.key));
  ok("TT2 (3D)", !failedKeys.length, `${passed.size}/${todo.length} controls change the 3D frame (largest no-op apply ${noise} px)` +
    (failedKeys.length ? `; no change: ${failedKeys.map(c => `${c.key} [${tried.get(c.key)?.join("; ")}]`).join(", ")}` : ""), todo.length);
  rec("TT2 (3D) n/a", "n/a", `${na.length} keys: rates in a frozen frame, read at load, or 2D only (cfg tune.views; the 2D part): ${na.map(c => c.key).join(" ")}`, 0);
  const errs = await T.ev(`__probe.errors`);
  ok("TT2 (3D) errors", !errs.length && !T.errors.length, `${errs.length + T.errors.length} page errors ${[...errs, ...T.errors].slice(0, 2).join(" | ")}`);
  await T.close();
  }

  // ---- TT2 for the ladder keys (2D and 3D) ----
  // Only pages whose items need the exemption ladder (placer.js §4.3 step 6: the n3 pages at 800 px) use the tight reach,
  // and jsdom's mocked layout has none: at 800×900, each page with three shapes is replayed and frozen at 2.5–5.5 s of
  // its job, default against alt; some moment must differ by more than NEED (10× a no-op re-apply there, at least
  // 500 px), twice, in each Motion mode.
  const NEED = z => Math.max(10 * z, 500); // px a ladder key's alt must differ by, against that moment's no-op z
  if (part("ladder")) for (const md of ["2d", "3d"]) for (const c of list.filter(q => LADDER.includes(q.key))) {
    const U = await tab(B, base, { w: 800, h: 900, dpr: 1, query: "?labels=1" });
    await U.motion(md);
    // CSS animations and transitions (the replay lamp's glow) run on the wall clock, not __probe.fix: paused, so a no-op
    // re-apply shoots the same frame
    await U.ev(`(document.head.insertAdjacentHTML("beforeend", "<style>*, *::before, *::after { animation-play-state: paused !important; transition: none !important; }</style>"), 1)`);
    const put = v => U.ev(`(() => { const el = document.querySelector('.tn-row[data-key="${c.key}"] .tn-num'); if (!el) return 0;
      el.value = ${JSON.stringify(String(v))}; el.dispatchEvent(new Event("change", { bubbles: true })); return 1; })()`);
    const snap = async () => { await U.frames(4); await sleep(150); await U.ev(`(document.querySelector(".tn-panel").hidden = true, 1)`); await U.frames(2);
      const s = await U.shot(); await U.ev(`(document.querySelector(".tn-panel").hidden = false, 1)`); return s; };
    const n3 = await U.ev(`[...document.querySelectorAll("#message .page > p")].map((p, i) => (p.dataset.fold || "").trim().split(/\\s+/).length === 3 ? i : -1).filter(i => i >= 0)`);
    let best = null, noise = null; const seen = [];
    for (const i of n3) {
      await U.ev(`(__probe.fix = null, 1)`);
      await U.ev(`(() => { const r = document.querySelectorAll(".sheet")[${i}].getBoundingClientRect(); scrollTo(0, scrollY + r.top + r.height / 2 - innerHeight / 2); return 1; })()`);
      await sleep(1500); await U.frames(3);
      const F0 = await U.ev(`(__probe.fix = Math.round(performance.now()), __probe.fix)`); await U.frames(2);
      await U.ev(`(document.querySelectorAll(".sheet")[${i}].querySelector("button.rp").click(), 1)`); await U.frames(3);
      for (const t of [2.5, 3.5, 4.5, 5.5]) {
        await U.ev(ramp(F0, t));
        if (!await put(c.def)) { seen.push("no control"); break; }
        const a = await snap(); await put(c.def); const z = await diff(a, await snap()); // this moment's no-op re-apply
        await put(alt(c)); const b = await snap(); await put(c.def);
        const n = await diff(a, b); seen.push(`p${i + 1} ${t}s ${n}/${z}`); noise = Math.max(noise ?? 0, z);
        // PT3 fix: instead of n > z at one moment (passed with the key read nowhere: 14/13 px, 75/0) -> a margin, NEED(z),
        // confirmed by a second no-op and alt apply at that moment (the tight reach moves the arm ~4000 px)
        if (n > NEED(z)) {
          const z2 = Math.max(z, await diff(a, await snap())); await put(alt(c)); const n2 = Math.min(n, await diff(a, await snap())); await put(c.def);
          seen.push(`confirm ${n2}/${z2}`); noise = Math.max(noise, z2);
          if (n2 > NEED(z2) && (!best || n2 - z2 > best.n - best.z)) best = { n: n2, z: z2, at: `page ${i + 1} at ${t} s` };
        }
      }
      if (best) break;
    }
    ok(`TT2 ladder ${md}`, !!best, `${c.key}: ${best ? `${best.n} px (no-op ${best.z}) at ${best.at}` : `no change over max(10 × no-op, 500) px (${seen.join(", ")})`} (largest no-op ${noise} px; n3 pages ${n3.map(i => i + 1).join(" ")})`);
    await U.close();
  }
} finally { B.close(); srv.close(); }

const fails = results.filter(r => r.status === "fail").length, cases = results.filter(r => r.status === "pass").reduce((a, r) => a + r.cases, 0);
console.log(`tune.shot: ${results.filter(r => r.status === "pass").length} pass, ${fails} fail, ${results.filter(r => r.status === "n/a").length} n/a`);
if (fails || !cases) { console.log(cases ? "FAIL" : "FAIL (no case ran)"); process.exit(1); }
console.log("all tune shots passed");
