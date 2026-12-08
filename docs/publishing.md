# Publishing and registries

Status as of 2026-12-08. "Prepared" = artifacts built and validated locally; "Pending" = requires an
owner action (account, verification, payment, or review) that has not happened.

| Registry | How | Requirements | Cost | Status |
|---|---|---|---|---|
| GitHub (source of truth) | `github.com/bloxy-studios/zero-budget` | Public repo | Free | See [handshake-submission.md](handshake-submission.md) |
| Claude Code (self-hosted marketplace) | `claude plugin marketplace add bloxy-studios/zero-budget` | `.claude-plugin/marketplace.json` at repo root | Free | Prepared (validated with `claude plugin validate`) |
| Anthropic plugin directory | https://claude.ai/directory/manage (developer portal) | GitHub repo, paid claude.ai plan, README ≥ 40 words, icon 512–2048 px, safety scan + policy review | Plan required | Pending (owner submission) |
| skills.sh | Automatic: listed after installs via `npx skills add owner/repo` (telemetry) | Public repo | Free | Live once the repo is public; no submission form exists |
| OpenAI Plugins Directory | Upload ZIP at https://platform.openai.com/plugins | Verified individual/business developer; skills-only ZIP: `dist/zero-budget-openai-plugin-v*.zip`. Remote MCP would need a public HTTPS server + domain verification (not provided). | None documented | Prepared; pending owner verification + review |
| Cursor Marketplace | https://cursor.com/marketplace/publish | Public open-source repo with `.cursor-plugin` manifest; manual review; curated | Not stated | Prepared as zip (`dist/zero-budget-cursor-plugin-v*.zip`); repo-layout submission pending |
| GitHub `gh skill` | `gh skill publish` | Agent Skills spec; adds `agent-skills` topic + release | Free | Pending (owner) |
| SkillMD (skillmd.com) | `/publish` or `skillmd` CLI | Free account, automated safety review | Free | Pending (owner account) |
| SkillsMD (skillsmd.dev) | owner/repo form or `agent-skills` topic indexing | Uses lowercase `skill.md` (compatibility unconfirmed) | Not documented | Pending |
| AgenticSkills (agenticskills.io/submit) | Web form | Selective AI + human review | Free | Pending (owner) |
| MCP Registry | `mcp-publisher login github` + `publish` | Package must be on public npm with `mcpName: io.github.bloxy-studios/zero-budget`; `server.json` | Free (none stated) | Pending: npm publication not authorized |
| npm (`zero-budget-mcp`) | release workflow, opt-in (`NPM_PUBLISH=true` + `NPM_TOKEN`) | Owner authorization | Free | Not published |

Release archives (built by `pnpm dist`, attached to GitHub releases with `SHA256SUMS`):
`skill.zip`, `zero-budget-claude-code-plugin-v*.zip`, `zero-budget-mcp-claude-code-plugin-v*.zip`,
`zero-budget-openai-plugin-v*.zip`, `zero-budget-openai-plugin-local-mcp-v*.zip`,
`zero-budget-cursor-plugin-v*.zip`, `zero-budget-cursor-plugin-local-mcp-v*.zip`.

Do not manipulate install counts, stars, rankings or reviews.
