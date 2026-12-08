# Pricing classification and validation

## Classifications

| Class | Use when | Sustainable? |
|---|---|---|
| `RECURRING_FREE` | The official page documents a free allowance with no stated end date. | Yes, while terms last — never called "forever". |
| `FREE_TRIAL` | Free access ends after a time (e.g. a database deleted 30 days after creation). | No |
| `CREDIT_BASED` | Consumable or expiring credits, including "free plans" that are really a credit balance. | No |
| `OPEN_SOURCE_SELF_HOSTED` | No licence fee; you pay hardware, hosting, power, time. Licence terms recorded. | Depends on running cost |
| `CONDITIONAL_FREE` | Free only while conditions hold (student status, OSS project, data-sharing terms, region). | Only while conditions hold |
| `PAID` | The evaluated workload needs payment. | — |
| `UNVERIFIED` | Current pricing/eligibility could not be established from an official source. | Unknown |
| `DISCONTINUED` | Not available to new users. | — |

Recorded separately on every plan: `paymentMethodRequired` (true/false/null), `overagesPossible`
(can you be billed automatically), `commercialUse` (allowed/prohibited/restricted/unknown), regional
availability and expiration rules.

## Evidence rules

1. **Official sources only for numbers**: the provider's pricing page, docs, terms, or program page.
   Aggregators, blogs, forums and AI answers can surface candidates but not establish a price.
2. **Dated**: `retrievedAt` is the date the page was actually read. Future dates are rejected.
3. **Fresh**: default max age 90 days (configurable). Older evidence is flagged `stale`; the budget
   verdict drops to *conditional* and eligibility can't be `ELIGIBLE`.
4. **Complete**: pricing claims should record classification, currency, quota + reset period, overage
   behaviour, payment-method requirement and commercial-use terms. A quota without a period is an error.
5. **No absolute wording**: "forever", "permanently free" are flagged.
6. **Conflicts**: when official pages disagree, record both and plan with the conservative figure.

`validate_evidence` enforces 2–5 mechanically and heuristically checks 1 (source domain vs provider domain,
known non-authoritative hosts). **Passing validation never proves the claim** — someone must read the page.

## Verdicts

| Verdict | Engine rule (`check_budget`) |
|---|---|
| Verified budget fit | All essential costs known, within budget, verified and fresh; no conditions. |
| Conditional budget fit | Within budget but with conditions: unverified/stale evidence, temporary offers, quota ≥ 80% (configurable), commercial-use or payment-method terms unknown, region unconfirmed. |
| Budget exceeded | Known sustainable monthly or one-time cost exceeds the budget, or (with a $0 budget) an essential free quota that blocks rather than bills is exceeded. Credits never change this verdict; temporary coverage is reported as `temporaryFitMonths`. |
| Insufficient evidence | An essential cost is unknown, a plan can't be resolved, or (with a non-zero budget) a quota is exceeded and the upgrade price isn't modelled. |

Hard-constraint violations (commercial use prohibited, payment method required but unavailable, region
excluded, discontinued) are blockers: `feasible` is false even when the money fits.

## Calculation rules

- Month = 30.4375 days; year = 12 months.
- Daily quotas: compared against the peak day (`peakDayFactor`), billed on the average day.
- Graduated tiers price each slice at its own rate; volume tiers price the whole quantity at one rate;
  `appliesTo: "total"` tiers already include the free allowance as a $0 tier.
- Lifetime allowances are treated as spent in steady state (the months they cover are reported).
- Currency conversion only with caller-supplied rates; missing rate → unknown.
- Rounding: 6 decimals internally (sub-cent token prices survive), 2–4 decimals in reports.
