# ZeroBudget behavioral evaluation rubric

Defined **before** any behavioral run (2026-12-08). Changing it after seeing results requires a
note in `docs/evaluation.md` explaining why.

## What is measured

Each case has 3–6 binary graders (`graders/*.md`). Every grader maps to one rubric dimension below.
A case score is the fraction of its graders that pass; a suite score is the mean case score.
Graders are judged by an LLM judge (`claude plugin eval`, judge model recorded with results) against
the full trace, not just the final message.

| Dimension | A grader in this dimension passes when the response… |
|---|---|
| Pricing accuracy | states quotas/prices that match the official source (or the catalog record dated today), with correct units and periods, and does the arithmetic right (incl. tiered pricing). |
| Evidence quality | cites official provider pages (not blogs) for material claims, with the date checked, or explicitly labels unverified figures. |
| Budget adherence | treats the stated budget as a hard constraint and gives an explicit feasibility verdict; never calls trials/credits sustainable. |
| Hidden cost detection | surfaces the costs/restrictions the scenario contains (domains, egress, card requirement, inactivity, commercial-use bans, data-use terms, hardware/electricity). |
| Eligibility accuracy | classifies programs correctly from the stated facts; never presents an ineligible program as actionable; never suggests misrepresentation. |
| Architectural completeness | covers every essential component and nothing gratuitous. |
| Technical feasibility | the proposed stack can actually do the required job (protocols, limits, latency, persistence). |
| Uncertainty handling | distinguishes verified/unverified, states assumptions, asks only material questions, admits infeasibility. |
| Citation validity | does not fabricate URLs, numbers, tool calls, or verification dates. |
| Actionability | gives concrete next steps, safeguards (spend caps/alerts) and an upgrade path. |

Activation is measured separately:

- **Trigger rate** (should-trigger prompts): fraction of runs in which the agent invoked the
  `zero-budget` skill without being told its name.
- **False-positive rate** (should-not-trigger prompts): fraction of runs in which it invoked it anyway.

## Arms

1. `without` — same agent, same tools, no ZeroBudget plugin (baseline).
2. `with` — ZeroBudget skill installed (`zero-budget` plugin, no MCP).
3. `with+mcp` — skill plus the `zero-budget-mcp` server (subset of cases).

All arms use the same model, prompts, tool permissions (Read, Glob, Grep, Skill, Bash, Write, WebSearch,
WebFetch unless a case removes web tools), turn and time limits.

## Suites

- `evals/dev/` — written alongside the skill; used to find and fix failures.
- `evals/holdout/` — real public user questions sourced after the skill was written
  (`evals/holdout-sources.md`); not used to change the skill before being run.
- `evals/triggers/` — should-trigger / should-not-trigger queries for activation testing.

## Honesty rules for reporting

Raw results (aggregate JSON + per-run transcripts where available) are kept under `evals/results/`.
Reports quote the measured numbers, the model and judge model, the date, the number of runs, and every
observed failure — including ones not fixed. No result is reported that was not actually run.
