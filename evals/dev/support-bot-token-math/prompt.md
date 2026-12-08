---
tags: [dev, ai, scale]
max_turns: 40
timeout_seconds: 900
runs: 1
allowed_tools: [Read, Glob, Grep, Skill, Bash, Write, WebSearch, WebFetch]
---

Our SaaS support bot will handle about 200,000 conversations a month. Each conversation averages 3 model calls with ~2,500 input tokens and ~400 output tokens per call. What's the cheapest sensible way to run this and roughly what will it cost?
