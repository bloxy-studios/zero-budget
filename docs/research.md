# Research and architectural decisions

**Date checked:** 2026-12-08. Every platform fact below was re-read from official documentation or
verified against locally installed tools on that date; detailed notes with per-fact source URLs are in
[`docs/research/`](research/):

- [`platforms-a.md`](research/platforms-a.md) — Agent Skills spec, Claude Code skills/plugins/marketplaces,
  MCP TypeScript SDK v2, MCP Registry, headless Claude Code for evals.
- [`platforms-b.md`](research/platforms-b.md) — OpenAI/Codex skills & plugins, Cursor (now Grok Build),
  Skills CLI / skills.sh, GitHub Copilot, OpenCode, Gemini CLI/Antigravity, Windsurf/Devin, skill registries.
- [`landscape.md`](research/landscape.md) — ~25 comparable open-source projects, licences, gaps.
- [`catalog-record-format.md`](research/catalog-record-format.md) — the data contract given to the
  catalog researchers.

## Key specification facts

| Area | Fact that shaped the design | Source |
|---|---|---|
| Agent Skills | `name` 1–64 lowercase/digit/hyphen chars matching the folder; `description` ≤ 1024 chars; optional `license`, `compatibility` (≤ 500), `metadata`, `allowed-tools`. Keep `SKILL.md` < 500 lines; use `references/`, `scripts/`, `assets/` for progressive disclosure. The official validator (`uvx --from skills-ref agentskills validate`) rejects any other frontmatter key. | https://agentskills.io/specification |
| Claude Code skills | Outside Claude Code (claude.ai uploads, Skills API) only the six standard keys are accepted, so the canonical skill uses only those. Plugin skills are namespaced `/plugin:skill`. | https://code.claude.com/docs/en/skills |
| Claude Code plugins | `plugin.json` can list `"skills": ["./zero-budget"]` (a folder holding `SKILL.md` directly). Marketplace entries may use `source: "./"`. Paths must start with `./`, no `..`; remote installs are copied to a cache, so nothing may reference files outside the plugin. Do not combine a `plugin.json` with `strict: false` component lists in the marketplace entry (fails at load, not at validate). | https://code.claude.com/docs/en/plugins/manifest-reference, …/marketplace-reference; verified locally |
| MCP SDK | New servers should use `@modelcontextprotocol/server` 2.x (stable line since 2026-07-27; v1 `@modelcontextprotocol/sdk` gets fixes only). zod 4, Node ≥ 20, ESM only, `registerTool` + `serveStdio`. | https://github.com/modelcontextprotocol/typescript-sdk |
| MCP Registry | Metadata-only registry (preview); requires a published npm package with `mcpName`, `server.json` (description ≤ 100 chars), `mcp-publisher`. | https://modelcontextprotocol.io/registry/quickstart |
| OpenAI / Codex | Skills: `.agents/skills` (repo), `~/.agents/skills` (user); optional `agents/openai.yaml` with `interface`, `policy.allow_implicit_invocation`, `dependencies.tools`. Plugins: portable `plugin.json` + `skills/` + `mcp.json`, OpenAI fields under `extensions["com.openai"]`. Directory submission needs developer verification; remote MCP must be public HTTPS; local stdio MCP is desktop-only. | https://learn.chatgpt.com/docs/build-skills, https://developers.openai.com/plugins |
| Cursor | Docs now redirect to Grok Build. Native skills in `.cursor/skills`, `.agents/skills`, and also `.claude/skills`; plugins use `.cursor-plugin/plugin.json`; marketplace submissions are manually reviewed and curated. | https://docs.grok.com/build/agents-window/skills |
| Skills CLI | `npx skills add owner/repo` reads `.claude-plugin` manifests and standard folders; skills.sh listing is automatic from install telemetry — there is no submission form. | vercel-labs/skills docs (npm `skills` 1.10.1) |
| Copilot / OpenCode / Gemini | All read `SKILL.md` folders (Copilot: `.github/skills`, `.claude/skills`, `.agents/skills`; OpenCode: `.opencode/skills` + `.claude/skills` + `.agents/skills`; Gemini CLI: `.gemini/skills`, `.agents/skills` — Gemini CLI docs say it was succeeded by Antigravity CLI on 2026-06-18). | see platforms-b.md |

## What existing projects get wrong (and what ZeroBudget does instead)

From [`landscape.md`](research/landscape.md):

1. **No offer classification.** Lists mix recurring tiers, trials and credits. → Eight explicit classes;
   trials/credits can never be "sustainable" in the budget engine.
2. **Quotas as prose.** Almost no project records the reset period or what happens past the limit. →
   Structured meters: `included`, `quotaPeriod`, `overage` (billed/blocked/throttled), graduated tiers.
3. **No cost math on the user's workload.** → Deterministic engine: tiers, peak-day checks, currency
   conversion with caller-supplied rates, unknowns propagated as `null`.
4. **No budget verdict.** → `check_budget` returns one of four verdicts with blockers/conditions.
5. **Eligibility as sentences.** → Machine-checkable conditions with per-condition reasons;
   missing profile facts are *unknown*, never *no*.
6. **Stale or undated data.** Several popular lists still advertise offers that no longer exist; two
   repos were deleted. → Every record and source carries a read date; CI reports staleness weekly.
7. **Licensing.** The largest list (free-for-dev) has no licence; others are CC BY. → ZeroBudget copies
   no third-party data. All records were re-read from vendor pages.
8. **Don't copy:** affiliate/referral links, key pooling across accounts, preset-scale estimates,
   "forever free" wording, mandatory hosted accounts.

## Architectural decisions

| Decision | Why |
|---|---|
| One canonical skill at `zero-budget/`; every platform package is generated from it by `scripts/build_dist.py`. | Avoids drift between copies; the repo contains exactly one `SKILL.md` so every discovery tool finds one skill. |
| Repo root is itself the Claude Code plugin (`.claude-plugin/plugin.json` with `"skills": ["./zero-budget"]`). | Verified to install from a marketplace and via `--plugin-dir` without duplicating the skill. |
| MCP server is a **separate** optional plugin (`zero-budget-mcp`). | Skill-only users never start a server ("do not require MCP initialization"). |
| MCP server and CLI ship as single bundled `.mjs` files, committed and CI-checked for reproducibility. | Plugins install from git without `npm install`; the portable skill can run the calculator with plain `node`. Publishing to npm requires the owner's authorization and is off by default. |
| Deterministic, offline tools only; no tool calls an LLM. | Calculations must be reproducible and free to run; the agent does the reasoning. |
| URL checks opt-in by operator environment variable, https/443 only, connect-time IP validation. | Least privilege and SSRF safety; validating a URL never "proves" a price, so it is optional. |
| No bundled exchange rates. | Rates change daily; a stale table would silently corrupt totals. Callers supply rates; missing rates make totals `null`. |
| zod schemas are the source of truth; JSON Schemas are generated. | One definition for runtime validation, editor validation of catalog files, and MCP tool schemas. |
| Catalog seeded with 35 plans + 13 programs, quality over quantity. | Each record was verified against official pages on 2026-12-08 by a research pass with strict rules; fields not stated officially are `null`. |
| Evals live at the repo root (`evals/`), not inside the skill. | Agents using the installed skill can't read graders or expected answers. |

## Acceptance criteria (established before implementation)

The project's definition of done is the checklist in the project brief (§25). Status for each item is
tracked in [`handshake-submission.md`](handshake-submission.md) and the final delivery report.
