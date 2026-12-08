---
tags: [holdout, holdout, quota, migration]
max_turns: 40
timeout_seconds: 900
runs: 2
allowed_tools: [Read, Glob, Grep, Skill, Bash, Write, WebSearch, WebFetch]
---

I'm a solo builder and have been running an adaptive SQL-tutoring web app on Supabase's free tier since January. Traffic is tiny, maybe 10–20 real sessions a day. But every page load touches 5–6 tables, and state sync makes egress add up. I went about 15% over the 5 GB/month free egress cap. Instead of a warning, the project hard-failed: every API call returned 402, and login and signup broke, 20 minutes before a paid student demo. I paid $25 for Pro, which includes 250 GB of egress, 50× what I need. Is there a middle-tier option or workaround, such as self-hosted PostgREST or another provider with a better pricing ladder? I like the developer experience and would rather not switch.
