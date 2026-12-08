# Report template

Copy the structure; drop sections that genuinely don't apply; keep numbers traceable. The
example values below are illustrative placeholders, not real prices.

```markdown
# <Project> — ZeroBudget plan

## Executive summary
**Conditional budget fit.** Static frontend + serverless API + managed Postgres, all on recurring
free tiers: $0.00/month sustainable, ~$12 one-time + $1.00/month if you add a custom domain.
Biggest limitation: the database pauses after N days without traffic.
Research mode: live web verification on <date> (or: preliminary — pricing UNVERIFIED).

## Requirements and assumptions
- 500 MAU, ~30k API requests/day peak, 300 MB data, commercial, no card available, region: <country>.
- Assumption: images stored at ≤ 200 KB each (affects storage quota).

## Recommended stack
| Component | Provider & plan | Classification | Included usage | Est. monthly | Payment method | Verification | Official source |
|---|---|---|---|---|---|---|---|
| Frontend | <Provider> <Plan> | RECURRING_FREE | <quota/period> | $0.00 | not required | verified <date> | <url> |
| Database | <Provider> <Plan> | RECURRING_FREE | <quota/period> | $0.00 | not required | verified <date> | <url> |
| Domain (optional) | <Registrar> | PAID | — | ~$1.00 | required | UNVERIFIED | <url> |

## Cost breakdown
| | One-time | Monthly | First year |
|---|---|---|---|
| Sustainable (recurring free + paid) | $0 | $0 | $0 |
| Trial-period components | — | — | — |
| Credit-adjusted | — | — | — |
| After credits/trials end | — | $0 | — |
| Unknown / unverified | domain price | — | — |

## Capacity and scaling
- First limit hit: <quota> at ~<N>× today's workload (~<users>). After that: <blocked | billed at $X per unit>.
- At 10× workload: ~$<X>/month (<which components start billing>).

## Hidden costs and limitations
- <inactivity pause / commercial-use terms / data used for training / single region / branding>

## Implementation roadmap
1. Create accounts without adding a card where the plan allows it.
2. Set budget alerts / spend caps before deploying.
3. …

## Alternatives
- Database: <option B> (trade-off) · Hosting: <option B> (trade-off)

## Sources
- <Provider> pricing — <url> (checked <YYYY-MM-DD>)
```

Quick answers skip the template: classification, the limit that matters, what happens past it,
source + date.
