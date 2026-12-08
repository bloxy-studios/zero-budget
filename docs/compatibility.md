# Compatibility

Status levels: **Tested** (we ran it end-to-end) · **Documentation-confirmed** (official docs say the
format/path works; not run by us) · **Blocked** (attempted, could not complete) · **Untested**.
Checked 2026-12-08.

| Agent | Version | Native skills | Plugin | MCP | Install method | Auto-activation | Status | Known limitations |
|---|---|---|---|---|---|---|---|---|
| Claude Code | 2.1.332 | Yes | Yes (`zero-budget`, `zero-budget-mcp`) | Yes (stdio) | `claude plugin marketplace add bloxy-studios/zero-budget` → `claude plugin install zero-budget@zero-budget`; or `npx skills add` | 30/30 in fresh sessions; 0/30 with 549 other skills installed | **Tested** (plugin load, headless runs, 22-case eval suite, trigger suite, `claude plugin validate`) | Invoke `/zero-budget:zero-budget` explicitly in very crowded setups. |
| Skills CLI (`npx skills`) | 1.10.1 | — | — | — | `npx skills add bloxy-studios/zero-budget` | — | **Tested** (`--list` discovers exactly one skill) | — |
| Agent Skills reference validator | skills-ref (uvx) | — | — | — | `uvx --from skills-ref agentskills validate ./zero-budget` | — | **Tested** ("Valid skill") | — |
| OpenAI Codex CLI | 0.116 / 0.174 | Yes (`.agents/skills`, `~/.agents/skills`) | Yes (dist zip) | Yes (local stdio, desktop only) | `npx skills add … -a codex`, copy to `.agents/skills/`, or plugin zip | Allowed (`policy.allow_implicit_invocation: true`) | **Blocked**: 0.116 too old for the account's models; 0.174 run failed with "workspace is out of credits" | Re-test pending. |
| ChatGPT (Plugins Directory) | — | Via plugins | `zero-budget-openai-plugin-v*.zip` | Remote HTTPS only for directory | Upload at platform.openai.com/plugins (verified developer) | — | Documentation-confirmed | Skills-only plugin; local-MCP variant is desktop-only. |
| Cursor (Grok Build) | 3.33.34 | Yes (`.cursor/skills`, `.agents/skills`, also `.claude/skills`) | `.cursor-plugin/plugin.json` (dist zip) | Yes | `npx skills add … -a cursor` or plugin zip | — | Documentation-confirmed | No headless agent CLI found locally to test. Marketplace is curated. |
| GitHub Copilot (CLI, cloud agent, VS Code/JetBrains agent mode) | — | Yes (`.github/skills`, `.claude/skills`, `.agents/skills`, `~/.copilot/skills`) | — | Yes | `npx skills add … -a github-copilot` or copy | — | Documentation-confirmed | — |
| OpenCode | 1.19.6 | Yes (`.opencode/skills`, `.claude/skills`, `.agents/skills`) | — | Yes | `npx skills add … -a opencode` or copy | — | Untested (CLI available; run pending) | — |
| Gemini CLI / Antigravity CLI | — | Yes (`.gemini/skills`, `.agents/skills`) | Extensions | Yes | copy to skills dir | — | Documentation-confirmed | Gemini CLI docs say it was succeeded by Antigravity CLI (2026-06-18). |
| Windsurf → Devin Desktop | — | Yes (`.devin/skills`, `.agents/skills`, legacy `.windsurf/skills`) | — | — | copy | — | Documentation-confirmed | Windsurf docs now redirect to Devin Desktop. |

Sources for every path: [research/platforms-b.md](research/platforms-b.md).
