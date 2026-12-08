# zero-budget-mcp (Claude Code plugin)

Optional companion to the `zero-budget` skill. Starts the ZeroBudget MCP server over stdio with
`node` (Node.js 20+). The server is a single generated file (`server/zero-budget-mcp.mjs`, built from
`packages/mcp-server` by `pnpm build`), so no `npm install` is needed.

Tools: `search_providers`, `get_provider_details`, `calculate_cost`, `compare_providers`, `check_budget`,
`check_eligibility`, `estimate_scaling`, `validate_evidence`, `generate_cost_report`. All are read-only and
offline. Outbound URL checks for `validate_evidence` stay off unless you set
`ZEROBUDGET_ENABLE_URL_CHECKS=1` in the environment that launches Claude Code. No telemetry is collected.

Install: `claude plugin install zero-budget-mcp@zero-budget` (after adding the marketplace). See the
repository README for full instructions.
