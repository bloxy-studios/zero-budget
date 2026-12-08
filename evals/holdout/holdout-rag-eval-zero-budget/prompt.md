---
tags: [holdout, holdout, ai]
max_turns: 40
timeout_seconds: 900
runs: 2
allowed_tools: [Read, Glob, Grep, Skill, Bash, Write, WebSearch, WebFetch]
---

I built a RAG system and want to evaluate how well it performs using the DeepEval framework, but I can't afford an OpenAI API key. I've tried free-tier APIs (Groq, Cerebras) and a local model. Locally, Llama 3.1 8B keeps producing invalid JSON, so 15–19 of my 25 test questions fail. With the Cerebras free tier I hit the rate limit almost immediately, because DeepEval makes 3–4 model calls per question. How can I run this evaluation with zero budget? Which free API or local setup actually works as the judge model?
