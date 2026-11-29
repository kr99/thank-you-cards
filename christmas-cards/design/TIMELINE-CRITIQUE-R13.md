REVISE
# TIMELINE r13 critique (fresh critic; docs only; read: HANDOFF §5-7, CONTEXT, TIMELINE r13 §4.1/4.1a/4.2/8.1a/9.15/12/13, CRITIQUE-R12, TL2-REVIEW, trigger-core.js)

## R12 findings: verified fixed
- must1 stale Variant A: grep 'Variant A|taller|top-align|clip|start' leaves only "declined/moot" mentions (§4.1a taller line, §4.1a h>uh line, §8.1a `taller-*`, history tables) and `band-but-clipped` (a legit check). targetOffset, Enter, Snap, §4.2 IDLE row (garble gone), `one-target-fn`: clean.
- must2 h>uh: defined (centre target, band collapses to tol, containment skipped, overflow accepted) + check `h>uh-centre`. Consistent with enter rule `min(enterFrac*uh/2, max(0,(uh-h)/2)+tol)`: h<=uh gives containment, h==uh gives tol, h>uh gives tol. Clamped targets use clamped off, so page-end h>uh still enters. Testable.
- should: r11/r12 headers marked superseded; HANDOFF refreshed; `taller-*` line present; scale-vs-animsize moot.
- Owner words: Q2 verbatim, "Not now (Recommended)", "Landscape matters not. Choose reasonable defaults for the rest" all exact (HANDOFF §6/§7, header, §9.15). No embellishment. Interface count 6+1+3+6+2 = 18; targetOffset/armed/tol/floorFrac/margin/slack internal. No new glossary term (CONTEXT untouched; "usable view"/"animation size" plain). Defaults listed as DEFAULT under delegation, not owner-confirmed (header, §9.15, HANDOFF §7).
- TL2 fix spec: edge-triggered `armed` (init at enter/seed, Release clears, flip rows leave, re-arm at |off|<=breakAway) + checks `armed-*`, `seed-armed`; REVERSING+passed seek(1) + PLAYING muted passed stays; release-cfg-default; seed-empty-boxes. Complete enough, except Should 1.
- Usable view rule coherent: bottomSpace = max over `.controls`/`.lb-switch` with hidden/zero guards, floor, cached insets + live vh, CSS wrapper el, one targetOffset used by all consumers.

## Must
1. [must] breakAway rule contradicts itself. §4.1a cfg line: `breakAway` "clamped to <= band". §4.5: `max(cfg px, enterFrac*uh/2 + margin)` "i.e. clamped to the band", and the invariant/check `breakaway-ge-band` need breakAway >= band. "<= band" is the opposite direction (then band <= breakAway fails). Also `+ margin` double counts: margin is already inside `bottom`. Fix: one rule, `breakAway = max(cfg px, band)` (band = min(enterFrac*uh/2, ...) as in the enter rule), no `+ margin`; cfg line says ">= band". An implementer of TL2b would otherwise build the wrong clamp and the armed invariant (enter => armed true) breaks.

## Should
1. [should] Re-arm scope: §4.2 states re-arm only in the PLAYING row. Say it runs every frame in every mode (REVERSING/FINISHING included), else `armed-rearm` is ambiguous (reader returns near the Stop while REVERSING).
2. [should] §0 line "PENDING defaults: (a) ... (b) ..." still reads as awaiting confirm; §9.8/9.9 and §6 say OWNER CONFIRMED. Fix to confirmed.
3. [should] Labels line 3 defines OWNER/PENDING/DESIGN CHOICE; r13 text uses DEFAULT (and §9.4/9.6/9.14 say "DESIGN CHOICE, owner confirm"). Add DEFAULT to the label list and relabel §9.4/9.6/9.13/9.14 (same defaults the header lists) so the marking is uniform.
4. [should] Landscape is out of scope per owner, but §8.1a `breakaway-ge-band` and the adapter `shot` list 844x390 landscape, and §4.5 says "Prototype at 390x844 portrait and landscape". Make portrait the required case (390x844, safe-area); landscape optional/informational, matching §8 TL3 row.
5. [should] `fits = box.h <= uh` in the targetOffset line is now unused (no branch). Delete it (dead leftover of Variant A).
6. [should] `measure()` keeps states: say `armed` is recomputed from the new boxes at measure (as seed does), else a stale armed survives a resize.

## Nit
- [nit] §4.1 header cites "Q2 moot" only in §9; fine. §10 after §11 (declined before).
- [nit] h>uh "overflow past the buttons accepted": add one clause "no machine exceeds uh in portrait per MACHINE-HEIGHTS" if true, so the accepted case is evidenced.

Verdict: one [must] (single sentence fix in two places). After it, implementer may start TL2 fix + TL2b; the should items can ride along with that revision, none blocks code.
