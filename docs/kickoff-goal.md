# Kickoff Goal — Obituarios (Kiroween 2026, Costume Contest)

You are the implementing agent for this repository. Your work is judged by three things only: the contract tests in `tests/` passing, the product matching `.kiro/specs/obituarios/`, and clean commits. Work autonomously through the phases below and stop only at the marked human checkpoints.

## Read first, in this order

1. `AGENTS.md` (rules and commands)
2. `.kiro/steering/obituarios.md` (conventions that win over any ambiguity)
3. `.kiro/specs/obituarios/tasks.md` (what to do, in order — tick checkboxes as you go)
4. `.kiro/specs/obituarios/design.md` (data model, extraction tables, status table, UI tokens — read the section a task points to, not the whole file)
5. `.kiro/specs/obituarios/requirements.md` (acceptance criteria when a task is unclear)

Then run `npm install` once and `npm test` to see the contract fail for the right reason (missing `src/core/*` modules).

## Objective

Ship the complete Obituarios Hito 1 described in the specs: a pure TypeScript core (extraction → EOL evaluation → report → migration plan) that passes every test, a web UI in the "broadsheet of premonitions" design, a CLI, an MCP server and a Kiro hook — published on GitHub, deployed on GitHub Pages, and documented for judges.

## Phases and definition of done

**Phase A — Core (tasks 1–8).** Model: Terra. Use Sol only for tasks 4–5 if a test suite fails twice in a row on the same assertion.
Done when: `npm run verify` is green (typecheck + all 8 suites), each task has its own Conventional Commit with the checkbox ticked in `tasks.md`, and `git log --oneline` shows 8 commits on top of the kickoff commits.

**Phase B — Publish (task 8a). Human prerequisite: `gh auth status` must succeed.** If it does not, write `BLOCKERS.md` entry "gh not authenticated" and skip to Phase C; the human will authenticate and you will run 8a at the start of the next session.
Done when: the public repository exists, `git push` has been run, the About sidebar shows MIT, `.kiro/`, `AGENTS.md` and `tests/` are in the tree, the `CI` workflow is green on `main`, Pages is enabled with the Actions source, and both URLs are written at the top of `README.md`.

**Phase C — Product (tasks 9, 10.1–10.4, 11).** Model: Terra. Do not use Luna for UI work.
Done when: `npm run build` succeeds; `npm run dev` renders the demo report with the network disabled; `?repo=<owner>/<name>` scans a public GitHub repository end to end; the migration plan modal copies/downloads Markdown; the CLI returns the documented exit codes; everything is committed and pushed; `tests/github.test.ts`, `tests/eol-client.test.ts` and `tests/cli.test.ts` pass.

**Phase D — Kiro integration (tasks 12, 13, 10.3). Human checkpoint:** the MCP server and the on-save hook are disabled in `.kiro/settings/mcp.json` and `.kiro/hooks/obituarios-on-save.json`. When the code for each exists, tell the human to flip `disabled`/`enabled`, then wait for their confirmation that the tool answered in a Kiro chat and that the hook printed a `☠` line after a save. Do not mark 12 or 13 done before that confirmation.
Done when: both verifications are confirmed by the human, `tests/mcp.test.ts` and the hook process test pass, and the UI polish (10.3) is committed.

**Phase E — Submission package (tasks 14.1–14.4b).** The video and the Devpost form are done by the human; you prepare everything they need.
Done when: README (English) is complete with screenshots, `docs/kiro-writeup.md` answers the seven official prompts with evidence from `git log`, Pages is live on the final build, the demo snapshot is regenerated on deployment day, and 14.4b's checklist passes.

## Non-negotiable rules

- Tests are the contract. Never weaken, skip or delete an assertion. If one is provably wrong, fix it and explain in the commit body.
- `src/core` stays pure (no DOM, no Node APIs, no `fetch` at import time). Inject `fetch`, `storage`, `now`.
- English in every file and commit. Spanish only inside `src/ui/i18n.ts`.
- No new runtime dependency without a line in `design.md` → "Decisions".
- Never invent dates: AI model dates come from the provider page recorded in the entry; missing data is `unknown`.
- Never commit secrets. The GitHub token lives only in the environment (`GITHUB_TOKEN`) or the browser's `localStorage`.
- One logical change per commit, Conventional Commits with a scope, `npm run verify` green before each one. Push after every task once `origin` exists.

## Stop-and-report protocol

When a requirement is ambiguous after reading `design.md`, or a test looks wrong, do not improvise silently: append an entry to `docs/BLOCKERS.md` with the format below and continue with the next unblocked task. The human answers in the same file.

```
## [task N] <short title>
- Question or conflict: …
- What the spec says: … (file + section)
- What I propose: …
- Status: open | answered | resolved in <commit>
```

## Report format (end of every phase or session)

```
Phase: A | tasks completed: 1,2,3,4,5,6,7,8
Verify: npm run verify → green (8 suites, 61 tests)
Commits: <hash> feat(core): … (list)
Pushed: yes/no (<reason>)
Blockers: docs/BLOCKERS.md entries #… (or none)
Next: Phase B — needs gh auth from the human
```

## Time budget

Phase A today; Phase B and C tomorrow; Phase D on day 3; Phase E on day 4; submission before Friday December 4, 2:00 PM PT. Prefer a smaller, fully green phase over a larger, half-finished one.
