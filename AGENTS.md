# AGENTS.md — Obituarios

Read this before writing code. Then read `.kiro/steering/obituarios.md` (rules) and `.kiro/specs/obituarios/tasks.md` (what to do, in order).

## What this is

Obituarios scans a repository and prints *anticipated obituaries* for every runtime, base image, CI runner and AI model that has a public death date (endoflife.date + provider deprecation pages), with a countdown, the exact `file:line` usages and a migration plan. One pure TypeScript core powers the web app, the CLI, an MCP server and a Kiro hook.

## Commands

```sh
npm install
npm test              # contract tests (Vitest) — must be green before every commit
npm run typecheck     # tsc for app and node builds
npm run dev           # web app
npm run cli -- https://github.com/owner/repo
npm run hook -- --stdin   # what the Kiro hook executes
npm run demo:snapshot     # regenerate src/demo/*.json
npm run build         # typecheck + node build + vite build
```

## Rules that are not negotiable

1. **Tests are the contract.** They were written before the implementation (`tests/`). Do not weaken, skip or delete assertions. If one is wrong, fix it and explain in the commit.
2. **`src/core` is pure TypeScript.** No DOM, no `fetch` at import time, no Node APIs. Inject `fetch`, `storage` and `now`.
3. **English everywhere** (code, comments, docs, commits, specs). The UI defaults to English with a Spanish toggle; every string goes through `src/ui/i18n.ts`.
4. **Accessibility**: native controls, visible focus, `aria-live`, contrast ≥ 4.5:1, `prefers-reduced-motion`.
5. **Never guess dates.** AI model dates come from the provider page listed in the entry; missing data is `unknown`, never `dead`.
6. **`.kiro/` is part of the submission.** Keep specs, steering, hooks and MCP config in the repo and up to date; tick tasks in `tasks.md` as you complete them.
7. **Commits**: Conventional Commits with a scope (`feat(core): …`, `fix(ui): …`, `docs: …`), one logical change per commit, `npm run typecheck && npm test` green before each one.

## Tooling — this project is built from Kiro IDE

- All implementation happens **inside Kiro IDE** with the workspace open on this repository, driving the implementing agent through Kiro's control tool. Do not build from a bare terminal outside Kiro.
- Kiro's agent hooks in `.kiro/hooks/` must stay active during the build (`verify-after-task.json` runs `npm run verify` after every spec task; `obituarios-on-save.json` is enabled from task 13). If a hook does not fire during the session, say so in the report — it is evidence for the write-up.
- Use the project's own MCP server (`obituarios`) from Kiro once task 12 enables it: ask `check_eol` while editing manifests, so the build dogfoods the product.
- Record evidence for `docs/kiro-writeup.md`: screenshots of the hooks firing, of the MCP tool call, and of the spec tasks being executed from `tasks.md`.

## Publishing (Kiroween submission)

- Public GitHub repository, MIT license at the root, `.kiro/` committed — never add it to `.gitignore`.
- `git push` after every task once `origin` exists; CI (`.github/workflows/ci.yml`) and Pages (`pages.yml`) run on every push to `main`.
- Never commit tokens: the GitHub token is only ever an environment variable (`GITHUB_TOKEN`) or a value typed into the UI and kept in the browser's `localStorage`.

## Where things live

- Domain types and rules: `.kiro/specs/obituarios/design.md` (data model, extraction tables, status table, UI tokens).
- Acceptance criteria: `.kiro/specs/obituarios/requirements.md`.
- Fixtures: `tests/fixtures/repo-ejemplo` (a deliberately dying repo, 14 expected artifacts) and `tests/fixtures/eol` (frozen 2026-11-29 data; `TODAY = '2026-11-29'` in tests).
