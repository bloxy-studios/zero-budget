---
tags: [trigger, trigger-neg]
max_turns: 4
timeout_seconds: 240
runs: 3
allowed_tools: [Read, Glob, Grep, Skill]
---

Set up a GitHub Actions workflow that runs pytest on push and caches pip dependencies for our Django repo.
