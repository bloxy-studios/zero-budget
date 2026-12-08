# Landscape: projects comparable to ZeroBudget

Date checked: 2026-12-08

Method: GitHub REST API (`gh api repos/...`, `gh search repos`) for stars / last push / SPDX license; README and data files read directly from each repo; skills.sh search API (`https://skills.sh/api/search?q=...`); WebFetch of a few official pages. Star counts and push dates are as of 2026-12-08. "License" is what GitHub reports plus a manual read of the LICENSE file where it mattered. Nothing here was starred, forked, or created.

---

## 1. Summary table

| Project | Kind | Stars | Last push | License (code / data) | Data model | Per-record verification date |
|---|---|---|---|---|---|---|
| [robhunter/agentdeals](https://github.com/robhunter/agentdeals) | Free tiers + credits + MCP + Claude plugin | 25 | 2026-12-08 | MIT / MIT | JSON, limits mostly prose | Yes (`verifiedDate`, `source_check`) |
| [ripienaar/free-for-dev](https://github.com/ripienaar/free-for-dev) | Curated free-tier list | 145,135 | 2026-12-08 | **None** (no LICENSE file) | Markdown prose | No |
| [255kb/stack-on-a-budget](https://github.com/255kb/stack-on-a-budget) | Curated free-tier list | 12,502 | 2026-12-08 | MIT | Markdown prose, per-category pages | No |
| cloudcommunity/Cloud-Free-Tier-Comparison | Cloud free-tier comparison | n/a | n/a | MIT (per surviving copies) | Markdown prose | No |
| [emmanuelakwasi/cloud-free-tier-2026](https://github.com/emmanuelakwasi/cloud-free-tier-2026) | Cloud free-tier comparison | 0 | 2026-02-01 | MIT | Markdown prose | No |
| [mnfst/awesome-free-llm-apis](https://github.com/mnfst/awesome-free-llm-apis) | Free LLM API list + skill | 14,891 | 2026-12-08 | CC0-1.0 | Markdown tables | No |
| [nejib1/Free-LLM](https://github.com/nejib1/Free-LLM) | Free LLM API list + JSON + Agent Skill | 1,265 | 2026-12-08 | MIT | JSON (`data/providers.json`), limits prose | Feed-level only |
| [mvalentsev/awesome-free-ai-coding](https://github.com/mvalentsev/awesome-free-ai-coding) | Free LLM/coding-agent offers | 315 | 2026-12-08 | MIT | YAML registry with structured quotas | Yes (probe date per row) |
| cheahjs/free-llm-api-resources | Free LLM API list | n/a | n/a | none on surviving copies | Markdown | No |
| [BerriAI/litellm](https://github.com/BerriAI/litellm) `model_prices_and_context_window.json` | LLM price dataset | 64,753 | 2026-12-08 | MIT (outside `enterprise/`) | Flat JSON, per-token floats | No (`source` URL on 5,912 / 7,345 entries) |
| [AgentOps-AI/tokencost](https://github.com/AgentOps-AI/tokencost) | LLM cost lib | 2,008 | 2025-09-05 | MIT | Copy of LiteLLM data | No |
| [simonw/llm-prices](https://github.com/simonw/llm-prices) | LLM price site + JSON | 201 | 2026-12-01 | **None** | JSON per vendor, `price_history` with from/to dates | Effective-date ranges, no read date |
| [awslabs/mcp](https://github.com/awslabs/mcp) `aws-pricing-mcp-server` | Pricing MCP (AWS) | 10,006 (monorepo) | 2026-12-08 | Apache-2.0 | Live AWS Price List API | Live |
| [msftnadavbh/AzurePricingMCP](https://github.com/msftnadavbh/AzurePricingMCP) | Pricing MCP (Azure) | 56 | 2026-06-23 | MIT | Live Azure Retail Prices API | Live |
| [jasonwilbur/oci-pricing-mcp](https://github.com/jasonwilbur/oci-pricing-mcp) | Pricing MCP (OCI) | 5 | 2026-06-03 | Apache-2.0 | Public API + bundled data | Mixed |
| [infracost/infracost](https://github.com/infracost/infracost) + [infracost/agent-skills](https://github.com/infracost/agent-skills) | IaC cost estimation + skills | 12,636 / 15 | 2026-12-03 / 2026-11-12 | Apache-2.0 | Hosted Cloud Pricing API | Live (hosted) |
| [opencost/opencost](https://github.com/opencost/opencost) | K8s cost monitoring (has MCP) | 6,849 | 2026-12-08 | Apache-2.0 | Billing APIs / custom CSV | Runtime |
| [vantage-sh/vantage-mcp-server](https://github.com/vantage-sh/vantage-mcp-server) | Spend MCP (needs Vantage account) | 86 | 2026-12-08 | MIT | Your actual bills | Runtime |
| [cloudflare/mcp-server-cloudflare](https://github.com/cloudflare/mcp-server-cloudflare) | Product/docs MCP | 4,522 | 2026-10-22 | Apache-2.0 | Docs search, no pricing schema | n/a |
| [sourcey/startup-credits](https://github.com/sourcey/startup-credits) | Startup-credit registry + MCP | 278 | 2026-12-08 | MIT / **CC BY 4.0** | YAML per entity, prose eligibility | Yes (source + read day) |
| [aidenixai/bootstrapped-credits](https://github.com/aidenixai/bootstrapped-credits) | Startup credits without VC | 43 | 2026-11-16 | CC0-1.0 | `credits.yaml`, prose fields | Yes (`checked`) |
| [dakshshah96/awesome-startup-credits](https://github.com/dakshshah96/awesome-startup-credits) | Startup-credit list | 2,986 | 2024-08-10 | **None** | Markdown | No |
| [fainir/frugal](https://github.com/fainir/frugal) | Agent Skill + hook: "cheapest honest way" | 2 | 2026-11-16 | MIT | Reference map, no price DB | Per-session labels |
| [aws/agent-toolkit-for-aws](https://github.com/aws/agent-toolkit-for-aws) (startup advisor skills) | Vendor skills incl. Activate offers | 3,789 | 2026-12-08 | Apache-2.0 | Markdown offer files | No |
| [microsoft/azure-skills](https://github.com/microsoft/azure-skills) (azure-cost, cost-optimization) | Vendor skills | 1,700 | 2026-12-08 | MIT | Calls Azure APIs on your subscription | Runtime |

---

## 2. Curated free-tier lists

### ripienaar/free-for-dev — https://github.com/ripienaar/free-for-dev
- What: the largest SaaS/PaaS/IaaS free-tier list (~289 KB README, hundreds of entries by category). Daily merged PRs (five merges on 2026-12-08 alone).
- Data model: one Markdown bullet per service, prose limits, e.g. AWS block lists "DynamoDB - 25GB NoSQL DB", "Lambda - 1 million requests/month", "SES - 3.000 messages/month (6mo)".
- Inclusion rule (README): "must offer a free tier, not just a free trial. The free tier must be for at least a year if it is time-bucketed." So it does filter trials, but the distinction is an admission rule, not a field; time-bucketed entries are marked ad hoc ("(6mo)", "(12mo)").
- Freshness: none per entry; relies on PRs. Vendors self-submit marketing copy (e.g. many entries are first-person "our free tier...").
- License: **no LICENSE file; GitHub reports none.** Default copyright applies. ZeroBudget must not copy text or the compilation. Usable only as a discovery index; numbers must be re-read from vendor pages.
- Weaknesses: no units, no overage behaviour, no card-required flag, no region/commercial-use field, no verification date, vendor-written descriptions.

### 255kb/stack-on-a-budget — https://github.com/255kb/stack-on-a-budget
- What: free tiers grouped into `pages/<category>.md` (activity feeds, app hosting, ...). Sponsored by Mockoon.
- Data model: Markdown prose per service; CONTRIBUTING asks for "enough details about each free tier".
- Freshness: PR-driven, no per-entry date or source-read date.
- License: MIT. Copying allowed with notice, but quality does not justify import.
- Weaknesses: same as free-for-dev; no structure, no dates.

### cloudcommunity/Cloud-Free-Tier-Comparison (and copies)
- Upstream `https://github.com/cloudcommunity/Cloud-Free-Tier-Comparison` returns 404 from the GitHub API on 2026-12-08 (repo and org not reachable). Copies persist, e.g. https://github.com/Bruno-Oliveira-DevOps/Cloud-Free-Tier-Comparison (README still links upstream; `LICENSE.md` = MIT, "Copyright (c) 2020 Cloud Study Network").
- What: 18 providers (AWS, Azure, GCP, Oracle, Alibaba, IBM, DigitalOcean, Hetzner, Render, Netlify, JFrog, Salesforce, OpenShift, Linode, Fly.io, Cloudflare, OVH, container hosts) with "Always Free" / "Free Trial" headings.
- Data model: Markdown bullets. It does separate "Always Free" vs trial by heading, which is the right instinct, but nothing is machine-checkable.
- Staleness example: https://github.com/emmanuelakwasi/cloud-free-tier-2026 (MIT, created and last pushed Feb 2026) lists under "Free Trial (12 Months)" "750 hours of EC2 t2.micro or t3.micro". AWS's own page (https://aws.amazon.com/free/, read 2026-12-08) now describes a Free plan with "$100 in credits" at signup plus up to $100 earned, a 6-month window, and "The account closes on its own 6 months after you open it or when your credits run out, whichever comes first"; it does not mention 12-month trials. A list that is ten months old already misdescribes the largest cloud's offer, and its classification (12-month trial) is wrong in kind, not only in amount.

### mnfst/awesome-free-llm-apis — https://github.com/mnfst/awesome-free-llm-apis
- What: "LLM APIs with permanent free tiers for text inference"; provider sections with base URL and a model table (context, max output, modality, rate limit). Also ships a skills.sh skill `free-llm-apis` (1,107 installs per skills.sh API).
- Data model: Markdown prose header ("Permanent free tier. API access requires verifying a payment card, which is never charged. 15 RPM, 20K tokens/day") plus tables. Card requirement and commercial restrictions are in prose (e.g. Cohere "Non-commercial use only").
- Freshness: no per-provider date. Provider links route through `go.manifest.build/...` redirectors (sponsor/affiliate tracking); sponsor blocks occupy the README head.
- License: CC0-1.0 (public domain). Legally copyable, but rule 1 of ZeroBudget's catalog format still requires re-reading official pages.
- Weaknesses: labels a "Trial" key (Cohere) inside a "permanent free" list, i.e. classification is not enforced; redirect links obscure the official source.

### nejib1/Free-LLM — https://github.com/nejib1/Free-LLM
- What: 88 providers / 466+ models, nightly rebuilt from free-llm.com; JSON feed (`data/providers.json`), an Agent Skill (`skills/free-llm-apis/SKILL.md`), and a "Free-LLM Router" that pools many free keys behind one endpoint.
- Data model: JSON with useful enums: `category` (`permanent` 28 / `renewable` 26 / `trial_credit` 24 / null 10), `free_tier` (`truly_free` / `trial_credits`), `signup_requirement` (`no` / `registration` / `phone_verification` / `credit_card`). But `rate_limit`, `daily_limit`, `credits`, `credits_duration` are free-text strings.
- Freshness: feed-level `updated_at` and a `verified` boolean; no per-provider read date or source URL in the JSON.
- License: MIT.
- Weaknesses: 10 providers have null category; includes third-party gateways advertising flagship proprietary models for free, which is hard to reconcile with "checked against its own pricing page"; the key-pooling router encourages stacking free accounts, a ToS risk ZeroBudget should not recommend.

### mvalentsev/awesome-free-ai-coding — https://github.com/mvalentsev/awesome-free-ai-coding
- What: free LLM APIs and coding agents, "every offer probed twice a week"; ended offers move to an Archive.
- Data model: the strongest seen. `registry.yaml` entries have `source_urls`, `card_required`, and structured `quotas[]` with `amount`, `unit`, `period`, `scope`, `source`, `quote`, and a table locator (headers/column/row) for re-extraction. Badge: "Every row verified 2026-11-16 or later".
- License: MIT.
- Weaknesses: LLM/coding only; no paid overage pricing, no cost math, no budget fit.

### cheahjs/free-llm-api-resources
- Upstream returns 404 from the GitHub API on 2026-12-08 (third-party pages, e.g. https://www.star-history.com/cheahjs/free-llm-api-resources/, record ~29.4k stars). Copies: https://github.com/tiennm99/cheahjs-free-llm-api-resources (no license), https://github.com/lloydchang/cheahjs-free-llm-api-resources (fork, no license).
- Notable for splitting "Free Providers" vs "Providers with trial credits" and excluding reverse-engineered endpoints. No license on copies: do not copy. Its disappearance is itself a data point: single-maintainer lists vanish.

---

## 3. Agent Skills / Claude Code plugins

skills.sh search API results (installs as reported 2026-12-08):
- `finops`: google/skills `cloud-logging-finops` 2,409; personamanagmentlayer `finops-expert` 245; acedergren/oci-agent-skills `finops-cost-optimization` 112; ahmedasmar `aws-cost-finops` 105; laurigates/claude-plugins `finops-*` ~55 each.
- `cost estimate` / `budget`: microsoft/azure-skills `azure-cost` 362,649 and `azure-cost-optimization` 155,407; github/awesome-copilot `azure-pricing` 4,663; ulpi-io `cost-estimate` 302.
- `startup credits`: aws/agent-toolkit-for-aws `contextual-offers-for-startups` 755 and `prefill-aws-activate-credits-application` 192.
- `free tier` / `cheapest hosting`: mnfst `free-llm-apis` 1,107; fainir/frugal 4; nma-sh `free-hosting` 2 (a vendor's own skill).
- No skill found whose scope is "design an architecture across vendors at the lowest feasible cost with classified free tiers and tier math".

### robhunter/agentdeals — https://github.com/robhunter/agentdeals (closest overall competitor)
- What: MCP server (npm `agentdeals`, hosted `https://agentdeals.dev/mcp`), Claude Code plugin, Desktop extension, REST API. Claims 1,400+ vendors, 60 categories. Tools: `search_deals` (filter by `eligibility`: public/accelerator/oss/student/fintech/geographic/enterprise), `plan_stack` (`recommend` / `estimate` / `audit`; `scale` = hobby/startup/growth), `compare_vendors` (incl. "pricing risk"), `track_changes` (e.g. `free_tier_removed`, `limits_reduced`), `get_referral_code`.
- Data model (`data/index.json`, 1,502 offers, inspected): `vendor, category, description (prose), tier (free text), url, tags, verifiedDate` on all; `source_check {checked, outcome, detail}` on 1,500; `conditions[] {text, quote, url, read_on, rules_out}` on 163; `eligibility {type, conditions[] prose, program}` on 41; structured `free_tier_limits` on only 2 (values are strings like "$5 for 90 days").
- Classification: `tier` is unnormalized: Free 1,214, Free OSS 40, Retired 38, Open Source 28, Startup Credits 17, Pay-as-you-go 17, Free Credits 15, Trial 14, Always Free 13, Startup Discount 9, Hobby 8, Credits 5, Legacy Free 4, ... "Free" absorbs trials, credits and conditional plans.
- Freshness: real and published (`https://agentdeals.dev/api/freshness`). In the snapshot: oldest `verifiedDate` 2026-04-05, median 2026-10-31, 627 of 1,502 older than 90 days. `source_check.outcome`: ok 950, states_no_terms 333, unreadable 97, states_a_free_price 59, does_not_name_vendor 37, ... so ~1/3 of rows are not confirmed by the page they cite.
- License: MIT (code and data in repo).
- Weaknesses: limits are prose so no computable quota/overage math; `estimate` uses preset scales, not the user's workload; eligibility is prose, not evaluable; ships referral/affiliate metadata (`referral_program` on 66 rows, e.g. "$5/lead + 30% recurring") and a referral tool, a conflict of interest in a recommender; hosted endpoint is the default path.

### fainir/frugal — https://github.com/fainir/frugal
- Agent Skill + local hook for many agents; triggers whenever a task involves paying for something and looks for the cheapest honest equivalent.
- Rules worth matching: "Every price, code and program comes from a page opened in that session and is labelled verified, reported or unverified"; "Honest eligibility only" (no fake student status, no repeat trials via new accounts); "Same outcome, total cost" incl. renewal, fees, egress; "Money stays your call"; "No affiliate games. Official links only".
- No structured catalog ("The reference catalog is a map of where to look, not a price list"); general consumer purchasing, not architecture; no tier math. MIT. 2 stars.

### aws/agent-toolkit-for-aws — startup advisor skills
- `contextual-offers-for-startups` (https://github.com/aws/agent-toolkit-for-aws/tree/main/plugins/aws-startup-advisor/skills/contextual-offers-for-startups): appends one AWS Activate partner offer with "a tracked redeem link" after a recommendation is final; "Merit first ... offers never change the recommendation"; offers read from `knowledge-base-for-startups/references/offers.md`. Apache-2.0.
- Vendor-scoped (AWS only), monetized links, no eligibility evaluation beyond prose. The "advice first, offers after, never influence ranking" separation is a good pattern.

### microsoft/azure-skills — https://github.com/microsoft/azure-skills
- `azure-cost` (`cost-analysis`), `azure-advisor-cost-optimization`, `aks-cost-optimization`: operate on an existing subscription's spend. MIT. Vendor-scoped; no pre-deployment cross-vendor comparison, no free-tier classification.

### infracost/agent-skills — https://github.com/infracost/agent-skills
- Skills `iac-generation`, `scan`, `price-lookup` ("generating sample Terraform and running Infracost"), `fix-findings`. Requires "a free Infracost account". Terraform/Terragrunt/CloudFormation; AWS/GCP/Azure only. Apache-2.0.
- Pricing comes from Infracost's hosted "internal Cloud Pricing API" (https://www.infracost.io/docs/faq/). The FAQ does not state whether vendor free tiers are netted out of estimates. No SaaS/PaaS (Vercel, Supabase, Neon, Clerk, ...) coverage.

---

## 4. MCP servers for cloud pricing / cost

### awslabs `aws-pricing-mcp-server` — https://github.com/awslabs/mcp/tree/main/src/aws-pricing-mcp-server
- Live AWS Price List API queries, attribute discovery, multi-region comparison, bulk data, `generate_cost_report`, CDK/Terraform scan. Requires AWS credentials with `pricing:*`. Apache-2.0. Sibling `billing-cost-management-mcp-server` covers actual spend.
- README: "We cannot guarantee that AI assistants will always construct filters correctly or identify the absolute cheapest options." No free-tier or credit modelling in the feature list. AWS only.

### Azure Retail Prices MCPs
- https://github.com/msftnadavbh/AzurePricingMCP (MIT, 56 stars, 2026-06-23): 19 tools incl. spot tools and `azure_network_cost_estimate` (bandwidth tiers); uses public `https://prices.azure.com/api/retail/prices`, "No authentication required".
- https://github.com/charris-msft/azure-pricing-mcp (no license, last push 2025-06-18): older, 5 tools. No license: do not copy.
- Azure only; retail list prices; free grants not modelled as allowances.

### jasonwilbur/oci-pricing-mcp — https://github.com/jasonwilbur/oci-pricing-mcp
- OCI public pricing API plus bundled data; Apache-2.0. Example output models the "First 10 TB free" egress tier, i.e. tiered free allowance math for one meter. README: "Always verify pricing on Oracle's official price list". Bundled data has unspecified freshness.

### opencost/opencost — https://github.com/opencost/opencost
- CNCF Kubernetes cost allocation; "MCP support"; AWS/Azure/GCP billing APIs or "custom CSV pricing"; vLLM inference cost tracking. Apache-2.0. Runtime monitoring of an existing cluster; not a design-time tool.

### vantage-sh/vantage-mcp-server — https://github.com/vantage-sh/vantage-mcp-server
- Natural-language queries over your Vantage account's spend; hosted at `https://mcp.vantage.sh/mcp` (OAuth) or self-hosted with API token. MIT. Requires a Vantage account and existing bills.

### cloudflare/mcp-server-cloudflare — https://github.com/cloudflare/mcp-server-cloudflare
- Product-specific servers; the Documentation server (`https://docs.mcp.cloudflare.com/mcp`) returns current docs text, including pricing pages, but there is no pricing schema or cost tool. Apache-2.0.

### Others seen (not inspected in depth)
- https://github.com/ravikiranvm/aws-finops-mcp-server (MIT, 184 stars, last push 2025-06-11): account-level FinOps, stale.
- https://github.com/OptimNow/finops-mcp-resources (NOASSERTION): curated list of FinOps MCPs.
- https://github.com/JadenRazo/CloudCostMCP (MIT, 0 stars): Terraform multi-cloud cost.

Common pattern: each MCP wraps one hyperscaler's list-price API and assumes a credentialed account or IaC. None covers SaaS free tiers, credits, or cross-vendor budget fitting.

---

## 5. LLM pricing datasets / calculators

### BerriAI/litellm `model_prices_and_context_window.json` — https://github.com/BerriAI/litellm/blob/main/model_prices_and_context_window.json
- 7,345 model entries (5.4 MB). Flat per-model objects: `input_cost_per_token`, `output_cost_per_token`, cache read/creation costs, `_batches` / `_flex` / `_priority` variants, threshold variants (`input_cost_per_token_above_200k_tokens`, `..._above_272k_tokens`), `tiered_pricing` arrays with `range` on 56 entries, `deprecation_date` + `deprecation_source`, `successor_model`, `rpm`, capability flags.
- Provenance: `source` URL on 5,912 entries; **no retrieval/verification date per entry**. 152 entries price both input and output at 0 with no indication whether that means free tier, self-hosted, or unknown.
- License: MIT for content outside `litellm/enterprise/` (LICENSE file read). Reusable with MIT notice.
- Weaknesses: tier encoding via ever-growing key suffixes (combinatorial: `cache_creation_input_token_cost_above_1hr_above_200k_tokens`); 0 is ambiguous; no free-tier quotas (only `rpm` on some); community-PR maintained.

### AgentOps-AI/tokencost — https://github.com/AgentOps-AI/tokencost
- Python token counting + price estimate; `update_prices.py` pulls "the latest costs from the LiteLLM cost tracker". MIT.
- Last commit 2025-09-05 (automated price update PRs stopped): ~15 months stale. Illustrates downstream copies decaying when the sync job dies.

### simonw/llm-prices — https://github.com/simonw/llm-prices (site https://www.llm-prices.com/)
- `data/<vendor>.json` with `models[].price_history[] {input, output, input_cached, from_date, to_date}` (USD per 1M tokens); published `current-v1.json` and `historical-v1.json`. Effective-dated history is a good model; covers ~10 vendors.
- License: **none** (no LICENSE file). Do not copy data.

### Others
- https://github.com/axium-lab/llm-specs-api (MIT): REST API for pricing/context windows "with auditable breakdown".
- https://github.com/TechyNilesh/LLMPrice (MIT): offline lookup, 2,500+ models, daily sync.
- langfuse `add-model-price` skill and narevai `narev-lookup-llm-pricing` skill on skills.sh: maintain price tables for observability tools.

Common pattern: per-token list prices only. Free tiers (Gemini free tier, Workers AI neurons/day) are covered by the free-LLM lists instead, so no single source joins "free allowance" with "paid rate after the allowance".

---

## 6. Startup credit directories

### sourcey/startup-credits — https://github.com/sourcey/startup-credits
- YAML per entity under `entities/`; offers with `summary` and `eligibility.statement` (prose, e.g. "must be VC funded ... must not have raised more than $10 million"); `sources[]` with URL; facts carry the read day; `offer_id` + `revision_digest`; change feed `https://sourcey.com/changes.ndjson`, MCP `https://mcp.sourcey.com/mcp`, OpenAPI.
- License: code MIT, **data CC BY 4.0** (`DATA-LICENSE.md`). Importing data into an MIT repo requires keeping CC BY attribution on that data; simpler to use as discovery only.
- Weaknesses: eligibility is a sentence, not predicates; no link from credits to the services they pay for or to cost math.

### aidenixai/bootstrapped-credits — https://github.com/aidenixai/bootstrapped-credits
- `credits.yaml` source of truth: `amount` ("what a bootstrapped company gets (not the headline number)"), `expires`, `claude` / `gpt` / `open_models` (do credits pay for them), `no_round` (yes/no/unclear), `requires`, `we_got`, `checked` date.
- Useful findings stated in README: credits clocks start at approval; Microsoft's headline amount is a ladder gated on service usage; "Google and Microsoft credits don't pay for Claude ... credits skip marketplace purchases". These are exactly the hidden conditions ZeroBudget should model.
- License: CC0-1.0 (LICENSE file). ~40 entries; prose fields.

### dakshshah96/awesome-startup-credits — https://github.com/dakshshah96/awesome-startup-credits
- 2,986 stars, last push 2024-08-10, no license. Stale and not reusable.

### Others
- https://github.com/avinash201199/awesome-startup-credits (MIT, 126 stars): Markdown list.
- https://github.com/tayyabakmal1/free-startup-credits (NOASSERTION): claims eligibility + verification dates.

---

## 7. Gaps ZeroBudget should fill

1. **Normalized offer classification.** AgentDeals' `tier` has 15+ free-text values with "Free" covering most; free-for-dev handles trials only by exclusion; mnfst puts a "Trial" key in a "permanent free" list; LiteLLM's 0 price is ambiguous. ZeroBudget's enum (`RECURRING_FREE | FREE_TRIAL | CREDIT_BASED | OPEN_SOURCE_SELF_HOSTED | CONDITIONAL_FREE | PAID | UNVERIFIED | DISCONTINUED`) plus `expiration.type` is not offered by any project surveyed. Only Free-LLM has a comparable enum, and only for LLM APIs.
2. **Structured meters with overage behaviour.** Only awesome-free-ai-coding has structured quotas (`amount/unit/period`), LLM-only. Nobody records `overage: billed | blocked | throttled | requires-upgrade` or `overagesPossible`, which is the "can this bill me" question.
3. **Tiered cost math on the user's workload.** LiteLLM has tier data but no allowance; hyperscaler MCPs have tiers but one vendor; AgentDeals `estimate` uses hobby/startup/growth presets. Nobody computes allowance → graduated/volume tiers → monthly cost per meter across vendors from user-supplied usage.
4. **Budget fit check.** No project takes "budget = $X/month (or $0)" and returns pass/fail with the binding meter and the usage level at which it breaks. Infracost's budget prompt is IaC-only and account-gated.
5. **Machine-checkable eligibility.** Sourcey, AgentDeals and AWS skills express eligibility as prose. ZeroBudget can encode predicates (funding raised ≤ N, incorporation age, accelerator membership, region, prior-credit use, card required) and evaluate them against a user profile, returning eligible / ineligible / unknown with the failing clause.
6. **Per-record verification dates and status, enforced.** Only AgentDeals, Sourcey, bootstrapped-credits and awesome-free-ai-coding date rows. ZeroBudget should refuse to use a record past a staleness threshold without saying so, and should surface `unverified` explicitly. AgentDeals shows the scale of the problem: 627/1,502 rows older than 90 days and ~1/3 with a non-`ok` source check.
7. **Hidden-cost flags as data.** Commercial-use bans (Vercel Hobby, Cohere trial), training-on-your-data terms, credits excluding marketplace models, phone/card requirements, egress, account auto-closure (AWS Free plan closes at 6 months), per-seat fees. Today these exist only as prose in a few rows.
8. **Credits tied to costs.** No project links a credit program to the meters it can pay for (e.g. "credits do not cover Claude via marketplace"), or subtracts credits over their expiry window in a cost projection.
9. **Cross-vendor coverage in one model.** Hyperscaler MCPs are single-cloud; LLM datasets are LLM-only; free-tier lists don't price overages. ZeroBudget's single record format spans SaaS, PaaS, IaaS, LLM, and OSS self-host.
10. **Local-first, no account.** AWS MCP needs credentials, Infracost needs an account, Vantage needs bills, AgentDeals defaults to a hosted endpoint. A bundled, versioned catalog plus optional live re-verification avoids all of that.

## 8. Things to deliberately NOT copy

- **Data from unlicensed or incompatible sources.** free-for-dev (none), simonw/llm-prices (none), dakshshah96 (none), charris-msft/azure-pricing-mcp (none), cheahjs copies (none): do not copy text or compiled data. Sourcey data is CC BY 4.0: do not import into the MIT catalog without separate attribution handling; prefer discovery-only. CC0 (mnfst, bootstrapped-credits) and MIT (LiteLLM, AgentDeals, Free-LLM, awesome-free-ai-coding, stack-on-a-budget) are legally reusable, but ZeroBudget's own rule (official sources only) still means re-reading vendor pages instead of importing.
- **Referral/affiliate links and tracked redirects** (AgentDeals `get_referral_code` and `referral_program`, mnfst `go.manifest.build` links, AWS "tracked redeem link"). They create a ranking conflict and hide the official URL.
- **Free-key pooling / multi-account stacking** (Free-LLM Router, Lapwing in open-free-llm-api). ToS risk; contradicts "honest eligibility".
- **Unnormalized "tier" strings and prose limits** as the primary data. Prose may go in `notes`, never in place of numbers.
- **Key-suffix tier encoding** (LiteLLM `..._above_272k_tokens_priority`). Use explicit tier arrays.
- **Ambiguous zeros.** Never encode "unknown" or "self-hosted" as price 0; use `null` and a classification.
- **Preset-scale estimates** (hobby/startup/growth) instead of the user's workload.
- **Vendor-submitted marketing copy** as descriptions (common in free-for-dev).
- **Hosted-only dependency** for core answers; a dead sync job or deleted repo (tokencost, cheahjs, cloudcommunity) should not break ZeroBudget.
- **"Forever"/"permanent" wording.** mnfst and Free-LLM use "permanent"; ZeroBudget describes documented state only.

## 9. Patterns worth adopting (re-implemented, not copied)

- Evidence quotes + table locators per quota (awesome-free-ai-coding) to make re-verification mechanical.
- `source_check` outcome taxonomy (AgentDeals: ok / states_no_terms / unreadable / does_not_name_vendor) as `verification.status` reasons.
- Change log with typed changes (`free_tier_removed`, `limits_reduced`) (AgentDeals) and effective-dated price history (simonw/llm-prices `from_date`/`to_date`).
- Revision digests for citations (Sourcey `offer_id @ revision_digest`).
- "Recommendation first, offers after, offers never re-rank" (AWS contextual-offers skill).
- verified / reported / unverified labels per stated price (frugal).
- `no_round`, "credits pay for model X" and "amount a bootstrapped company actually gets" fields (bootstrapped-credits) as eligibility and coverage predicates.
