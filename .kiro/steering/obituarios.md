# Obituarios — steering

Rules for every agent (Kiro, Codex) working in this repository. These are team conventions, not suggestions. When a spec is ambiguous, this file wins; when this file is wrong, fix it in the same change.

## Language

- All code, comments, identifiers, docs, specs and commit messages are in **English** (Kiroween requires every submitted material to be in English).
- The UI ships in **English by default** with a Spanish toggle (`obituarios.lang` in `localStorage`). Every visible string lives in `src/ui/i18n.ts`; never hardcode copy in components.
- Commit style: Conventional Commits with a scope, e.g. `feat(core): extract Lambda runtimes from SAM templates`.

## Architecture

- `src/core/**` is **pure TypeScript**: no DOM, no `fetch` side effects at import time, no Node-only APIs. It must run unchanged in the browser, in Node (CLI/MCP) and under Vitest. Anything needing `window`, `localStorage` or `fetch` gets it injected (`fetch`, `cache`, `now`).
- `src/cli/**`, `src/mcp/**` and `scripts/**` may use Node APIs and import from `src/core` only.
- `src/ui/**` may use React and the DOM and imports from `src/core` only. No component reaches into GitHub or the EOL API directly; use `src/infra/**` adapters.
- Imports are extensionless (`from '../core/scan'`). TypeScript is `strict` with `noUncheckedIndexedAccess`; no `any`, no `@ts-ignore`, no `eslint-disable` without a comment explaining why.
- Runtime dependencies stay minimal: React, fflate (ZIP), `@modelcontextprotocol/sdk` + zod (MCP). Anything else needs a line in `design.md` under "Decisions".

## Domain rules (do not change without updating design.md and the tests)

- Dates are `YYYY-MM-DD` in UTC; `today` is always injected (tests use fixed dates). `daysLeft = floor((eol - today) / 86_400_000)`.
- Status: `dead` (`daysLeft < 0`, or `eol === true` with unknown date), `critical` (0–90), `endangered` (91–365), `alive` (> 365, or `eol === false` with no date announced), `unknown` (no data for the product/cycle).
- Product slugs are endoflife.date slugs: `nodejs`, `python`, `aws-lambda`, `go`, `ruby`, `dotnet`, `php`, `ubuntu`, `debian`, `amazon-linux`, `centos`, `oracle-jdk`, `amazon-corretto`, `kubernetes`, `redis`, `postgresql`, `nginx`; `ai-model` is ours.
- Never report a product as dead when data is missing: missing data is `unknown`, not `dead`.
- Exclusions are applied before extraction: `node_modules/`, `.git/`, `dist/`, `build/`, `out/`, `vendor/`, `.next/`, `coverage/`, `__pycache__/`, `.venv/`; lockfiles; `*.min.*`, `*.map`; binaries; files > 1 MB.
- AI model dates come from provider deprecation pages only; every entry in `src/core/models.ts` carries its `source` URL. No guessed dates.

## Quality gates

- `npm run typecheck && npm test` must pass before every commit. A change to `src/core` without a test that would fail without it is not merged.
- The tests in `tests/` are the contract. If a test is wrong, fix the test **and** explain in the commit message why; never weaken an assertion just to make it pass.
- Accessibility is not optional: native controls, visible focus, `aria-live` for scan results and errors, contrast ≥ 4.5:1, `prefers-reduced-motion` disables candle flicker and reveals.
- No network calls at import time; the app must render the bundled demo offline.

## Kiroween artifacts

- `.kiro/` is versioned (specs, steering, hooks, MCP config). Never add it to `.gitignore`.
- `.kiro/hooks/*.json` use schema `v1` with PascalCase triggers (`PostFileSave`, `PostTaskExec`). Commands receive Kiro's session context as JSON on STDIN; parse it defensively (file path may be under `file_path`, `filePath`, `path` or `file`).
- `.kiro/settings/mcp.json` launches the MCP server through `tsx` so it hot-reloads during development.
