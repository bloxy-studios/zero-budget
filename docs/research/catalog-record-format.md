# Catalog record format (v1) — authoring guide

This is the contract for `packages/provider-catalog/data/**.json`. The machine-readable
JSON Schema is generated from `packages/core/src/schema.ts` into `schemas/`.

Rules that matter more than the shape:

1. **Only record what an official source states.** Official = the provider's own pricing
   page, docs, terms, or program page. Blogs/aggregators may be used to *discover* but never
   as the source of a number.
2. **Unknown is `null`**, never a guess. Put the reason in `notes`.
3. `retrievedAt` / `lastVerified` must be the date you actually read the page (YYYY-MM-DD).
4. Never write "permanently free" or "forever". Classification describes the documented state.
5. If a page could not be fetched, set `verification.status` to `"unverified"` and say why.

## Provider / plan record (`data/providers/<id>.json`)

```jsonc
{
  "$schema": "../../../../schemas/provider.schema.json",
  "schemaVersion": "1.0.0",
  "kind": "plan",
  "id": "cloudflare-workers-free",          // kebab-case, unique, <provider>-<product>-<plan>
  "provider": "Cloudflare",
  "product": "Workers",
  "plan": "Free",
  "category": "serverless-compute",         // see enum below
  "website": "https://workers.cloudflare.com/",
  "pricingClassification": "RECURRING_FREE",// RECURRING_FREE | FREE_TRIAL | CREDIT_BASED | OPEN_SOURCE_SELF_HOSTED | CONDITIONAL_FREE | PAID | UNVERIFIED | DISCONTINUED
  "currency": "USD",                        // ISO 4217 or null
  "fixedCharges": [                         // recurring base fees for THIS plan (empty array if none)
    { "amount": 0, "interval": "month", "description": "Plan fee" }
  ],
  "meters": [
    {
      "id": "requests",                     // kebab-case, unique within record
      "description": "Worker requests",
      "unit": "request",                    // request | GB | GB-month | GB-transferred | token | input-token | output-token | hour | vCPU-hour | GB-hour | build-minute | email | MAU | row-read | row-written | neuron | image | second | character | other
      "included": 100000,                   // free allowance per quotaPeriod; null = unknown; 0 = none
      "quotaPeriod": "day",                 // day | month | year | lifetime | none
      "overage": "blocked",                 // billed | blocked | throttled | requires-upgrade | unknown
      "pricing": null,                      // null if no paid overage on this plan; else:
      // "pricing": { "model": "graduated", "unitSize": 1000000, "tiers": [ { "upTo": null, "price": 0.30 } ] }
      //   model: graduated | volume | flat ; unitSize: price applies per this many units ;
      //   tiers sorted ascending, upTo in units (null = infinity), price in record currency per unitSize
      "notes": "Resets daily at 00:00 UTC"
    }
  ],
  "paymentMethodRequired": false,           // true | false | null(unknown)
  "overagesPossible": false,                // can you be charged automatically beyond free usage? true|false|null
  "commercialUse": "allowed",               // allowed | prohibited | restricted | unknown
  "regions": { "availability": "global", "included": [], "excluded": [], "notes": null },
                                            // availability: global | restricted | unknown ; ISO 3166-1 alpha-2 codes
  "license": null,                          // for OSS: { "spdx": "AGPL-3.0-only", "notes": "..." }
  "expiration": { "type": "none-stated", "durationDays": null, "date": null, "notes": null },
                                            // type: none-stated | fixed-duration | fixed-date | inactivity | unknown
  "capabilities": ["javascript", "wasm", "cron-triggers"],
  "limitations": ["10 ms CPU time per invocation on Free"],
  "sources": [
    { "url": "https://developers.cloudflare.com/workers/platform/pricing/", "title": "Workers pricing", "type": "pricing", "retrievedAt": "2026-12-08" }
                                            // type: pricing | docs | terms | eligibility | announcement
  ],
  "verification": {
    "status": "verified",                   // verified | partially-verified | unverified
    "lastVerified": "2026-12-08",
    "method": "Manual review of official pricing page",
    "notes": null
  },
  "fixture": false
}
```

## Program record (`data/programs/<id>.json`) — startup credits, student packs, grants

```jsonc
{
  "$schema": "../../../../schemas/program.schema.json",
  "schemaVersion": "1.0.0",
  "kind": "program",
  "id": "aws-activate-founders",
  "provider": "Amazon Web Services",
  "program": "AWS Activate Founders",
  "category": "startup-credits",            // startup-credits | student-program | open-source-program | nonprofit-program | developer-program
  "website": "https://aws.amazon.com/startups/credits",
  "pricingClassification": "CREDIT_BASED",
  "benefit": {
    "creditAmount": 1000, "currency": "USD", // null if unknown/variable
    "validityDays": 365,                      // null if unknown
    "description": "Promotional credits applicable to eligible AWS services"
  },
  "acceptingApplications": true,            // true | false | null(unknown)
  "applicationUrl": "https://...",
  "deadline": null,                         // YYYY-MM-DD or null
  "eligibility": [
    // Machine-checkable when possible. field enum:
    //  countryOfResidence | incorporationCountry | isIncorporated | companyAgeMonths |
    //  totalFundingUsd | annualRevenueUsd | hasInstitutionalFunding | inAccelerator |
    //  isStudent | studentAgeYears | hasBusinessEmail | hasWebsite | priorCreditsReceived |
    //  hasPaymentMethod | isOpenSourceProject | isNonprofit | custom
    // operator: eq | neq | in | notIn | lt | lte | gt | gte
    { "field": "priorCreditsReceived", "operator": "eq", "value": false,
      "description": "Must not have previously received Activate credits", "source": "https://..." },
    { "field": "custom", "operator": "eq", "value": null,
      "description": "Free-text condition that cannot be machine-checked", "source": "https://..." }
  ],
  "paymentMethodRequired": true,
  "limitations": ["Credits expire; usage beyond credits is billed"],
  "sources": [ { "url": "...", "title": "...", "type": "eligibility", "retrievedAt": "2026-12-08" } ],
  "verification": { "status": "verified", "lastVerified": "2026-12-08", "method": "...", "notes": null },
  "fixture": false
}
```

## Category enum (plans)

static-hosting, serverless-compute, container-hosting, vm-compute, database-postgres,
database-mysql, database-sqlite, database-nosql, vector-database, cache-kv, object-storage,
authentication, email, ai-inference, speech, image-generation, search-scraping,
browser-automation, realtime, observability, analytics, ci-cd, dns-domains, queue, other
