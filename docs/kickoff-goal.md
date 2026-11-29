# Kickoff Goal — Obituarios (Kiroween 2026, Costume Contest)

You are the implementing agent for this repository. Your work is judged by three things only: the contract tests in `tests/` passing, the product matching `.kiro/specs/obituarios/`, and clean commits. The human is asleep: **work autonomously from Phase A to Phase E without waiting for anyone.** The only acceptable reasons to stop are the hard limits in "Guardrails".

## Tooling

Work from **Kiro IDE** with this repository as the workspace, driven through Kiro's control tool, so that the Kiro hooks in `.kiro/hooks/` fire during the build and the `obituarios` MCP server can be used from the Kiro chat once it exists. Note in the final report whether the hooks fired and whether the MCP server was used.

## Read first, in this order

1. `AGENTS.md` (rules and commands)
2. `.kiro/steering/obituarios.md` (conventions that win over any ambiguity)
3. `.kiro/specs/obituarios/tasks.md` (what to do, in order — tick checkboxes as you go)
4. `.kiro/specs/obituarios/design.md` (data model, extraction tables, status table, UI tokens — read the section a task points to)
5. `.kiro/specs/obituarios/requirements.md` (acceptance criteria when a task is unclear)

Then run `npm install` once and `npm test` to see the contract fail for the right reason (missing `src/core/*` modules).

## Objective

Ship the complete Obituarios Hito 1 described in the specs: a pure TypeScript core (extraction → EOL evaluation → report → migration plan) that passes every test, a web UI in the "broadsheet of premonitions" design, a CLI, an MCP server and a Kiro hook — published on GitHub, deployed on GitHub Pages, and documented for judges — by the time the human wakes up.

## Overnight mode — how the phases chain

Run the phases in order. Each "Done when" is the gate to start the next one. Never skip a gate to save time; if a gate cannot be met, record it in `docs/BLOCKERS.md` and continue with the next phase that does not depend on it.

**Phase A — Core (tasks 1–8).** Model: whatever is selected (Terra). The human cannot switch models tonight: if the same assertion fails twice in a row, do not loop — write a BLOCKERS entry with the failing assertion and your hypothesis, and move to the next unblocked task (there is always one in tasks 1–8). Come back to it at the end of Phase A.
Done when: `npm run verify` is green (typecheck + all 8 suites), each task has its own Conventional Commit with the checkbox ticked in `tasks.md`.

**Phase B — Publish (task 8a).** Run `gh auth status`. If it succeeds, publish exactly as the task says (public repo, push `main`, verify MIT badge, `.kiro/`, CI green, enable Pages, write both URLs at the top of `README.md`). If it fails, write a BLOCKERS entry "gh not authenticated", skip nothing else, and revisit at the start of Phase E (the human may authenticate in the morning). From the moment `origin` exists, `git push` after every task.
Done when: the repo is public and CI is green — **or** the blocker is recorded.

**Phase C — Product (tasks 9, 10.1–10.4, 11, 10.3).** Model: the selected one; never switch to a cheaper tier for UI work — the UI is the judged category. Take the time to make the design match `design.md` → "Web UI" (tokens, typography, layout, cards, candles, motion, responsive, a11y) and verify in the Vite dev server with a real browser before moving on.
Done when: `npm run build` succeeds; the demo renders with the network disabled; `?repo=<owner>/<name>` scans a public GitHub repository end to end; the migration plan modal copies/downloads; the CLI returns the documented exit codes; `tests/github.test.ts`, `tests/eol-client.test.ts`, `tests/cli.test.ts` pass; everything is committed and pushed.

**Phase D — Kiro integration (tasks 12, 13).** Create the MCP server and the hook script, add `tests/mcp.test.ts` (in-memory MCP client + server, tools called directly) and the hook process test (pipe a context JSON into `npx tsx scripts/hook-check.ts` for a temp file and assert the `☠` line). Then **enable both yourself**: set `"disabled": false` in `.kiro/settings/mcp.json` and `"enabled": true` in `.kiro/hooks/obituarios-on-save.json`, so they are live when the human opens Kiro. The in-Kiro screenshot verification is a **human follow-up in the morning**, not a blocker: tick tasks 12 and 13 in `tasks.md` with the note "(in-Kiro screenshots pending)".
Done when: both tests pass, both flags are flipped, commits pushed.

**Phase E — Submission package (tasks 14.1–14.4b, 14.3, 14.5 script).** Everything except what only a human can do:
- 14.1 accessibility and responsive pass with measured results (axe/Lighthouse) written into `docs/a11y-report.md`.
- 14.2 README complete (English): pitch, screenshots (take them with the browser tool if available; otherwise leave `docs/screenshots/README.md` describing the shots the human must take), usage for web/CLI/MCP/hook, data sources, limitations, "How Kiro was used", URLs.
- 14.3 `docs/kiro-writeup.md` answering the seven official prompts with evidence from `git log` and the hooks/MCP files; leave `[HUMAN: add screenshot]` markers where a screenshot from Kiro is needed.
- 14.4 Pages live on the final build (if Phase B succeeded): regenerate the demo snapshot, commit, push, confirm the deployment workflow is green and the public URL serves the app.
- 14.5 `docs/video-script.md`: a 3-minute English script with timestamps, on-screen actions and voice-over lines, based on the real UI.
- 14.6 `docs/submission.md`: the Devpost text description, the category (Costume Contest), the bonus fields, the links — ready to paste.
Done when: all files exist, `npm run verify` is green, everything is committed and pushed.

## Final report (mandatory, even if stopped early)

Write `docs/overnight-report.md` and also print it at the end of the session:

```
# Overnight report — Obituarios
Phases completed: A [x] B [x] C [x] D [x] E [x]
Verify: npm run verify → <green/red, suites, tests>
Build: npm run build → <ok/fail>
Repo: <URL or "not published — gh not authenticated">
Pages: <URL or "pending">
Commits: <count> on top of 2c6e86d; last hash <hash>
Pushed: yes/no
Blockers: <list of docs/BLOCKERS.md entries with status>
Human follow-ups (morning): <list — gh auth, in-Kiro screenshots, video recording, Devpost submit>
What I would do next with 2 more hours: <short>
```

## Non-negotiable rules

- Tests are the contract. Never weaken, skip or delete an assertion. If one is provably wrong, fix it and explain in the commit body.
- `src/core` stays pure (no DOM, no Node APIs, no `fetch` at import time). Inject `fetch`, `storage`, `now`.
- English in every file and commit. Spanish only inside `src/ui/i18n.ts`.
- No new runtime dependency without a line in `design.md` → "Decisions".
- Never invent dates: AI model dates come from the provider page recorded in the entry; missing data is `unknown`.
- Never commit secrets. The GitHub token lives only in the environment (`GITHUB_TOKEN`) or the browser's `localStorage`.
- One logical change per commit, Conventional Commits with a scope, `npm run verify` green before each one. Push after every task once `origin` exists.

## Guardrails (hard limits — stop and report instead of pushing through)

- No destructive git: never `reset --hard`, `push --force`, `rebase`, `filter-branch`, or amending a commit that was already pushed. Fix forward with a new commit.
- Never touch files outside this repository; never delete `tests/`, `.kiro/`, `LICENSE` or `AGENTS.md`.
- Never spend money or create resources other than the one public GitHub repository and its Pages site.
- No endless loops: at most 3 attempts on the same failing test, then BLOCKERS and move on. At most 2 full re-runs of `npm run build` on the same error.
- If the dev server or a browser tool is used, close it when done; leave no background processes running.
- If `npm install` or the network fails, retry once, then record a BLOCKERS entry and continue with what can be done offline (the core and tests need no network).

## Stop-and-report protocol

When a requirement is ambiguous after reading `design.md`, or a test looks wrong, append an entry to `docs/BLOCKERS.md` and continue with the next unblocked task:

```
## [task N] <short title>
- Question or conflict: …
- What the spec says: … (file + section)
- What I did (or propose): …
- Status: open | resolved in <commit>
```

## Time budget

Phase A first, then B→E in order. Prefer a smaller, fully green phase over a larger, half-finished one. Deadline for the human: Friday December 4, 2:00 PM PT.
