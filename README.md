# Obituarios

[GitHub repository](https://github.com/Dictadoor/obituarios) · [GitHub Pages](https://dictadoor.github.io/obituarios/)

**Anticipated obituaries for everything in your repository that already has a death date.**

Obituarios reads a repository and prints what is going to die, when, and where it is used: language runtimes (`Node 16`, `Python 3.8`), base images (`FROM node:16-alpine`), Lambda runtimes (`nodejs18.x`), CI runners (`ubuntu-20.04`), and AI models that providers retire (`text-davinci-003`). Every finding becomes an obituary card with a countdown — *dies in 94 days, used by 3 services* — and a migration plan you can hand to Kiro.

Built for **Kiroween 2026** (Costume Contest) with Kiro: spec-driven development, steering docs, agent hooks and an MCP server that warns you while you code: *"you are writing code for something that dies in March."*

## How it works

1. Point it at a public GitHub repository (or drop a ZIP / folder). One request downloads the zipball; everything else runs in your browser.
2. Extractors read `package.json`, `.nvmrc`, `.tool-versions`, Dockerfiles, Serverless/SAM/CloudFormation/CDK/Terraform, GitHub Actions, `go.mod`, `pyproject.toml`, `Gemfile`, `global.json` and AI model identifiers in source code.
3. Each artifact is matched against the public [endoflife.date](https://endoflife.date) API (no key, cached for 24 h) and a curated table of AI model deprecations.
4. The result is a newspaper of premonitions: masthead, lead headline, and one obituary per artifact with status (**dead / critical / endangered / alive / unknown**), date, countdown and every file:line where it lives.

## Use it

- **Web:** the hosted app (URL in the Devpost submission) — try the bundled demo or scan your own repo.
- **CLI:** `npx obituarios https://github.com/owner/repo` (`--json` for machine output; exit code 1 when something is dead or critical, ready for CI).
- **Kiro MCP:** tools `scan_repo`, `check_eol`, `check_text` (see `.kiro/settings/mcp.json`).
- **Kiro hook:** every time the agent saves a Dockerfile, workflow or manifest, `scripts/hook-check.ts` prints the death dates it just wrote (`.kiro/hooks/obituarios-on-save.json`).

## Develop

```sh
npm install
npm test          # contract tests for the core (Vitest)
npm run typecheck
npm run dev       # web app
npm run cli -- https://github.com/owner/repo
```

## Data sources

- [endoflife.date](https://endoflife.date) — EOL dates for runtimes, images and platforms (public API, CC BY-SA 4.0 unless stated otherwise on the site).
- Provider deprecation pages for AI models: [OpenAI deprecations](https://platform.openai.com/docs/deprecations), [Anthropic model deprecations](https://docs.anthropic.com/en/docs/about-claude/model-deprecations). Dates are curated in `src/core/models.ts` with their source URL.

## License

MIT — see [LICENSE](./LICENSE).
