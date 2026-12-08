# Getting started

ZeroBudget is one Agent Skill (`zero-budget/SKILL.md`) plus optional tooling. Install the skill in
whichever agent you use; nothing else is required.

## 1. Install the skill

### Any agent supported by the Skills CLI (Claude Code, Codex, Cursor, Copilot, OpenCode, …)

```bash
npx skills add bloxy-studios/zero-budget
```

The CLI asks which agents to install into (`-a <agent>` to choose, `-g` for a user-wide install).
It copies the `zero-budget/` folder into each agent's skills directory.

### Claude Code (plugin, with updates)

```bash
claude plugin marketplace add bloxy-studios/zero-budget
claude plugin install zero-budget@zero-budget          # the skill
claude plugin install zero-budget-mcp@zero-budget      # optional: MCP server (needs Node.js 20+)
```

Inside a session the same works as `/plugin marketplace add bloxy-studios/zero-budget` and
`/plugin install zero-budget@zero-budget`.

- **Use it:** describe your situation ("I want to host my app for free, no credit card…") and Claude
  loads the skill when relevant, or invoke it directly with `/zero-budget:zero-budget <your request>`.
- **Update:** `claude plugin marketplace update zero-budget` then `claude plugin update zero-budget@zero-budget`
  (third-party marketplaces don't auto-update by default).
- **Uninstall:** `claude plugin uninstall zero-budget@zero-budget` (and `zero-budget-mcp@zero-budget`),
  optionally `claude plugin marketplace remove zero-budget`.

### Manual copy (works everywhere that reads Agent Skills folders)

Download `skill.zip` from the [latest release](https://github.com/bloxy-studios/zero-budget/releases)
(or copy the `zero-budget/` folder from the repo) into one of:

| Agent | Project-level | User-level |
|---|---|---|
| Claude Code | `.claude/skills/zero-budget/` | `~/.claude/skills/zero-budget/` |
| Codex / ChatGPT desktop | `.agents/skills/zero-budget/` | `~/.agents/skills/zero-budget/` |
| Cursor (Grok Build) | `.cursor/skills/zero-budget/` or `.agents/skills/…` | `~/.cursor/skills/zero-budget/` |
| GitHub Copilot | `.github/skills/zero-budget/` | `~/.copilot/skills/zero-budget/` |
| OpenCode | `.opencode/skills/zero-budget/` | `~/.config/opencode/skills/zero-budget/` |
| Gemini CLI / Antigravity | `.gemini/skills/` or `.agents/skills/` | `~/.gemini/skills/zero-budget/` |

The folder must stay named `zero-budget` (the skill name must match its folder).

## 2. Try it

Good first prompts:

- "I'm a student with no credit card. Where can I host a Next.js app with a Postgres database for free,
  and what will break first?"
- "Here's our monthly AWS bill: … What can we cut safely?"
- "We'll make 300k LLM calls a month with ~2k input and 300 output tokens. Cheapest sensible setup?"
- "We're a 14-month-old company in Brazil, bootstrapped. Which cloud credit programs can we get?"

Expect a feasibility verdict first (verified fit / conditional fit / budget exceeded / insufficient
evidence), then a costed stack with official sources and dates. If your agent has no web access, you get
a preliminary answer with prices clearly marked unverified.

## 3. Optional: the calculator and MCP server

The skill folder contains `scripts/zerobudget.mjs`, a self-contained offline calculator (Node.js 20+):

```bash
node zero-budget/scripts/zerobudget.mjs --help
echo '{"categories":["database-postgres"],"noPaymentMethod":true}' | node zero-budget/scripts/zerobudget.mjs search
node zero-budget/scripts/zerobudget.mjs budget --input examples/check-budget.input.json
```

The same nine tools are available as an MCP server for any MCP client — see [mcp-server.md](mcp-server.md).

## 4. Develop locally

```bash
git clone https://github.com/bloxy-studios/zero-budget && cd zero-budget
pnpm install && pnpm build && pnpm check
claude --plugin-dir .            # try the plugin in Claude Code without installing it
```
