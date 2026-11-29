# Implementation Plan: Obituarios — Hito 1

**Deadline:** Friday, December 4, 2026, 2:00 PM PT. Stack: Vite + React + TypeScript, Vitest, `fflate`, `@modelcontextprotocol/sdk`.

## Working agreement for the implementing agent (Kiro / Codex)

- The tests in `tests/` are the **contract** and were written first. Run `npm test` before touching `src/` to see them fail for the right reason (missing modules), then implement in the order below. A task is done only when `npm run typecheck && npm test` is green.
- Never weaken a test to make it pass. If a test is provably wrong, fix it **and** explain why in the commit message (Conventional Commits, English, e.g. `feat(core): extract Lambda runtimes from SAM templates`).
- One commit per task (or per sub-task for the UI). Tick the checkbox here in the same commit. Keep `.kiro/` versioned.
- Follow `.kiro/steering/obituarios.md`: pure core, injected IO, English everywhere, Spanish toggle in the UI, accessibility non-negotiable.
- When something in this plan is ambiguous, follow `design.md`; if `design.md` is silent, choose the simplest option that keeps the tests green and note it in the commit.

---

## Tasks

- [x] **1. Core types and product metadata**
  - Create `src/core/types.ts` with `Product`, `SourceFile`, `Usage`, `ArtifactKind`, `Confidence`, `Artifact`, `Cycle`, `Status`, `Obituary`, `Summary`, `Report`, `ReportMeta` exactly as in `design.md` → "Data model" (note `Artifact.raw: string[]`).
  - Create `src/core/products.ts`: `PRODUCT_LABELS` (nodejs → "Node.js", python → "Python", aws-lambda → "AWS Lambda", go → "Go", ruby → "Ruby", dotnet → ".NET", php → "PHP", ubuntu → "Ubuntu", debian → "Debian", amazon-linux → "Amazon Linux", centos → "CentOS", oracle-jdk → "Oracle JDK", amazon-corretto → "Amazon Corretto", kubernetes → "Kubernetes", redis → "Redis", postgresql → "PostgreSQL", nginx → "nginx", ai-model → "AI model"), `productLabel(product, cycle)` (e.g. "Node.js 16", "AWS Lambda · nodejs18.x", "AI model · text-davinci-003"), `eolUrl(product)`, `productAliases` (`node` → nodejs, `lambda` → aws-lambda, `golang` → go, `jdk`/`java` → oracle-jdk) and `normalizeCycle(cycle)` (strip leading `v`, trailing `.x`).
  - _Requirements: 2.2, 3.6, 4.3_

- [x] **2. Exclusions**
  - Create `src/core/exclude.ts` with `isExcluded(path, sizeBytes, head)` and `applyExclusions(files)` per `design.md` → "Exclusions" (exact segment match for directories; `*.lock`, `*.min.js`, `*.min.css`, `*.map`; size > 1 MB; NUL byte in the first 8 000 bytes).
  - Tests: `tests/exclude.test.ts`, `tests/pbt.test.ts` (first two properties) must pass.
  - _Requirements: 1.5, 1.6_

- [x] **3. AI model deprecation table**
  - Create `src/core/models.ts` with `ModelEol`, `MODEL_EOL` (the seeds listed in `design.md` → "AI model table" plus the 15 most commonly referenced retired models from OpenAI, Anthropic and Google), `findModel(idOrAlias)` and `modelCycles()` (converts the table into `Cycle[]` so `ai-model` can be evaluated like any product: `cycle = id`, `eol = date | null`; `null` means "no date published" → `unknown`, reason `no-date`).
  - Open each `source` URL and confirm the date before committing; put the retrieval date in a comment next to the entry. Never invent a date.
  - Tests: `tests/extract.test.ts` → "AI model table lookup", `tests/evaluate.test.ts` → model cases.
  - _Requirements: 3.5, 4.2_

- [x] **4. Extraction**
  - Create `src/core/extract.ts` with one function per source and `extractArtifacts(files)` / `extractFromFile(file)` implementing every row of `design.md` → "Extraction rules", including the Dockerfile image table, the CDK table, version normalization, the merge rule (usages concatenated and sorted; `raw` collected; `kind` by priority runtime > base-image > ci-runner > sdk > model; `confidence` highest) and the AI model whole-word matching (regex with `(?<![\w-])` / `(?![\w-])` boundaries).
  - YAML/Terraform/CDK are parsed line-by-line with regexes, not with a YAML library.
  - Tests: `tests/extract.test.ts` (all 14 artifacts, exact `file:line` usages, edge cases) must pass.
  - _Requirements: 2.1–2.5_

- [x] **5. Evaluation**
  - Create `src/core/evaluate.ts` with `evaluateArtifacts(artifacts, data, today)` implementing `design.md` → "Evaluation": exact cycle match then normalized match, status table, `supportDate`/`releaseDate`, `latestAliveCycle` (same language prefix for `aws-lambda`), `sourceUrl`, `reason` (`no-data` | `offline` | `unknown-cycle` | `no-date`), severity sort.
  - `ai-model` is evaluated from `models.ts`, never from `data`.
  - Tests: `tests/evaluate.test.ts`, third property in `tests/pbt.test.ts` must pass.
  - _Requirements: 3.6, 4.1–4.4_

- [ ] **6. Report**
  - Create `src/core/report.ts` with `summarize(obituaries)`, `makeHeadline(summary, obituaries)` (English templates per `design.md` → "Report"), `buildReport(obituaries, meta)` and `formatDaysLeft(daysLeft)` helpers if useful.
  - Tests: `tests/report.test.ts` must pass.
  - _Requirements: 4.5, 5.2_

- [ ] **7. Migration plan**
  - Create `src/core/plan.ts` with `buildMigrationPlan(report)` producing the Markdown described in `design.md` → "Migration plan" (numbered sections only for `dead`/`critical`, EARS requirement, checklist derived from usages, Notes with unknowns and "Not urgent" list).
  - Tests: `tests/plan.test.ts` must pass.
  - _Requirements: 6.1–6.3_

- [ ] **8. Scan orchestration and hook context**
  - Create `src/core/scan.ts`: `scanFiles(files, { data, today, repo, dataOrigin, dataFetchedAt })` → `Report` (exclusions → extraction → evaluation → report) and `checkText(text, filename, { data, today })` → `{ artifacts, obituaries }` for a single file (used by the hook and the MCP `check_text` tool).
  - Create `src/core/hookContext.ts` with `extractHookPath(ctx)` per `design.md` → "Hook script" (checks `file_path`, `filePath`, `path`, `file`, then any string value ending with a supported extension).
  - **Checkpoint — core complete:** `npm run typecheck && npm test` green. Commit `feat(core): pure core with contract tests green`.
  - _Requirements: 11.2, 12.2_

- [ ] **8a. Publish the repository on GitHub (public, MIT, `.kiro/` visible)** — do this as soon as the core is green, then push after every task
  - Prerequisite: GitHub CLI installed and authenticated (`gh auth status`) **or** an empty public repository already created on github.com plus a remote URL. Never write tokens into files or commits.
  - With GitHub CLI, from the repo root: `gh repo create <github-user>/obituarios --public --description "Anticipated obituaries for your dependencies — Kiroween 2026 (Costume Contest)" --source=. --remote=origin --push`. Without it: `git remote add origin git@github.com:<github-user>/obituarios.git && git push -u origin main`.
  - Verify on the GitHub page: the About sidebar shows the **MIT** license, `.kiro/`, `AGENTS.md` and `tests/` are in the tree, and the **Actions** tab runs the `CI` workflow on `main` (typecheck + tests; it must be green once task 8 is done).
  - Enable GitHub Pages from Actions: `gh api -X POST repos/<github-user>/obituarios/pages -f build_type=workflow` (or Settings → Pages → Source: **GitHub Actions**). The `pages.yml` workflow (already in the repo) deploys on every push to `main`; the URL is `https://<github-user>.github.io/obituarios/`. Re-verify it after task 14.4.
  - Record the repository URL and the Pages URL in `README.md` (top) and in `docs/submission.md`.
  - _Requirements: 7.1, 12.3_

- [ ] **9. Infrastructure adapters**
  - `src/infra/github.ts`: `normalizeGithubUrl(url)` (tests in `tests/github.test.ts`), `downloadZipball({ owner, repo, ref, token, signal })` → `ArrayBuffer` using `fetch` with `Authorization` only to `api.github.com`, typed errors `GithubError { kind: 'not-found' | 'rate-limited' | 'unauthorized' | 'network' | 'too-large'; resetAt?: string }`; `unzipToFiles(buffer)` with `fflate.unzipSync`, stripping the leading `{owner}-{repo}-{sha}/` folder, rejecting > 60 MB or > 20 000 files, decoding text as UTF-8.
  - `src/infra/eol.ts`: `createEolClient({ fetch, storage, now })` with `getProduct(product)` → `{ cycles, origin: 'live' | 'cache' | 'snapshot', fetchedAt }`, `localStorage` cache `obituarios.eol.{product}` (24 h), snapshot fallback from `src/demo/eol-snapshot.json`, `getAll(products, onProgress)`.
  - `src/infra/files.ts`: `readZipFile(file)` and `readFolder(fileList)` → `SourceFile[]` (binary and > 1 MB files dropped here).
  - Test: `tests/github.test.ts` must pass; add `tests/eol-client.test.ts` with an injected `fetch` (live → cache hit within 24 h → snapshot on failure).
  - _Requirements: 1.1–1.8, 3.1–3.4_

- [ ] **10. Web UI**
  - 10.1 `src/ui/i18n.ts` (dictionary EN/ES for every string, `useI18n()` with `localStorage` key `obituarios.lang`, date formatting via `Intl`), `src/main.tsx`, `src/ui/App.tsx` (state: `report | null`, `phase`, `error`, `lang`, `filter`; URL state `?repo=`/`?demo=1`; demo report on first load).
  - 10.2 `Masthead.tsx` (title, tagline, edition date, `EN | ES` toggle, data-origin badge, two CSS candles), `RepoInput.tsx` (URL validation, masked token field, Scan / Upload ZIP / Scan folder / See the example, progress with `role="progressbar"`), `SummaryStrip.tsx` (six filters with `aria-pressed`), `ObituaryCard.tsx` (dagger, label, badge, death line, tombstone bar, usages with GitHub links when available, upgrade target, source link), `PlanModal.tsx` (`<dialog>`, copy/download), `FilterBar` logic inside `SummaryStrip`.
  - 10.3 `src/ui/styles.css` implementing `design.md` → "Web UI" (tokens, typography with Google Fonts `IM Fell English` + `IM Fell English SC` and Georgia fallback, layout, cards, candles, motion with `prefers-reduced-motion`, responsive breakpoints 900/600 px, focus rings).
  - 10.4 `scripts/demo-snapshot.ts` → generates `src/demo/eol-snapshot.json` (live data for the tracked products) and `src/demo/demo-report.json` (report for `tests/fixtures/repo-ejemplo` with live data, `repo.label = 'example / repo-ejemplo'`); run it and commit the generated files.
  - Done when: `npm run build` succeeds, the demo renders offline, scanning `?repo=` works against a public repo, keyboard-only pass, 360 px viewport without horizontal scroll, contrast ratios in the design table verified (note the measured values in the PR/commit).
  - _Requirements: 5.1–5.7, 7.1–7.3, 8.1–8.5_

- [ ] **11. CLI**
  - Create `src/cli/index.ts` (`tsx` entry; `build:node` emits to `dist-node/cli/index.js`): argument parsing, GitHub or local path input, output format and exit codes per `design.md` → "CLI"; `--plan` prints the migration plan; `--token-env` (default `GITHUB_TOKEN`); in-memory EOL cache plus `.obituarios-cache.json` in `os.tmpdir()` (TTL 24 h, shared with the hook).
  - Add a `bin` entry only if publishing to npm is planned (not required for Hito 1); document `npm run cli -- <source>` in the README.
  - Test: `tests/cli.test.ts` invoking the formatting function with a fixture report (no network).
  - _Requirements: 9.1–9.5_

- [ ] **12. MCP server**
  - Create `src/mcp/server.ts` with `McpServer` + `StdioServerTransport` and the three tools per `design.md` → "MCP server" (zod schemas; JSON text results; `isError` results on invalid input; product aliases accepted; temp-file cache from task 11).
  - Verify in Kiro: `.kiro/settings/mcp.json` is present but **disabled** until now — set `"disabled": false`, save (hot-reload), start a Kiro session, confirm the `obituarios` server connects and that asking *"is node 16 still supported?"* calls `check_eol`. Record the exchange (screenshot) for the write-up.
  - Test: `tests/mcp.test.ts` calling the tool handlers directly with fixture data.
  - _Requirements: 10.1–10.3_

- [ ] **13. Kiro hook**
  - Create `scripts/hook-check.ts` per `design.md` → "Hook script" (reads STDIN, `extractHookPath`, `checkText`, prints up to 10 `☠` lines for `dead`/`critical`, always exit 0, < 5 s with cache).
  - Verify in Kiro: `.kiro/hooks/obituarios-on-save.json` exists but is **disabled** until now — set `"enabled": true`, start a session, ask the agent to create a `Dockerfile` with `FROM node:16-alpine`; the hook output must show the death date inline. Record it for the write-up.
  - Test: `tests/hook.test.ts` already covers `extractHookPath`; add a process-level test that pipes a context JSON into `npx tsx scripts/hook-check.ts` for a temp file and asserts the `☠` line.
  - _Requirements: 11.1–11.5_

- [ ] **14. Polish, documentation and submission package**
  - 14.1 Accessibility and responsive pass (axe via browser devtools or Lighthouse), reduced-motion check, focus order; fix findings.
  - 14.2 README (English): pitch, screenshots/GIF, usage (web, CLI, MCP, hook), data sources and their licences, limitations (AI model dates curated; no npm package EOL), "How Kiro was used" (specs, steering, hooks, MCP, PBT — with real examples), licence.
  - 14.3 `docs/kiro-writeup.md`: answer the seven official prompts (vibe coding, custom agents, hooks, spec-driven vs vibe coding, steering, MCP, PBT, powers) with concrete evidence from git history and Kiro sessions.
  - 14.4 GitHub Pages: the `pages.yml` workflow is already in `.github/workflows/` and deploys `dist/` on every push to `main`; confirm Pages is enabled (task 8a), verify the public URL on a phone, regenerate the demo snapshot on deployment day (`npm run demo:snapshot`, commit, push).
  - 14.4b Final repository checks against the Official Rules: public repo on **GitHub**, MIT license visible in About, `/.kiro` at the root (never in `.gitignore`), every text in English, README instructions let a judge run it in 5 minutes, no secrets in history (`git log -p | grep -i token`).
  - 14.5 Record the 3-minute demo video (English; script in `docs/video-script.md`): problem (0:00–0:25) → live scan of a real repo (0:25–1:20) → MCP warning + hook in Kiro (1:20–2:10) → migration plan → specs/steering in `.kiro` (2:10–2:50) → closing (2:50–3:00).
  - 14.6 Devpost submission: public GitHub URL, functional URL, video URL (YouTube, public), text description, category **Costume Contest**, write-up link, bonus categories (blog post, social post starting with `#KiroweenHackathon26`, Ghost of Kiroween Past if applicable).
  - _Requirements: 12.3_

---

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2", "3"] },
    { "id": 2, "tasks": ["4"] },
    { "id": 3, "tasks": ["5"] },
    { "id": 4, "tasks": ["6", "7"] },
    { "id": 5, "tasks": ["8"] },
    { "id": 6, "tasks": ["8a"] },
    { "id": 7, "tasks": ["9"] },
    { "id": 8, "tasks": ["10.1", "10.4", "11"] },
    { "id": 9, "tasks": ["10.2", "12"] },
    { "id": 10, "tasks": ["10.3", "13"] },
    { "id": 11, "tasks": ["14.1", "14.2", "14.3"] },
    { "id": 12, "tasks": ["14.4", "14.4b"] },
    { "id": 12, "tasks": ["14.5"] },
    { "id": 13, "tasks": ["14.6"] }
  ]
}
```

## Schedule (5 days)

| Day | Tasks | Goal |
|---|---|---|
| Sun 29 (today) | 1–8 | Pure core green with the contract tests; commit |
| Mon 30 (morning) | 8a | Public repo on GitHub, CI green, Pages enabled |
| Mon 30 | 9–11 | UI works end to end on a public repo; CLI |
| Tue 1 | 12–13, 10.3 | MCP + hook verified inside Kiro; visual polish |
| Wed 2 | 14.1–14.4 | Accessibility, README, write-up, deploy, video recorded |
| Thu 3 | buffer + 14.6 | Devpost submission drafted and reviewed; live URL re-verified |
| Fri 4 (before 2 PM PT) | submit | Final submit with hours of margin |
