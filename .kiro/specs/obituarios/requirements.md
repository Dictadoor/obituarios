# Requirements Document

## Introduction

**Obituarios** is a web application (plus a CLI, an MCP server and a Kiro hook) that reads a software repository and prints *anticipated obituaries*: every runtime, base image, CI runner and AI model that already has a publicly announced death date, with the date, a countdown, and the exact places in the repository where it is used.

Why: production breaks on *scheduled* deaths far more often than on sudden ones — Lambda runtimes that stop being supported, Node or Python versions reaching end of life, API versions with a sunset date, and, very recently, AI models that providers retire, taking down the applications that depend on them. Those dates are public. Nobody reads them until it is too late. Obituarios reads them for you, before the funeral.

The Hito 1 (this submission) must deliver the complete loop — *repository in, obituaries out, migration plan ready* — in a browser without any account or API key, and must be verifiable locally with `npm install && npm test`.

## Glossary

- **System**: the Obituarios application (web UI, CLI, MCP server and hook script share one core).
- **Repository**: a GitHub repository (public, or private with a user-provided token), a ZIP archive, or a local folder.
- **Source file**: a text file from the repository, with its path and content.
- **Artifact**: one thing with a death date found in the repository: a runtime version, a base image tag, a CI runner image, an SDK version or an AI model identifier.
- **Product**: the endoflife.date concept an artifact belongs to (`nodejs`, `python`, `aws-lambda`, `ubuntu`, …) or `ai-model` for our curated table.
- **Cycle**: the version identifier of a product as endoflife.date spells it (`18`, `3.9`, `nodejs18.x`, `20.04`, `gpt-3.5-turbo`).
- **EOL date**: the date on which the vendor stops supporting a cycle (`eol` in endoflife.date; the deprecation/shutdown date for AI models).
- **Status**: `dead`, `critical`, `endangered`, `alive` or `unknown` (defined in Requisito 4).
- **Obituary**: the user-facing record for one artifact: product, cycle, status, dates, countdown and every usage (file and line).
- **Report**: the full result of scanning one repository: obituaries, summary counts, headline and metadata.
- **Migration plan**: a Markdown document (one section per dead or critical artifact) describing the upgrade target and steps, in a form Kiro can turn into a spec.
- **Usage**: one occurrence of an artifact in one source file at one line.

---

## Requirements

### Requisito 1: Repository input

**Historia de usuario:** Como desarrollador, quiero apuntar Obituarios a mi repositorio y obtener su reporte sin configurar nada, para saber qué va a morir antes de que me afecte.

#### Criterios de Aceptación

1. THE Sistema SHALL accept a GitHub URL in the forms `https://github.com/{owner}/{repo}`, with optional `/tree/{ref}` and `/tree/{ref}/{subdir}`, and normalize it to `{owner}/{repo}`, optional `{ref}` and optional `{subdir}`.
2. WHEN a public GitHub URL is submitted, THE Sistema SHALL download the repository with a single `GET https://api.github.com/repos/{owner}/{repo}/zipball/{ref}` request (following the redirect), unzip it in the browser, and strip the leading `{owner}-{repo}-{sha}/` directory from every path.
3. WHEN a GitHub token is provided, THE Sistema SHALL send it only as `Authorization: Bearer` to `api.github.com`, keep it in `localStorage` under `obituarios.github_token`, never log it and never send it to any other origin.
4. THE Sistema SHALL also accept a ZIP file and a local folder (`webkitdirectory`) as input, producing the same `SourceFile[]` as the GitHub path.
5. THE Sistema SHALL exclude, before any extraction, the directories `node_modules`, `.git`, `dist`, `build`, `out`, `vendor`, `.next`, `coverage`, `__pycache__`, `.venv`; the files `package-lock.json`, `yarn.lock`, `pnpm-lock.yaml`, `*.lock`, `*.min.js`, `*.min.css`, `*.map`; binary files (a NUL byte in the first 8 000 bytes); and text files larger than 1 MB.
6. THE Sistema SHALL refuse archives larger than 60 MB compressed or 20 000 files after exclusion, with an explanatory message.
7. IF GitHub answers 404, THEN THE Sistema SHALL show "Repository not found (or private without a token)". IF 403 or 429 with `x-ratelimit-remaining: 0`, THEN THE Sistema SHALL show the reset time and the suggestion to add a token or upload a ZIP. IF the network fails, THEN THE Sistema SHALL show a retry action.
8. IF a GitHub token is present in the URL query string, THE Sistema SHALL ignore it (tokens never travel in URLs).

#### Propiedades de Corrección

- **Normalización (P1):** for any of the accepted forms, normalization yields exactly `{owner, repo, ref?, subdir?}` and never throws for a malformed URL (it returns `null`).
- **Idempotencia de exclusión (P2):** applying the exclusion rules twice yields the same `SourceFile[]` as applying them once; no file under an excluded directory ever reaches the extractors.

---

### Requisito 2: Artifact extraction

**Historia de usuario:** Como desarrollador, quiero que Obituarios encuentre todas las versiones con fecha de muerte que declaré en mi repo, sin tener que indicarle dónde buscar.

#### Criterios de Aceptación

1. THE Sistema SHALL extract artifacts only from the sources listed in the table below; prose files (README, docs, comments in unrelated files) are never sources.
2. THE Sistema SHALL record for every artifact its `product`, `cycle`, the literal `raw` text found, its `kind`, and every `usage` as `{ file, line }` (1-based line numbers).
3. THE Sistema SHALL merge identical `(product, cycle)` pairs found in several places into one artifact with several usages.
4. THE Sistema SHALL assign `confidence: 'high'` to explicit declarations (engines, `.nvmrc`, Dockerfile `FROM`, `Runtime:` fields, CI `node-version`) and `confidence: 'medium'` to inferred ones (`requires-python = ">=3.7"` → the minimum version).
5. THE Sistema SHALL never extract from files that exceed 1 MB or from binaries.

| Source | What to read | Maps to |
|---|---|---|
| `package.json` (not under excluded dirs) | `engines.node`, `engines.npm`, `volta.node`, `packageManager` | `nodejs` cycle = major (e.g. `16.x` → `16`; `18.17.0` → `18`) |
| `.nvmrc`, `.node-version` | the version token | `nodejs` |
| `.tool-versions` (asdf) | lines `nodejs X`, `python X`, `ruby X`, `golang X` | `nodejs`, `python`, `ruby`, `go` |
| `mise.toml` | `node = "…"`, `python = "…"` | `nodejs`, `python` |
| `.python-version`, `Pipfile` (`python_version`) | the version | `python` |
| `pyproject.toml` | `requires-python = ">=3.X"` | `python` X (medium) |
| `go.mod` | `go 1.X` | `go` `1.X` |
| `Gemfile`, `global.json` (`sdk.version`) | `ruby "3.X"`, .NET SDK | `ruby`, `dotnet` |
| `Dockerfile`, `Dockerfile.*`, `*.dockerfile` | every `FROM image:tag` | `node:16-alpine` → `nodejs` `16`; `python:3.8-slim` → `python` `3.8`; `golang:1.19` → `go` `1.19`; `ruby:3.0` → `ruby` `3.0`; `ubuntu:20.04` → `ubuntu` `20.04`; `debian:11` → `debian` `11`; `amazonlinux:2` → `amazon-linux` `2`; `openjdk:11` → `oracle-jdk` `11`; unknown images → nothing |
| `serverless.yml|yaml` | `runtime: nodejs18.x`, `runtime: python3.9`, per function and provider | `aws-lambda` cycle as written |
| `template.yaml|yml` (SAM/CloudFormation) | `Runtime: nodejs18.x` | `aws-lambda` |
| `*.ts` containing `Runtime.` | CDK enums `Runtime.NODEJS_18_X`, `Runtime.PYTHON_3_9`, `Runtime.DOTNET_8`, `Runtime.JAVA_17`, `Runtime.PROVIDED_AL2023` | `aws-lambda` (`nodejs18.x`, `python3.9`, `dotnet8`, `java17`, `provided.al2023`) |
| `*.tf` | `runtime = "nodejs18.x"` | `aws-lambda` |
| `.github/workflows/*.yml|yaml` | `runs-on: ubuntu-20.04`; `node-version:` / `python-version:` under `setup-node` / `setup-python` | `ubuntu` `20.04`; `nodejs`; `python` |
| `*.js, *.ts, *.py, *.rb, *.go, *.json, *.yml, *.yaml, *.env, *.toml` | AI model identifiers from the curated table (exact string match on the table's ids and aliases) | `ai-model` |

#### Propiedades de Corrección

- **Exactitud en fixture (P3):** scanning `tests/fixtures/repo-ejemplo` yields exactly the artifacts asserted in `tests/extract.test.ts` — same `(product, cycle)` set, same usage files, line numbers within ±1.
- **Sin falsos positivos en prosa (P4):** a README that mentions "we run Node 16" produces no artifact.
- **Merge (P5):** `nodejs 16` declared in `package.json` and `FROM node:16` in a Dockerfile produce one artifact with two usages.

---

### Requisito 3: End-of-life data

**Historia de usuario:** Como desarrollador, quiero que las fechas vengan de una fuente pública y citada, para poder confiar en el reporte.

#### Criterios de Aceptación

1. THE Sistema SHALL read cycle data from `https://endoflife.date/api/{product}.json` and accept the documented shape: `cycle`, `releaseDate?`, `lts?`, `support?`, `eol` (a `YYYY-MM-DD` string, `true` or `false`), `latest?`, `link?`.
2. THE Sistema SHALL cache each product's response in `localStorage` under `obituarios.eol.{product}` for 24 hours and SHALL show the fetch time in the UI.
3. WHEN a product is not available on endoflife.date (404) or the request fails, THE Sistema SHALL mark all its artifacts as `unknown` with reason `"no-data"` or `"offline"` instead of failing the scan.
4. THE Sistema SHALL use a bundled snapshot (`src/demo/eol-snapshot.json`) when the network is unavailable and the cache is empty, labelling the data as "offline snapshot, {date}".
5. THE Sistema SHALL resolve AI models from a curated table `src/core/models.ts` where every entry has `id`, `provider`, `eol` (`YYYY-MM-DD` or `null`), `aliases` and `source` (the provider documentation URL); dates SHALL come only from official deprecation pages and be verified when the table is edited.
6. THE Sistema SHALL expose, per artifact, the recommended upgrade target: the cycle of the same product with the newest `releaseDate` among those not dead (`latestAliveCycle`), or `null` when unknown.

#### Propiedades de Corrección

- **Determinismo (P6):** with the same injected `fetch` responses and the same `now`, evaluation yields identical reports.
- **Cita (P7):** every obituary with status ≠ `unknown` carries a `sourceUrl` (endoflife.date product page or provider page).

---

### Requisito 4: Evaluation and status

**Historia de usuario:** Como desarrollador, quiero saber de un vistazo qué ya murió, qué muere pronto y qué sigue vivo.

#### Criterios de Aceptación

1. THE Sistema SHALL compute `daysLeft = floor((eol − today) / 86_400_000)` using UTC midnight for `today`.
2. THE Sistema SHALL assign status with this table:

| Condition | Status |
|---|---|
| `eol` is a date and `daysLeft < 0` | `dead` |
| `eol === true` (dead, date unknown) | `dead` (dates `null`) |
| `eol` is a date and `0 ≤ daysLeft ≤ 90` | `critical` |
| `eol` is a date and `91 ≤ daysLeft ≤ 365` | `endangered` |
| `eol` is a date and `daysLeft > 365` | `alive` |
| `eol === false` (no date announced) | `alive` (eol date `null`) |
| product/cycle not found, or data unavailable | `unknown` |

3. THE Sistema SHALL also expose `supportDate` when present (end of active/support) and `releaseDate`.
4. THE Sistema SHALL sort obituaries by status severity (`dead` → `critical` → `endangered` → `unknown` → `alive`), then by `daysLeft` ascending, then by cycle descending.
5. THE Sistema SHALL compute a summary `{ dead, critical, endangered, alive, unknown }` and a headline that names the most urgent facts (e.g. "3 runtimes die within 90 days — Node 16 is already dead").

#### Propiedades de Corrección

- **Tabla de estados (P8):** for the fixed date `2026-11-29`, the table in `tests/eol.test.ts` maps each `(eol, cycle)` case to exactly one status.
- **Nunca falso muerto (P9):** an artifact whose product has no data is `unknown`, never `dead`.

---

### Requisito 5: Obituary report (web)

**Historia de usuario:** Como desarrollador, quiero leer el reporte como un periódico de premoniciones: titular, resumen y una esquela por artefacto, para entenderlo en segundos y compartirlo.

#### Criterios de Aceptación

1. THE Sistema SHALL render a masthead with the title **OBITUARIOS**, a tagline, the edition date (today) and the language toggle.
2. THE Sistema SHALL render a lead headline from the summary, and a summary strip with the five counts; each count is a filter button (`All`, `Dead`, `Critical`, `Endangered`, `Alive`, `Unknown`).
3. THE Sistema SHALL render one obituary card per artifact containing: the dagger symbol `†`, the human label (`Node.js 16`), status badge, death line ("Died 30 Apr 2025 · 578 days ago" / "Dies 3 Mar 2027 · in 94 days" / "No death date announced" / "Death date unknown"), a tombstone progress bar (life elapsed since `releaseDate` vs. remaining), "Used by N places" with every `file:line`, the recommended upgrade target, and the data source link.
4. THE Sistema SHALL keep the repository input visible above the report: URL field, optional token field (masked), "Scan" button, "Upload ZIP", "Scan folder", and the demo button "See the example".
5. THE Sistema SHALL reflect the scanned repository in the URL (`?repo=owner/name`) so a result can be shared and re-opened.
6. WHILE scanning, THE Sistema SHALL show progress (`Downloading`, `Reading N files`, `Checking K products`) and disable the Scan button.
7. THE Sistema SHALL provide a "Copy link", a "Copy summary" (plain text) and a "Migration plan" action per report.

---

### Requisito 6: Migration plan

**Historia de usuario:** Como desarrollador, quiero un plan de migración listo para ejecutar con Kiro, para que arreglar lo muerto sea una tarea, no una investigación.

#### Criterios de Aceptación

1. WHEN the user opens the migration plan, THE Sistema SHALL generate a Markdown document with: a header (repository, date), one section per `dead` or `critical` obituary with current cycle, death date, usages, upgrade target, official link, and a checklist; and a closing "Notes" section listing `unknown` items.
2. THE Sistema SHALL format each section so Kiro can consume it as a spec: an EARS-style requirement ("THE project SHALL run on {target} …") followed by the task list derived from usages.
3. THE Sistema SHALL offer "Copy Markdown" and "Download .md"; the download name is `obituarios-plan-{owner}-{repo}.md`.

---

### Requisito 7: Demo and offline landing

**Historia de usuario:** Como juez o visitante sin repositorio a mano, quiero ver el producto funcionando al abrir la página.

#### Criterios de Aceptación

1. WHEN the app opens without `?repo=`, THE Sistema SHALL immediately render the bundled demo report (`src/demo/demo-report.json`, generated by `npm run demo:snapshot` from `tests/fixtures/repo-ejemplo` with live data at generation time), labelled "Example: a repo that is already dying", with a clear call to action to scan the user's own repository.
2. THE Sistema SHALL render the demo report without any network request.
3. WHEN `?repo=owner/name` is present, THE Sistema SHALL start that scan automatically on load.

---

### Requisito 8: Languages and accessibility

**Historia de usuario:** Como lector hispanohablante o angloparlante, con teclado o lector de pantalla, quiero usar el reporte en mi idioma y sin barreras.

#### Criterios de Aceptación

1. THE Sistema SHALL ship in English by default and offer Spanish; the choice persists in `localStorage` (`obituarios.lang`) and changes every visible string without reloading.
2. THE Sistema SHALL be fully operable by keyboard with a visible focus ring (≥ 3 px contrast ring on every interactive element).
3. THE Sistema SHALL announce scan start, result count and errors through `aria-live` regions (`polite` for results, `assertive` for errors).
4. THE Sistema SHALL meet WCAG 2.1 AA contrast (≥ 4.5:1 for text) in both themes and SHALL disable candle flicker and reveal animations under `prefers-reduced-motion`.
5. THE Sistema SHALL adapt to 360 px width without horizontal scroll; obituary cards become single-column, the masthead wraps, and the summary strip scrolls horizontally with visible scroll affordance.

---

### Requisito 9: CLI

**Historia de usuario:** Como desarrollador, quiero correr Obituarios en mi terminal y en CI, para bloquear merges que introducen algo muerto.

#### Criterios de Aceptación

1. THE Sistema SHALL provide `npx obituarios <github-url | path> [--json] [--token-env NAME] [--today YYYY-MM-DD]`.
2. THE Sistema SHALL print the headline, the summary and one line per non-alive obituary (`[dead] Node.js 16 — died 2025-04-30 — package.json:12, Dockerfile:1`).
3. THE Sistema SHALL exit with code 1 when at least one obituary is `dead` or `critical`, 0 otherwise, and 2 on input errors.
4. WITH `--json`, THE Sistema SHALL print the full `Report` as JSON to stdout and nothing else.
5. THE CLI SHALL read a GitHub token from the environment variable named by `--token-env` (default `GITHUB_TOKEN`) and download the zipball with it.

---

### Requisito 10: MCP server for Kiro

**Historia de usuario:** Como usuario de Kiro, quiero que el agente consulte fechas de muerte mientras programa, para que me avise antes de escribir código sobre algo que muere.

#### Criterios de Aceptación

1. THE Sistema SHALL expose a stdio MCP server (`src/mcp/server.ts`, launched via `.kiro/settings/mcp.json`) implementing three tools with zod schemas:
   - `scan_repo({ source: string, today?: string })` → `Report` JSON (source: GitHub URL or local path).
   - `check_eol({ product: string, cycle: string, today?: string })` → `{ status, daysLeft, eol, support, latestAliveCycle, sourceUrl }`.
   - `check_text({ text: string, filename: string, today?: string })` → `{ artifacts: [...], obituaries: [...] }` for one file's content (used by the hook and for pasted snippets).
2. THE MCP server SHALL import the core directly (no HTTP), use Node `fetch` for endoflife.date with an in-memory cache, and never write to disk.
3. WHEN a tool argument is invalid, THE Sistema SHALL return an MCP tool error with a human-readable message instead of crashing the server.

---

### Requisito 11: Kiro hook

**Historia de usuario:** Como usuario de Kiro, quiero ver las fechas de muerte de lo que el agente acaba de escribir, sin pedírselo.

#### Criterios de Aceptación

1. THE Sistema SHALL provide `.kiro/hooks/obituarios-on-save.json` (`PostFileSave`) that runs `npm run hook -- --stdin` for manifests, Dockerfiles, workflows, IaC and source files.
2. THE hook script (`scripts/hook-check.ts`) SHALL read Kiro's session context JSON from STDIN, locate the saved file path (checking `file_path`, `filePath`, `path`, `file` and any string value ending with a supported extension), read the file from disk and run `check_text` logic on it.
3. WHEN the file contains artifacts that are `dead` or `critical`, the script SHALL print one warning line each (`☠ nodejs18.x dies 2027-03-03 (in 94 days) — serverless.yml:14`) to stdout and exit 0; otherwise it SHALL print nothing and exit 0.
4. IF the file cannot be read or the context has no path, the script SHALL exit 0 silently (a hook must never block the agent).
5. THE hook SHALL complete in under 5 s for a 1 MB file with cached EOL data (in-memory cache for the process lifetime; a file `.obituarios-cache.json` in the OS temp directory, TTL 24 h, may be used across hook runs).

---

### Requisito 12: Verifiable without keys or network

**Historia de usuario:** Como juez, quiero instalar, probar y comprender el proyecto en cinco minutos, sin cuentas.

#### Criterios de Aceptación

1. THE Sistema SHALL install and run with `npm install && npm run dev` and build with `npm run build`, with no environment variables.
2. THE Sistema SHALL run its test suite with `npm test` offline, covering at least: URL normalization, exclusions, every extraction source in the table of Requisito 2, the status table, grouping, the migration plan and the hook's STDIN parsing.
3. THE repository SHALL include `README.md` (English) with the pitch, usage for web/CLI/MCP/hook, data sources, and the "How Kiro was used" section.
