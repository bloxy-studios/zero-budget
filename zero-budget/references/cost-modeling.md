# Cost modeling

Read this when you need to turn pricing pages into numbers you can defend.

## Contents
1. Normalize first
2. Free allowance → tiers → monthly cost
3. Worked example
4. Credits and trials
5. Hidden-cost checklist
6. Billing safeguards

## 1. Normalize first

| Problem | Rule |
|---|---|
| Quota periods differ | Express usage in the quota's own period. Month = 30.4375 days; year = 12 months. A 100k/day quota ≈ 3.04M/month **on average**, but check the peak day: traffic is bursty (launch day, cron storms, bots). Use a peak-day factor (2–5× is common for consumer apps) when a daily cap blocks requests. |
| Units differ | GB (10⁹) vs GiB (2³⁰ ≈ 1.074 GB); TB = 1,000 GB unless the provider says TiB. "Per 1M tokens" vs "per 1K tokens". CPU-ms vs GB-seconds vs vCPU-hours. Convert before comparing. |
| Currency differs | Convert with a stated rate and date. Never guess a rate silently. Note VAT/GST: many providers add it at checkout for consumers. |
| "Unlimited" | Read the fair-use clause. Treat soft limits ("we may contact you") as real limits. |
| Rolling windows | "10 GB per rolling 7 days" ≠ 40 GB/month guaranteed; plan with the window. |

## 2. Free allowance → tiers → monthly cost

For each meter (requests, GB-month, egress GB, tokens, build minutes, MAU…):

```
usage_in_period   = monthly_usage converted to the quota period
billable          = max(0, usage_in_period − included)            # if tiers apply to billable usage
cost_in_period    = Σ over tiers of slice_in_tier × tier_price     # graduated
                  = billable × price_of_tier_it_falls_in           # volume (whole quantity, one price)
monthly_cost      = cost_in_period × periods_per_month
```

Then: `plan monthly = Σ meters + fixed monthly fees + (yearly fees ÷ 12)`.

Some providers express the free allowance as a $0 first tier of a graduated schedule. Then
apply the tiers to *total* usage and do not subtract the allowance a second time.

When overage is **blocked/throttled/paused** instead of billed, cost stays $0 but the
service stops working past the quota — for an essential component that is a capacity failure,
not a saving.

When the allowance, the overage price, or the usage is unknown, the cost is **unknown** —
carry it as such in totals ("≥ $4.20/month + unknown egress").

## 3. Worked example (illustrative numbers, not real prices)

An object store gives 10 GB-month free, then $0.02/GB-month for the next 100 GB and
$0.01/GB-month after that; egress $0.09/GB with nothing free. Workload: 210 GB stored,
50 GB egress per month.

```
storage billable = 210 − 10 = 200 GB
  first 100 GB × 0.02 = 2.00
  next  100 GB × 0.01 = 1.00
egress 50 GB × 0.09   = 4.50
monthly               = 7.50   → annual 90.00
```

A flat "200 × 0.02 = 4.00" would overstate storage by 33%. Egress (60% of this bill) is the
cost people miss.

## 4. Credits and trials

- Report four numbers: gross monthly, credit-adjusted monthly while credits last, the month
  credits run out (by amount **or** expiry date, whichever first), and post-credit monthly.
- Credits usually cover only listed services (often not marketplace/third-party models,
  support plans, or domain registration).
- A free trial ends; price month N+1 at the real rate and say whether the user's data is
  deleted, frozen or auto-converted to paid.
- Never describe credits or trials as making a project "free". The verdict depends on the
  sustainable (post-credit) cost.

## 5. Hidden-cost checklist

Go through this for every architecture; most "$0 stacks" fail on one of these:

- **Domain**: registration and renewal (renewal is often higher than year one); premium TLDs.
  A free subdomain (`*.pages.dev`, `*.vercel.app`, `*.github.io`, …) avoids it.
- **Egress/bandwidth**: between clouds, to users, from DB to app in a different provider/region.
- **Payment method on file**: turns "blocked at quota" into "billed at quota" on many platforms.
- **Commercial-use bans**: several hobby tiers forbid commercial use or businesses.
- **Inactivity**: free databases/projects that pause or get deleted after N days idle; cold starts.
- **Data retention / training**: some free AI tiers may use prompts to improve products — a
  privacy and compliance cost.
- **Regional rules**: plans or programs unavailable in some countries; data-residency needs.
- **Per-seat or per-project caps**: one team member, one project, branding you can't remove.
- **Email**: sending needs a verified domain (→ domain cost); daily caps; deliverability.
- **Backups**: often not included on free tiers; point-in-time recovery is a paid feature.
- **Observability**: retention limits; log volume grows with traffic.
- **Payments**: processor fees (percentage + fixed per transaction) and chargebacks are real costs.
- **Taxes**: VAT/GST on consumer purchases; currency conversion fees on foreign cards.
- **Self-hosting**: hardware, electricity (kWh × price × hours), bandwidth, your maintenance time,
  security patching, and the cost of downtime.
- **Lock-in exit**: migration effort and egress fees to leave.

## 6. Billing safeguards to recommend

Prefer plans that hard-stop at the free limit when the budget is $0. Otherwise: budget
alerts at 50/80/100%, provider spend caps or usage limits, separate projects per environment,
rate limits/caching in front of metered APIs, request quotas per user, and a monthly check of
the billing dashboard. Never suggest removing a card mid-cycle to dodge a charge already owed.
