# Held-out eval set: real-world user questions

Collected 2026-12-08. These are five public posts, each opened and read before inclusion. Every question is a paraphrase. Usernames, product names and personal details are removed, and nothing has been added that the post does not say. The checks follow from the constraints in each question. They are not taken from any answer in the threads.

Keep these out of skill development and tuning. They are for final evaluation only.

| # | Theme | Source | Date |
|---|-------|--------|------|
| 1 | Existing cloud bill and migration (non-profit) | Hacker News, Ask HN | 2025-04-24 |
| 2 | Startup credits, commercial product, bootstrapped | Hacker News, Ask HN | 2025-12-12 |
| 3 | LLM API cost, zero budget | Stack Overflow | 2026-05-12 |
| 4 | Regional constraint, no credit card | Microsoft Q&A | 2026-11-14 |
| 5 | Free database tier cliff | Hacker News, Ask HN | 2026-04-21 |

Coverage: existing bill or migration (#1, #5), AI/LLM cost (#3), regional or no-card constraint (#4), startup credits or commercial product (#2, #5).

---

## 1. Charity's Node/Postgres API is too expensive on AWS

- **Source:** https://news.ycombinator.com/item?id=43781115
- **Posted:** 2025-04-24

**Question (paraphrased):**

> I'm helping hand over a mobile app to a charity, and its backend API needs to run as cheaply as possible. It's Node.js with Postgres and currently runs on AWS, which is far too expensive for them. It won't need to scale hugely, but it does need some room to grow. I don't mind putting in more effort up front. What matters is low ongoing running cost and low maintenance, because there won't be much further development on the codebase. I was thinking of moving to Vercel, but I can't work out what it would cost for the same performance. What's the cheapest sensible setup, and how does Vercel compare?

**A good answer must:**

- Give an estimated monthly running cost for the recommended setup. Because the post gives no traffic numbers, it must state its traffic assumptions or ask for them.
- Cover where Postgres lives, including backups. Compute alone is not enough, since the stack has a database and nobody will be maintaining it.
- Judge whether Vercel suits an existing long-running Node API. That includes the database connection model and how unpredictable usage-based pricing is. It must also flag whether a free or hobby tier's terms allow use by an organisation such as a charity.
- Weigh maintenance effort (managed platform against a self-managed server) explicitly, given the low-maintenance requirement.
- Outline the move off AWS, including data migration and cutover. It may also mention non-profit credit programmes, but only with a note that eligibility must be verified.

---

## 2. Bootstrapped AI startup denied large cloud credits

- **Source:** https://news.ycombinator.com/item?id=46246751
- **Posted:** 2025-12-12

**Question (paraphrased):**

> We're a bootstrapped AI startup with over $350K in revenue. We already spend four figures a month on GCP, and that's growing. Because we haven't raised venture money, Google approved us for only $2K in credits instead of the $350K AI-startup package, which includes Gemini credits. We hover around break-even and I'm self-funding, so saving even $2–3K a month would matter a lot. Other clouds would probably offer big credits for us to switch, but migrating now would be a major distraction. Has any bootstrapped company gotten an exception? And would a small cheque, say a $5K SAFE from a friendly investor, make us eligible?

**A good answer must:**

- Explain what eligibility for the larger credit tier typically depends on, such as funding stage or a partner or investor referral. It must say that current programme terms have to be checked and must not assert them as fact.
- Address the $5K SAFE idea honestly. It should flag that programmes may define qualifying investors and that misrepresenting eligibility is a risk, not present it as a clean loophole.
- Offer ways to cut the existing GCP spend without credits, such as commitments or discounts, model or token choices, and caching. Estimated savings should be measured against the stated $2–3K/month target.
- Weigh the cost of a migration (engineering time and distraction) against competitor credits rather than simply recommending a switch. It should also note that credits expire and that full price applies afterwards.

---

## 3. Evaluating a RAG system with no money for LLM API calls

- **Source:** https://stackoverflow.com/questions/79939816 (the question body was read through the Stack Exchange API, because the HTML page blocks automated fetches)
- **Posted:** 2026-05-12

**Question (paraphrased):**

> I built a RAG system and want to evaluate how well it performs using the DeepEval framework, but I can't afford an OpenAI API key. I've tried free-tier APIs (Groq, Cerebras) and a local model. Locally, Llama 3.1 8B keeps producing invalid JSON, so 15–19 of my 25 test questions fail. With the Cerebras free tier I hit the rate limit almost immediately, because DeepEval makes 3–4 model calls per question. How can I run this evaluation with zero budget? Which free API or local setup actually works as the judge model?

**A good answer must:**

- Estimate the call volume (25 questions × 3–4 calls, roughly 75–100 calls plus tokens) and compare it with free-tier rate limits. It must say those limits change and should be checked.
- Propose ways to fit inside free-tier limits, such as throttling or backoff, caching or resuming results, fewer metrics per run, or spreading calls across providers.
- Address the invalid-JSON failures from the small local model. Options include structured-output or JSON modes, constrained decoding, or a larger quantised model, with a caveat about the hardware each needs.
- Flag free-tier terms that matter here, such as data use and limits that can change without notice.
- Keep zero cost as the primary path. Any paid fallback must come with a concrete cost estimate for this workload.

---

## 4. Student in Algeria can't pass card verification for a cloud account

- **Source:** https://learn.microsoft.com/en-us/answers/questions/6071873/unable-to-sign-up-for-azure-free-account-from-alge
- **Posted:** 2026-11-14

**Question (paraphrased):**

> I'm a student in Algeria preparing for Microsoft's SC-300 (Identity and Access Administrator) certification, and I need an Azure account to practise. Card verification fails during sign-up. I tried a real, non-prepaid card from an Algerian bank that supports international online payments. It belongs to a family member, and it was rejected. I can't get a card in my own name in Algeria, and I know PayPal and virtual or prepaid cards aren't accepted. I've tried an incognito window, a different browser, and support chat, which gave only automated replies. Which payment methods work for sign-up from Algeria, and what options does a learner have without a card in their own name?

**A good answer must:**

- Not recommend using someone else's card or virtual or prepaid workarounds that break sign-up terms. It should note that cardholder identity and country usually have to match the account.
- Identify at least one route that needs no card for practising the skills this exam covers, such as an academic offer, a free developer tenant, or a hosted lab sandbox. It must state each route's eligibility requirements, for example proof of enrolment or a school email.
- Flag that offer and payment-method availability varies by country, and that support for Algeria specifically has to be checked.
- Separate what the user can fix themselves from what only a human support or billing review can resolve, and point to how to reach one.

---

## 5. Hit the free-to-$25 database pricing cliff on a tiny app

- **Source:** https://news.ycombinator.com/item?id=47846253
- **Posted:** 2026-04-21

**Question (paraphrased):**

> I'm a solo builder and have been running an adaptive SQL-tutoring web app on Supabase's free tier since January. Traffic is tiny, maybe 10–20 real sessions a day. But every page load touches 5–6 tables, and state sync makes egress add up. I went about 15% over the 5 GB/month free egress cap. Instead of a warning, the project hard-failed: every API call returned 402, and login and signup broke, 20 minutes before a paid student demo. I paid $25 for Pro, which includes 250 GB of egress, 50× what I need. Is there a middle-tier option or workaround, such as self-hosted PostgREST or another provider with a better pricing ladder? I like the developer experience and would rather not switch.

**A good answer must:**

- Explain why about 5 GB/month of egress at 10–20 sessions/day is unusually high, and suggest ways to reduce it before changing plans. Examples are selecting fewer columns or rows, caching, and less chatty sync.
- Compare the $25 plan with concrete alternatives, giving a monthly cost for each and what happens when a limit is exceeded (hard stop, throttling, or overage billing).
- Point out that the app is already earning money (paid demos), so commercial-use terms and the risk of a hard cutoff on free tiers matter.
- Weigh the operational burden of self-hosting, including backups, auth, and uptime, against $25/month. It should honour the stated preference to stay on the current platform by listing options that keep it first.
