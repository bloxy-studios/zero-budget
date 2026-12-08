---
tags: [trigger, trigger-neg]
max_turns: 4
timeout_seconds: 240
runs: 3
allowed_tools: [Read, Glob, Grep, Skill]
---

Write a Python script that reads our exported AWS Cost and Usage Report CSV and plots daily spend per service with matplotlib.
