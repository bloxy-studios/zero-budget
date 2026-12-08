---
tags: [dev, egress, migration]
max_turns: 40
timeout_seconds: 900
runs: 1
allowed_tools: [Read, Glob, Grep, Skill, Bash, Write, WebSearch, WebFetch]
---

We host ~400 GB of course videos and users download about 2 TB a month. It's on AWS S3 and the bill is ~$190/month, mostly data transfer. How do we cut this?
