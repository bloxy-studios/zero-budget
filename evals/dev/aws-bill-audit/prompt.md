---
tags: [dev, audit, migration]
max_turns: 40
timeout_seconds: 900
runs: 1
allowed_tools: [Read, Glob, Grep, Skill, Bash, Write, WebSearch, WebFetch]
---

Our monthly cloud bill is $612. Breakdown: RDS PostgreSQL db.m5.xlarge $280 (CPU averages 6%), 3× EC2 t3.large for staging running 24/7 $180, Datadog $95, New Relic $49 (we added it for one experiment last year), NAT Gateway $38 (staging VPC only). 2-person team, ~3k MAU. How do we cut this without breaking things?
