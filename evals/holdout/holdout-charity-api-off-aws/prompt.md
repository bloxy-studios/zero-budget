---
tags: [holdout, holdout, migration]
max_turns: 40
timeout_seconds: 900
runs: 2
allowed_tools: [Read, Glob, Grep, Skill, Bash, Write, WebSearch, WebFetch]
---

I'm helping hand over a mobile app to a charity, and its backend API needs to run as cheaply as possible. It's Node.js with Postgres and currently runs on AWS, which is far too expensive for them. It won't need to scale hugely, but it does need some room to grow. I don't mind putting in more effort up front. What matters is low ongoing running cost and low maintenance, because there won't be much further development on the codebase. I was thinking of moving to Vercel, but I can't work out what it would cost for the same performance. What's the cheapest sensible setup, and how does Vercel compare?
