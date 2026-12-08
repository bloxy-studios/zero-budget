# Catalog snapshot (generated — do not edit)

Generated from `packages/provider-catalog/data` — 35 plans, 13 programs, verified between 2026-12-08 and 2026-12-08.

**These are leads, not live truth.** Each row was checked against the official source on the date shown; providers change terms without notice. Before recommending, re-open the source URL if you have web access; otherwise label the figure `UNVERIFIED (catalog, <date>)`. "unknown" means the official page did not say.

Columns: free quota = first meters with a documented allowance · card = payment method required · commercial = commercial use on this plan · overage = what happens past the free quota.

## ai-inference

| Plan | Class | Free quota | Overage | Card | Commercial | Verified | Source |
|---|---|---|---|---|---|---|---|
| `cloudflare-workers-ai-free` Cloudflare Workers AI Workers Free | RECURRING_FREE | 10k neuron/day | blocked | no | unknown | verified 2026-12-08 | https://developers.cloudflare.com/workers-ai/platform/pricing/ |
| `google-gemini-api-free` Google Gemini API Free tier | CONDITIONAL_FREE | see record | requires-upgrade/throttled | no | restricted | partially-verified 2026-12-08 | https://aistudio.google.com/docs/pricing |
| `groq-api-free` Groq GroqCloud API Free | RECURRING_FREE | 1k request/day; 200k token/day | throttled | unknown | unknown | partially-verified 2026-12-08 | https://console.groq.com/docs/rate-limits |
| `huggingface-inference-providers-free` Hugging Face Inference Providers Free account | PAID | see record | requires-upgrade | yes | unknown | verified 2026-12-08 | https://huggingface.co/docs/inference-providers/pricing |
| `mistral-api-free-mode` Mistral AI Mistral API (La Plateforme / Studio) Free mode | PAID | see record | requires-upgrade | yes | unknown | partially-verified 2026-12-08 | https://docs.mistral.ai/deployment/laplateforme/tier/ |
| `ollama-self-hosted` Ollama Ollama Self-hosted (open source) | OPEN_SOURCE_SELF_HOSTED | — | — | no | allowed | verified 2026-12-08 | https://github.com/ollama/ollama/blob/main/LICENSE |
| `openrouter-free-models` OpenRouter OpenRouter API Free (:free models) | CONDITIONAL_FREE | 50 request/day | throttled | no | allowed | verified 2026-12-08 | https://openrouter.ai/docs/api-reference/limits |

Key limitations:
- `cloudflare-workers-ai-free`: 10,000 Neurons/day hard cap on Free; upgrade to Workers Paid for more
- `cloudflare-workers-ai-free`: Text generation default rate limit 300 requests/minute
- `google-gemini-api-free`: Free-tier prompts and responses are used to improve Google products; human reviewers may read them ('Used to improve our products: Yes')
- `google-gemini-api-free`: Do not submit sensitive, confidential or personal information to the Unpaid Services (per terms)
- `groq-api-free`: openai/gpt-oss-120b on Free: 30 requests/minute and 8K tokens/minute
- `groq-api-free`: Docs call the table 'a high level summary and there may be exceptions'; exact limits only on the account Limits page
- `huggingface-inference-providers-free`: Free accounts get no included Inference Providers credits; usage requires purchased credits or PRO
- `huggingface-inference-providers-free`: PRO credits ($2/month) are small and shared across all HF compute services
- `mistral-api-free-mode`: No API usage included in Free mode; the former free 'Experiment' API tier is not described in current official docs
- `mistral-api-free-mode`: Pay-as-you-go draws from prepaid credits
- `ollama-self-hosted`: Not free to operate: you pay for your own hardware (GPU/RAM), electricity and hosting
- `ollama-self-hosted`: Throughput and model size are bounded by local hardware
- `openrouter-free-models`: Daily free-model cap rises from 50 to 1,000 only after buying at least $10 of credits (5.5% platform fee on credit purchases on pay-as-you-go)
- `openrouter-free-models`: A negative credit balance can cause 402 errors even for free models

## analytics

| Plan | Class | Free quota | Overage | Card | Commercial | Verified | Source |
|---|---|---|---|---|---|---|---|
| `posthog-free` PostHog PostHog Cloud Free | RECURRING_FREE | 1M other/month; 5k other/month; 1M request/month | unknown | no | unknown | verified 2026-12-08 | https://posthog.com/pricing |

Key limitations:
- `posthog-free`: 1 project
- `posthog-free`: 1-year event data retention

## authentication

| Plan | Class | Free quota | Overage | Card | Commercial | Verified | Source |
|---|---|---|---|---|---|---|---|
| `better-auth-self-hosted` Better Auth Better Auth Open-source framework (self-hosted) | OPEN_SOURCE_SELF_HOSTED | — | — | no | allowed | verified 2026-12-08 | https://github.com/better-auth/better-auth/blob/main/LICENSE.md |
| `clerk-hobby` Clerk Clerk Authentication Hobby (Free) | RECURRING_FREE | 50k MAU/month; 100 other/month | requires-upgrade | no | allowed | verified 2026-12-08 | https://clerk.com/pricing |
| `firebase-authentication-spark` Google Firebase Firebase Authentication Spark (no-cost) | RECURRING_FREE | 50k MAU/month; 50 MAU/month; 3k other/day | requires-upgrade/blocked | no | unknown | verified 2026-12-08 | https://firebase.google.com/pricing |

Key limitations:
- `better-auth-self-hosted`: You host and pay for the database, compute and email/SMS delivery yourself
- `better-auth-self-hosted`: Security patching and operations are your responsibility
- `clerk-hobby`: Clerk branding cannot be removed
- `clerk-hobby`: Fixed 7-day session lifetime; up to 3 social connections
- `firebase-authentication-spark`: SMS/phone authentication is not available on Spark (Blaze only, billed per SMS)
- `firebase-authentication-spark`: With Identity Platform on Spark: 3,000 Tier-1 DAU/day and only 2 Tier-2 DAU/day

## cache-kv

| Plan | Class | Free quota | Overage | Card | Commercial | Verified | Source |
|---|---|---|---|---|---|---|---|
| `upstash-redis-free` Upstash Redis Free | RECURRING_FREE | 500k request/month; 0.25 GB/none; 10 GB-transferred/month | unknown | unknown | unknown | partially-verified 2026-12-08 | https://upstash.com/pricing/redis |

Key limitations:
- `upstash-redis-free`: 1 free database per account
- `upstash-redis-free`: 500K commands/month and 250 MB data

## ci-cd

| Plan | Class | Free quota | Overage | Card | Commercial | Verified | Source |
|---|---|---|---|---|---|---|---|
| `github-actions-free` GitHub Actions GitHub Free | RECURRING_FREE | 12 other/month; 0.5 GB-month/month | billed | no | unknown | verified 2026-12-08 | https://docs.github.com/en/billing/concepts/product-billing/github-actions |

Key limitations:
- `github-actions-free`: Public repos on standard GitHub-hosted runners are free; private repos draw from $12/month included compute
- `github-actions-free`: Without a payment method, private-repo workflows stop when included compute is used

## container-hosting

| Plan | Class | Free quota | Overage | Card | Commercial | Verified | Source |
|---|---|---|---|---|---|---|---|
| `render-web-service-free` Render Web Services Free (Hobby workspace) | RECURRING_FREE | 750 hour/month; 5 GB-transferred/month; 500 build-minute/month | blocked/billed | no | unknown | verified 2026-12-08 | https://render.com/docs/free |

Key limitations:
- `render-web-service-free`: Spins down after 15 minutes without inbound traffic; ~1 minute cold start
- `render-web-service-free`: 0.1 CPU / 512 MB RAM, single instance, no persistent disk

## database-nosql

| Plan | Class | Free quota | Overage | Card | Commercial | Verified | Source |
|---|---|---|---|---|---|---|---|
| `mongodb-atlas-free` MongoDB Atlas Free (M0) | RECURRING_FREE | 0.5 GB/none; 10 GB-transferred/none; 10 GB-transferred/none | blocked/throttled | unknown | unknown | verified 2026-12-08 | https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/ |

Key limitations:
- `mongodb-atlas-free`: 100 operations per second; excess is throttled with 1-second cooldowns
- `mongodb-atlas-free`: Max 500 connections; shared RAM/vCPU

## database-postgres

| Plan | Class | Free quota | Overage | Card | Commercial | Verified | Source |
|---|---|---|---|---|---|---|---|
| `neon-postgres-free` Neon Postgres Free | RECURRING_FREE | 100 other/month; 1 GB/none; 5 GB-transferred/month | blocked | no | unknown | verified 2026-12-08 | https://neon.com/pricing |
| `render-postgres-free` Render Postgres Free | FREE_TRIAL | 1 GB/none | blocked | no | unknown | verified 2026-12-08 | https://render.com/docs/free |
| `supabase-platform-free` Supabase Platform Free | RECURRING_FREE | 0.5 GB/none; 50k MAU/month; 5 GB-transferred/month | blocked | unknown | unknown | partially-verified 2026-12-08 | https://supabase.com/pricing |

Key limitations:
- `neon-postgres-free`: Scale-to-zero after 5 minutes idle cannot be disabled (cold starts)
- `neon-postgres-free`: Autoscaling capped at 2 CU (8 GB RAM)
- `render-postgres-free`: Expires 30 days after creation; deleted after a further 14-day grace period
- `render-postgres-free`: Fixed 1 GB storage, 256 MB RAM
- `supabase-platform-free`: Projects pause after 7 days of inactivity
- `supabase-platform-free`: Max 2 active free projects (across orgs where you are Owner/Admin)

## database-sqlite

| Plan | Class | Free quota | Overage | Card | Commercial | Verified | Source |
|---|---|---|---|---|---|---|---|
| `cloudflare-d1-free` Cloudflare D1 Workers Free | RECURRING_FREE | 5M row-read/day; 100k row-written/day; 5 GB/none | blocked | unknown | unknown | verified 2026-12-08 | https://developers.cloudflare.com/d1/platform/pricing/ |
| `turso-database-free` Turso Database Free | RECURRING_FREE | 5 GB/none; 500M row-read/month; 10M row-written/month | unknown | no | unknown | partially-verified 2026-12-08 | https://turso.tech/pricing |

Key limitations:
- `cloudflare-d1-free`: 500 MB maximum per database on Free
- `cloudflare-d1-free`: 10 databases per account on Free
- `turso-database-free`: Up to 100 databases
- `turso-database-free`: Point-in-time restore limited to 1 day

## dns-domains

| Plan | Class | Free quota | Overage | Card | Commercial | Verified | Source |
|---|---|---|---|---|---|---|---|
| `cloudflare-dns-registrar` Cloudflare DNS + Registrar Free DNS / at-cost Registrar | PAID | see record | unknown/billed | unknown | unknown | verified 2026-12-08 | https://www.cloudflare.com/products/registrar/ |

Key limitations:
- `cloudflare-dns-registrar`: Domains are never free: registration and renewal are charged at registry + ICANN cost
- `cloudflare-dns-registrar`: No .com price published on official pages reviewed; price set by the registry (Verisign for .com)

## email

| Plan | Class | Free quota | Overage | Card | Commercial | Verified | Source |
|---|---|---|---|---|---|---|---|
| `brevo-free` Brevo Marketing & Transactional Email Free | RECURRING_FREE | 300 email/day | blocked | no | unknown | verified 2026-12-08 | https://www.brevo.com/pricing/ |
| `resend-transactional-free` Resend Transactional Email Free | RECURRING_FREE | 3k email/month; 100 email/day | requires-upgrade/blocked | unknown | unknown | verified 2026-12-08 | https://resend.com/pricing |

Key limitations:
- `brevo-free`: 300 emails/day shared between campaigns and transactional
- `brevo-free`: Account must be approved before sending ('Once we approve your account for sending')
- `resend-transactional-free`: 100 emails/day cap on Free
- `resend-transactional-free`: 3 domains

## object-storage

| Plan | Class | Free quota | Overage | Card | Commercial | Verified | Source |
|---|---|---|---|---|---|---|---|
| `backblaze-b2-free` Backblaze B2 Cloud Storage Pay-as-you-go (first 10 GB free) | RECURRING_FREE | 10 GB-month/month; 2.5k request/day | billed | unknown | unknown | partially-verified 2026-12-08 | https://www.backblaze.com/cloud-storage/pricing |
| `cloudflare-r2-free` Cloudflare R2 Free tier (Standard storage) | RECURRING_FREE | 10 GB-month/month; 1M request/month; 10M request/month | billed | yes | unknown | verified 2026-12-08 | https://developers.cloudflare.com/r2/pricing/ |

Key limitations:
- `backblaze-b2-free`: Only 10 GB free storage
- `backblaze-b2-free`: Free egress limited to 3x average monthly storage
- `cloudflare-r2-free`: Requires an R2 subscription via checkout before use; usage beyond the free tier is billed monthly
- `cloudflare-r2-free`: Free tier excludes Infrequent Access storage (which also has a 30-day minimum storage duration)

## observability

| Plan | Class | Free quota | Overage | Card | Commercial | Verified | Source |
|---|---|---|---|---|---|---|---|
| `grafana-cloud-free` Grafana Labs Grafana Cloud Free | RECURRING_FREE | 10k other/month; 50 GB/month; 50 GB/month | unknown | no | unknown | verified 2026-12-08 | https://grafana.com/pricing/ |
| `sentry-developer` Sentry Sentry Developer (Free) | RECURRING_FREE | 5k other/month; 5M other/month; 50 other/month | unknown | no | unknown | partially-verified 2026-12-08 | https://sentry.io/pricing/ |

Key limitations:
- `grafana-cloud-free`: 14-day retention for metrics, logs, traces, profiles and k6 tests
- `grafana-cloud-free`: 3 active Grafana visualization users, 3 IRM users, 3 AI Assistant users per month
- `sentry-developer`: Single user only
- `sentry-developer`: 30-day lookback retention

## other

| Plan | Class | Free quota | Overage | Card | Commercial | Verified | Source |
|---|---|---|---|---|---|---|---|
| `aws-account-free-plan` Amazon Web Services AWS Free Tier Free account plan | CREDIT_BASED | 100 other/lifetime; 100 other/lifetime | requires-upgrade | no | unknown | verified 2026-12-08 | https://aws.amazon.com/free/ |

Key limitations:
- `aws-account-free-plan`: Account closes after 6 months or when credits run out; data deleted after 90 days unless upgraded
- `aws-account-free-plan`: Free plan excludes services that could rapidly deplete credits (e.g., Savings Plans, Reserved Instances)

## serverless-compute

| Plan | Class | Free quota | Overage | Card | Commercial | Verified | Source |
|---|---|---|---|---|---|---|---|
| `cloudflare-workers-free` Cloudflare Workers Free | RECURRING_FREE | 100k request/day; 10 other/none; 100k request/day | blocked | unknown | unknown | verified 2026-12-08 | https://developers.cloudflare.com/workers/platform/pricing/ |

Key limitations:
- `cloudflare-workers-free`: 10 ms CPU time per invocation on Free
- `cloudflare-workers-free`: 100,000 requests/day account-wide (shared with Pages Functions); Error 1027 when exceeded

## static-hosting

| Plan | Class | Free quota | Overage | Card | Commercial | Verified | Source |
|---|---|---|---|---|---|---|---|
| `cloudflare-pages-free` Cloudflare Pages Free | RECURRING_FREE | 500 other/month; 100k request/day | blocked | unknown | unknown | partially-verified 2026-12-08 | https://developers.cloudflare.com/pages/platform/limits/ |
| `github-pages-free` GitHub Pages Free | RECURRING_FREE | 100 GB-transferred/month; 10 other/none; 1 GB/none | unknown/throttled/blocked | no | restricted | verified 2026-12-08 | https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits |
| `netlify-platform-free` Netlify Platform Free | RECURRING_FREE | 300 other/month | blocked | unknown | unknown | partially-verified 2026-12-08 | https://www.netlify.com/pricing/ |
| `vercel-platform-hobby` Vercel Platform Hobby | RECURRING_FREE | 100 GB-transferred/month; 10 GB-transferred/month; 1M request/month | blocked | no | prohibited | verified 2026-12-08 | https://vercel.com/pricing |

Key limitations:
- `cloudflare-pages-free`: 500 builds/month and only 1 concurrent build
- `cloudflare-pages-free`: 20,000 files per site; 25 MiB max per asset
- `github-pages-free`: Not allowed as free hosting for an online business, e-commerce site, or commercial SaaS
- `github-pages-free`: On GitHub Free, the source repository must be public
- `netlify-platform-free`: Credit-based: 300 credits/month hard cap; all sites pause when exhausted
- `netlify-platform-free`: Each production deploy costs 15 credits (max 20 deploys/month if nothing else is used)
- `vercel-platform-hobby`: Terms of Service s.4: Hobby may only be used for personal or non-commercial use
- `vercel-platform-hobby`: Exceeding included usage can pause the team; paused teams do not auto-resume

## vm-compute

| Plan | Class | Free quota | Overage | Card | Commercial | Verified | Source |
|---|---|---|---|---|---|---|---|
| `google-cloud-free-tier` Google Cloud Free Tier Always Free | RECURRING_FREE | 30 GB-month/month; 1 GB-transferred/month; 5 GB-month/month | billed | yes | unknown | partially-verified 2026-12-08 | https://docs.cloud.google.com/free/docs/free-cloud-features |
| `oracle-oci-always-free` Oracle Oracle Cloud Infrastructure Always Free | RECURRING_FREE | 2 other/none; 1.5k other/month; 9k GB-hour/month | requires-upgrade | yes | unknown | verified 2026-12-08 | https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm |

Key limitations:
- `google-cloud-free-tier`: Requires a Cloud Billing account (payment method); usage beyond limits is billed on Paid accounts
- `google-cloud-free-tier`: Free e2-micro only in three US regions; GPUs/TPUs excluded
- `oracle-oci-always-free`: Credit card + mobile number required for signup for most users (not charged unless you upgrade)
- `oracle-oci-always-free`: Idle instances may be reclaimed (95th pct CPU, network, and A1 memory all <20% over 7 days)

## Credit, student and developer programs

| Program | Class | Benefit | Accepting | Card | Verified | Source |
|---|---|---|---|---|---|---|
| `anthropic-ai-for-science` Anthropic AI for Science Program | CREDIT_BASED | Free Claude API credits for researchers on high-impact scientific projects (particular focus on biology and life sciences; now welcoming natural sciences and math). Amount conflicts across official sources: support article says 'up to $20,000 in API credits ... for a 6-month period'; Anthropic's 27 Aug 2026 announcement says 'up to $50,000 in credits per project'. Credits cover API use of the standard model suite only. | yes | unknown | partially-verified 2026-12-08 | https://docs.google.com/forms/d/e/1FAIpQLSfwDGfVg2lHJ0cc0oF_ilEnjvr_r4_paYi7VLlr5cLNXASdvA/viewform |
| `aws-activate-founders` AWS Activate Founders | CREDIT_BASED | Up to $5,000 USD in AWS Activate Credits. Official page: "Start with $1,000 USD in Activate Credits. Select participants may qualify for additional credits up to $5,000." Credits apply automatically to AWS Eligible Services and are also redeemable for third-party models on Amazon Bedrock. Credits have expiration dates (visible in the Billing and Cost Management console) but no fixed validity period is published. | yes | yes | verified 2026-12-08 | https://startups.aws.com/join?destination=/credits/apply |
| `aws-activate-portfolio` AWS Activate Portfolio | CREDIT_BASED | Up to $200,000 USD in AWS Activate Credits for pre-Series B startups with an Org ID from an AWS Activate Provider (accelerator, angel investor, or VC firm). Credits apply automatically to AWS Eligible Services and are also redeemable for third-party models on Amazon Bedrock. A separate invite-only tier ($200,000+) exists for startups ready to scale post-Portfolio. | yes | yes | verified 2026-12-08 | https://startups.aws.com/join?destination=/credits/apply |
| `azure-for-students` Azure for Students | CREDIT_BASED | $100 in Azure credits to be used within the first 12 months, no credit card required; plus free monthly amounts of 20+ popular services for 12 months (new Azure customers only) and 65+ always-free services. | yes | no | verified 2026-12-08 | https://azure.microsoft.com/en-us/free/students |
| `cloudflare-for-startups` Cloudflare for Startups | CREDIT_BASED | Up to $350k in credits by tier: Tier 3 $10k (bootstrapped or self-funded, under $1M raised, no minimum funding required); Tier 2 $100k (under $5M raised, funded by an affiliated partner); Tier 1 $350k ($5M+ raised, funded by an affiliated partner). Credits cover usage-based services (Workers, Workers for Platforms, Durable Objects, Workflows, KV, D1, Queues, Vectorize, R2 (capped), Pages, Images, Stream, Cache Reserve, Argo Smart Routing). Valid for one year or until fully consumed, whichever comes first. | yes | yes | partially-verified 2026-12-08 | https://www.cloudflare.com/lp/startups |
| `github-copilot-pro-free-teachers-maintainers` Free GitHub Copilot Pro for verified teachers and popular open-source maintainers | CONDITIONAL_FREE | Free access to the GitHub Copilot Pro plan for (a) verified teachers on GitHub Education or (b) maintainers of popular open-source repositories. Eligibility is re-evaluated every month. Distinct from the student benefit: verified students receive the 'GitHub Copilot Student' plan via the Student Developer Pack, not Copilot Pro. | yes | unknown | verified 2026-12-08 | https://docs.github.com/en/copilot/how-tos/manage-your-account/get-free-access-to-copilot-pro |
| `github-student-developer-pack` GitHub Student Developer Pack (GitHub Education for students) | CONDITIONAL_FREE | Bundle of free or discounted partner offers for verified students, e.g. GitHub Pro while a student, GitHub Copilot Student (unlimited code completions plus an allowance of GitHub AI Credits, limited chat/agent usage with auto model selection only), Azure for Students ($100 credit, ages 18+) or Microsoft Azure for ages 13-17, Heroku ($13 USD/month for 24 months), domains (Namecheap .me, Name.com, .TECH) and more. Each partner offer has its own terms and duration; no single cash credit amount. | yes | unknown | verified 2026-12-08 | https://github.com/settings/education/benefits |
| `google-for-startups-cloud-start` Google for Startups Cloud Program - Start tier | CREDIT_BASED | Start tier: up to $2,000 USD in Google Cloud credits, valid for one year, plus $200 Google Skills credits; Google Workspace Business Plus at no extra cost for 12 months for new signups. Funded tiers (not this record): Scale tier up to $200,000 USD over two years (Year 1: 100% up to $100,000; Year 2: 20% up to an additional $100,000) and Scale AI up to $350,000 USD (Year 1 for AI-first startups: 100% up to $250,000), for startups with verifiable Pre-Seed to Series A funding. | yes | unknown | verified 2026-12-08 | https://cloud.google.com/startup/apply |
| `microsoft-for-startups` Microsoft for Startups | CREDIT_BASED | Up to $150,000 in Azure Startup credits unlocked over time via milestones (applied to an Azure Sponsorship subscription). Standard path (no investor code): Milestone 1 $200 available for up to 90 days from sign-up; Milestone 2 $5,000 after business verification, available up to 180 days; Milestone 3 $25,000 (5+ Azure workloads sustained 60 days) with a one-time two-year period to use credits; Milestone 4 $50,000; Milestone 5 $150,000 (~$3,000/month Azure usage sustained 60 days). Investor Network path (10-character referral code): $1,000 starter credits at sign-up, expanded credits after approval, benefit period two years from approval. | yes | yes | partially-verified 2026-12-08 | https://startups.microsoft.com |
| `mongodb-for-startups` MongoDB for Startups | CREDIT_BASED | Up to $15,000 in MongoDB Atlas credits; amount depends on the startup's stage and investment partner (VC or accelerator). Tiers: Inspire (bootstrapped, baseline credits), Grow, Innovate, Scale (maximum credits); per-tier dollar amounts not published. Validity from promo-code activation: six months for $500 credits, 12 months for credits above $500. | yes | unknown | verified 2026-12-08 | https://www.mongodb.com/solutions/startups#startups |
| `neon-startups-self-funded` Neon Credits for Startups - Self-Funded track | CREDIT_BASED | Self-Funded track: up to $1,000 in Neon credits, onboarding support from the Neon product team, and early access to new Neon features. Credits valid for 12 months from the date of acceptance. (Separate Venture-Backed track, not this record: up to $200K in Neon and Databricks credits for VC-backed startups with at least $1M in funding or participants in recognized accelerators.) | yes | unknown | verified 2026-12-08 | https://neon.com/startups#startups-form |
| `nvidia-inception` NVIDIA Inception | CONDITIONAL_FREE | Free membership program for AI startups (no application, membership, or equity fees). Benefits are non-cash: free self-paced Deep Learning Institute courses and discounted workshops, preferred pricing (rebate on supplier price) on select NVIDIA hardware/software, exclusive partner offers, access to free cloud credits from NVIDIA and partners (amounts not published), investor networking (VC Alliance), and co-marketing. | yes | unknown | verified 2026-12-08 | https://programs.nvidia.com/phoenix/application |
| `openai-researcher-access-program` OpenAI Researcher Access Program | CREDIT_BASED | Up to $1,000 of OpenAI API credits for research on responsible AI deployment, risk mitigation, and societal impacts (e.g. alignment, fairness, misuse potential, economic impacts). Credits valid 12 months (for Japanese users, grants dated after 13 Nov 2026 are valid 180 days) and usable on publicly available models. | yes | unknown | verified 2026-12-08 | https://openai.smapply.org/prog/openai_researcher_access_program/ |

Eligibility conditions per program are in the catalog records (`get_provider_details` / `zerobudget details`). Never treat a program as actionable without checking them.
