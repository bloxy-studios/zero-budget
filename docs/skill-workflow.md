# Skill workflow

`zero-budget/SKILL.md` is the product. This page explains *why* it is written the way it is; the skill
itself is the authority.

## Why a skill and not a one-line prompt

"What's the cheapest way to host X?" produces confident lists from memory. The failures are predictable:
trials described as free, quotas without reset periods, the average day used instead of the peak day,
egress and domain costs missing, hobby tiers recommended for commercial projects, startup programs listed
without checking eligibility, and prices that changed months ago. Avoiding them takes the same multi-step
research routine every time — which is what a skill packages:

1. **Capability check** — note whether web access, the ZeroBudget tools, or neither are available and
   say so; never pretend a tool ran.
2. **Requirements** — extract budget, region, workload, commercial use, card availability; ask only
   questions that change the answer (max 3–4 for vague requests, with a usable default).
3. **Decompose** — essential vs optional components; prefer simpler architectures.
4. **Discover** — ≥ 2 candidates per essential component across free tiers, OSS, existing resources,
   credits and cheap paid plans.
5. **Verify** — official pricing/docs/terms pages, recorded with URL and date; conflicts reported.
6. **Classify** — one of eight classes; payment-method, overage and commercial-use recorded separately.
7. **Calculate** — normalized units/periods/currency, tiered math, peak days, hidden costs, post-credit cost.
8. **Evaluate** — hard constraints first, then a stated weighting (30/25/15/10/10/10).
9. **Recommend + verify** — verdict first, standard sections, safeguards, migration rollback, sources.

The baseline comparison in [evaluation.md](evaluation.md) measures where this routine changes answers.

## Progressive disclosure

| Loaded | Content | Size |
|---|---|---|
| Always (listing) | `name` + `description` | ~900 chars |
| On activation | `SKILL.md` body | < 250 lines |
| Only when relevant | `references/cost-modeling.md`, `ai-inference.md`, `startup-credits.md`, `optimization-audit.md`, `report-template.md`, `calculator.md`, `catalog-snapshot.md` | 40–250 lines each |
| Never loaded, executed | `scripts/zerobudget.mjs` | bundled engine |

## Design choices in the instructions

- **Explain the why, avoid all-caps rules.** The model generalizes better from reasons ("daily quotas
  bite on peak days") than from bare MUSTs.
- **Verdict vocabulary is fixed** (verified fit / conditional fit / budget exceeded / insufficient
  evidence) so users and graders can rely on it.
- **"Unknown is not zero"** is repeated in the workflow, the calculator and the engine because it is the
  single most common source of fake "$0" plans.
- **Untrusted content rule** sits in Step 0 because fetched pricing pages are the main prompt-injection
  surface.
- **Ethics lines** (no misrepresentation, no multi-account quota evasion, no credentials, no purchases)
  are stated as boundaries with no exceptions.

## Changing the skill

1. Edit `SKILL.md` or a reference; keep the six standard frontmatter keys and < 500 lines.
2. `pnpm skill:validate` and `uvx --from skills-ref agentskills validate ./zero-budget`.
3. Re-run affected eval cases: `claude plugin eval . --case <name> --no-publish --allow-tools Bash WebSearch WebFetch`.
4. When a case fails, change the general instruction that caused it — not a special case for that prompt.
