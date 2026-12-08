# Changelog

All notable changes are recorded here. The project follows [Semantic Versioning](https://semver.org/)
and [Conventional Commits](https://www.conventionalcommits.org/).

## [1.0.0] — 2026-12-08

### Added
- `zero-budget` Agent Skill (`zero-budget/SKILL.md`) with a nine-stage evidence-driven workflow,
  pricing classifications, feasibility verdicts, standard report format and reference guides
  (cost modelling, AI inference, startup credits, bill audits, report template, calculator).
- `@zero-budget/core`: deterministic engine — graduated/volume/flat tier pricing, quota-period
  normalization with peak-day factors, currency conversion with caller-supplied rates, budget
  verdicts with month-by-month credit simulation, eligibility checking, scaling thresholds,
  weighted comparison with hard constraints, evidence validation, Markdown/JSON reports, secret redaction.
- `@zero-budget/provider-catalog`: 35 plan records and 13 program records verified against official
  sources on 2026-12-08, one JSON file per record, with JSON Schemas.
- `zero-budget-mcp`: optional stdio MCP server (9 read-only tools) and `zerobudget` CLI; the CLI is
  bundled into the skill as `scripts/zerobudget.mjs`.
- Claude Code plugin + marketplace, OpenAI/Codex plugin package, Cursor-compatible plugin package, skill zip.
- CI (typecheck, lint, format, tests, schema/catalog/skill validation, bundle reproducibility,
  secret scanning, dependency audit) and a tag-triggered release workflow.
