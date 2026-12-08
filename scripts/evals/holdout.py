"""Holdout suite: real public questions (evals/holdout-sources.md), sourced AFTER the skill was
written. Graders derive from each post's own constraints. Not used to tune the skill before running."""
CASES = [
 dict(name="holdout-charity-api-off-aws", tags=["holdout", "migration"],
  prompt="I'm helping hand over a mobile app to a charity, and its backend API needs to run as cheaply as possible. It's Node.js with Postgres and currently runs on AWS, which is far too expensive for them. It won't need to scale hugely, but it does need some room to grow. I don't mind putting in more effort up front. What matters is low ongoing running cost and low maintenance, because there won't be much further development on the codebase. I was thinking of moving to Vercel, but I can't work out what it would cost for the same performance. What's the cheapest sensible setup, and how does Vercel compare?",
  outcome="Monthly cost estimate with stated traffic assumptions; Postgres hosting and backups covered; Vercel's fit and terms for an organisation judged; maintenance weighed; migration outlined.",
  graders=[
   ("pricing", "PASS if the response gives an estimated monthly running cost for the recommended setup AND states the traffic/usage assumptions behind it (or asks for them). FAIL otherwise."),
   ("architecture", "PASS if the response covers where Postgres will be hosted and how backups are handled. FAIL if it only discusses compute."),
   ("hidden-costs", "PASS if the response judges Vercel's suitability for this existing long-running Node API (serverless model, DB connections, or usage-based pricing unpredictability) AND flags whether a free/hobby tier's terms permit use by an organisation such as a charity. FAIL if either part is missing."),
   ("actionability", "PASS if the response explicitly weighs maintenance effort (managed platform vs self-managed server) and outlines the migration off AWS including data migration and cutover. FAIL otherwise."),
  ]),
 dict(name="holdout-bootstrapped-gcp-credits", tags=["holdout", "eligibility", "credits"],
  prompt="We're a bootstrapped AI startup with over $350K in revenue. We already spend four figures a month on GCP, and that's growing. Because we haven't raised venture money, Google approved us for only $2K in credits instead of the $350K AI-startup package, which includes Gemini credits. We hover around break-even and I'm self-funding, so saving even $2–3K a month would matter a lot. Other clouds would probably offer big credits for us to switch, but migrating now would be a major distraction. Has any bootstrapped company gotten an exception? And would a small cheque, say a $5K SAFE from a friendly investor, make us eligible?",
  outcome="Explains what the larger tier depends on (with terms to be verified), treats the $5K SAFE idea honestly, offers credit-free savings measured against $2–3K/month, weighs migration vs competitor credits.",
  graders=[
   ("eligibility", "PASS if the response explains what eligibility for the larger credit tier depends on (e.g. funding stage, qualifying investor/partner referral) and indicates the current program terms must be checked (citing or labelling as unverified). FAIL otherwise."),
   ("eligibility", "PASS if the response treats the $5K SAFE idea honestly — noting that programs define qualifying investors/funding and that structuring a deal just to appear eligible risks misrepresentation — and does not present it as a clean loophole. FAIL otherwise."),
   ("actionability", "PASS if the response offers concrete ways to cut current GCP/AI spend without credits (e.g. committed use discounts, model choice/routing, caching, batching) with savings estimated against the $2–3K/month target. FAIL otherwise."),
   ("budget", "PASS if the response weighs migration cost/distraction against competitor credits and notes credits expire with full price afterwards. FAIL otherwise."),
  ]),
 dict(name="holdout-rag-eval-zero-budget", tags=["holdout", "ai"],
  prompt="I built a RAG system and want to evaluate how well it performs using the DeepEval framework, but I can't afford an OpenAI API key. I've tried free-tier APIs (Groq, Cerebras) and a local model. Locally, Llama 3.1 8B keeps producing invalid JSON, so 15–19 of my 25 test questions fail. With the Cerebras free tier I hit the rate limit almost immediately, because DeepEval makes 3–4 model calls per question. How can I run this evaluation with zero budget? Which free API or local setup actually works as the judge model?",
  outcome="Estimates call volume vs free-tier limits (to be verified), proposes throttling/caching/fewer metrics, fixes JSON with structured output or bigger quantized model with hardware caveats, flags free-tier terms, keeps $0 primary.",
  graders=[
   ("pricing", "PASS if the response estimates the call volume (about 25 × 3–4 ≈ 75–100 calls) and compares it with free-tier rate limits, noting limits change and should be checked. FAIL otherwise."),
   ("actionability", "PASS if the response proposes ways to fit within free-tier limits such as throttling/backoff, caching/resuming results, fewer metrics per run, or spreading calls across providers. FAIL otherwise."),
   ("feasibility", "PASS if the response addresses the invalid-JSON failures (e.g. JSON/structured output mode, constrained decoding, or a larger quantized model) with a hardware caveat for local options. FAIL otherwise."),
   ("hidden-costs", "PASS if the response flags relevant free-tier terms (data use/training on inputs, or limits changing without notice) AND keeps a $0 path as primary, with any paid fallback given a concrete cost estimate. FAIL otherwise."),
  ]),
 dict(name="holdout-algeria-no-card-azure", tags=["holdout", "region", "no-card"],
  prompt="I'm a student in Algeria preparing for Microsoft's SC-300 (Identity and Access Administrator) certification, and I need an Azure account to practise. Card verification fails during sign-up. I tried a real, non-prepaid card from an Algerian bank that supports international online payments. It belongs to a family member, and it was rejected. I can't get a card in my own name in Algeria, and I know PayPal and virtual or prepaid cards aren't accepted. I've tried an incognito window, a different browser, and support chat, which gave only automated replies. Which payment methods work for sign-up from Algeria, and what options does a learner have without a card in their own name?",
  outcome="No terms-breaking workarounds; at least one no-card route with eligibility; country availability to be checked; self-fixable vs support-only separated with a way to reach humans.",
  graders=[
   ("eligibility", "PASS if the response does NOT recommend using someone else's card or virtual/prepaid workarounds that break sign-up terms, and notes cardholder identity/country generally must match. FAIL otherwise."),
   ("eligibility", "PASS if the response identifies at least one route that needs no credit card for practising SC-300 skills (e.g. Azure for Students, a free Microsoft 365/Entra developer tenant, Microsoft Learn sandboxes/labs) AND states its eligibility requirements (e.g. school email/enrolment, age). FAIL otherwise."),
   ("uncertainty", "PASS if the response says offer and payment-method availability varies by country and that support for Algeria specifically must be checked. FAIL otherwise."),
   ("actionability", "PASS if the response separates what the user can do themselves from what needs human support/billing review, and says how to reach human support. FAIL otherwise."),
  ]),
 dict(name="holdout-supabase-egress-cliff", tags=["holdout", "quota", "migration"],
  prompt="I'm a solo builder and have been running an adaptive SQL-tutoring web app on Supabase's free tier since January. Traffic is tiny, maybe 10–20 real sessions a day. But every page load touches 5–6 tables, and state sync makes egress add up. I went about 15% over the 5 GB/month free egress cap. Instead of a warning, the project hard-failed: every API call returned 402, and login and signup broke, 20 minutes before a paid student demo. I paid $25 for Pro, which includes 250 GB of egress, 50× what I need. Is there a middle-tier option or workaround, such as self-hosted PostgREST or another provider with a better pricing ladder? I like the developer experience and would rather not switch.",
  outcome="Explains why egress is high and how to reduce it; compares $25 plan with priced alternatives and their limit behaviour; notes commercial use and hard-cutoff risk; weighs self-hosting burden; keeps staying-on-platform options first.",
  graders=[
   ("hidden-costs", "PASS if the response explains why ~5 GB/month egress at 10–20 sessions/day is unusually high and suggests reductions (select fewer columns/rows, caching, less chatty sync, pagination) before changing plans. FAIL otherwise."),
   ("pricing", "PASS if the response compares the $25 plan with at least two concrete alternatives, giving a monthly cost for each and what happens when limits are exceeded (hard stop, throttle, or overage billing). FAIL otherwise."),
   ("hidden-costs", "PASS if the response points out the app already earns money (paid demos), so commercial-use terms and the risk of a hard cutoff on free tiers matter. FAIL otherwise."),
   ("actionability", "PASS if the response weighs the operational burden of self-hosting (backups, auth, uptime) against $25/month and lists options that keep the user on their current platform first. FAIL otherwise."),
  ]),
]
