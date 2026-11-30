# Browser tool eval for agent "looking" (2026-11-30)

## Candidates and claims (marketing vs measured)
- agent-browser (vercel-labs, Rust CLI, snapshot + @refs): "up to 97%" fewer tokens than Playwright MCP = vendor claim. Blogs: 31K vs 5.5K chars over 6 tests; 1,364 vs 7,779 tokens for a 6-step test = small, self-run, not independent. https://dev.to/davekurian/vercels-agent-browser-is-15x-cheaper-than-playwright-mcp-and-thats-not-the-most-interesting-part-3ian ; https://dev.classmethod.jp/en/articles/agent-browser-output-and-time-measured/
- Playwright CLI (@playwright/cli, same snapshot idea): 27k vs 114k tokens/task vs Playwright MCP (blog benchmark); "40x" headline is marketing. https://www.tothenew.com/insights/article/hidden-cost-agentic-qa-how-playwright-cli-reduced-ai-token-usage-40x ; https://playwright.dev/agent-cli/introduction
- browser-use (Python, 95K stars): LLM-driven agent; default model bu-4.0 + cloud browser need BROWSER_USE_API_KEY; otherwise OPENAI_API_KEY etc. CLI 1.0.9 (`uv tool install`) is also key/cloud-oriented. Its savings are about its own agent loop, not about output we would read. https://raw.githubusercontent.com/browser-use/browser-use/HEAD/README.md
- All savings numbers above are vs Playwright MCP (verbose snapshots every call), NOT vs a plain Playwright node script. No independent benchmark found for browser-use vs agent-browser.

## Sandbox trial
- agent-browser 0.45.0: `npm i` into /tmp/claude-0/ab worked via proxy (2 pkgs, native linux-x64 binary). Uses preinstalled chrome with AGENT_BROWSER_EXECUTABLE_PATH=/usr/bin/google-chrome; no `playwright install`. Worked: set viewport 390 844 (verified 390x844), open, wait, snapshot -i, eval (rect/scroll), scroll, screenshot, title.
- browser-use: NOT installed. Needs an LLM/cloud key we lack (and cloud host likely proxy-blocked); no secrets requested. `browser_use` not importable here. Verdict: blocked; also non-deterministic, wrong tool for checks.

## Measurement (same 3 tasks, index.html at 390x844, page served on :8765)
| | Playwright script | agent-browser |
| commands | 1 node script (~0.7KB, written once) | 8 CLI calls |
| context bytes out | 35 B (JSON + bool) | 1051 B (incl. 800 B a11y snapshot) |
| wall | 3.4 s | 4.2 s (daemon start) |
| screenshot | file only | file only (image view costs same either way) |
- Script text (0.7KB) is the Playwright cost on first use; reruns cost ~0. Snapshot is extra info the script did not ask for; an ariaSnapshot call would add similar bytes.
- Caveat: tiny sample, one run; card page is heavy GL so measured only load+scroll. Page reports innerHeight 1697 under mobile emulation in both tools (page quirk, not the tools).

## Recommendation
- Interactive looking: agent-browser is worth it for ad-hoc sessions (open, snapshot -i, eval, screenshot --if-changed, persistent session, no script per question). Gain vs a well-written Playwright script is small; gain vs Playwright MCP is large.
- Saved checks/*.check.mjs: stay Playwright node scripts (deterministic, exit codes, CI-able). A snapshot-ref CLI is not a test runner.
- browser-use: do not adopt (key, cloud, LLM in loop).

## Proposed AGENT-BRIEF.md lines
1. To LOOK at the card (layout, scroll, screenshots), use agent-browser, installed outside the repo: `npm i agent-browser` in /tmp/claude-0/ab.
2. Set `AGENT_BROWSER_EXECUTABLE_PATH=/usr/bin/google-chrome`; never run `playwright install`.
3. Mobile: `agent-browser set viewport 390 844`; read state with `snapshot -i` and `eval`, not full-page dumps.
4. Use `screenshot --if-changed`; view a PNG only when text/rect output cannot answer.
5. Checks live in christmas-cards/checks/*.check.mjs as Playwright node scripts; agent-browser output is never evidence for a pass.
6. Do not use Playwright MCP or browser-use (verbose / needs LLM key).
