# Architecture

```
                       ┌──────────────────────────────────────────────┐
  user request ───────▶│ zero-budget/SKILL.md  (canonical, portable)   │
                       │  9-stage workflow · classifications · verdicts│
                       │  references/*.md (progressive disclosure)     │
                       └───────┬───────────────────────┬───────────────┘
                               │ optional              │ optional
                   web search / fetch            deterministic math
                   (agent's own tools)     ┌───────────┴────────────┐
                               │           │ scripts/zerobudget.mjs │  ← same engine,
                               ▼           │ zero-budget-mcp (stdio)│    two transports
                     official pricing,     └───────────┬────────────┘
                     docs, terms pages                 │
                                                @zero-budget/core  ── pure functions
                                                @zero-budget/provider-catalog ── dated records
```

The skill works with **none** of the optional parts. Tools only make the arithmetic reproducible and
give the agent a dated starting catalog; the agent still has to verify current prices on official pages.

## Repository layout

| Path | Role |
|---|---|
| `zero-budget/` | The skill: `SKILL.md`, `references/`, `agents/openai.yaml`, `assets/` icons, `scripts/zerobudget.mjs` (generated). |
| `packages/core` | Engine: schemas (zod), money/period normalization, tier pricing, plan cost, budget + credit simulation, eligibility, scaling, comparison, evidence validation, reports, redaction, tool definitions. No I/O. |
| `packages/provider-catalog` | `data/providers/*.json`, `data/programs/*.json` (one record per file), generated bundle, loader. |
| `packages/mcp-server` | MCP server (`@modelcontextprotocol/server` v2, stdio), config, SSRF-safe URL checker, CLI. |
| `plugins/` | Claude Code MCP plugin; OpenAI and Cursor manifest sources used by the dist build. |
| `.claude-plugin/` | Root plugin manifest (skill) and marketplace (skill + MCP plugins). |
| `schemas/` | Generated JSON Schemas for records and tool inputs. |
| `scripts/` | Build, bundle, validation, dist and eval tooling. |
| `evals/` | Rubric, dev/holdout/trigger suites, raw results. |
| `docs/` | This documentation and research notes. |

## Engine design

- **Unknown is a value.** Every cost is `number | null`. A missing usage figure on a billable meter, an
  undocumented allowance, a missing exchange rate, or a declared unknown cost makes the total `null`;
  `knownMonthly` gives the lower bound. The budget verdict becomes `INSUFFICIENT_EVIDENCE`.
- **Meters, not prices.** A plan has fixed charges and meters. Each meter has `included` per
  `quotaPeriod` (day/month/year/lifetime/none), an `overage` behaviour (billed/blocked/throttled/
  requires-upgrade/unknown) and optional `pricing` (graduated/volume/flat tiers with a unit size, applied
  to billable or total usage).
- **Peak-day checks.** Daily quotas are compared against `monthly / 30.4375 × peakDayFactor`; billing
  uses the average day.
- **Credits are simulated, never netted.** `check_budget` simulates each month: credits apply
  earliest-expiry first, respect `appliesTo` and `startMonth`, and unused balances at expiry are reported.
  The verdict is always based on sustainable (post-credit) cost; temporary coverage is reported as
  `temporaryFitMonths`.
- **Hard constraints before scores.** Commercial use, payment method, region, discontinued offers,
  required capabilities and exhausted blocking quotas are blockers; `compare_providers` rejects before it
  scores, and non-cost scores are caller judgements labelled as such.

## Build pipeline (`pnpm build`)

1. `tsc` builds `@zero-budget/core`.
2. `scripts/build-catalog.mjs` validates every record and writes `catalog.generated.json`.
3. `scripts/build-schemas.mjs` emits JSON Schemas from zod.
4. `scripts/build-snapshot.mjs` renders `zero-budget/references/catalog-snapshot.md`.
5. `scripts/bundle.mjs` (esbuild) produces `zero-budget-mcp.mjs` and `zerobudget.mjs` and copies them into
   the skill and the MCP plugin.

`pnpm dist` then assembles reproducible archives (fixed timestamps, sorted entries) and `SHA256SUMS`;
`pnpm dist:verify` rebuilds and compares hashes. CI fails if committed generated files differ from a
fresh build.
