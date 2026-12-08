# Provider catalog

`packages/provider-catalog/data/` holds one JSON file per record:

- `providers/<id>.json` — a plan or free tier (`kind: "plan"`) — 35 records at v1.0.0.
- `programs/<id>.json` — a startup/student/open-source/developer program (`kind: "program"`) — 13 records.

All were verified against official pages on **2026-12-08**. Several are `partially-verified` where an
official page was silent or contradictory; those gaps are explained in each record's `notes`. A generated,
human-readable view ships inside the skill: [`zero-budget/references/catalog-snapshot.md`](../zero-budget/references/catalog-snapshot.md).

The catalog is a **starting point**, not live truth. The skill and tools always tell agents to re-verify
material prices on the official page.

## Plan record (annotated)

```jsonc
{
  "$schema": "../../../../schemas/provider.schema.json",  // editor validation
  "schemaVersion": "1.0.0",
  "kind": "plan",
  "id": "cloudflare-workers-free",          // = file name; lowercase kebab-case
  "provider": "Cloudflare", "product": "Workers", "plan": "Free",
  "category": "serverless-compute",         // see schemas/provider.schema.json for the enum
  "website": "https://workers.cloudflare.com/",
  "pricingClassification": "RECURRING_FREE",
  "currency": "USD",                        // null if no price applies
  "fixedCharges": [],                       // { amount, interval: month|year|one-time }
  "meters": [{
    "id": "requests", "unit": "request",
    "included": 100000, "quotaPeriod": "day",   // null = not documented; 0 = none
    "overage": "blocked",                       // billed | blocked | throttled | requires-upgrade | unknown
    "pricing": null,                            // or { model, unitSize, appliesTo, tiers: [{ upTo, price }] }
    "notes": "Resets at 00:00 UTC"
  }],
  "paymentMethodRequired": false,           // true | false | null
  "overagesPossible": false,
  "commercialUse": "allowed",               // allowed | prohibited | restricted | unknown
  "regions": { "availability": "global", "included": [], "excluded": [], "notes": null },
  "license": null,                          // OSS: { "spdx": "MIT", "notes": "…" }
  "expiration": { "type": "none-stated", "durationDays": null, "date": null, "notes": null },
  "capabilities": ["javascript", "wasm", "cron-triggers"],
  "limitations": ["10 ms CPU time per invocation"],
  "sources": [{ "url": "https://developers.cloudflare.com/workers/platform/pricing/", "title": "Workers pricing", "type": "pricing", "retrievedAt": "2026-12-08" }],
  "verification": { "status": "verified", "lastVerified": "2026-12-08", "method": "Manual review of official pricing page", "notes": null },
  "fixture": false
}
```

## Program record (eligibility)

Eligibility conditions are machine-checkable where possible:

```jsonc
{ "field": "companyAgeMonths", "operator": "lte", "value": 120,
  "description": "Founded within the last 10 years", "source": "https://…" }
```

Fields: `countryOfResidence`, `incorporationCountry`, `isIncorporated`, `companyAgeMonths`,
`totalFundingUsd`, `annualRevenueUsd`, `hasInstitutionalFunding`, `inAccelerator`, `isStudent`,
`studentAgeYears`, `hasBusinessEmail`, `hasWebsite`, `priorCreditsReceived`, `hasPaymentMethod`,
`isOpenSourceProject`, `isNonprofit`, or `custom` (free text → always "manual review").
Operators: `eq`, `neq`, `in`, `notIn`, `lt`, `lte`, `gt`, `gte`. Never loosen a requirement when encoding
it; use `custom` when no field fits exactly.

## Validation

`pnpm catalog:validate` checks every file against the schema plus project rules: file name equals id,
kind matches folder, no fixtures, sources are https, dated, not from non-authoritative sites. Unit tests
add integrity rules (trials never `RECURRING_FREE`, billed meters imply `overagesPossible`, no "forever
free" wording outside quoted notes, generated bundle in sync).

## Freshness

The weekly **Stale pricing evidence report** workflow lists records older than 90 days or not fully
verified. It never edits data: a person re-reads the source and opens a PR (see
[CONTRIBUTING.md](../CONTRIBUTING.md)).

## Adding your own records

MCP users can load private records without forking: set `ZEROBUDGET_CATALOG_DIR` (see
[mcp-server.md](mcp-server.md)), or pass `records` / inline `plan` objects in tool calls.
