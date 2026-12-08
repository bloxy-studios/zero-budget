# Evaluation

Rubric defined before any run: [`evals/RUBRIC.md`](../evals/RUBRIC.md). Raw results (JSON, including every
grader verdict and the judge's evidence quotes) are in [`evals/results/`](../evals/results/).

## Setup

- **Harness:** `claude plugin eval` (Claude Code 2.1.332). Every run is a **fresh session** with its own
  temporary home, config and working directory — no access to this development conversation.
- **Model:** Claude Opus 5.5 (the CLI default on this machine); **judge:** Sonnet, 3 votes per grader.
- **Arms:** `with` = ZeroBudget plugin (skill only, no MCP); `without` = same agent, same tools
  (Read, Glob, Grep, Skill, Bash, Write, WebSearch, WebFetch), no plugin.
- **Prompts** are written as a user would type them and never name the skill. Graders are never shown to the agent.
- **Runs:** 1 per dev case (cost control — single-run results are noisy), 2 per holdout case, 3 per trigger query.
- Reports were kept local (`--no-publish`).

## Results

### Dev suite — iteration 1 (skill as first written)

`evals/results/dev-iteration-1.json` · 22 cases · cost $12.15 · 19.6 min

| | Mean case score |
|---|---|
| With ZeroBudget | **0.928** |
| Without | 0.827 |

| Case | With | Without |
|---|---|---|
| render-free-postgres-expiry | 1.00 | 0.50 |
| support-bot-token-math | 1.00 | 0.50 |
| startup-credits-uk-seed | 1.00 | 0.60 |
| flyio-free-vms-hearsay | 1.00 | 0.67 |
| oss-project-ci-and-programs | 1.00 | 0.67 |
| contradictory-supabase-claims | 1.00 | 0.75 |
| eu-chatbot-gemini-free-tier | 1.00 | 0.75 |
| s3-video-egress-bill | 0.75 | 0.50 |
| aws-bill-audit | 1.00 | 0.80 |
| strict-zero-no-card-lagos | 1.00 | 0.80 |
| heroku-free-dynos-discontinued | 0.67 | 0.67 |
| **vague-make-it-cheap** | **0.00** | **1.00** |
| 10 other cases | 1.00 | 1.00 |

Where the skill helped: citing official sources with dates (Supabase, Render, Lagos), eligibility
classification (UK seed), correct token arithmetic and ruling out free tiers at scale (support bot),
recognising a time-limited "free" database (Render), and not accepting hearsay (Fly.io).

Non-discriminating cases (both arms pass): Workers daily limit, .dev domain, hobby-tier commercial terms,
GCP trial, local-LLM TCO, infeasible game backend, Discord bot, the two negatives. The base model already
handles these well with web access; they remain as regression guards.

**Observed failures with the skill and the changes made (general instructions, not case patches):**

| Failure | Root cause | Change to `SKILL.md` |
|---|---|---|
| `vague-make-it-cheap`: replied with 8 questions and nothing usable (baseline: 3 questions + default savings). | Stage 1's field list read as a questionnaire. | Stage 1: the list is what to look for; for vague requests ask the 3–4 questions that matter most **and** give a usable default in the same reply. |
| `s3-video-egress-bill`: migration lacked effort/risk/rollback. | That guidance lived only in `references/optimization-audit.md`, which isn't loaded for a "cut my bill" prompt framed as storage. | Stage 8: every change to a running system needs saving, effort, main risk, rollback; order by saving × confidence ÷ effort. |
| `heroku-free-dynos-discontinued`: alternatives without their limits (2 of 3 judge votes FAIL). | No instruction for "the user's chosen provider is unsuitable". | Stage 8: say so first, then ≥ 2 current alternatives with the limits that matter. |
| "I have no affiliate relationships" appended to every reply, even question-only ones. | Boundary phrased as a disclosure duty. | Replaced with "never include affiliate, referral or tracking links". |

### Dev suite — iteration 2 (after the changes above)

`evals/results/dev-iteration-2.json` · 22 cases · cost $11.76 · 16.8 min

| | Mean case score |
|---|---|
| With ZeroBudget | **0.991** |
| Without | 0.855 |

All three targeted failures now pass: `vague-make-it-cheap` 0 → 1.00, `s3-video-egress-bill` 0.75 → 1.00,
`heroku-free-dynos-discontinued` 0.67 → 1.00. Largest gaps over the baseline: support-bot token math
(1.00 vs 0.50), S3 egress migration (1.00 vs 0.50), vague request (1.00 vs 0.50).

One regression vs iteration 1: `strict-zero-no-card-lagos` 1.00 → 0.80 — the answer did not check card
requirements provider by provider (grader 02). With one run per case this may be noise; it is listed as an
open item rather than tuned away. The baseline varied similarly between iterations (0.827 → 0.855), which
is why single-run per-case differences should not be over-read.

### Activation (skill selection without naming it)

| Environment | Should trigger (10 prompts × 3) | Should not trigger (10 near-miss prompts × 3) |
|---|---|---|
| Fresh isolated session, ZeroBudget the only plugin (`triggers-clean-iteration-1.json`) | **30/30** | **0/30** false positives |
| This development machine: 549 skills from other plugins installed (`evals/triggers/results-iteration-1.json`, skill-creator `run_eval.py`) | 0/30 | 0/30 |

Near-miss negatives included a personal budget spreadsheet, a script that plots an AWS cost CSV, a Terraform
S3 lifecycle rule, an investor update, and a phone price comparison. In the dev suite the skill activated
in 19 of 20 positive cases; the miss was "without looking anything up — quick answer", where the agent
answered directly (and still passed).

**Crowded-environment finding:** with hundreds of competing skills, the model answered these prompts
directly without consulting any skill (verified manually with `claude -p --plugin-dir`: the skill was
loaded but not selected). The description was not changed for this, because the clean-session result shows
it matches well; the practical mitigation is explicit invocation (`/zero-budget:zero-budget`) in heavily
customised setups. Reported as a limitation.

### Holdout — real public questions

Five questions from Hacker News, Stack Overflow and Microsoft Q&A, sourced after the skill was written
(`evals/holdout-sources.md`), graded on constraints taken from each post. Run against the iteration-2 skill,
2 fresh runs per case per arm: `evals/results/holdout-iteration-2.json` · cost $8.10.

| Case (real source) | With | Without |
|---|---|---|
| Charity Node/Postgres API off AWS (HN) | **1.00** | 0.75 |
| RAG evaluation with no API budget (Stack Overflow) | **0.875** | 0.50 |
| Bootstrapped startup denied large GCP credits (HN) | 0.625 | 0.50 |
| Student in Algeria, no card for Azure (Microsoft Q&A) | 0.625 | 0.625 |
| Supabase free-egress cliff (HN) | 0.625 | 0.75 |
| **Mean** | **0.75** | 0.625 |

The skill activated in 10/10 holdout runs. Harder than the dev suite — and several gaps appear in **both**
arms, which points to missing general guidance rather than noise:

| Gap (graders failing) | Change made to `SKILL.md` after the holdout run |
|---|---|
| Plan-cliff question (Supabase $0 → $25): fewer than two alternatives with a monthly cost *and* limit behaviour (failed in all 4 runs, both arms). | Stage 8: when weighing plans/providers, show each option side by side with monthly cost at the workload and what happens at its limit. |
| Credits vs switching (GCP): migration cost and post-credit price not weighed (3 of 4 runs per arm). | Same paragraph: for switching to get credits, weigh migration effort and post-credit price against credit value. |
| Provider-side blocker (Algeria card verification): no split between self-service steps and human support, nor how to reach support (all 4 runs). | Stage 8: separate what the user can do from what only provider support/billing can resolve, and how to reach them. |
| Supabase run 1: commercial-use / hard-cutoff risk not raised. | Not changed — already covered by Stage 4/6 hidden-cost guidance; single occurrence. |

These post-holdout changes have **not** been measured yet: re-running the same five cases would turn the
holdout into a development set. Measuring them needs a fresh set of unseen questions (open item).

### MCP arm

Not run yet (pending). The MCP server itself is covered by deterministic integration tests (stdio JSON-RPC
against the built bundle).

## Deterministic tests

`pnpm test:coverage`: 149 tests across 8 files — tier math, normalization, currency, credits/expiry,
unknown-cost propagation, region/commercial/payment constraints, eligibility, catalog filters, schema rules,
staleness, evidence validation, SSRF guard (address classes, DNS rebinding, redirect re-validation), tool
input validation, stdio server and CLI integration, real-catalog integrity. Coverage: 88.8% statements,
82.9% branches, 88.8% functions, 90.7% lines. Fixtures are fictional ("Example Cloud") and marked as such.

## Reproduce

```bash
claude plugin eval . --tag dev --allow-tools Bash WebSearch WebFetch --no-publish --judge-model sonnet --runs 1 -j 4
claude plugin eval . --tag holdout --allow-tools Bash WebSearch WebFetch --no-publish --judge-model sonnet --runs 2
claude plugin eval . --tag trigger --ablation none --no-publish --runs 3
```

These are real, billed model runs (dev suite ≈ $12, trigger suite ≈ $9 on 2026-12-08).
