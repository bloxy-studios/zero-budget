# Deterministic calculator (script or MCP)

The same engine is available two ways. Both are optional; the skill works without them.

- **Script** (needs Node.js ≥ 20, no install, no network):
  `node <skill-dir>/scripts/zerobudget.mjs <command> --input input.json` or pipe JSON on stdin.
  `--help` lists commands, `<command> --schema` prints the exact input JSON Schema,
  `report --markdown` prints only the Markdown report.
- **MCP server** `zero-budget-mcp`: tools with the same names and inputs (snake_case).

The bundled catalog is a snapshot with verification dates. Pass inline `plan` objects for anything
you verified yourself today; they take the same shape as catalog meters.

| Command (script) | MCP tool | Use it to |
|---|---|---|
| `search` | `search_providers` | Find catalog leads by category, classification, region, commercial use, no-card, capability. |
| `details` | `get_provider_details` | Read one record: meters, terms, eligibility, sources, freshness. |
| `cost` | `calculate_cost` | Price one plan for a monthly usage profile. |
| `compare` | `compare_providers` | Hard constraints first, then weighted scoring. |
| `budget` | `check_budget` | Whole architecture vs budget, credits simulated, verdict + issues. |
| `eligibility` | `check_eligibility` | Programs vs a self-reported profile. |
| `scaling` | `estimate_scaling` | Cost at 0.5×–100× workload and quota exhaustion points. |
| `evidence` | `validate_evidence` | Check sources are official-looking, dated, fresh and complete. |
| `report` | `generate_cost_report` | Standard report (JSON + Markdown). |

## Key input rules

- Usage is **per month**, keyed by meter id (see `details` for a plan's meter ids). `null` = unknown.
- Daily quotas: set `peakDayFactor` (e.g. 3) to test the busiest day; billing uses the average day.
- Unknown is never zero: results return `null` totals plus an `unknowns` list.
- Currency conversion only with `exchangeRates` you supply, e.g. `{"EUR": 1.08}` = 1 EUR → 1.08 target.
- Extra costs that aren't meters go in `recurringCosts` (month/year), `oneTimeCosts`, or `unknownCosts`
  (a domain, electricity, hardware amortization, an unpriced component).
- Mark components `"essential": false` when they are nice-to-have; the verdict is based on essentials.

## Example: strict $0, commercial, no card

```json
{
  "currency": "USD",
  "budget": { "monthly": 0, "oneTime": 0 },
  "constraints": { "commercial": true, "hasPaymentMethod": false },
  "lineItems": [
    { "id": "frontend", "planId": "cloudflare-pages-free", "usage": { "builds": 60, "functions-requests": 0 } },
    { "id": "api", "planId": "cloudflare-workers-free", "usage": { "requests": 1500000 }, "peakDayFactor": 3 },
    { "id": "db", "planId": "neon-postgres-free", "usage": { "compute": 40, "storage": 0.3, "egress": 2 } },
    { "id": "domain", "essential": false,
      "recurringCosts": [{ "amount": 10.46, "currency": "USD", "description": "domain renewal (placeholder)", "interval": "year" }] }
  ]
}
```

Result (abridged): verdict `BUDGET_EXCEEDED` — 1.5M requests/month is ~49k/day on average, but a 3×
peak day is ~148k against a 100,000/day cap that blocks rather than bills. Conditions list unknown
commercial-use terms and payment-method requirements. The optional domain adds ≈ $0.87/month.

## Example: inline plan you verified yourself

```json
{
  "plan": {
    "id": "example-object-store",
    "currency": "USD",
    "meters": [
      { "id": "storage", "unit": "GB-month", "included": 10, "quotaPeriod": "month", "overage": "billed",
        "pricing": { "model": "graduated", "unitSize": 1, "tiers": [ { "upTo": 100, "price": 0.02 }, { "upTo": null, "price": 0.01 } ] } }
    ],
    "verificationStatus": "verified",
    "lastVerified": "2026-12-08"
  },
  "usage": { "storage": 210 }
}
```

`cost` returns `totalMonthly: 3` (200 billable GB: 100 × 0.02 + 100 × 0.01) with a per-tier breakdown.

## Eligibility profile fields

`countryOfResidence`, `incorporationCountry` (ISO alpha-2), `isIncorporated`, `companyAgeMonths`,
`totalFundingUsd`, `annualRevenueUsd`, `hasInstitutionalFunding`, `inAccelerator`, `isStudent`,
`studentAgeYears`, `hasBusinessEmail`, `hasWebsite`, `priorCreditsReceived`, `hasPaymentMethod`,
`isOpenSourceProject`, `isNonprofit`. Omit what the user hasn't said — omitted means unknown.
