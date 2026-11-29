# Design Document

## Obituarios — anticipated obituaries for your dependencies (Hito 1)

---

## Overview

Obituarios is a Vite + React + TypeScript web application whose **core is a pure TypeScript library** (`src/core`) with no DOM or I/O at import time. The same core powers the browser UI, a Node CLI, a stdio MCP server and the Kiro hook script. The only runtime dependencies are React, `fflate` (ZIP), `@modelcontextprotocol/sdk` and `zod`.

Data comes from two public sources: the endoflife.date JSON API (runtimes, images, platforms) and a small curated table of AI model deprecations with provider URLs. Nothing else is required: no accounts, no keys, no server of our own. The site is static and deploys to GitHub Pages.

### Non-goals (Hito 1)

- Vulnerability scanning (that is a different product; we only do *scheduled death*).
- Opening pull requests automatically; we generate the plan and the Kiro spec text.
- npm package EOL (endoflife.date does not track individual packages); only runtimes, images, runners, SDKs and AI models.
- Authentication or storage of scanned repositories on any server.

---

## Architecture

### Layers

```
┌──────────────────────────── src/ui (React, DOM) ────────────────────────────┐
│ App · Masthead · RepoInput · SummaryStrip · ObituaryCard · PlanModal · i18n │
└───────────────┬──────────────────────────────────────┬──────────────────────┘
                │ Report, callbacks                     │ progress events
┌───────────────▼───────────────┐        ┌──────────────▼──────────────────────┐
│ src/infra/github.ts           │        │ src/infra/eol.ts                     │
│ zipball download, token,      │        │ fetch + localStorage cache (24 h),   │
│ fflate unzip, rate-limit msgs │        │ offline snapshot fallback            │
└───────────────┬───────────────┘        └──────────────┬──────────────────────┘
                │ SourceFile[]                          │ Record<Product, Cycle[]>
┌───────────────▼──────────────────────────────────────▼──────────────────────┐
│ src/core (pure TypeScript — browser, Node, Vitest)                           │
│ exclude.ts → extract.ts (per-source extractors) → models.ts (AI table)      │
│ evaluate.ts (status, grouping, targets) → report.ts (summary, headline)     │
│ plan.ts (migration plan Markdown) → scan.ts (orchestration with injected IO)│
└──────────────────────────────────────────────────────────────────────────────┘
          ▲                                   ▲                              ▲
┌─────────┴─────────┐               ┌─────────┴──────────┐          ┌─────────┴─────────┐
│ src/cli/index.ts  │               │ src/mcp/server.ts  │          │ scripts/hook-check│
│ (Node, exit codes)│               │ (stdio MCP, zod)   │          │ (STDIN → check_text)│
└───────────────────┘               └────────────────────┘          └───────────────────┘
```

### File tree

```
Obituarios/
├── .kiro/
│   ├── specs/obituarios/{requirements,design,tasks}.md
│   ├── steering/obituarios.md
│   ├── hooks/obituarios-on-save.json      (PostFileSave → npm run hook -- --stdin)
│   ├── hooks/verify-after-task.json       (PostTaskExec → typecheck + tests)
│   └── settings/mcp.json                  (launches src/mcp/server.ts via tsx)
├── src/
│   ├── core/
│   │   ├── types.ts        all domain types
│   │   ├── exclude.ts      path/size/binary exclusions
│   │   ├── extract.ts      extractArtifacts(files) → Artifact[] (merged)
│   │   ├── models.ts       AI_MODEL_EOL table + lookup
│   │   ├── evaluate.ts     evaluateArtifacts(artifacts, data, today) → Obituary[]
│   │   ├── report.ts       buildReport(obituarios, meta) → Report (summary, headline)
│   │   ├── plan.ts         buildMigrationPlan(report) → Markdown
│   │   ├── products.ts     product labels, slugs, EOL URL builders
│   │   ├── hookContext.ts  extractHookPath(ctx) — pure parsing of Kiro's hook STDIN context
│   │   └── scan.ts         scanFiles(files, { data, today }) and scanSource(source, deps)
│   ├── infra/
│   │   ├── github.ts       normalizeGithubUrl, downloadZipball, unzipToFiles
│   │   ├── eol.ts          createEolClient({ fetch, storage }) with cache + snapshot
│   │   └── files.ts        readZipFile / readFolder → SourceFile[]
│   ├── cli/index.ts        argv parsing, output formatting, exit codes
│   ├── mcp/server.ts       stdio server with three tools
│   ├── ui/
│   │   ├── App.tsx, Masthead.tsx, RepoInput.tsx, SummaryStrip.tsx,
│   │   ├── ObituaryCard.tsx, PlanModal.tsx, FilterBar.tsx, i18n.ts, styles.css
│   └── demo/
│       ├── demo-report.json (generated) and eol-snapshot.json (generated)
├── scripts/
│   ├── hook-check.ts       Kiro hook entry (STDIN context → check_text → warnings)
│   └── demo-snapshot.ts    regenerates src/demo/*.json from fixtures + live EOL data
└── tests/
    ├── fixtures/repo-ejemplo/**   a deliberately dying repository
    ├── fixtures/eol/**            minimal cycle snapshots per product
    ├── extract.test.ts · evaluate.test.ts · report.test.ts · plan.test.ts
    ├── exclude.test.ts · github.test.ts · hook.test.ts
    └── helpers.ts
```

---

## Data model (`src/core/types.ts`)

```ts
export type Product =
  | 'nodejs' | 'python' | 'aws-lambda' | 'go' | 'ruby' | 'dotnet' | 'php'
  | 'ubuntu' | 'debian' | 'amazon-linux' | 'centos' | 'oracle-jdk' | 'amazon-corretto'
  | 'kubernetes' | 'redis' | 'postgresql' | 'nginx' | 'ai-model'

export interface SourceFile { path: string; content: string }
export interface Usage { file: string; line: number }
export type ArtifactKind = 'runtime' | 'base-image' | 'ci-runner' | 'sdk' | 'model'
export type Confidence = 'high' | 'medium'

export interface Artifact {
  product: Product
  cycle: string            // endoflife.date spelling: "18", "3.9", "nodejs18.x", "20.04", "gpt-3.5-turbo"
  raw: string[]                    // every literal found, e.g. ["FROM node:16-alpine AS build", "\"node\": \"16.x\""]
  kind: ArtifactKind                // when merged from several kinds: runtime > base-image > ci-runner > sdk > model
  confidence: Confidence
  usages: Usage[]
}

export interface Cycle {              // endoflife.date row (subset)
  cycle: string
  releaseDate?: string
  eol: string | boolean
  support?: string | boolean
  lts?: boolean | string
  latest?: string
  link?: string
}

export type Status = 'dead' | 'critical' | 'endangered' | 'alive' | 'unknown'

export interface Obituary {
  product: Product
  cycle: string
  label: string                       // "Node.js 16", "AWS Lambda · nodejs18.x", "AI model · text-davinci-003"
  kind: ArtifactKind
  status: Status
  eol: string | null                  // YYYY-MM-DD or null
  releaseDate: string | null
  supportDate: string | null
  daysLeft: number | null             // negative when dead
  latestAliveCycle: string | null     // upgrade target
  usages: Usage[]
  raw: string[]
  sourceUrl: string | null
  reason?: 'no-data' | 'offline' | 'unknown-cycle'
}

export interface Summary { dead: number; critical: number; endangered: number; alive: number; unknown: number }
export interface Report {
  repo: { owner?: string; name?: string; ref?: string; subdir?: string; label: string }
  generatedAt: string                 // ISO
  today: string                       // YYYY-MM-DD
  dataOrigin: 'live' | 'cache' | 'snapshot'
  dataFetchedAt: string | null
  obituaries: Obituary[]
  summary: Summary
  headline: { title: string; subtitle: string }   // English; UI translates via keys when needed
}
```

---

## Extraction rules (`src/core/extract.ts`)

One function per source, each returning `Artifact[]` for a single `SourceFile`; `extractArtifacts` dispatches by path, merges duplicates and sorts usages. **Merge rule** for identical `(product, cycle)`: `usages` are concatenated and sorted by file then line; `raw` collects every literal; `kind` is the highest-priority kind among them (`runtime` > `base-image` > `ci-runner` > `sdk` > `model`); `confidence` is the highest (`high` beats `medium`).

| Matcher (path) | Rule |
|---|---|
| `/(^|/)package\.json$/` | Parse JSON (ignore parse errors). `engines.node`: first integer → `nodejs` major. `volta.node` same. `packageManager` like `pnpm@9` → ignore (not tracked). |
| `/(^|/)\.nvmrc$/`, `/(^|/)\.node-version$/` | First token; strip `v`; major → `nodejs`. |
| `/(^|/)\.tool-versions$/` | Per line: `nodejs X` → `nodejs` major; `python X` → `python` major.minor; `ruby X` → `ruby` major.minor; `golang X` → `go` major.minor. |
| `/(^|/)mise\.toml$/` | `node = "X"`, `python = "X"` as above. |
| `/(^|)\.python-version$/`, `/(^|/)Pipfile$/` | `python_version = "X.Y"` or a bare version → `python` major.minor. |
| `/(^|/)pyproject\.toml$/` | `requires-python = ">=3.X"` (first specifier) → `python` major.minor, confidence `medium`. |
| `/(^|/)go\.mod$/` | `go 1.X` → `go` `1.X`. |
| `/(^|/)Gemfile$/` | `ruby "3.X"` → `ruby` major.minor. |
| `/(^|/)global\.json$/` | `"sdk": { "version": "8.0.x" }` → `dotnet` major.minor (first two numbers). |
| `/(^|/)Dockerfile[^/]*$/`, `/\.dockerfile$/` | Every `FROM image[:tag][ AS name]` (case-insensitive, multiline). Tag → cycle per image table (below). `latest` or no tag → skip. |
| `/(^|/)serverless\.ya?ml$/` | Line-based: every `runtime: value` → `aws-lambda` cycle = value (strip quotes). |
| `/(^|/)template\.ya?ml$/` | Line-based: every `Runtime: value` → `aws-lambda`. |
| `/\.tf$/` | Regex `runtime\s*=\s*"([^"]+)"` → `aws-lambda`. |
| `/\.tsx?$/` containing `Runtime.` | Regex `Runtime\.([A-Z0-9_]+)` → CDK table (below). |
| `/(^|\/)\.github\/workflows\/[^/]+\.ya?ml$/` | `runs-on:\s*([a-z]+-[0-9.]+)` → product by name (`ubuntu`/`debian`/`macos` → only ubuntu/debian tracked; `windows-*`/`macos-*` ignored); `node-version:\s*['"]?v?(\d+)` → `nodejs` major; `python-version:\s*['"]?(\d+\.\d+)` → `python`. |
| `/\.(js|ts|py|rb|go|json|ya?ml|env|toml)$/` | AI model lookup: for each `MODEL_EOL` id and alias, find whole-word occurrences (word boundaries `(?<![\w-])` / `(?![\w-])`); one usage per line. |

**Image table (Dockerfile):** `node` → `nodejs` (major), `python` → `python` (major.minor), `golang` → `go` (major.minor), `ruby` → `ruby` (major.minor), `ubuntu` → `ubuntu` (as written, e.g. `20.04`), `debian` → `debian` (major), `amazonlinux` → `amazon-linux` (as written), `openjdk` → `oracle-jdk` (major), `eclipse-temurin` → `oracle-jdk` (major), `alpine` → ignored (not on endoflife.date).

**CDK table:** `NODEJS_{N}_X` → `nodejs{N}.x`; `PYTHON_{M}_{m}` → `python{M}.{m}`; `DOTNET_{N}` → `dotnet{N}`; `JAVA_{N}` → `java{N}`; `PROVIDED_AL2023` → `provided.al2023`; `PROVIDED` → `provided`; `RUBY_{M}_{m}` → `ruby{M}.{m}`; `GO_1_X` → `go1.x`. Lambda cycles are matched against `aws-lambda` data as written.

**Version normalization:** `major` = first integer in the token; `major.minor` = first two integers. `18.x` → `18`; `v14.21.3` → `14`; `3.9.18` → `3.9`; `>=3.7` → `3.7`.

---

## Exclusions (`src/core/exclude.ts`)

```ts
export function isExcluded(path: string, sizeBytes: number, head: Uint8Array): boolean
export function applyExclusions(files: SourceFile[]): SourceFile[]
```

Rules in order: directory segments in `EXCLUDED_DIRS`; basename in `EXCLUDED_FILES` or matching `*.lock`, `*.min.js`, `*.min.css`, `*.map`; size > 1 MB; NUL byte within the first 8 000 bytes (binary). Paths use `/` separators; leading `./` stripped.

---

## EOL client (`src/infra/eol.ts`, core part `src/core/scan.ts`)

```ts
export interface EolClient {
  getProduct(product: Product): Promise<{ cycles: Cycle[]; origin: 'live' | 'cache' | 'snapshot'; fetchedAt: string | null }>
}
```

- URL: `https://endoflife.date/api/${product}.json` (`ai-model` is served from `models.ts`, never fetched).
- Cache: `localStorage['obituarios.eol.' + product] = { fetchedAt, cycles }`, valid 24 h; `ai-model` bypass.
- Snapshot: when fetch fails and no cache, read `src/demo/eol-snapshot.json` (bundled at build time; `origin: 'snapshot'`).
- All failures are caught per product; the report never fails because of one product.
- The core's `scanFiles(files, { data, today })` is pure: it receives `Record<Product, Cycle[]>` and `now`, so tests inject data directly.

### AI model table (`src/core/models.ts`)

```ts
export interface ModelEol { id: string; provider: 'openai' | 'anthropic' | 'google' | 'other'; aliases: string[]; eol: string | null; source: string }
export const MODEL_EOL: ModelEol[] = [ /* seeds below; Codex verifies dates against the source URL and adds the 15 most common retired models */ ]
```

Seeds (verify before shipping): `text-davinci-003` (OpenAI, 2024-01-04), `text-davinci-002` (2024-01-04), `code-davinci-002` (2024-01-04), `gpt-3.5-turbo-0301` (2024-01-04), `gpt-4-0314` (2024-01-04), `davinci-002` (2024-01-04), `babbage-002` (2024-01-04), `ada-002` (2024-01-04), `whisper-1` is alive → do not list unless a date exists. Anthropic: `claude-instant-1.2`, `claude-2`, `claude-2.1` — take dates from the Anthropic model deprecations page. Source URLs are mandatory per entry.

---

## Evaluation (`src/core/evaluate.ts`)

```
for each artifact:
  cycles = data[product] ?? []
  row = cycles.find(c => c.cycle === artifact.cycle)            // exact match first
      ?? cycles.find(c => normalize(c.cycle) === normalize(artifact.cycle))   // "18" vs "18.x" (strip leading v, trailing .x)
  if (!row): status = 'unknown', reason = 'unknown-cycle'
  else if (row.eol === true): status = 'dead', eol = null
  else if (row.eol === false): status = 'alive', eol = null
  else: eol = row.eol; daysLeft = floor((utc(eol) - utc(today)) / 86400000); status = table(Requisito 4.2)
  supportDate = typeof row.support === 'string' ? row.support : null
  releaseDate = row.releaseDate ?? null
  latestAliveCycle = newest releaseDate among cycles with eol date > today or eol === false (null if none/unknown).
                    For `aws-lambda`, candidates must share the language prefix of the artifact's cycle
                    (regex `^([a-z]+)`): python3.8 → python3.14, never nodejs24.x.
  sourceUrl = product === 'ai-model' ? model.source : `https://endoflife.date/${product}`
  label = products.label(product, cycle)
sort: severity rank (dead 0, critical 1, endangered 2, unknown 3, alive 4) → daysLeft asc (null last) → cycle desc (semver-ish)
```

Products without any data in `data` → every artifact of that product is `unknown` with `reason: 'no-data'` (or `'offline'` when the client reported offline/snapshot without the product).

---

## Report (`src/core/report.ts`)

- `summary` counts per status.
- `headline` (English in the core; the UI may localize the template): if `dead > 0`: title `"{dead} things are already dead"`, subtitle naming the first dead label + "and N more"; else if `critical > 0`: `"{critical} die within 90 days"`; else if `endangered > 0`: `"{endangered} die within a year"`; else if total === 0: `"Nothing here has a death date"`; else `"Everything is alive — for now"`. If `unknown > 0` append `" · {unknown} unknown"` to the subtitle.

---

## Migration plan (`src/core/plan.ts`)

```markdown
# Obituarios — migration plan for {label}
Generated {today} · data: {origin}

## 1. Node.js 16 — died 2025-04-30 → upgrade to Node.js 22
- Used in: `package.json:12`, `Dockerfile:1`
- Source: https://endoflife.date/nodejs
**Requirement (EARS):** THE project SHALL run on Node.js {target} and SHALL NOT declare the cycle {cycle} in any manifest, Dockerfile or CI workflow.
**Tasks:**
- [ ] Update `package.json` engines to `{target}.x`
- [ ] Change `FROM node:16-alpine` to `FROM node:{target}-alpine`
- [ ] Run the test suite on {target}
...
## Notes
- Unknown: python 3.7 (no data), …
```

One section per `dead`/`critical` obituary (sorted as in the report). `alive`/`endangered` are listed in a closing "Not urgent" list.

---

## Web UI

### Concept

A **broadsheet of premonitions by candlelight**: a black-edition newspaper laid on a dark table, lit by two candles. Paper cards are warm cream (`#f3ead8`) with black ink; the page behind is near-black charcoal; the only saturated colours are the candle flame (`#ffb347`), blood red for `dead` (`#a4161a`) and candle wax white for text on dark. Every obituary card is a clipped notice with a dagger, a black rule and a tombstone progress bar. The masthead is set in a 17th-century English typeface (`IM Fell English SC`, with `Georgia` fallback); body text in `IM Fell English`/`Georgia`; code paths and dates in the system monospace.

| Role | Token | Value |
|---|---|---|
| Page background | `--bg` | `#0e0d10` |
| Paper | `--paper` | `#f3ead8` |
| Paper shadow | `--paper-shadow` | `#c9bda2` |
| Ink | `--ink` | `#15120e` |
| Ink muted | `--ink-muted` | `#5a5146` |
| Flame | `--flame` | `#ffb347` |
| Dead | `--dead` | `#a4161a` |
| Critical | `--critical` | `#c46a1b` |
| Endangered | `--endangered` | `#8a6d1f` |
| Alive | `--alive` | `#3f6b3a` |
| Unknown | `--unknown` | `#6f6a63` |
| Text on dark | `--on-dark` | `#e9e2d3` |

Contrast check (to verify in task 9): `--ink` on `--paper` ≈ 15:1; `--on-dark` on `--bg` ≈ 13:1; `--dead` on `--paper` ≈ 6.6:1; `--critical` on `--paper` ≈ 4.6:1; `--alive` on `--paper` ≈ 5.6:1; `--unknown` on `--paper` ≈ 5.0:1.

### Layout

```
┌───────────────────────────────────────────────────────────────┐
│  OBITUARIOS              The premonitions of your dependencies │  ← masthead (sticky, dark)
│  Sunday, November 29, 2026 · Example edition      [EN|ES] [⚙]  │
├───────────────────────────────────────────────────────────────┤
│  ┌───────────────── Repository ─────────────────────────────┐  │
│  │ https://github.com/owner/repo   [token ▾]  [ Scan ]  ZIP │  │  ← RepoInput (paper strip)
│  └───────────────────────────────────────────────────────────┘  │
│  LEAD: 3 runtimes die within 90 days — Node 16 is already dead  │  ← headline
│  [All 7] [Dead 2] [Critical 3] [Endangered 1] [Alive 1] [?]     │  ← SummaryStrip (filters)
│                                                               │
│  ┌──────────────────────────────┐ ┌──────────────────────────┐ │
│  │ † Node.js 16           DEAD  │ │ † AWS Lambda · nodejs18.x │ │  ← ObituaryCard ×N (2 cols ≥ 900 px)
│  │ Died 30 Apr 2025 · 578 d ago │ │ Dies 3 Mar 2027 · in 94 d │ │
│  │ [tombstone ▓▓▓▓▓▓▓▓░░]       │ │ [tombstone ▓▓▓▓░░░░░░░░]  │ │
│  │ Used by 2 places             │ │ Used by 3 places          │ │
│  │   package.json:12            │ │   serverless.yml:14       │ │
│  │   Dockerfile:1               │ │   template.yaml:40        │ │
│  │ Upgrade to: Node.js 22 ↗     │ │ Upgrade to: nodejs22.x ↗  │ │
│  └──────────────────────────────┘ └──────────────────────────┘ │
│  [Copy link] [Copy summary] [Migration plan]     Data: live ·  │
└───────────────────────────────────────────────────────────────┘
```

- **Masthead:** title in small caps, tagline, edition date (localized), language toggle (`EN | ES`), and a data-origin badge.
- **RepoInput:** URL field with inline validation (`owner/repo` shown when valid), collapsible token field (masked, "stored only in this browser"), primary **Scan**, secondary **Upload ZIP**, **Scan folder**, tertiary **See the example**. While scanning: progress line with three phases and a thin progress bar (`role="progressbar"`).
- **Headline:** `h1` of the report section, set in the display face; subtitle in italics.
- **SummaryStrip:** six filter buttons with counts; the active one is underlined in flame colour; `aria-pressed`.
- **ObituaryCard:** `article` with `aria-labelledby`; top row `† label` + status badge; death line in monospace; tombstone bar (a rounded-top shape; filled proportion = elapsed share of life, `releaseDate → eol`, clamped 0–100 %; unknown → hatched); usages list (each `file:line` in `<code>`, with the file name as a link to `https://github.com/{owner}/{repo}/blob/{ref}/{file}#L{line}` when the source is GitHub); "Upgrade to" line with link; source link.
- **PlanModal:** `<dialog>` with the Markdown rendered as preformatted text (no Markdown library) + Copy/Download buttons; closes on Escape.
- **Empty/error states:** paper strip with a short message and the next action; errors in `role="alert"`.
- **Demo banner:** when showing the demo: "Example edition — a repository that is already dying. Scan your own →".

### Motion

- Cards reveal with a 200 ms fade/translate on scan completion (staggered ≤ 30 ms), disabled with `prefers-reduced-motion`.
- Two CSS candle flames in the masthead corners flicker via a slow opacity/transform animation (≤ 3 Hz, subtle), disabled with reduced motion.
- Tombstone bars animate their fill once on reveal (300 ms).

### Responsive

- ≥ 900 px: two columns of cards. 600–899 px: one column, masthead in one row. < 600 px: masthead wraps, input stacks vertically, summary strip scrolls horizontally (`overflow-x: auto` with fade), card usages wrap.

### Accessibility

- Landmarks: `header`, `main`, `section[aria-labelledby]`, `dialog`.
- Scan status in `role="status"` (`aria-live="polite"`); errors `role="alert"`.
- Filter buttons: `aria-pressed`; the list re-renders and the count is announced via the status region.
- Focus ring: `outline: 3px solid var(--flame); outline-offset: 2px` on dark, `outline: 3px solid var(--ink)` on paper.
- All icons decorative (`aria-hidden`); text labels always present.

### i18n (`src/ui/i18n.ts`)

Dictionary `{ en: {...}, es: {...} }` with keys for every string; `useI18n()` returns `{ t, lang, setLang }`; dates formatted with `Intl.DateTimeFormat(lang === 'es' ? 'es-EC' : 'en-GB')`. Status labels: `dead` → "Dead"/"Muerto", `critical` → "Critical"/"Crítico", `endangered` → "Endangered"/"En peligro", `alive` → "Alive"/"Vivo", `unknown` → "Unknown"/"Sin datos".

### URL state

`?repo=owner/name[/tree/ref[/subdir]]` (encoded) triggers a scan on load; after a scan the URL is updated with `history.replaceState`. `?demo=1` forces the demo.

---

## CLI (`src/cli/index.ts`)

```
Usage: obituarios <github-url | path> [--json] [--token-env NAME] [--today YYYY-MM-DD] [--no-color]
Exit codes: 0 nothing dead/critical · 1 something dead/critical · 2 usage or input error
```

Local path: reads files recursively with the same exclusions (Node `fs`). Output: headline, summary line, table rows for non-alive obituaries (status, label, date/days, first 3 usages, "+N more"), then "Plan: run with --plan to print the migration plan" (`--plan` prints it).

---

## MCP server (`src/mcp/server.ts`)

- `McpServer` from `@modelcontextprotocol/sdk/server/mcp.js` over stdio (`StdioServerTransport`).
- Tools with zod schemas (`registerTool`): `scan_repo({ source, today? })`, `check_eol({ product, cycle, today? })`, `check_text({ text, filename, today? })`.
- `check_eol` resolves `product` case-insensitively and accepts aliases (`node` → `nodejs`, `lambda` → `aws-lambda`, `golang` → `go`).
- EOL data via Node `fetch` + in-memory cache (Map) + temp-file cache `.obituarios-cache.json` (TTL 24 h) shared with the hook so repeated hook runs are instant.
- Every tool returns JSON text content (`{ content: [{ type: 'text', text: JSON.stringify(result) }] }`); errors become `isError: true` tool results.

---

## Hook script (`scripts/hook-check.ts`)

```
read STDIN fully → try JSON.parse (if not JSON, treat the whole input as a path)
path = extractHookPath(ctx)            // src/core/hookContext.ts (pure, tested in tests/hook.test.ts)
if (!path || !exists(path)) exit 0
content = readFileSync(path, 'utf8'); if (binary or > 1 MB) exit 0
{ obituaries } = checkText(content, basename(path), { today, data: await loadEolCached() })
for o of obituaries where status ∈ {dead, critical}:
  console.log(`☠ ${o.cycle} ${status} ${o.eol} (${daysText}) — ${basename(path)}:${line}`)   // one line per usage, max 10 lines
exit 0 always (never block the agent)
```

---

## Error handling

| Scenario | Behaviour |
|---|---|
| Malformed GitHub URL | Inline validation error under the input; no request |
| 404 from GitHub | `Repository not found (or private without a token)` |
| 403/429 rate limit | Show reset time (`x-ratelimit-reset`), suggest token or ZIP |
| Archive too big / too many files | Refuse with the limit and the measured size |
| ZIP cannot be parsed | `This file is not a valid ZIP archive` |
| JSON manifest unreadable | Skip that file; count it in `skippedFiles` (shown in footer) |
| endoflife.date 404 for a product | All artifacts of the product `unknown` (`no-data`) |
| endoflife.date unreachable | Use cache, else snapshot (`offline`), banner shows origin |
| AI model without date | `alive` is wrong — report `unknown` with `reason: 'no-date'` (the table marks `eol: null`) |
| Token rejected (401) | `Token rejected by GitHub` + button to clear it |
| Hook cannot read file/context | Exit 0 silently |

---

## Correctness properties

| # | Property | Test |
|---|---|---|
| P1 | URL normalization (8 forms) | `tests/github.test.ts` |
| P2 | Exclusions idempotent; excluded dirs never pass | `tests/exclude.test.ts` |
| P3 | Fixture repo → exact artifact set | `tests/extract.test.ts` |
| P4 | Prose never produces artifacts | `tests/extract.test.ts` |
| P5 | Merge across files | `tests/extract.test.ts` |
| P6 | Deterministic evaluation with injected data | `tests/evaluate.test.ts` |
| P7 | Every non-unknown obituary has `sourceUrl` | `tests/evaluate.test.ts` |
| P8 | Status table for fixed `today` | `tests/evaluate.test.ts` |
| P9 | Missing data → `unknown`, never `dead` | `tests/evaluate.test.ts` |
| P10 | Summary equals counts; headline picks the most severe | `tests/report.test.ts` |
| P11 | Plan has one section per dead/critical and EARS text | `tests/plan.test.ts` |
| P12 | Hook STDIN parsing (5 shapes) and silence on unreadable files | `tests/hook.test.ts` |

---

## Testing strategy

- Vitest, Node environment, no browser. The core is injected with `data` and `now`; `tests/fixtures/eol/*.json` are minimal cycle tables (nodejs 14/16/18/20/22, python 3.7/3.8/3.9/3.12, aws-lambda nodejs14.x/16.x/18.x/22.x/python3.8/3.9, ubuntu 20.04/22.04/24.04) with dates aligned to the real API on 2026-11-29.
- Contract-first: the tests in `tests/` are written before the implementation and must not be weakened.
- Manual verification (D3): hosted URL, scan a real public repo (e.g. a repo with `nodejs16.x`), demo offline, keyboard pass, 360 px viewport, MCP in Kiro, hook output in Kiro after saving a Dockerfile.

---

## Decisions

| Decision | Alternatives rejected | Why |
|---|---|---|
| One zipball request + unzip in browser | GitHub Contents API per file | Unauthenticated limit is 60 requests/h; one download keeps the whole scan at 1 request |
| Git tree fallback in the browser | External proxy | GitHub redirects the zipball to codeload.github.com, whose CORS policy disallows Pages origins. Browser scans fall back to the Git tree and relevant candidate files. Node uses the original zipball. |
| Line-based parsing for YAML/Terraform | Full YAML parser | Avoids a dependency and handles SAM/Serverless/CFN/Terraform with the same regexes; false negatives are acceptable, false positives are not |
| Pure core with injected IO | Fetch inside extractors | Same code in browser, CLI, MCP and tests; deterministic tests |
| endoflife.date only for non-AI products | Scraping vendor pages | Public, stable, CORS-enabled, documented; vendor scraping is brittle and may be disallowed |
| Curated AI model table | Provider APIs | No public "deprecation calendar" API exists; dates must be cited per entry |
| Static site on GitHub Pages | Node server | No server to run for 2 months of judging; everything runs client-side |
| Google Fonts (IM Fell) with Georgia fallback | Bundled font files | Licence (OFL) permits embedding, but a 1-request Google Fonts link keeps the repo light; the fallback keeps the design intact offline |

---

## How this project uses Kiro (evidence map for the write-up)

| Kiro feature | Where it shows |
|---|---|
| Spec-driven development | `.kiro/specs/obituarios/requirements.md` → `design.md` → `tasks.md`; tasks executed with Kiro's task list |
| Steering | `.kiro/steering/obituarios.md` (English, pure core, domain rules, gates) |
| Agent hooks | `.kiro/hooks/obituarios-on-save.json` (PostFileSave → the product checks the agent's own edits) and `.kiro/hooks/verify-after-task.json` (PostTaskExec → typecheck + tests) |
| MCP | `.kiro/settings/mcp.json` → `src/mcp/server.ts` tools used by the agent while implementing the project |
| Property-based testing | `tests/pbt.test.ts` (fast-check): for any file set, exclusions are idempotent; for any artifact/data pair, status ∈ the 5 values and `unknown` ⇔ missing data |
