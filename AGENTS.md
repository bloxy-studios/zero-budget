# AGENTS.md — guidance for AI coding agents working in this repository

## Layout
- `zero-budget/` — the canonical, portable Agent Skill. `SKILL.md` + `references/` + `agents/openai.yaml`
  + `assets/` + `scripts/zerobudget.mjs` (GENERATED — never edit by hand).
- `packages/core` — deterministic engine (TypeScript, zod 4). Pure functions; no I/O.
- `packages/provider-catalog` — `data/providers/*.json`, `data/programs/*.json` (one record per file)
  and the generated bundle `src/catalog.generated.json`.
- `packages/mcp-server` — MCP server (`@modelcontextprotocol/server` v2, stdio) + `zerobudget` CLI.
- `plugins/` — platform manifests (Claude Code MCP plugin; OpenAI and Cursor sources for `dist/`).
- `scripts/` — build, validation and packaging scripts. `evals/` — behavioral eval suites.

## Commands
```bash
pnpm install
pnpm build        # core → catalog → schemas → snapshot → bundles (CLI copied into the skill)
pnpm check        # typecheck + lint + format + tests + catalog/skill validation
pnpm dist         # build distribution archives into dist/
```

## Rules
- Never invent provider prices, quotas, URLs or verification dates. Catalog edits need official sources.
- Unknown values are `null`, never 0. Calculations must propagate unknowns, not hide them.
- Keep `SKILL.md` portable (six standard frontmatter keys) and under 500 lines.
- Tests use fictional fixtures (`packages/core/test/fixtures.ts`).
- MCP server: no network by default, no shell, no file paths from tool input, no telemetry, stdout is
  reserved for JSON-RPC (log to stderr).
- Rebuild generated files after changing their sources; CI checks they are in sync.
