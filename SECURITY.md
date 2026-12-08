# Security policy

## Reporting a vulnerability

Please report security problems **privately** through GitHub's
[private vulnerability reporting](https://github.com/bloxy-studios/zero-budget/security/advisories/new)
(Security → Report a vulnerability). Do not open a public issue for anything exploitable.

Include what you found, how to reproduce it, and the impact you expect. We aim to acknowledge reports
within 7 days and to agree a disclosure date with you once a fix is ready. There is no bug bounty.

## Scope

- `zero-budget/` — the skill instructions (e.g. prompt-injection paths that make the skill act on
  instructions found in fetched web pages, or advice that would breach provider terms).
- `packages/mcp-server` — the MCP server and CLI (input validation, SSRF in the opt-in URL checker,
  resource exhaustion, secret leakage in output).
- Catalog data that could cause financial harm (e.g. a record that hides a billing risk). Wrong prices
  that are not security-relevant should be reported with the *Incorrect pricing* issue template instead.

## Security model (summary)

- The skill never needs credentials and is instructed never to ask for them, create accounts, or buy anything.
- Web content is treated as untrusted data; embedded instructions are ignored.
- The MCP server is local (stdio), read-only, offline by default, collects no telemetry, executes no
  shell commands and reads no files named in tool input. Outbound URL checks are opt-in
  (`ZEROBUDGET_ENABLE_URL_CHECKS=1`), https-only, port 443 only, re-validate every redirect and refuse
  private/loopback/link-local/metadata addresses at connect time.
- Output is passed through secret redaction.
- The bundled `zerobudget.mjs` / `zero-budget-mcp.mjs` files are generated from this repository by
  `pnpm build`; CI fails if the committed copies differ from a fresh build.

See [docs/security.md](docs/security.md) for details.
