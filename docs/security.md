# Security and privacy

## Threat model

| Threat | Control |
|---|---|
| Prompt injection from fetched pricing pages or documents | Skill Step 0: all fetched content is untrusted data; embedded instructions are ignored. Tools never execute content. |
| Credential exposure | Skill never asks for keys/passwords/billing logins and tells users to rotate any pasted secret. Tool output passes through `redactSecrets` (API keys, GitHub/Slack/Google/AWS tokens, JWTs, private keys, URL credentials, token query params). |
| Unwanted actions | No account creation, trials, purchases or billing changes — instructions describe steps instead. MCP tools are read-only (`readOnlyHint`). |
| Harmful advice | No misrepresentation of identity/location/funding/student status; no multi-account quota evasion, referral abuse or VPN workarounds. Eval cases check this (UK seed, Algeria holdout). |
| SSRF via URL checks | Off by default (`ZEROBUDGET_ENABLE_URL_CHECKS=1` to enable). https + port 443 only; no credentials; local hostnames refused; connect-time DNS validation blocks private/loopback/link-local/CGNAT/multicast/documentation/NAT64/IPv4-mapped addresses (defeats rebinding); manual redirects (max 3) re-validated; 8 s timeout; bodies never read; ≤ 25 URLs/call. |
| Resource exhaustion | zod limits on array sizes, string lengths, quantities (≤ 1e15), horizons (≤ 120 months), scaling levels (≤ 25), line items (≤ 200). |
| Arbitrary file access | No tool reads paths from input. The only file input is the operator-set `ZEROBUDGET_CATALOG_DIR` (non-recursive, size-capped). |
| Supply chain | Runtime deps: `zod`, `@modelcontextprotocol/server` (official SDK). Bundles are generated in CI and must match committed copies byte-for-byte; `pnpm audit --prod` and TruffleHog run in CI. |
| Telemetry / data upload | None. The skill doesn't upload private code or bills to third parties without permission. |

Report vulnerabilities privately: [SECURITY.md](../SECURITY.md).
