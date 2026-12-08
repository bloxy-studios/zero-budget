# Handshake mission submission — ZeroBudget

- **Repository:** https://github.com/bloxy-studios/zero-budget
- **Skill file:** [`zero-budget/SKILL.md`](../zero-budget/SKILL.md)
- **Install:** `npx skills add bloxy-studios/zero-budget` or
  `claude plugin marketplace add bloxy-studios/zero-budget && claude plugin install zero-budget@zero-budget`

## Project description

ZeroBudget is an Agent Skill that helps developers, students and small teams build, deploy and run
software for the lowest realistic cost. It turns "what's the cheapest way to host this?" into a repeatable
research workflow: decompose the system, find candidates, verify prices on official pages with dates,
classify each offer (recurring free / trial / credits / self-hosted / conditional / paid / unverified /
discontinued), calculate real costs (tiers, peak days, egress, domains, post-credit bills), check startup-
credit eligibility honestly, and return a feasibility verdict with sources. An optional offline calculator
and MCP server provide deterministic math over a 48-record, source-cited catalog.

## Requirement status

| # | Requirement | Status | Evidence |
|---|---|---|---|
| 1 | It does a job worth packaging | **Met** | The 9-stage workflow ([skill-workflow.md](skill-workflow.md)). Baseline comparison: the same model without the skill scored 0.83–0.86 vs 0.93–0.99 with it across 22 cases; one-line prompting misses trial expiry, eligibility rules, token math, rollback plans and dated sources ([evaluation.md](evaluation.md)). |
| 2 | It tells a tool when to use it | **Met (with a documented limitation)** | Fresh sessions, task described without naming the skill: 30/30 activations on should-trigger prompts, 0/30 on near-miss should-not prompts. In a crowded environment with 549 other skills: 0/30 — documented, mitigation is explicit invocation. |
| 3 | It works on unseen cases | **Met** | Five real public questions (HN, Stack Overflow, Microsoft Q&A) sourced after the skill was written, each run in separate fresh sessions (2 runs per arm): **0.75 with the skill vs 0.625 without**; skill activated 10/10. Three general gaps found and fixed afterwards (not yet re-measured — needs a new unseen set). Details: [evaluation.md](evaluation.md), `evals/results/holdout-iteration-2.json`. |
| 4 | It is public on GitHub | **Met** | Public repo verified without authentication (see "Publication verification" below). |
| 5 | README shows what it does | **Met** | README "Real example": genuine, unedited output from the installed skill in a fresh session, with provenance in [examples/demo-startup-credits.md](../examples/demo-startup-credits.md). |
| 6 | Someone else could run it | **Partially met** | Every eval run used a fresh isolated session with no access to the development conversation; the skill has no private paths or dependencies (`pnpm skill:validate` checks this). Public-repo install verified with the Skills CLI and the Claude Code marketplace, and the public clone ran correctly in a fresh session on a new prompt (see below). **Second agent: pending** — Codex runs were blocked ("workspace is out of credits"); OpenCode is available but not yet run. |

## Changes made after testing

1. Vague requests: ask the 3–4 questions that matter and give a usable default in the same reply
   (iteration-1 failure: 8 questions, nothing usable).
2. Changes to running systems: saving, effort, risk and rollback for every step, reversible first.
3. Unsuitable chosen provider: say so first, then ≥ 2 current alternatives with their limits.
4. Removed the boilerplate "no affiliate relationships" disclosure in favour of a no-affiliate-links rule.

After the holdout run:

5. Plan/provider comparisons show monthly cost **and** limit behaviour side by side; switching for credits
   weighs migration effort and post-credit price.
6. Provider-side blockers: separate self-service steps from what needs human support, and how to reach it.

## Independent execution evidence

- 22 dev cases × 2 iterations × 2 arms, 60 activation runs, 20 holdout runs — each a fresh Claude Code
  session with its own home and config (`claude plugin eval`), raw results in `evals/results/`.
- Public repository checks (performed after publishing, unauthenticated): see the "Publication
  verification" section appended below.

## Pending

- Second-agent execution (Codex blocked by credits; OpenCode run pending).
- MCP-enabled eval arm.
- Registry submissions that need owner accounts (Anthropic directory, OpenAI Plugins Directory, Cursor
  Marketplace, SkillMD, AgenticSkills, MCP Registry/npm) — see [publishing.md](publishing.md).

## Publication verification (2026-12-08)

| Check | Result |
|---|---|
| `https://github.com/bloxy-studios/zero-budget` without authentication | HTTP 200 |
| `raw.githubusercontent.com/.../main/zero-budget/SKILL.md` without authentication | HTTP 200 |
| `npx skills add bloxy-studios/zero-budget --list` (from an empty directory) | Found 1 skill: `zero-budget` |
| `claude plugin marketplace add bloxy-studios/zero-budget` + `install zero-budget@zero-budget` + `install zero-budget-mcp@zero-budget` in an isolated, empty Claude config | Both installed; `Skills (1) zero-budget` |
| Fresh `claude -p` session on a public clone, new prompt that doesn't name the skill | Skill selected automatically; full answer in [examples/demo-public-fresh-session.md](../examples/demo-public-fresh-session.md) |
