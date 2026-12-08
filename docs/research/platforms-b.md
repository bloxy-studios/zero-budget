Date checked: 2026-12-08

# Distribution research B: OpenAI/Codex, Cursor (Grok Build), skills.sh, Copilot, OpenCode, Gemini/Antigravity, Windsurf/Devin, registries

Scope: distributing the Agent Skill `zero-budget` (canonical file `zero-budget/SKILL.md` in a GitHub repo).
Every fact cites a URL or a local command. "UNVERIFIED" = not confirmed in an official source.

Baseline spec (applies to all hosts below): Agent Skills spec frontmatter is `name` (required, 1-64 chars, `a-z0-9-`, no leading/trailing/double hyphen, must match parent dir), `description` (required, 1-1024 chars), optional `license`, `compatibility` (1-500 chars), `metadata` (string->string map), `allowed-tools` (space-separated string, experimental). Recommends SKILL.md under 500 lines. Validator: `skills-ref validate ./my-skill`. Source: https://agentskills.io/specification

---

## 1. OpenAI (Codex + ChatGPT)

Note: `https://developers.openai.com/codex/skills` now 308-redirects to `https://learn.chatgpt.com/docs/build-skills`; `https://developers.openai.com/codex/plugins` 308-redirects to `https://learn.chatgpt.com/docs/plugins` (local: `curl -I`). Plugin docs live at `https://developers.openai.com/plugins/...` (markdown available by appending `.md`).

### 1.1 Codex skill discovery
Source: https://learn.chatgpt.com/docs/build-skills

| Scope | Path |
|---|---|
| REPO | `$CWD/.agents/skills` |
| REPO | `$CWD/../.agents/skills` (folder above CWD, inside a Git repo) |
| REPO | `$REPO_ROOT/.agents/skills` |
| USER | `$HOME/.agents/skills` |
| ADMIN | `/etc/codex/skills` |
| SYSTEM | bundled by OpenAI (`skill-creator`, `skill-installer`), enabled by default |

- Codex scans `.agents/skills` in every directory from CWD up to repo root. Symlinked skill folders are followed. Same-`name` skills are not merged; both can appear. (https://learn.chatgpt.com/docs/build-skills)
- `~/.codex/skills` is NOT listed in current docs. UNVERIFIED as a supported discovery path. Local machine has `~/.codex/skills/` containing `.system/` and symlinks into `~/.agents/skills/` (local: `ls -la ~/.codex/skills`), so it appears to be a legacy location.
- `SKILL.md` must include `name` and `description`. Initial skills list budget defaults to 2% of context window (8,000 chars if unknown); descriptions are shortened first, skills may be omitted with a warning; override `skills.max_context_tokens` (up to 10,000 tokens). (https://learn.chatgpt.com/docs/build-skills)
- Install: `$skill-installer linear` (curated) or ask the installer to fetch from other repos; restart Codex if a skill does not appear. (https://learn.chatgpt.com/docs/build-skills)
- Disable a skill in `~/.codex/config.toml`:
```toml
[[skills.config]]
path = "/path/to/skill/SKILL.md"
enabled = false
```
  One selector per entry: absolute `path` or `name`; last match wins. Disable bundled skills per project via `[skills.bundled] enabled = false` in trusted `.codex/config.toml`. (https://learn.chatgpt.com/docs/build-skills)

### 1.2 `agents/openai.yaml` (inside the skill folder, optional)
Source: https://learn.chatgpt.com/docs/build-skills ; MCP dependency example: https://developers.openai.com/plugins/build/skills

```yaml
interface:
  display_name: "Optional user-facing name"
  short_description: "Optional user-facing description"
  icon_small: "./assets/small-logo.svg"
  icon_large: "./assets/large-logo.png"
  brand_color: "#3B82F6"
  default_prompt: "Optional surrounding prompt to use the skill with"

policy:
  allow_implicit_invocation: false

dependencies:
  tools:
    - type: "mcp"
      value: "openaiDeveloperDocs"
      description: "OpenAI Docs MCP server"
      transport: "streamable_http"
      url: "https://developers.openai.com/mcp"
```
- `policy.allow_implicit_invocation` default `true`; when `false`, Codex will not implicitly invoke from prompt matching, explicit `$skill` still works. (https://learn.chatgpt.com/docs/build-skills)
- Purpose: UI metadata in the ChatGPT desktop app, invocation policy, tool dependencies. (https://learn.chatgpt.com/docs/build-skills)
- No `policy.*` fields other than `allow_implicit_invocation`, and no `dependencies.tools[].type` other than `"mcp"`, are documented. UNVERIFIED whether others exist.
- Local real-world examples use only `interface.display_name`, `short_description`, `icon_small`, `icon_large`, `default_prompt` (local: `cat ~/.codex/skills/playwright/agents/openai.yaml`).

Adapted for this skill (no MCP dependency):
```yaml
interface:
  display_name: "Zero Budget"
  short_description: "<= ~30 chars recommended, UNVERIFIED limit for skills"
  icon_small: "./assets/icon-small.svg"
  icon_large: "./assets/icon-large.png"
  brand_color: "#RRGGBB"
  default_prompt: "Use $zero-budget to ..."
policy:
  allow_implicit_invocation: true
```

### 1.3 Plugin format (ChatGPT + Codex share one "universal plugin directory")
Sources: https://developers.openai.com/plugins/build/plugins , https://developers.openai.com/plugins/concepts/plugins , https://developers.openai.com/plugins/deploy/submission

Two accepted layouts:

A. Portable "Agent Plugins" layout (recommended for new packages):
```text
my-plugin/
├── plugin.json        # $schema https://agent-plugins.org/schemas/1.0.0/plugin.schema.json
├── skills/<skill>/SKILL.md   # auto-discovered; manifest needs no "skills" field
├── mcp.json           # $schema https://agent-plugins.org/schemas/1.0.0/mcp.schema.json
└── assets/
```
OpenAI-specific settings go in `plugin.json` under `extensions["com.openai"]`. If that object exists, `.codex-plugin/plugin.json` is ignored (not merged). (https://developers.openai.com/plugins/build/plugins)

B. Codex compatibility layout (what `@plugin-creator` / `$plugin-creator` scaffolds):
```text
my-plugin/
├── .codex-plugin/plugin.json   # only file always created
├── .mcp.json
├── .app.json                   # registered MCP app mappings (plugin_asdk_app...)
├── skills/
├── hooks/
├── scripts/
└── assets/
```
Only `plugin.json` lives inside `.codex-plugin/`; everything else stays at plugin root. (https://developers.openai.com/plugins/build/plugins)

Portable manifest, adapted (skills-only):
```json
{
  "$schema": "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json",
  "name": "zero-budget",
  "version": "1.0.0",
  "description": "…",
  "author": { "name": "…", "email": "…", "url": "https://…" },
  "homepage": "https://…",
  "repository": "https://github.com/<owner>/<repo>",
  "license": "MIT",
  "keywords": ["…"],
  "extensions": {
    "com.openai": {
      "interface": {
        "displayName": "Zero Budget",
        "shortDescription": "…",
        "longDescription": "…",
        "developerName": "…",
        "category": "Developer Tools",
        "capabilities": [],
        "websiteURL": "https://…",
        "defaultPrompt": ["…"],
        "brandColor": "#RRGGBB",
        "composerIcon": "./assets/icon.png",
        "logo": "./assets/logo.png"
      }
    }
  }
}
```
Codex-compat manifest equivalent (`.codex-plugin/plugin.json`): same root fields, no `$schema`, plus `"skills": "./skills/"`, optional `"mcpServers": "./.mcp.json"`, `"apps": "./.app.json"`, and `interface` at ROOT (review/publication/onboardingSkill stay under `extensions["com.openai"]`). (https://developers.openai.com/plugins/deploy/submission). Local installed example: `~/.codex/plugins/cache/openai-curated-remote/vercel/0.54.1/.codex-plugin/plugin.json` (local: `cat`).

Manifest field rules (https://developers.openai.com/plugins/deploy/submission):
- `name` required, <=64 chars, lowercase/numbers/single hyphens for submission.
- `version` required for Codex format (semver); optional in portable schema.
- `description` <=4000 chars; required in Codex format.
- `author` required in Codex format (`author.name` <=120, email <=320, url <=2048).
- `keywords` <=25 for public submission.
- `skills` (Codex only): relative dir path or array, e.g. `"./skills/"`. `mcpServers` (Codex only): `"./.mcp.json"`. Portable packages always discover `skills/` and `mcp.json`; overlay declarations cannot replace them.
- `interface` (listing) fields and submission limits: `displayName` (req, <=30), `shortDescription` (req, <=30), `longDescription` (req, <=4000), `developerName` (req, <=80; directory shows verified identity name), `category` (req; dashboard title e.g. "Productivity", "Developer Tools"), `capabilities` (req in Codex format, <=20 x <=120 chars, `[]` allowed), `websiteURL`/`supportURL`/`privacyPolicyURL`/`termsOfServiceURL` (HTTPS, <=1024; all four required only for MCP review, NOT for skills-only), `defaultPrompt` (string or array, <=3 x <=128 chars, no @mentions), `brandColor` (#RRGGBB, >=2:1 contrast vs white), `brandColorDark` (>=2:1 vs #212121), `composerIcon` (req for Codex), `composerIconDark`, `logo` (req for Codex; primary icon required for submission), `logoDark`.
- Icons: PNG/JPEG/WebP/SVG, <=5 MiB, square, >=48x48 px, raster <=4096 px; SVG needs square numeric dims or square viewBox >=48. Paths `./`-prefixed relative to plugin root.
- `extensions["com.openai"].onboardingSkill`: path to an included `SKILL.md`.
- `extensions["com.openai"].requires_local_executor: true` marks a skills-only plugin "Desktop only" (https://developers.openai.com/plugins/deploy/desktop-only).

MCP bundling (`mcp.json`, portable):
```json
{
  "$schema": "https://agent-plugins.org/schemas/1.0.0/mcp.schema.json",
  "mcpServers": {
    "docs": {
      "type": "streamable-http",
      "url": "https://example.com/mcp",
      "extensions": { "com.openai": { "auth": { "type": "none" } } }
    }
  }
}
```
`auth.type`: `none` | `oauth` | `mixed`; oauth needs `authorizationUrl`, `tokenUrl`, `client.mode` (`provided`|`dcr`|`cimd`). Public remote MCP submissions do not support API keys, fixed bearer tokens, or non-empty `headers`. Codex `.mcp.json` omits `$schema`. Stdio servers (`"type": "stdio"`, `"command"`, `"args": ["${PLUGIN_ROOT}/server/dist/index.js"]`, `"cwd": "${PLUGIN_ROOT}"`) are desktop-only. (https://developers.openai.com/plugins/build/plugins , https://developers.openai.com/plugins/deploy/desktop-only)

Hooks: `hooks/hooks.json` auto-discovered; supported only for manually installed Codex desktop plugins; plugins with lifecycle hooks are NOT eligible for the public directory. ZIPs containing `apps`/`.app.json` or hooks "cannot currently be submitted". (https://developers.openai.com/plugins/build/plugins , https://developers.openai.com/plugins/deploy/submission)

### 1.4 Marketplace file format
Source: https://developers.openai.com/plugins/build/plugins
- Locations read by the ChatGPT desktop app: `$REPO_ROOT/.agents/plugins/marketplace.json`, legacy `$REPO_ROOT/.claude-plugin/marketplace.json`, personal `~/.agents/plugins/marketplace.json`.
```json
{
  "name": "local-example-plugins",
  "interface": { "displayName": "Local Example Plugins" },
  "plugins": [
    {
      "name": "zero-budget",
      "source": { "source": "local", "path": "./plugins/zero-budget" },
      "policy": { "installation": "AVAILABLE", "authentication": "ON_INSTALL" },
      "category": "Productivity"
    }
  ]
}
```
- `policy.installation`: `AVAILABLE` | `INSTALLED_BY_DEFAULT` | `NOT_AVAILABLE`. `policy.installation`, `policy.authentication`, `category` always required per entry. `source.path` must be `./`-relative to marketplace root and stay inside it; local `source` may be a plain string.
- Git sources: `"source": "url"` (plugin at repo root) or `"source": "git-subdir"` with `url`, `path`, `ref` or `sha`. npm source: `{"source":"npm","package":"@scope/pkg","version":"^1.2.0","registry":"https://registry.npmjs.org"}`. Unresolvable entries are skipped.
- Installed copies: `~/.codex/plugins/cache/$MARKETPLACE_NAME/$PLUGIN_NAME/$VERSION/` (`local` for local plugins).
- Enable per repo: `.codex/config.toml` → `[plugins."my-plugin@local-repo"] enabled = true`.

### 1.5 Installing from a GitHub repo
Source: https://developers.openai.com/plugins/build/plugins
```bash
codex plugin marketplace add owner/repo
codex plugin marketplace add owner/repo --ref main
codex plugin marketplace add https://github.com/example/plugins.git --sparse .agents/plugins
codex plugin marketplace list | upgrade [name] | remove <name>
```
Then install from the Plugins Directory in the ChatGPT desktop app ("Use the ChatGPT desktop app to install and test a local plugin"). So the repo must contain a marketplace file (`.agents/plugins/marketplace.json` or `.claude-plugin/marketplace.json`).
- Local `codex-cli 0.116.0` has NO `plugin` subcommand (`codex plugin marketplace --help` → "unexpected argument 'marketplace'") (local: `codex --version`, `codex plugin marketplace --help`). The documented command needs a newer CLI.
- Workspace publish (admins only): chatgpt.com/plugins → Personal → ••• → Publish; stays inside workspace. (https://developers.openai.com/plugins/build/plugins)

### 1.6 Public Plugins Directory submission
Sources: https://developers.openai.com/plugins/deploy/submission , https://developers.openai.com/plugins/plugin-guidelines , https://developers.openai.com/plugins/deploy/app-review
- Portal: https://platform.openai.com/plugins → "Upload new or existing plugin" → choose verified Developer identity → upload ZIP.
- Access: org owners, or members with "Apps Management Write".
- Developer verification: individual or business verification at https://platform.openai.com/settings/organization/general is required ("All plugin submissions must come from verified individuals or organizations").
- Skills-only plugins are allowed: "Your plugin can include MCP connections, skills, or both." Skills are automatically scanned; skills-only plugins "may be subject to additional Directory eligibility requirements." Skills-only: no MCP review cases/demo video needed; the four legal/support URLs not required. Adding an MCP server later to a skills-only plugin is "not currently supported".
- MCP (if any): stable public HTTPS URL, domain verification at `https://<host>/.well-known/openai-apps-challenge`, 5 positive + 3 negative test cases, demo video URL, reviewer test account; only one MCP server connectable per plugin. Local/stdio MCP submissions limited to allowlisted partners.
- Flow: upload ZIP → automated metadata/skill checks → Submit for review (policy attestations) → email feedback → publish manually after approval. Updates to skills/metadata need a new ZIP + review.
- Audience: suitable for ages 13-17; no digital goods commerce; listing copy must not advertise pricing/free trials. (https://developers.openai.com/plugins/plugin-guidelines)
- Cost: no submission fee is mentioned anywhere in the fetched pages. Fee status UNVERIFIED (none documented).
- Enhanced placement is OpenAI-selected; cannot be requested. (https://developers.openai.com/plugins/deploy/app-review)

### 1.7 Standalone skill ZIP upload
- OpenAI API: `POST https://api.openai.com/v1/skills`; upload multipart directory or a `.zip` containing a single top-level folder; exactly one `SKILL.md` (case-insensitive); zip <=50 MB; <=500 files per version; uncompressed file <=25 MB; frontmatter validated per agentskills.io. (https://developers.openai.com/api/docs/guides/tools-skills)
- ChatGPT UI: Plugins (sidebar) → Skills tab → Add → "Upload from your computer"; scanned before availability (statuses incl. "Needs Review", "Blocked"); available to eligible Business, Enterprise, Healthcare, Edu users; admin toggle "Enable skill uploading". (https://help.openai.com/en/articles/20001066-skills-in-chatgpt). Accepted file types / zip layout for the ChatGPT UI are not stated: UNVERIFIED. Availability on Free/Plus/Pro: UNVERIFIED (third-party claims only).
- No public ChatGPT/Codex directory for standalone skills: public distribution of skills goes through plugins ("Plugins distribute reusable skills ... through the universal plugin directory") (https://learn.chatgpt.com/docs/build-skills).

---

## 2. Cursor (now branded "Grok Build")

All `cursor.com/docs/*` URLs 308-redirect to `docs.grok.com/build/*` (e.g. `https://cursor.com/docs/context/skills` → `https://docs.grok.com/build/agents-window/skills`) (local: `curl -I`). Local `/usr/local/bin/cursor --help` prints "Cursor 3.33.34 / Usage: grok-build" (local: `cursor --help`). `https://cursor.com/marketplace` still returns 200.

### 2.1 Skills: native support
Source: https://docs.grok.com/build/agents-window/skills
- Agents Window: project `.agents/skills/`, `.cursor/skills/`; user `~/.agents/skills/`, `~/.cursor/skills/`.
- Compatibility: also loads `.claude/skills/`, `.codex/skills/`, `~/.claude/skills/`, `~/.codex/skills/`.
- Terminal UI (`grok`): `./.grok/skills/`, plugin skills, `[skills] paths`; user `~/.grok/skills/`, `~/.agents/skills/`. `~/.agents/skills/` is the only dir both surfaces read.
- Recursive: walks skills root recursively (category folders allowed); nested `.cursor/skills/` or `.agents/skills/` anywhere in repo are discovered and auto-scoped to that subtree.
- Frontmatter: `name` (req; lowercase/numbers/hyphens; MUST match parent folder), `description` (req), optional `paths` (globs; legacy `globs`), `disable-model-invocation`, `icon`, `color` (`default|green|cyan|blue|purple|magenta|orange|yellow|red|brand`), `metadata`.
- Invocation: `/skill-name`; Custom Mode via Option/Alt+Enter.
- "Skills aren't imported on their own" from GitHub: package in a plugin; Customize → "From GitHub Repository" requires `.cursor-plugin/marketplace.json`.

### 2.2 Plugin format
Sources: https://docs.grok.com/build/agents-window/plugins , https://docs.grok.com/build/agents-window/reference/plugins
| Format | Manifest | Components |
|---|---|---|
| Agent Plugins (open standard) | `plugin.json` at plugin root | Skills, MCP servers |
| Grok Build (Cursor) Plugins | `.cursor-plugin/plugin.json` | Skills, MCP, rules, agents, commands, hooks, variables |

- `.cursor-plugin/plugin.json` required field: `name` (lowercase kebab-case, alphanumerics/hyphens/periods, start+end alphanumeric). Optional: `description`, `version`, `author` {`name` req, `email`}, `homepage`, `repository`, `license`, `keywords`, `logo` (relative path → resolves to raw.githubusercontent.com at commit SHA, or absolute URL), `rules`, `agents`, `skills`, `commands`, `hooks`, `mcpServers`, `variables` (JSON Schema of variable names).
- Default discovery: `skills/` (subdirs with SKILL.md), `rules/` (.md/.mdc/.markdown), `agents/`, `commands/`, `hooks/hooks.json`, `mcp.json`; Root Skill: `SKILL.md` at plugin root = single-skill plugin (only if no `skills/` and no manifest `skills`). Specifying a manifest path replaces default discovery.
- MCP in Agent Plugins: Grok Build does not expand `${PLUGIN_ROOT}`/`${PLUGIN_DATA}`; use `${CURSOR_PLUGIN_ROOT}`.
- Multi-plugin repo: `.cursor-plugin/marketplace.json` at repo root: `name` (req, kebab), `owner` {`name` req, `email`} (req), `plugins` (req; file <=10 MB), `metadata` {`description`, `version`, `pluginRoot`}. Entry: `name` (req), `source` (string path or object), plus optional `description`, `version`, `author`, `homepage`, `repository`, `license`, `keywords`, `logo`, `category`, `tags`, component paths, `hooks`, `mcpServers`, `variables`.

Adapted examples:
```json
// .cursor-plugin/plugin.json
{
  "name": "zero-budget",
  "description": "…",
  "version": "1.0.0",
  "author": { "name": "…", "email": "…" },
  "repository": "https://github.com/<owner>/<repo>",
  "license": "MIT",
  "keywords": ["…"],
  "logo": "assets/logo.svg",
  "skills": "./skills/"
}
```
```json
// .cursor-plugin/marketplace.json
{
  "name": "zero-budget-marketplace",
  "owner": { "name": "…" },
  "plugins": [ { "name": "zero-budget", "source": "plugins/zero-budget", "description": "…" } ]
}
```
- Local test: `~/.cursor/plugins/local/<plugin>`; reload window. Symlinks only if target is inside that folder.

### 2.3 Marketplace submission
Sources: https://docs.grok.com/build/agents-window/reference/plugins , https://docs.grok.com/build/agents-window/help/security-and-privacy/marketplace-security
- Submit at https://cursor.com/marketplace/publish (returns 200, local: `curl`) with a public Git repository link.
- Checklist: valid `plugin.json` or `.cursor-plugin/plugin.json`; unique lowercase kebab `name`; clear `description`; valid frontmatter; logo committed + relative path; `README.md`; Agent Plugins conform to https://agent-plugins.org/schemas; no `..`/absolute paths; tested locally; multi-plugin repos have `.cursor-plugin/marketplace.json`.
- Every plugin manually reviewed; all marketplace plugins must be open source; every update manually reviewed; marketplace "is curated ... works directly with trusted plugin authors ... will open more broadly as vetting standards mature."
- Community listing alternative: https://cursor.directory (mentioned in docs; process not checked).
- Cost: not stated. UNVERIFIED.

---

## 3. skills.sh / Skills CLI (`npx skills`, npm `skills` 1.10.1)

### 3.1 Discovery in a repo
Source: README/docs shipped in npm package (local: `npx -y skills --help`; `cat <npx cache>/node_modules/skills/docs/creating-skills.md`), mirrors https://github.com/vercel-labs/skills
- Searched locations: root dir (if it contains `SKILL.md`), `skills/`, `skills/.curated/`, `skills/.experimental/`, `skills/.system/`, `.agents/skills/`, `.claude/skills/`, `.windsurf/skills/`, `.grok/skills/`, `.roo/skills/`, `.kiro/skills/`, and ~50 other agent dirs (full list in creating-skills.md).
- Depth: each container walked up to 3 levels (`skills/<name>/`, `skills/<cat>/<name>/`, `skills/<cat>/<cat>/<name>/`). A shallower `SKILL.md` shadows nested ones (a root `SKILL.md` hides everything else unless `--full-depth`).
- `--full-depth`: also discover `SKILL.md` outside containers.
- "If no skills are found in standard locations, a recursive search is performed." → a repo whose only skill is `zero-budget/SKILL.md` falls back to recursive search (inference; not tested).
- Plugin manifests: `.claude-plugin/marketplace.json` or `.claude-plugin/plugin.json` declared skill paths are also discovered.
- Custom paths: `skills.sh.json` at repo root: `{"$schema":"https://skills.sh/schemas/skills.sh.schema.json","paths":["./tools/skills"]}`; entries must start `./`; root itself ignored. Duplicate names: first wins.
- Required frontmatter: `name`, `description`. `metadata.internal: true` hides skill unless `INSTALL_INTERNAL_SKILLS=1`.

### 3.2 Flags (local: `npx -y skills --help`)
- `skills add <owner/repo | URL>`; `-s, --skill <names|globs>` (`'*'` = all); `-l, --list` (list without installing); `-a, --agent <agents>` (`'*'` = all); `-g, --global`; `-y`; `--copy` (default symlink); `--all` (= `--skill '*' --agent '*' -y`); `--full-depth`; `--rename`; `--json`; `--bypass-audit`. Also `use`, `find`, `update`, `install` (from `skills-lock.json`), `init`, `sync`.
- Project installs land in `.agents/skills/<name>` and are recorded in `skills-lock.json` (v2, `computedHash`) (README).

### 3.3 Agent install paths (selected; local: docs/agents.md)
| Agent (`--agent`) | Project | Global |
|---|---|---|
| claude-code | `.claude/skills/` | `~/.claude/skills/` |
| codex (also cline, warp, zed, pi…) | `.agents/skills/` | `~/.agents/skills/` |
| cursor | `.agents/skills/` | `~/.cursor/skills/` |
| github-copilot | `.agents/skills/` | `~/.copilot/skills/` |
| opencode | `.agents/skills/` | `~/.config/opencode/skills/` |
| gemini-cli | `.agents/skills/` | `~/.gemini/skills/` |
| antigravity | `.agents/skills/` | `~/.gemini/config/skills/` |
| grok | `.grok/skills/` | `~/.grok/skills/` |
| windsurf | `.windsurf/skills/` | `~/.codeium/windsurf/skills/` |
| universal / amp / replit | `.agents/skills/` | `~/.config/agents/skills/` |

### 3.4 Listing on skills.sh
- Automatic, no submission form: "Skills appear on the leaderboard automatically through anonymous telemetry when users run npx skills add <owner/repo>." (https://skills.sh/docs/faq)
- Ranking = aggregated install counts (https://skills.sh/docs). Telemetry sends repo/skill IDs only for repos GitHub confirms public; disabled by `DISABLE_TELEMETRY=1` / `DO_NOT_TRACK=1` (local: skills docs/troubleshooting.md). Implication: repo must be public and at least one install must run with telemetry enabled.
- Routine security audits; "cannot guarantee the quality or security of every skill" (https://skills.sh/docs).
- Badge: `[![skills.sh](https://skills.sh/b/owner/repo)](https://skills.sh/owner/repo)` (https://skills.sh/docs).
- `skills.sh.json` also controls repo-page grouping (`groupings[]` {`title`,`description`,`skills`}, `notGrouped`: `top|bottom`); picked up after an install with telemetry enabled (https://skills.sh/docs/customize).
- Removal/delisting process: not documented. Cost: none mentioned.

---

## 4. GitHub Copilot agent skills
Sources: https://docs.github.com/en/copilot/concepts/agents/about-agent-skills , https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-skills , https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills
- Surfaces: GitHub Copilot app; Copilot CLI; Copilot cloud agent and Copilot code review on GitHub.com; agent mode in VS Code, Visual Studio, JetBrains (IDE support version-dependent).
- Project dirs: `.github/skills`, `.claude/skills`, `.agents/skills`. Personal: `~/.copilot/skills`, `~/.agents/skills`. `~/.claude/skills` not listed: UNVERIFIED/unsupported per docs. Cloud sessions get personal skills only via `.copilot/skills` in a dotfiles repo.
- Frontmatter: `name` (required, lowercase, hyphens), `description` (required), `license` (optional), `allowed-tools` (e.g. `allowed-tools: shell`). File must be `SKILL.md`; one subdirectory per skill.
- CLI: `/skills list|get|add|remove|reload`; terminal `copilot skill list|add <FILE|URL|DIRECTORY>|enable|disable`.
- `gh skill` (GitHub CLI >=2.90.0, public preview; local gh 2.106.0): `gh skill search|preview|install OWNER/REPO [SKILL][@ref] [--pin] [--agent <host>] [--scope]|update|publish`. Discovery conventions: `skills/*/SKILL.md`, `skills/{scope}/*/SKILL.md`, `*/SKILL.md` (root-level), `plugins/{scope}/skills/*/SKILL.md` (local: `gh skill publish --help`) → `zero-budget/SKILL.md` matches `*/SKILL.md`.
- `gh skill publish`: validates against agentskills.io naming (name == dir), required `name`/`description`, `allowed-tools` must be a string; strips `metadata.github-*`; adds repo topic `agent-skills`; creates a GitHub release with a version tag. `--dry-run`, `--fix`, `--tag v1.0.0`. (local: `gh skill publish --help`; docs above)
- `gh skill search` uses GitHub Code Search over public repos (local: `gh skill search --help`). No separate GitHub-run skill registry/submission found.
- Community catalog: https://awesome-copilot.github.com/skills/ (github/awesome-copilot); submission process not checked.

---

## 5. OpenCode
Source: https://opencode.ai/docs/skills
- Global: `~/.config/opencode/skills`; global compat: `~/.claude/skills`, `~/.agents/skills`.
- Project: `.opencode/skills`; project compat: `.claude/skills`, `.agents/skills`.
- Project sources searched from CWD up to filesystem root; search stops 6 levels below a source root; hidden dirs and `node_modules` skipped.
- Frontmatter all optional at runtime: `name` (defaults to path-derived ID), `description` (skills without one are not advertised), `metadata.opencode/autoinvoke: false` or `disable-model-invocation: true` hide from model. `license`, `compatibility` accepted, not interpreted. Recommended (not enforced in V2): `^[a-z0-9]+(-[a-z0-9]+)*$`, 1-64 chars, name == dir.
- Permissions: `"permissions": [{ "action": "skill", "resource": "*", "effect": "allow" }]` (`allow|ask|deny`, last match wins).
- Disabling `.claude/skills` compat: not documented (UNVERIFIED).

---

## 6. Gemini CLI / Antigravity, and Windsurf

### 6.1 Gemini CLI
- Gemini CLI natively supports Agent Skills: tiers (low→high) built-in, extension skills, user `~/.gemini/skills/` or `~/.agents/skills/`, workspace `.gemini/skills/` or `.agents/skills/` (`.agents` wins within a tier). Commands: `gemini skills list --all`, `gemini skills install <git-url-or-local-dir> [--scope user|workspace] [--path <subdir>] [--consent]`, `gemini skills uninstall <name> --scope workspace`, in-session `/skills link <path>`. (https://geminicli.com/docs/cli/skills/)
- Extensions can bundle skills in `skills/<name>/SKILL.md`; manifest `gemini-extension.json` (`name`, `version`, `description`, `mcpServers`, `contextFileName` e.g. `GEMINI.md`, `excludeTools`, `settings[]`, `migratedTo`, `plan`); install `gemini extensions install <github-url|path> [--ref] [--auto-update] [--consent]`. (https://geminicli.com/docs/extensions/reference/)
- Gallery (geminicli.com/extensions): public GitHub repo + repo topic `gemini-cli-extension` + `gemini-extension.json` at absolute root of repo/release archive; appears after tagging if validation passes. (https://geminicli.com/docs/extensions/releasing/)
- Status: docs banner: "Unpaid tier and Google One users: Gemini CLI was replaced by Antigravity CLI on June 18th, 2026." (https://geminicli.com/docs/extensions/releasing/)

### 6.2 Antigravity (successor)
Source: https://antigravity.google/docs/skills
- App/CLI/IDE workspace: `<workspace-root>/.agents/skills/<skill>/` (parents up to repo root also read; legacy `.agent/skills`). Global: `~/.gemini/config/skills/<skill>/`. CLI also reads `~/.gemini/antigravity-cli/skills/`, `~/.gemini/skills/`, plugins at `~/.gemini/config/plugins/<plugin>/skills/`. IDE legacy `~/.gemini/antigravity/skills/`.
- Frontmatter: `description` required; `name` optional (defaults to folder name).

### 6.3 Windsurf (now Devin Desktop / "Devin Local")
- `https://docs.windsurf.com/windsurf/cascade/skills` redirects to `https://docs.devin.ai/desktop/devin-local/customizations` (local: `curl -L`).
- Workspace: `.devin/skills/<name>/` (also reads `.agents/skills/` and legacy `.windsurf/skills/`). Global: `~/.config/devin/skills/<name>/` (also `~/.agents/skills/`). Plugin-bundled skills supported. Frontmatter: `name` (lowercase/numbers/hyphens), `description`. (https://docs.devin.ai/desktop/devin-local/customizations)
- Devin CLI also reads `~/.codeium/<channel>/skills/` (`windsurf`, `windsurf-next`, `windsurf-insiders`) and other tools' dirs `.claude/skills/`, `.github/skills/`, `.codex/skills/`, `.kiro/skills/`. (https://docs.devin.ai/cli/extensibility/skills/overview)
- Devin agent plugins: install from GitHub repo/git URL/subfolder/local folder; skills exposed as `/<plugin>:<skill>`. Format details at https://docs.devin.ai/cli/extensibility/plugins/overview (not fetched; UNVERIFIED details).

---

## 7. Registries

| Registry | Official site (verified exists) | Submission | Eligibility / manifest | Account | Review | Cost |
|---|---|---|---|---|---|---|
| SkillMD ("Skill.md") | https://skillmd.com | Web: https://skillmd.com/publish (drop file/folder or paste GitHub link). CLI: `npm i -g get-skill` → `skillmd init`, `skillmd lint`, `skillmd login`, `skillmd publish` (alias `submit`) | SKILL.md with name + description; lint errors block publish (https://github.com/skillmds/skillmd) | "Sign in to publish", free account; token via `--token`/`SKILLMD_TOKEN`/`~/.skillmd/config.json` | Automated safety review before public visibility; verdict + capability flags shown | "Free" (https://skillmd.com/publish) |
| SkillsMD | https://skillsmd.dev (repo https://github.com/omararambula/skillsmd) | "Submit Skill" form on homepage: Repository `owner/repo` (req), Skill Name (req), Description, Email (opt). Or add GitHub topic `agent-skills` and "wait for auto-indexing" (https://skillsmd.dev/docs.html) | Docs describe `skill.md` with frontmatter name, description, tags, version; required fields not labelled. Public GitHub repo. | Not stated | "We'll validate the repo and queue it for review"; process undocumented | Not stated (UNVERIFIED) |
| AgenticSkills | https://agenticskills.io | https://agenticskills.io/submit: Skill Name, GitHub Repository URL, Category, Short Description (<=200 chars), Author Name, Email (req); Tags, Website/Twitter (opt). Separate MCP form. | Published SKILL.md, reachable source repo, discernible scope, real author identity (https://agenticskills.io/methodology) | Not stated | Weekly triage; since Nov 2026: AI review → install test in disposable machine → code review → AI use-it test → human decision; selective | "Listing is free"; featured placement on request, price undisclosed |
| skills.sh | https://skills.sh | No form; automatic via `npx skills add` telemetry | Public GitHub repo, valid SKILL.md | None | Routine security audits | None mentioned |
| GitHub (`gh skill`) | https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills | `gh skill publish` (topic `agent-skills` + GitHub release); discoverable via `gh skill search` (code search) | agentskills.io naming; name == dir | GitHub account | None by GitHub ("Skills are not verified by GitHub") | Free (implied; UNVERIFIED) |

Others seen in search only (not verified beyond search snippet; all UNVERIFIED): skills.re (`/submit`, public GitHub URL), askills.dev/submit (some paid listings), explainx.ai/submit, skillmd.ai (separate site from skillmd.com), SkillsMP, LobeHub, cursor.directory, awesome-copilot.

Name disambiguation: "SkillsMD" (skillsmd.dev) and "SkillMD" (skillmd.com) are different services; agentskills.io is the spec site, not a catalog (and is distinct from agenticskills.io).

---

## Implications for `zero-budget/SKILL.md` layout (inference, not sourced)
- skills CLI: not in a standard container → relies on recursive fallback; `gh skill`: matched by `*/SKILL.md`. Adding `skills.sh.json` `{"paths":["./"]}` is invalid (root ignored); moving/symlinking to `skills/zero-budget/SKILL.md` would match every host's conventions.
- OpenAI + Cursor plugins both require `skills/<name>/SKILL.md` under the plugin root (Cursor alternatively accepts a root `SKILL.md` single-skill plugin). Symlink behavior inside OpenAI ZIP uploads: UNVERIFIED.
- `name: zero-budget` must equal the directory name for Cursor, `gh skill publish`, and agentskills.io validation.

## Could not verify
- `~/.codex/skills` as a currently supported Codex discovery path (absent from docs; present locally).
- Any `agents/openai.yaml` fields beyond those listed; length limits for `interface.short_description` in skill-level openai.yaml.
- Whether OpenAI charges any fee for Plugins Directory submission (none mentioned).
- `codex plugin marketplace add` behavior (local CLI 0.116.0 lacks the subcommand).
- ChatGPT UI skill upload accepted formats (zip vs folder vs SKILL.md), zip layout, size limits, and availability on non-business plans.
- Cursor/Grok Build marketplace submission cost, turnaround time, and whether non-partner authors are accepted (docs say curated, "trusted plugin authors").
- skills.sh removal/delisting process.
- SkillsMD (skillsmd.dev) account requirement, cost, review process; it uses `skill.md` naming, compatibility with `SKILL.md` unconfirmed.
- OpenCode setting to disable `.claude/skills` compatibility.
- Copilot support for `~/.claude/skills`.
- Devin plugin manifest format details; Windsurf `~/.codeium/windsurf/skills/` as a Devin Desktop (vs CLI) path.
- Gemini extension gallery cost/review beyond automated validation.
