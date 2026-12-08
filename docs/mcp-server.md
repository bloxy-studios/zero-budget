# ZeroBudget MCP server

Optional, local, read-only. It gives any MCP client deterministic cost calculations over a dated,
source-cited catalog. It never calls an LLM, never creates accounts, never touches billing.

## Run it

| Method | Command |
|---|---|
| Claude Code plugin | `claude plugin install zero-budget-mcp@zero-budget` (after `claude plugin marketplace add bloxy-studios/zero-budget`) |
| From a clone | `pnpm install && pnpm build && node packages/mcp-server/dist/zero-budget-mcp.mjs` |
| From a release | download `zero-budget-mcp-claude-code-plugin-v*.zip`, run `node server/zero-budget-mcp.mjs` |
| npm (`npx zero-budget-mcp`) | **Not published yet** — publishing requires the maintainer's authorization. |

Generic MCP client configuration (stdio):

```json
{
  "mcpServers": {
    "zero-budget": { "command": "node", "args": ["/absolute/path/to/zero-budget-mcp.mjs"] }
  }
}
```

Requires Node.js ≥ 20.19. The file is a single bundle: no `node_modules` needed.

## Tools

| Tool | Purpose | Key inputs |
|---|---|---|
| `search_providers` | Filter catalog plans/programs. Discovery only — results carry verification dates and staleness flags. | `query`, `kind`, `categories`, `classifications`, `region`, `requireCommercialUse`, `noPaymentMethod`, `capabilities`, `verifiedOnly`, `records` (user-supplied) |
| `get_provider_details` | Full record: meters, terms, eligibility, sources, freshness. | `id` |
| `calculate_cost` | Monthly/annual cost of one plan for a monthly usage profile. | `planId` or `plan`, `usage`, `currency`, `exchangeRates`, `peakDayFactor` |
| `compare_providers` | Hard constraints first, then weighted scores (cost computed; other criteria caller-supplied). | `candidates[]`, `hardConstraints`, `weights` |
| `check_budget` | Whole architecture vs budget; credits simulated month by month. Verdict + blockers/conditions/unknowns. | `budget`, `lineItems[]`, `credits[]`, `constraints`, `exchangeRates` |
| `check_eligibility` | Programs vs a self-reported profile, with per-condition reasons. | `profile`, `programIds`, `programs` |
| `estimate_scaling` | Costs at 0.5×–100× workload and the multiplier at which each free quota runs out. | `lineItems[]`, `multipliers`, `fixedMeters` |
| `validate_evidence` | Structure/freshness/officialness checks of pricing evidence; optional reachability check. | `items[]`, `catalogIds`, `maxAgeDays`, `checkUrls` |
| `generate_cost_report` | JSON + Markdown report in the standard ZeroBudget format. | `check_budget` input + `project`, `requirements`, `roadmap`, `alternatives`, `sources` |

Exact input schemas: `schemas/tools/*.input.schema.json`, or `zerobudget <command> --schema`.

Every response is the envelope `{ ok, tool, result?, error? }` (declared as the tool `outputSchema`,
returned as `structuredContent`). Invalid input returns `isError: true` with field-level messages.

## Configuration (operator environment only — never tool input)

| Variable | Effect |
|---|---|
| `ZEROBUDGET_ENABLE_URL_CHECKS=1` | Allows `validate_evidence` to send HTTPS HEAD (or 1-byte ranged GET) requests to check that cited sources are reachable. Off by default. |
| `ZEROBUDGET_CATALOG_DIR=/path` | Loads extra `*.json` records from one directory (non-recursive, ≤ 500 files, ≤ 1 MB each). Invalid records are logged to stderr and ignored. |

## Security controls

- stdio only; no HTTP listener. (Streamable HTTP was deliberately not implemented: an unauthenticated
  public endpoint with URL fetching would be an SSRF risk, and nothing needs it yet.)
- All inputs validated with zod; size limits on arrays, strings, quantities, horizons and scaling levels.
- URL checks: https only, port 443 only, no credentials in URLs, local hostnames refused, every DNS answer
  validated **at connect time** (private, loopback, link-local, CGNAT, multicast, documentation,
  NAT64-embedded and IPv4-mapped addresses refused), redirects followed manually (max 3) with every hop
  re-validated, 8 s timeout, bodies never read, at most 25 URLs per call.
- Output passes through secret redaction (API keys, tokens, JWTs, private keys, credentials in URLs).
- No shell execution, no file reads based on tool input, no telemetry; logs go to stderr.

## Testing

`pnpm test` runs unit tests for the network guard (address classification, DNS-rebinding refusal,
redirect re-validation), the tool layer against the real bundled catalog, and integration tests that
spawn the **built** server and speak JSON-RPC over stdio (initialize → tools/list → tools/call).
