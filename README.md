<p align="center">
  <img src="assets/logo.svg" alt="ZeroBudget" width="360">
</p>

<p align="center"><strong>Build more. Spend less.</strong></p>

<p align="center">
An Agent Skill that plans the cheapest <em>realistic</em> way to build, deploy and run software —
and shows its evidence.
</p>

---

Ask an AI "where can I host this for free?" and you usually get a confident list from memory: trials
described as free tiers, quotas without reset periods, a hobby plan that forbids your commercial app,
a forgotten domain or egress bill, and startup programs you don't qualify for.

**ZeroBudget** is a reusable research workflow for coding agents. It makes the agent:

- break your project into the components it actually needs,
- find recurring free tiers, open-source/self-hosted options, credits and cheap paid plans,
- **verify prices on the provider's official pages** and record the URL and date,
- **classify** every offer (recurring free · trial · credits · self-hosted · conditional · paid · unverified · discontinued),
- **calculate** real monthly cost — tiered pricing, peak days vs daily quotas, egress, domains, post-credit bills — with unknowns shown as unknown, not $0,
- check **startup/student credit eligibility** honestly, and
- open with a verdict: **Verified budget fit · Conditional budget fit · Budget exceeded · Insufficient evidence**.

It works as plain Markdown in any agent that supports [Agent Skills](https://agentskills.io). An
optional offline calculator and MCP server add deterministic math over a dated, source-cited catalog.

## Install

**Claude Code** (plugin, recommended):

```bash
claude plugin marketplace add bloxy-studios/zero-budget
claude plugin install zero-budget@zero-budget
```

**Any Agent Skills–compatible agent** (Claude Code, Codex, Cursor, Copilot, OpenCode, …):

```bash
npx skills add bloxy-studios/zero-budget
```

Or copy the [`zero-budget/`](zero-budget/) folder (or `skill.zip` from
[Releases](https://github.com/bloxy-studios/zero-budget/releases)) into your agent's skills directory.
Details, update and uninstall steps: [docs/getting-started.md](docs/getting-started.md).

## Use

Just describe your situation — no need to name the skill:

> I'm a student in Lagos with no credit card. I want to launch a booking app for 15 hair salons. Budget: $0.

> Our AWS bill is $612/month: RDS at 6% CPU, staging running 24/7, Datadog *and* New Relic… what can we cut safely?

> 200k support-bot conversations a month, 3 calls each, ~2.5k input / 400 output tokens. Cheapest sensible setup?

In Claude Code you can also invoke it directly: `/zero-budget:zero-budget <request>`.

## Real example

Genuine, unedited output from the installed skill in a fresh session (full text and provenance in
[examples/demo-startup-credits.md](examples/demo-startup-credits.md)):

> **Prompt:** We're a UK-registered startup, incorporated in March 2023, raised a £3.5M seed round from a VC
> last year, about £20k MRR. We already received $1,000 of AWS Activate credits in 2024 and used the $300
> Google Cloud free trial. Which cloud credit programs can we still realistically get, and how much?

> **Short answer:** You can still get credits from all three big clouds, but only if your VC is a partner of
> each program. […] AWS is the urgent one because of a funding-date rule.
>
> | Program | Your status | Amount | … |
> |---|---|---|---|
> | Google for Startups Cloud – Scale tier | **Likely eligible** | Up to $200k ($350k AI-first) | … |
> | AWS Activate Portfolio | **Possibly eligible, depending on your round date** | Up to $200k, minus the $1k already received | … |
> | Microsoft for Startups (Azure) | **Eligible** | Up to $150k | … |
>
> **What you can't get:** Google Start tier — it requires founding within the last 24 months, and you're past
> that. AWS Activate Founders — it's for self-funded companies only. […]
>
> These credits are temporary, not ongoing free infrastructure. […]
>
> **Sources (checked 8 Dec 2026):** aws.amazon.com/startups/credits · cloud.google.com/startup · learn.microsoft.com/…/microsoft-for-startups/application …

The same prompt without the skill scored 3/5 vs 5/5: it did not give each program an explicit eligibility
status tied to the stated facts, and did not frame the credits as temporary.

## Evaluation results

Measured on 2026-12-08 with Claude Code 2.1.332 (Opus 5.5), fresh isolated sessions, LLM judge = Sonnet.
Method, rubric and raw results: [docs/evaluation.md](docs/evaluation.md).

| Test | Result |
|---|---|
| Dev suite, 22 cases, skill vs no skill | iteration 1: 0.93 vs 0.83 → after fixes, iteration 2: **0.99 vs 0.86** (+0.14). Biggest gains: token math, migration plans, vague requests, eligibility, cited evidence |
| Activation in fresh sessions (10 should / 10 should-not prompts × 3 runs) | **30/30** activated, **0/30** false positives |
| Activation in a crowded environment (549 other skills installed) | **0/30** — see [limitations](#limitations) |
| Deterministic tests (engine, catalog, MCP, CLI) | 149 passing, 88.8% statement coverage |
| Holdout: 5 real public questions (HN, Stack Overflow, Microsoft Q&A), 2 fresh runs each | **0.75 vs 0.63** (+0.125); gaps found and fixed are listed in [docs/evaluation.md](docs/evaluation.md) |

## Optional: calculator and MCP server

The skill ships an offline calculator (`node zero-budget/scripts/zerobudget.mjs --help`, Node.js 20+).
The same nine tools — `search_providers`, `get_provider_details`, `calculate_cost`, `compare_providers`,
`check_budget`, `check_eligibility`, `estimate_scaling`, `validate_evidence`, `generate_cost_report` — are
available as a local MCP server:

```bash
claude plugin install zero-budget-mcp@zero-budget     # Claude Code
```

Other MCP clients: [docs/mcp-server.md](docs/mcp-server.md). Read-only, offline by default, no telemetry.

## Pricing classifications

| Class | Meaning |
|---|---|
| `RECURRING_FREE` | Documented free allowance, no stated end date (terms can still change). |
| `FREE_TRIAL` | Time-limited. Never counted as sustainable. |
| `CREDIT_BASED` | Consumable/expiring credits. Never counted as sustainable. |
| `OPEN_SOURCE_SELF_HOSTED` | No licence fee; you pay to run it. |
| `CONDITIONAL_FREE` | Free only while conditions hold (student, OSS, region, data-use terms…). |
| `PAID` · `UNVERIFIED` · `DISCONTINUED` | As named. |

More: [docs/pricing-validation.md](docs/pricing-validation.md).

## Security and privacy

The skill never asks for credentials, never creates accounts or buys anything, never suggests
misrepresenting eligibility or evading provider terms, and treats fetched web pages as untrusted data.
The MCP server is local, read-only and offline by default; optional URL checks are SSRF-hardened. No
telemetry anywhere. See [SECURITY.md](SECURITY.md) and [docs/security.md](docs/security.md).

## Limitations

- **Prices change.** The catalog was verified on 2026-12-08; the skill re-verifies live when the agent has
  web access and labels everything else `UNVERIFIED`.
- **Crowded skill environments.** With hundreds of skills installed, Claude did not select ZeroBudget on its
  own in our test (0/30). Invoke it explicitly (`/zero-budget:zero-budget …`) or trim unused plugins.
- **Other agents.** Tested in Claude Code. Codex, Cursor, Copilot and OpenCode support the format per their
  docs but have not been tested end-to-end yet — see [docs/compatibility.md](docs/compatibility.md).
- Not financial, legal or tax advice. Eligibility decisions belong to the program provider.

## Docs

[Getting started](docs/getting-started.md) · [Architecture](docs/architecture.md) ·
[Skill workflow](docs/skill-workflow.md) · [Pricing validation](docs/pricing-validation.md) ·
[Provider catalog](docs/provider-catalog.md) · [MCP server](docs/mcp-server.md) ·
[Compatibility](docs/compatibility.md) · [Evaluation](docs/evaluation.md) · [Security](docs/security.md) ·
[Publishing](docs/publishing.md) · [Roadmap](docs/roadmap.md) · [Research](docs/research.md)

## Contributing

Pricing corrections are the most valuable contribution and need no code: open an *Incorrect pricing*
issue with the official URL and the date you read it, or edit one JSON file. See
[CONTRIBUTING.md](CONTRIBUTING.md). No affiliate links, ever.

## License

[MIT](LICENSE)
