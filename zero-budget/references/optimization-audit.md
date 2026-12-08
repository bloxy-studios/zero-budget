# Auditing an existing stack or bill

Read this when the user shares a bill, an invoice export, a list of subscriptions, infrastructure
config, or a repository and wants to spend less.

## 1. Build the inventory

For each line: service, plan, monthly cost, what uses it, utilization (CPU/memory/storage/requests
vs provisioned), environment (prod/staging/dev), owner. In a repository, look at IaC files,
`docker-compose`, CI workflows, `package.json`/lockfiles for SDKs, environment variable *names*
(never print values), and deployment configs. Never ask for or echo credentials.

## 2. Find waste (highest savings first)

| Pattern | Typical signal |
|---|---|
| Idle or forgotten resources | Staging DBs, preview environments, old snapshots, unattached volumes, static IPs, load balancers with no targets. |
| Overprovisioning | Instances at < 20% CPU / memory, DB tiers sized for peak that never comes. |
| Always-on for bursty load | Workers/servers idle most of the day → scheduled jobs or scale-to-zero. |
| Duplicate subscriptions | Two monitoring/error/analytics/email tools doing the same job. |
| Egress | Cross-region or cross-provider traffic, serving media from the app instead of a CDN. |
| Storage class | Hot storage for rarely-read data; unbounded log retention. |
| AI inference | Frontier model for easy tasks, no caching, long prompts, no output caps (see `ai-inference.md`). |
| Seats | Paid seats for inactive users. |
| Free tier now available | Workload small enough for a recurring free tier — verify limits first. |

## 3. For every proposed change, state

- **Estimated saving** (monthly and annual), with the calculation.
- **Migration effort** (hours/days) and skills needed.
- **Risk** — data loss, downtime, performance, missing features, compliance.
- **Functional differences** — what the replacement cannot do.
- **Rollback plan** — how to return if it goes wrong (keep the old resource until verified).
- **Lock-in/exit cost** — egress to move data, proprietary APIs.

Do not recommend a migration only because the target is cheaper. A $5/month saving that costs two
days of engineering and adds an outage risk is usually not worth it — say so. Order the plan by
(saving × confidence) ÷ effort and start with reversible changes (rightsizing, deleting idle
resources, retention policies) before re-platforming.

## 4. Output

Use the standard report sections, replacing "Recommended stack" with a **current vs proposed** table
(component | current plan & cost | proposed | saving | effort | risk | rollback) and an ordered
migration plan.
