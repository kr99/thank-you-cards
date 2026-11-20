# File line budget: about 100 lines target, 200 insistent, 300 unacceptable, enforced by a lint tool

Status: accepted

The user set the budget. Files should be about 100 lines at most. 200 is very high. 300 is unacceptable. It is enforced by `node v2/tools/line-lint.js`. Lint tiers: over 100 warns; over 200 is an insistent warning; over 300 is a "SPLIT THIS FILE NOW" warning. Rule: no new warnings from the lint tool.

Source: user words `58c1a8fa-2803-4138-812c-9bbbf16c6572.jsonl:119` ("files shouldn't be more than about 100+ lines long (200 is very high, 300 is unacceptable)"); `plans/timeline-gantt-brief.md:18`; lint tiers in `58c1a8fa-2803-4138-812c-9bbbf16c6572/subagents/agent-a7ec69fe55fc8049e.jsonl:23`; `plans/timeline-design/DESIGN.md:89-90`.
