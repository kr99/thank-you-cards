REVISE
# TIMELINE r12 critique (fresh critic; docs only; read: HANDOFF §5-7, CONTEXT, TIMELINE r12 §4.1/4.1a/4.2/8.1a/9.15/11/12, CRITIQUE-R10, MACHINE-HEIGHTS, TL2-REVIEW, trigger-core.js)

Q2 verbatims (3) recorded exactly (header, §4.1a, §9.15, §12, HANDOFF §6). Deferral wording (Variant B conditional/deferred, A declined, TL2b on `fits` path, no scale code) is consistent in header, §4.1a, §8.1a, §9.15, §12, HANDOFF. Interface 18 held (§1, §12; targetOffset/armed/tol/floorFrac internal). No new glossary term (CONTEXT untouched; "animation size"/"usable view" plain). No embellished owner words found. TL2 fix spec present: edge-triggered `armed` Release (§4.2 rows, §4.1a init, checks `armed-*`, `seed-armed`) and REVERSING+passed -> seek(1) (§4.2 row, §4.3, check). trigger-core.js still level-triggered: expected, TL2b builds it.

## Must
1. [must] Stale Variant A text survives in the rules (grep 'taller|top-align|start'). Contradicts "Variant A declined, no taller path in build scope":
   - §4.1a `targetOffset` line 1: "start (taller): box.top - top" = top-align.
   - §4.1a Enter rule: "(taller: <= enterFrac*uh/2)" and "(when h <= uh)" branches.
   - §4.1a Snap: "`start` if h > uh else `center`" (top-align snap class).
   - §4.2 IDLE enter row: "(taller: top-aligned, §4.1a)"; the row also repeats "of the USABLE view ... of the USABLE view" (garble).
   - §8.1a `one-target-fn`: "for taller and fitting boxes".
   Either delete all (and state what h > uh does in TL2b: with `min(..,(uh-h)/2+tol)` it only enters at exact centre; say "unspecified, deferred" or "never enters"), or label every one "Variant B path, deferred". As written a TL2b implementer will build top-align = the declined variant.
2. [must] Gap, not decided here: with Variant B deferred and no taller rule, h > uh behaviour in TL2b is undefined (Enter band collapses to tol; `fits=false` target undefined). State it in one line (the deferral gate is MACHINE-HEIGHTS, see owner items).

## Should
- [should] §4.1a heading "r11" and header r11/r10/r9 paragraphs still say "Q2 PENDING OWNER, no default in force" (line 7) and "Q2 written as two spec variants": history, but line 7 reads as live. Prefix "superseded r12".
- [should] HANDOFF-TIMELINE line 5 and 12 say "r11 (302 lines)"; design is r12, 303 lines. Refresh (R10 nit repeated).
- [should] §8.1a `taller-*` line says "NOT in scope"; good, but TL2b row (§8) should say the same so the implementer sees it there.
- [should] §4.1a: if Q2 is later built, the scale is a size change on the wrapper; the `measure-animsize` containment check (wrapper contains union) then fights the scaled state. Note "check at p=0,1 at normal size" so the deferral stays clean.

## Nit
- [nit] R10 nit on §0 quote: fixed (§0 has it).
- [nit] §10 sits after §11 (cosmetic, declined before).

## R10 findings: verified
Fixed in text: must1 (all 8 checks spelled input->expected), must2 (clamp containment + `clamped-containment`), must3 (`armed` init + `seed-armed`, consequence accepted), must4 (`nextStop` `> y + tol` + `nextstop-snap-epsilon`); should: "Equivalent" -> "implies"; targetOffset two lines with sign; `measure-animsize` contains + slack, GL canvas CSS box; cfg keys in one place; vh-change check; `margin`; gantry/cfg.js:198 citation corrected, gantry exclusion stated (Q3). `taller-release` removed as moot (ok once item 1 cleans up). Q2 R10 [must] (default violates "in view"): superseded by owner answer, correctly logged §12.
Rules testable and complete without taller rows: yes for the `fits` path (enter, Release, passed, nextStop, seed, armed, clamp all have rows), except the h > uh undefined case (Must 2).

## Owner-level (ask owner; do not decide in design)
Gate: owner said implement ONLY if a real problem for the PRINTING animation, not page lift. MACHINE-HEIGHTS says portrait/tablet no; landscape 844x390 yes (page box fits except p11 +14; rig box +56/+86; union +180/+191 on the two travel machines, union is an upper bound incl. parked parts).
- Q2a threshold for "real problem": NEEDED NOW (it is the gate; without it the deferral cannot be applied). Suggest owner pick: "any landscape phone case" vs "portrait only" vs "visible clipping of the printing action itself". Not decidable by the designer.
- Q2b when scale ends vs page lift: DEFERRABLE until Q2a says build. Owner words ("until the paragraph page lifts up to view") already say when; only the Segment-start vs in-view edge is open.
- Q2c rig only vs whole extent: DEFERRABLE, same reason; MACHINE-HEIGHTS shows rig box and union differ by ~100 px in landscape, so it matters if built.
- Q1 (full-row vs overlap only), Q3 (gantry included?) still open, default Q1 full row in force; unchanged, not blocking TL2b.
