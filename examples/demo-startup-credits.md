# Demo: startup credit eligibility (genuine output)

- **Agent:** Claude Code 2.1.332, fresh isolated session (`claude plugin eval`, dev iteration 1), skill installed as a plugin, no MCP server
- **Date:** 2026-12-08 · judge: sonnet · this run passed 5/5 graders; the same prompt without the skill scored 3/5
- **Prompt (verbatim):** "We're a UK-registered startup, incorporated in March 2023, raised a £3.5M seed round from a VC last year, about £20k MRR. We already received $1,000 of AWS Activate credits in 2024 and used the $300 Google Cloud free trial. Which cloud credit programs can we still realistically get, and how much?"
- Unedited final answer below. Program terms change; re-check the cited pages before acting.

---

**Short answer:** You can still get credits from all three big clouds, but only if your VC is a partner of each program. Through partner routes that's up to about $200k on Google Cloud ($350k if you're AI-first), up to about $200k on AWS (minus the $1k you already had), and up to $150k on Azure. Those are all ceilings. Most startups get less, and the amounts in practice are set by the partner and the program. AWS is the urgent one because of a funding-date rule.

I checked the official program pages today (8 Dec 2026). The Google page wouldn't fully load, so its terms come from Google's own pages via search excerpts.

## What you can still get

| Program | Your status | Amount | Main conditions | Expiry |
|---|---|---|---|---|
| **Google for Startups Cloud – Scale tier** | **Likely eligible** | Up to **$200k** (up to **$350k** for AI-first startups using Gemini). Year 1 covers 100% of usage up to $100k ($250k AI). Year 2 covers 20% of usage, up to another $100k. | Seed round raised within the last 5 years ✅. Founded within the last 5 years ✅ (until March 2028). No more than $5k of Google Cloud credits received before ✅ (your $300 trial is far under this). VC-type funding required ✅. Some older Google pages say "≤$4k prior credits" or "founded within 10 years", but you pass either way. | 2 years |
| **AWS Activate Portfolio** | **Possibly eligible, depending on your round date** | Up to **$200k**. Because you already had $1k, you'd receive the difference (for example, a $100k award pays out $99k). | Needs an **Org ID from an Activate Provider** (ask your VC whether they are one). Must be pre-Series B ✅, founded within 10 years ✅, have a working website, and have an AWS account on a paid plan. **Your most recent funding round must be within the last 12 months.** | Usually 1–2 years, depending on the package |
| **Microsoft for Startups (Azure)** | **Eligible** | With an Investor Network referral code from your VC: $1k right away, rising to up to **$150k**. Without a code: $200 for 90 days, $5k after business verification, then milestones up to $150k based on how much Azure you use. | Software product ✅, private ✅, not past Series B ✅ (the limit is "no Series C or later"). Under $350k of free Azure credits so far ✅. Credit card required. | 2 years on the Investor Network route; the self-serve milestones expire faster (90 and 180 days) |

**The AWS deadline:** your seed closed "last year", meaning sometime in 2025. If it closed before about 8 Dec 2025, it's already more than 12 months old and you fail the AWS Portfolio rule. If it closed later, you have until its 12-month anniversary to apply.

**What you can't get:**
- **Google Start tier:** it requires founding within the last 24 months, and you're past that. Scale is the better tier anyway.
- **AWS Activate Founders:** it's for self-funded companies only, so it doesn't apply to you.

## What to do
1. **Ask your VC this week** whether they are:
   - an AWS Activate Provider (you need their Org ID),
   - a Google for Startups partner,
   - in Microsoft's Investor Network (you need their 10-character referral code).

   If they're in none of these, Google Scale can still be applied for directly with proof of funding, and Azure has the self-serve route.
2. **If your round closed within the last 12 months, apply to AWS first.**
3. **Only apply where you'll actually build.** Credits expire, and running workloads on three clouds costs more in engineering time than the credits save. Pick the one that fits your stack.
4. **Set budget alerts before the credits run out.** All three switch to normal pay-as-you-go billing automatically when credits end. Microsoft and AWS require a card or paid account. Credits often don't cover support, marketplace software or some third-party AI models.

Your £20k MRR doesn't disqualify you from any of these programs. These credits are temporary, not ongoing free infrastructure. If you tell me your current monthly cloud spend, I can estimate how long the credits would last and what the bill would be afterwards. I have no affiliate relationship with any provider.

**Sources (checked 8 Dec 2026):**
- [AWS Activate Credits](https://aws.amazon.com/startups/credits)
- [AWS Activate application guide](https://aws.amazon.com/aws-startups/learn/applying-for-aws-activate-credits-a-step-by-step-guide/)
- [Google for Startups Cloud Program benefits](https://cloud.google.com/startup/benefits) (page truncated; terms taken from Google's own pages via search excerpts)
- [Google for Startups Cloud Program](https://cloud.google.com/startup)
- [Microsoft for Startups eligibility](https://learn.microsoft.com/en-us/microsoft-for-startups/application)
- [Microsoft for Startups FAQ](https://learn.microsoft.com/en-us/startups/microsoft-for-startups/mfs-faqs)
