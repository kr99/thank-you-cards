// ADR compliance rules as data. One row per rule: id, ADR, scope, pattern, allowlist.
// Each rule cites the ADR it enforces. Add a row here; the runner needs no change.
// Scope = file-path regex. allow = line-level regex that exempts a match (history, retirement notes).

export const CODE_SCOPE = /^(?:v2\/(?!tools\/)|plans\/timeline-design\/)[^]*\.(js|jsx|mjs|cjs|html|css)$/;
export const HISTORY_ALLOW = /\b(retired|removed|absent|no longer|must not|never|rename[ds]?|was|formerly)\b/i;

export const TERM_RULES = [
  { id: 'TERM-CUBE', adr: '0015', pattern: /cube/i, why: 'retired term; use die/dice', allow: HISTORY_ALLOW },
  { id: 'TERM-PARALLAX', adr: '0010', pattern: /parallax/i, why: 'effect retired', allow: HISTORY_ALLOW },
  { id: 'TERM-GANTT', adr: '0031', pattern: /gantt/i, why: 'UI is a timeline view', allow: HISTORY_ALLOW },
  { id: 'TERM-PHASE', adr: '0001', pattern: /(?:\b|[a-z])[Pp]hases?(?![a-z])/, why: 'Phase retired; each Chip owns start/duration', allow: HISTORY_ALLOW },
  { id: 'TERM-SLIDE-LANES', adr: 'glossary:Sliding rows', pattern: /slid\w*Lanes?\b|slide\w*Lanes?\b/i, why: 'Sliding rows effect must not say lane', allow: HISTORY_ALLOW },
  { id: 'TERM-BLUR-EFFECT', adr: 'effect-states', pattern: /\b(kind|tag|effect)\s*[:=]\s*['"`]blur['"`]/, why: 'Effect blur renamed blurBg; blur bool is v2 bg setting', allow: HISTORY_ALLOW },
  { id: 'TERM-LANE-STATE', adr: '0002+state-per-Message', pattern: /lane_?(State|Lock|Locked|Mode|Phase|Reveal|Decode)\w*|\b(state|locked|reveal|decode)\w*Lane\b/i, why: 'state is per Message, not per Lane', allow: HISTORY_ALLOW },
  { id: 'GLOSSARY-AVOID-ALIAS', adr: 'glossary:Append zone', pattern: /\b(tail|after zone|empty space at right edge|right padding|runway|overhang|drop space)\b/i, why: 'use Append zone', allow: HISTORY_ALLOW },
  { id: 'GLOSSARY-AVOID-CHIPTYPE', adr: 'glossary:Effect', pattern: /\bchip[ _-]?types?\b/i, why: 'use Effect', allow: HISTORY_ALLOW },
  { id: 'GLOSSARY-AVOID-SHARE', adr: 'glossary:Link limit', pattern: /share[ _-]?budget/i, why: 'use Link limit', allow: HISTORY_ALLOW },
];

// Effect state model (input: plans/adr-sources/effect-states.md + accepted defaults 1-6, 2026-11-19).
// Known effect kinds. Any kind string in code not listed = violation (forces a table row).
export const EFFECT_KINDS = [
  'tightSpacing', 'reveal', 'decode', 'fadeDice', 'slidingRows', 'slidingLanes',
  'lettersRotate', 'diceRotate', 'lightSweep', 'wave', 'droplet', 'dice-wave', 'blurBg', 'crawl',
];

export const ADR_RULES = [
  { id: 'ADR-NAME-SEMANTIC', adr: '0013-naming', why: 'ADR file must be NNNN-semantic-label; one-word labels are generic' },
  { id: 'ADR-NAME-GENERIC', adr: '0014-snapping', why: 'label must carry the decision, not a topic word' },
  { id: 'ADR-NUMBER-UNIQUE', adr: 'index', why: 'ADR number must be unique' },
  { id: 'ADR-STATUS', adr: 'index', why: 'ADR needs a Status: line' },
];
export const ADR_GENERIC_LABELS = ['snapping', 'timeline', 'notes', 'misc', 'decision', 'adr', 'todo', 'gantt'];

export const LINE_RULE = { id: 'LINE-300', adr: '0013', why: 'file over 300 lines: SPLIT THIS FILE NOW' };
