# TIMELINE-SPLIT-PLAN (plan only; no text moved; TL4 implementer is reading TIMELINE.md)
Source: design/TIMELINE.md, 644 lines, 52.8K (~14k tokens), read 4-9x per agent. Do split AFTER TL4 reports and no agent is reading it. Orchestrator or one mechanical agent (sonnet).
## Target
- TIMELINE-CORE.md <=8KB: §0 owner statements, §1 interface (18 names), §2 machine contract (short), §4.2 state table, §7 names, §8 build order pointers, one-line index of appendices with "read only if cited".
- Appendices (each read only when cited; headers keep section numbers so cites still resolve):
  - TIMELINE-A-triggers.md: §4.1, 4.1a, 4.3-4.8 (usable view, transit, Continue, hold, seed, hidden tab)
  - TIMELINE-B-callers-systems.md: §3, §5, §6 (duration callers, audit findings, grep gate)
  - TIMELINE-C-impl-spec.md: §8.1, 8.1a (TL1 spec, r11 check rows)
  - TIMELINE-D-decisions.md: §9, §10, §11, owner corrections log
- TIMELINE.md becomes a 10-line stub pointing at the files (so old cites do not 404).
## Steps
1. Wait for TL4 done. 2. Copy by header ranges (`grep -n '^#'`) into new files; keep headers verbatim. 3. Add CORE index. 4. grep repo docs/checks for `TIMELINE.md §` and `TIMELINE.md:NNN`; rewrite to file+section. 5. Generate slices design/slices/TLn.md from CORE+C. 6. Check: wc -c CORE <=8192; every old section header exists exactly once.
## Savings
Agent reads CORE (~2k tok) + one appendix (~3k) instead of 14k x 4-9 reads: ~25-110k tok/agent -> ~5-10k. Of ~99M total context tokens, designer/critic/implementer TIMELINE reads were roughly 15-25%.
