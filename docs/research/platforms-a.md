# Platform research A: Agent Skills, Claude Code skills/plugins, MCP SDK, MCP Registry, headless runs

Date checked: 2026-12-08
Local environment: Claude Code 2.1.332 (`claude --version`), macOS.
Facts are tagged with a source URL or `local: <command/path>`. Anything not confirmed is marked UNVERIFIED.

---

## 1. Agent Skills open standard (agentskills.io)

Source for this section unless noted: https://agentskills.io/specification

### Directory layout

```
skill-name/
├── SKILL.md          # Required: metadata + instructions
├── scripts/          # Optional: executable code
├── references/       # Optional: documentation
├── assets/           # Optional: templates, resources
└── ...               # Any additional files or directories
```

- `SKILL.md` = YAML frontmatter + Markdown body. The body has no format restrictions.
- `scripts/`: executable code. It should be self-contained or document its dependencies, give helpful errors, and handle edge cases.
- `references/`: docs loaded on demand (e.g. `REFERENCE.md`, `FORMS.md`, domain files). Keep each file focused.
- `assets/`: templates, images, data files (lookup tables, schemas).
- File references: use relative paths from the skill root, e.g. `references/REFERENCE.md`, `scripts/extract.py`. **Keep references one level deep from SKILL.md.**

### Frontmatter fields

| Field | Required | Constraint |
|---|---|---|
| `name` | Yes | 1-64 chars. Only lowercase `a-z`, `0-9`, and `-`. Cannot start or end with `-`. No `--`. **Must match the parent directory name.** |
| `description` | Yes | 1-1024 chars, non-empty. Should say what the skill does **and when to use it**, with trigger keywords. |
| `license` | No | License name or a bundled license file reference. |
| `compatibility` | No | 1-500 chars if present. States environment requirements. Most skills don't need it. |
| `metadata` | No | Map of string keys to string values. Use unique key names. |
| `allowed-tools` | No | Space-separated string of pre-approved tools, e.g. `Bash(git:*) Bash(jq:*) Read`. **Experimental.** |

Effective name regex (derived from the rules): `^[a-z0-9]+(-[a-z0-9]+)*$`, length ≤ 64.

Example from the spec:

```markdown
---
name: pdf-processing
description: Extract PDF text, fill forms, merge files. Use when handling PDFs.
license: Apache-2.0
metadata:
  author: example-org
  version: "1.0"
---
```

### Progressive disclosure

1. Metadata (~100 tokens): `name` and `description` load at startup for every skill.
2. Instructions (< 5000 tokens recommended): the whole `SKILL.md` body loads on activation.
3. Resources: files load only when needed.
- **Keep `SKILL.md` under 500 lines.** Move detailed material into separate files.

### Validator (`skills-ref`)

- The spec says to run `skills-ref validate ./my-skill`. https://agentskills.io/specification
- The repo is https://github.com/agentskills/agentskills/tree/main/skills-ref. Its README documents only a local editable install (`pip install -e .` or `uv sync`). Subcommands are `validate`, `read-properties`, and `to-prompt`. The README says: "This library is intended for demonstration purposes only. It is not meant to be used in production."
- **PyPI `skills-ref` 0.1.1** links to agentskills.io and github.com/anthropics/agentskills and requires Python ≥ 3.11 (local: `curl https://pypi.org/pypi/skills-ref/json`). **The executable is named `agentskills`, not `skills-ref`** (local: `uvx --from skills-ref skills-ref ...` failed with "executable named `skills-ref` is not provided"; `agentskills --version` prints `agentskills, version 0.1.1`).
  - Working command: `uvx --from skills-ref agentskills validate ./zero-budget`. Exit code is 0 when valid and 1 when invalid (local).
  - Observed checks (local): lowercase name, allowed characters, **directory name must match `name`**, and **unknown frontmatter keys are rejected**. Only `allowed-tools, compatibility, description, license, metadata, name` are allowed. **So Claude Code extension keys such as `argument-hint` and `disable-model-invocation` FAIL this validator.**
- npm `skills-ref` 0.1.5 is a **third-party** package (maintainer yc.ma, no official repo link). Do not use it. (local: `npm view skills-ref`)

---

## 2. Claude Code skills

Source for this section unless noted: https://code.claude.com/docs/en/skills

### Discovery locations

| Location | Path | Invoked as |
|---|---|---|
| Enterprise | `.claude/skills/<name>/SKILL.md` in the managed settings dir | `/name` |
| Personal | `~/.claude/skills/<name>/SKILL.md` | `/name` |
| Project | `.claude/skills/<name>/SKILL.md` (loaded from the start dir and each parent up to the repo root) | `/name` |
| Nested | `<subdir>/.claude/skills/<name>/SKILL.md` (loads when Claude first touches files there) | `/subdir-path:name`, e.g. `/apps/web:deploy` |
| `--add-dir` | `.claude/skills/<name>/SKILL.md` in the added dir | `/name` |
| Plugin | `<plugin>/skills/<name>/SKILL.md` (or the manifest `skills` paths, see Q3) | **`/plugin-name:skill-name`** |

- Precedence: enterprise > personal > project. Plugin skills never conflict because they are namespaced.
- Direct invocation: put `/skill-name` at the **start** of the message to run it. A skill name appearing later in the text only permits Claude to use it.
- Confirmed locally: with plugin `zero-budget` and skill `zero-budget`, the skill/slash command is **`zero-budget:zero-budget`** (local: `claude -p ... --plugin-dir` init event `skills: ['zero-budget:zero-budget']`). The namespace suffix is the frontmatter `name`: a SKILL.md with `name: Zero_Budget` showed as `zero-budget:Zero_Budget` (local: `claude plugin validate`).
- Claude Code follows the Agent Skills standard and extends it.

### Frontmatter: Claude Code extensions beyond the standard

All fields are optional in Claude Code. `name` defaults to the directory name. `description` defaults to the first non-empty line of the body. Unknown fields are silently ignored.

`when_to_use`, `argument-hint`, `arguments`, `disable-model-invocation` (default false), `user-invocable` (default true), `allowed-tools` (space- or comma-separated, or a YAML list), `disallowed-tools`, `model`, `effort` (`low|medium|high|xhigh|max`), `context: fork`, `agent`, `background`, `hooks`, `paths` (globs), `shell` (`bash|powershell`). Claude Code accepts `metadata`, `license`, and `compatibility` but does not act on them.

- **Listing cap: `description` + `when_to_use` is truncated at 1,536 chars in the skill listing.** Put the key use case first.
- **Portability warning:** "Outside Claude Code (claude.ai uploads, the Skills API), only `name`, `description`, `license`, `compatibility`, `metadata`, and `allowed-tools` are allowed. Other keys cause a hard error." To keep one SKILL.md for every platform, use only the six standard keys.
- Frontmatter is read only if `---` is the file's first line.
- Substitutions: `$ARGUMENTS`, `$ARGUMENTS[N]`, `$N`, `$name`, `${CLAUDE_SESSION_ID}`, `${CLAUDE_EFFORT}`, `${CLAUDE_SKILL_DIR}` (the directory holding the SKILL.md), `${CLAUDE_PROJECT_DIR}`, and in plugins `${CLAUDE_PLUGIN_ROOT}` and `${CLAUDE_PLUGIN_DATA}`. Escape a literal `$1.00` as `\$1.00`.

---

## 3. Claude Code plugins

### 3.1 plugin.json schema

Source: https://code.claude.com/docs/en/plugins/manifest-reference (also served at https://code.claude.com/docs/en/plugins-reference)

- The file lives at `.claude-plugin/plugin.json`. **The manifest is optional.** Without one, the default layout loads, and the name comes from the marketplace entry or (with `--plugin-dir`) the directory name.
- **Only `name` is required.** It must be non-empty with no spaces, `@`, `:`, path separators, or control/bidi characters; use kebab-case. Reserved: names starting with `claude-`, `anthropic-`, `anthropics-`, `cc-plugin-` are an error. A name with `claude`/`anthropic` as a whole word elsewhere is a warning.

| Field | Type | Notes |
|---|---|---|
| `$schema` | string | ignored at load |
| `name` | string | required. Namespace for all components |
| `displayName` | string | UI label |
| `version` | string | not semver-checked. **Pins users until changed.** |
| `description` | string | |
| `author` | object | `name` required. `email` and `url` optional |
| `homepage` | string | must parse as a URL |
| `repository` | string | not validated |
| `license` | string | SPDX |
| `keywords` | string[] | |
| `metadata` | object | free-form, not read |
| `icon`, `documentationUrl`, `supportUrl`, `privacyPolicyUrl`, `termsOfServiceUrl` | string | Anthropic directory listing only. `icon` = `./logo.png`-style path, URLs must be `https://` |
| `defaultEnabled` | bool | default true |
| `engines` | object | `{"claude-code": ">=2.1.400"}`. **Requires ≥2.1.323. v2.0.15-2.1.75 reject the manifest with this key.** |
| `dependencies` | array | `"name"`, `"name@mkt"`, or `{name, marketplace, version}` |
| `network` | object | `{"hosts": [...]}`, informational only (≥2.1.328) |
| `userConfig` | object | prompted values (strict schema) |
| `channels` | array | |
| `skills` | path or path[] | **"Directories to scan for skills, each a directory of `<name>/SKILL.md` folders or one folder holding `SKILL.md` directly. `"."` names the plugin root. Adds to the default `skills/` scan."** |
| `commands` | path, path[], or object | replaces default `commands/` |
| `agents` | path or path[] | `.md` files only. Replaces default `agents/` |
| `hooks` | path, object, or array | merges with `hooks/hooks.json` |
| `mcpServers` | path, object, `.mcpb`/`.dxt` path or URL, or array | merges with `.mcp.json`. A later server name wins |
| `lspServers` | path, object, or array | merges with `.lsp.json` |
| `outputStyles`, `workflows` | path or path[] | replace defaults |
| `experimental` | object | `themes`, `monitors`, `evals` |

Unknown top-level keys are stripped, and `validate` warns. Unknown keys inside `userConfig`, `channels`, `lspServers`, or `monitors` entries are errors.

Official example (trimmed):

```json
{
  "name": "deploy-tools",
  "version": "1.2.0",
  "description": "Deployment commands, a review agent, and a status monitor",
  "author": { "name": "Example Team", "email": "dev@example.com", "url": "https://example.com" },
  "homepage": "https://example.com/docs/deploy-tools",
  "repository": "https://github.com/example/deploy-tools",
  "license": "MIT",
  "keywords": ["deployment", "ci"],
  "skills": ["./extra-skills/"],
  "agents": ["./agents/reviewer.md"],
  "hooks": "./config/extra-hooks.json",
  "mcpServers": { "deploy-api": { "command": "node", "args": ["${CLAUDE_PLUGIN_ROOT}/server.js"] } }
}
```

Standard layout: `.claude-plugin/plugin.json`, `skills/<name>/SKILL.md`, `commands/`, `agents/`, `hooks/hooks.json`, `.mcp.json`, `.lsp.json`, `output-styles/`, `workflows/`, `themes/`, `monitors/monitors.json`, `bin/` (on the Bash PATH; **claude.ai/Cowork refuse plugins with a top-level `bin/`**). "A plugin with `SKILL.md` at its root, no `skills/`, and no `skills` key loads as a single skill." A `CLAUDE.md` at the plugin root is NOT loaded, and validate warns about it. https://code.claude.com/docs/en/plugins/manifest-reference

### 3.2 CRITICAL: custom skill directory (`./zero-budget/SKILL.md`)

**Answer: YES, supported and verified locally.** Two working forms:

**Form B (recommended): plugin.json declares the path, and the marketplace entry has no component fields.**

```json
// .claude-plugin/plugin.json
{
  "name": "zero-budget",
  "version": "0.1.0",
  "description": "...",
  "author": { "name": "..." },
  "license": "MIT",
  "skills": ["./zero-budget"]
}
```

```json
// .claude-plugin/marketplace.json
{
  "name": "zero-budget",
  "owner": { "name": "..." },
  "description": "...",
  "plugins": [ { "name": "zero-budget", "source": "./", "description": "..." } ]
}
```

- local: `claude plugin validate` passed ("Provides: skills: zero-budget:zero-budget").
- local: `claude plugin marketplace add <dir>` + `claude plugin install zero-budget@zero-budget` + `claude plugin details zero-budget` → `Skills (1) zero-budget`, version `0.1.0`. Tested with an isolated `CLAUDE_CONFIG_DIR`.
- local: `claude -p --plugin-dir <repo>` loaded the skill as `zero-budget:zero-budget` (init event: `plugins: [{name: zero-budget, source: zero-budget@inline, version: 0.1.0}]`).
- local: installed via a git `url` source (cache copy) → `Skills (1) zero-budget`.
- Real-world precedent: `last30days` uses `"skills": ["./"]` with SKILL.md at the repo root and marketplace `source: "./"` (local: `~/.claude/plugins/marketplaces/last30days-skill/.claude-plugin/plugin.json`).

**Form A: no plugin.json, and the marketplace entry is the manifest (`source: "./"`, `strict: false`, `skills: ["./zero-budget"]`).**

```json
{
  "name": "zero-budget",
  "owner": { "name": "..." },
  "plugins": [
    { "name": "zero-budget", "source": "./", "description": "...", "strict": false, "skills": ["./zero-budget"] }
  ]
}
```

- Works. local: validate passed, install → `Skills (1) zero-budget`, version `unknown`. It also worked via a git `url` source.
- "No plugin.json: the entry is the manifest regardless of `strict`." https://code.claude.com/docs/en/plugins/marketplace-reference
- "When a marketplace entry whose `source` is the marketplace root lists specific `skills` subdirectories, only those subdirectories load, and the plugin's default `skills/` directory isn't scanned." https://code.claude.com/docs/en/plugins/manifest-reference
- Downsides: `--plugin-dir` testing can't see the skill, because it ignores marketplace.json and has no `skills/` or manifest. The version is `unknown` for local dirs. A Git-hosted install would use the commit SHA. **Prefer Form B.**

**Do NOT combine** a plugin.json with `strict: false` and entry `skills` (Form C). Result: `"Plugin zero-budget has conflicting manifests: both plugin.json and marketplace entry specify components. Set strict: true in marketplace entry or remove component specs from one location."` **`claude plugin validate` PASSES this; the error appears only at load** (local: `claude plugin list --json` → `errors`). Strict table: https://code.claude.com/docs/en/plugins/marketplace-reference

### 3.3 Path rules, cache copy, symlinks

Sources: https://code.claude.com/docs/en/plugins/manifest-reference#path-rules, https://code.claude.com/docs/en/plugins/loading

- Every component path is relative to the plugin root and **must start with `./`**. `skills` also accepts `"."`. `mcpServers` also accepts an `https://` bundle URL.
- **Containment:** a path resolving outside the root doesn't load (`<component> path escapes plugin directory`). `..` fails validation. local: `"../zero-budget"` → `Invalid string: must start with "./"` + `Path contains ".." which could be a path traversal attempt`, exit 1.
- A symlink that leads outside the plugin is rejected (except links between plugins in one marketplace). On macOS/Linux, a backslash in a path is rejected.
- In-place vs copied: `--plugin-dir`, skills-dir plugins, and relative-path plugins in a **locally added** marketplace load in place (edits apply on `/reload-plugins`, no version bump needed). Every other marketplace plugin is **copied to `~/.claude/plugins/cache/<marketplace>/<plugin>/<version>/`**. "Files outside the plugin directory aren't copied." `${CLAUDE_PLUGIN_ROOT}` points at that version dir, which changes on update. Persistent state belongs in `${CLAUDE_PLUGIN_DATA}` (`~/.claude/plugins/data/<id>/`).
- local (git `url` source install): an in-repo symlink (`inlink -> zero-budget/references`) **was preserved** in the cache. An out-of-repo symlink was **dropped** with the message `"zero-budget" was installed without 1 link it can't keep, because the link leads outside the plugin or can't be checked.` `.git` was not copied.
- `claude plugin validate` does not follow symlinks in the named dir and warns about linked skills/agents/commands entries. https://code.claude.com/docs/en/plugins/cli-reference
- Version resolution: plugin.json `version` → entry `version` → source-derived value (git commit SHA, 12 chars, for github/url/git-subdir/relative-in-git; `unknown` for npm and non-git local dirs). https://code.claude.com/docs/en/plugins/loading#how-claude-code-computes-the-version
- Node deps: Claude Code auto-installs into the cached copy **only if `package.json` + a lockfile (`bun.lock`, `npm-shrinkwrap.json`, or `package-lock.json` v2/3) are at the plugin root**. It runs with `--ignore-scripts`, exact registry versions only, and a 60 s timeout. yarn and pnpm lockfiles are skipped. It cannot be disabled. **Not run for in-place plugins.** For an npm-source plugin, use `npm-shrinkwrap.json`. https://code.claude.com/docs/en/plugins/loading#nodejs-package-dependencies
- Root plugin + git submodules: with `source: "./"`, all or no submodules are fetched. **"A `SKILL.md` at the root" forces fetching every submodule.** https://code.claude.com/docs/en/plugins/marketplace-reference#git-submodules-in-the-marketplace-repository

### 3.4 marketplace.json schema

Source: https://code.claude.com/docs/en/plugins/marketplace-reference

- Location: `.claude-plugin/marketplace.json`. Relative sources resolve from the **dir containing `.claude-plugin/`** (the marketplace root).
- Required top-level: `name` (letters, digits, `.`, `_`, `-`, starting alphanumeric, no `..`), `owner` (`name` required, `email` and `url` optional), `plugins[]`.
- Optional top-level: `$schema`, `description` (validate warns if missing), `version`, `metadata.description`, `metadata.version`, `metadata.pluginRoot`, `forceRemoveDeletedPlugins`, `allowCrossMarketplaceDependenciesOn`, `renames`.
- Reserved marketplace names include `claude-code-marketplace`, `claude-code-plugins`, `claude-plugins-official`, `anthropic-*`, `agent-skills`, `inline`, `builtin`, `skills-dir`, `synced`, and names starting with `claudeai-`. **`zero-budget` is fine.** local: validated OK.
- Entry fields: `name`, `source` (required), plus `description`, `version`, `category`, `tags`, `strict` (default true), `relevance`, `dependencies`, `engines`, `defaultEnabled`, `displayName`, `metadata`, `headers`, `headersHelper`, and every plugin.json field except the directory-listing fields.
- Plugin source types:

| Type | Fields | Example |
|---|---|---|
| relative path | string, must start `./` (`"."` = root). Not usable when the marketplace was added by direct URL to the JSON | `"./plugins/formatter"` |
| `github` | `repo`, `ref`, `sha` | `{"source":"github","repo":"your-org/formatter","ref":"v2.0.0"}` |
| `url` | `url` (https/http/file/git@), `ref`, `sha` | `{"source":"url","url":"https://gitlab.example.com/g/formatter.git","ref":"main"}` |
| `git-subdir` | `url` (or `owner/repo`), `path`, `ref`, `sha` | `{"source":"git-subdir","url":"https://github.com/your-org/monorepo.git","path":"tools/formatter"}` |
| `npm` | `package`, `version`, `registry` | `{"source":"npm","package":"@scope/name","version":"^2.0.0"}` |
| `archive` | `url` (https), `sha256` | zip |
| `command` | `command`, `timeout`, `mode` (`copy`/`link`) | |

- Marketplace (catalog) sources for `marketplace add`: `owner/repo[@ref|#ref]` → github, git URLs → git, an https URL to a JSON file → url (relative plugin paths can't resolve), local dir → directory, local `.json` → file.
- Official single-repo pattern ("publish from the plugin's own repository"):

```json
{ "name": "your-marketplace", "owner": { "name": "Your Name" }, "plugins": [ { "name": "deploy-helper", "source": "./" } ] }
```
https://code.claude.com/docs/en/plugins/publish
- Keep the entry `name` equal to the plugin.json `name`. The install id uses the entry name, and components are namespaced by the manifest name. https://code.claude.com/docs/en/plugins/create-marketplace

### 3.5 `.mcp.json` in a plugin and `${CLAUDE_PLUGIN_ROOT}`

Source: https://code.claude.com/docs/en/mcp (plugin-provided MCP servers)

```json
{
  "mcpServers": {
    "database-tools": {
      "command": "${CLAUDE_PLUGIN_ROOT}/servers/db-server",
      "args": ["--config", "${CLAUDE_PLUGIN_ROOT}/config.json"],
      "env": { "DB_URL": "${DB_URL}" }
    }
  }
}
```

- The file uses an `mcpServers` wrapper, at the plugin root. It can also go inline in plugin.json under `mcpServers`. Servers start automatically when the plugin is enabled.
- Tool names are `mcp__plugin_<plugin-name>_<server-name>__<tool>`, e.g. `mcp__plugin_zero-budget_zero-budget__<tool>`. The server registers as `plugin:<plugin>:<server>`.
- `${CLAUDE_PLUGIN_ROOT}`, `${CLAUDE_PLUGIN_DATA}`, and `${CLAUDE_PROJECT_DIR}` substitute in stdio `command`, `args`, and `env`. They are **not** set in the Bash tool environment. In skill bodies, write `${CLAUDE_PLUGIN_ROOT}` literally and Claude Code substitutes it. https://code.claude.com/docs/en/plugins/manifest-reference#environment-variables
- Project-scope (repo-committed) plugins: their MCP servers need per-server approval, and a server from a file outside the plugin dir, or from a `.mcpb`, is skipped. https://code.claude.com/docs/en/plugins/loading
- For an `npx`-launched server, the plugin needs no node_modules: `{"command":"npx","args":["-y","<pkg>@<ver>"]}`. (Inference, not a doc quote.)

### 3.6 User commands

Sources: local `claude plugin --help` and subcommand `--help`; https://code.claude.com/docs/en/plugins/cli-reference

```bash
claude plugin marketplace add <owner/repo | git-url | https-url | ./path> [--scope user|project|local] [--sparse <paths...>]
claude plugin install <name>@<marketplace> [-s user|project|local] [--config key=value]
claude plugin install <name> --marketplace <owner/repo>      # add + install in one step (>=2.1.292)
claude plugin update <name>@<marketplace>                    # restart or /reload-plugins to apply
claude plugin uninstall <name>@<marketplace> [--keep-data]
claude plugin disable <name>@<marketplace> | enable ...
claude plugin list [--json]
claude plugin details <name>                                 # component inventory + token cost
claude plugin marketplace update [name] | remove <name> | list
claude plugin validate <path> [--strict] [--json] [--profile directory]
claude plugin tag [path] [--push]                            # creates {name}--v{version} tag
claude plugin eval [target]                                  # runs evals/ cases
```

In a session: `/plugin`, `/plugin install name@mkt`, `/plugin marketplace add ...`, `/reload-plugins [--force]`.

`validate` exit codes: 0 = pass (or pass with warnings), 1 = fail (warnings count with `--strict`), 2 = validator error. Given a dir with both manifests, it validates both (≥2.1.289). **It does not check a `SKILL.md` at the plugin root**, and from a marketplace dir it doesn't open plugin files of other-directory plugins. **Locally, it also did not flag a bad skill `name` (`Zero_Budget`) or an unknown frontmatter key in `./zero-budget/SKILL.md`, so run `agentskills validate` as well.** (local)
`--profile directory` additionally fails on Anthropic-directory refusals. local: it flagged `README_MISSING` (README ≥ 40 words, a repo-root README counts) and warned `ICON_MISSING` (square PNG/JPEG 512-2048 px, < 2 MB, at `.claude-plugin/icon.png` or via `icon`).

### 3.7 Submitting to Anthropic's directory

Source: https://code.claude.com/docs/en/plugins/publish#submit-to-anthropics-directory

- Directory: https://claude.ai/directory. Submit via the developer portal at **https://claude.ai/directory/manage**. Walkthrough: https://claude.com/docs/plugins/submit#submit-a-plugin. Checklist: https://claude.com/docs/plugins/pre-submission-checklist
- Requirements: a GitHub repo holding the plugin, and a **paid claude.ai plan** (Pro/Max/Ultra; on Team/Enterprise an Owner submits or grants the Directory permission). Run `claude plugin validate ./plugin --strict` first. The portal applies extra rules plus a safety scan and policy review.
- "Anthropic's official marketplace, `claude-plugins-official`, doesn't take submissions through the directory portal."
- Listed plugins reach Claude Code users through account sync as `<name>@synced`, and updates are published after review.
- Self-hosting is unaffected: users run `claude plugin marketplace add <owner>/<repo>` then `claude plugin install zero-budget@zero-budget`. Auto-update is off by default for third-party marketplaces.

---

## 4. MCP TypeScript SDK

### Which package for new servers: `@modelcontextprotocol/server` (v2)

- README (main branch): "**This is the `main` branch: v2 of the SDK** (`@modelcontextprotocol/server`, `@modelcontextprotocol/client`), the stable release line, implementing the 2026-07-28 MCP spec." "**v1.x** (`@modelcontextprotocol/sdk`) lives on the `v1.x` branch and continues to receive bug fixes and security updates for at least six months after the v2 release (2026-07-27)." https://github.com/modelcontextprotocol/typescript-sdk (raw README)
- modelcontextprotocol.io's TypeScript tutorial also uses `npm install @modelcontextprotocol/server zod` with imports `McpServer` from `"@modelcontextprotocol/server"` and `serveStdio` from `"@modelcontextprotocol/server/stdio"`, and says "you'll need Node.js version 20 or higher." https://modelcontextprotocol.io/docs/develop/build-server
- The packages doc says `server-legacy` and `codemod` "exist for migration from v1, not for new projects." https://github.com/modelcontextprotocol/typescript-sdk/blob/main/docs/get-started/packages.md
- npm (local: `npm view`): `@modelcontextprotocol/server@2.5.0` (published 2026-12-08), `engines.node >=20`, **dependency `zod ^4.2.0`**, exports `.`, `./stdio`, `./ext/skills`, and others. `@modelcontextprotocol/sdk@1.32.2`: node >=18, peer `zod ^3.25 || ^4.0`.
- **Zod: v4.** Schemas are Standard Schema ("bring Zod v4, Valibot, ArkType..."). Examples import `* as z from 'zod/v4'`. The server package depends on `zod ^4.2.0`.
- **Node ≥ 20. ESM only** ("`type=module` matters — the SDK ships ES modules only"). https://github.com/modelcontextprotocol/typescript-sdk/blob/main/docs/get-started/first-server.md

### Imports

```ts
import { McpServer } from '@modelcontextprotocol/server';
import { serveStdio, StdioServerTransport } from '@modelcontextprotocol/server/stdio'; // Node-only subpath
import * as z from 'zod/v4';
```

### Minimal server: input + output schema, stdio

Adapted from docs/servers/tools.md and docs/serving/stdio.md (https://github.com/modelcontextprotocol/typescript-sdk/tree/main/docs):

```ts
import { McpServer } from '@modelcontextprotocol/server';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import * as z from 'zod/v4';

function createServer(): McpServer {
  const server = new McpServer({ name: 'zero-budget', version: '0.1.0' });

  server.registerTool(
    'product-details',
    {
      title: 'Product details',
      description: 'Look up one product by its exact name',
      inputSchema: z.object({ name: z.string().describe('Exact product name') }),
      outputSchema: z.object({ name: z.string(), price: z.number() }),
      annotations: { readOnlyHint: true }
    },
    async ({ name }) => {
      const output = { name, price: 0 };
      return {
        content: [{ type: 'text', text: JSON.stringify(output) }], // optional when outputSchema is typed
        structuredContent: output
      };
    }
  );
  return server;
}

void serveStdio(createServer);              // v2 entry point; replaces new StdioServerTransport()+connect
console.error('zero-budget MCP server on stdio'); // never console.log: stdout is the JSON-RPC channel
```

- `inputSchema` is a Zod object, from which the SDK derives JSON Schema. Invalid args return `isError: true` before the handler runs.
- `outputSchema` + `structuredContent`: validated at runtime before the result leaves the server, and advertised in `tools/list`. "With a typed `outputSchema` you may leave out `content`; the server then sends the JSON of `structuredContent` as a single text block." For compile-time checks use `ToolCallback<typeof inputSchema, typeof outputSchema>`.
- `registerTool` replaces v1 `tool()`.
- The README's minimal example still uses `new StdioServerTransport(); await server.connect(transport);`. The docs present `serveStdio` as the replacement, and both are exported from `/stdio`.
- Test with: `npx @modelcontextprotocol/inspector node ./build/server.js`
- Notable: `@modelcontextprotocol/server/ext/skills/node` exports `loadSkills('./skills')` → `skills.attach(server)` to serve SKILL.md folders over MCP (SEP-2640, `skill://` URIs, **experimental**). https://github.com/modelcontextprotocol/typescript-sdk/blob/main/skills/mcp-typescript-sdk-skills/references/server.md. Claude Code `-p` does not support "Skills from MCP servers". https://code.claude.com/docs/en/headless

---

## 5. MCP Registry (registry.modelcontextprotocol.io)

- **Status: preview**, with possible breaking changes or data resets. It hosts **metadata only** and points to npm/PyPI/NuGet/crates/OCI/MCPB artifacts or remote URLs. Private servers are not supported. https://modelcontextprotocol.io/registry/about
- `server.json` (schema `https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json`). **`description` max 100 chars.** https://modelcontextprotocol.io/registry/quickstart

```json
{
  "$schema": "https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json",
  "name": "io.github.my-username/weather",
  "description": "An MCP server for weather information.",
  "repository": { "url": "https://github.com/my-username/mcp-weather-server", "source": "github" },
  "version": "1.0.1",
  "packages": [
    {
      "registryType": "npm",
      "identifier": "@my-username/mcp-weather-server",
      "version": "1.0.1",
      "transport": { "type": "stdio" }
    }
  ]
}
```

Optional `title`, `environmentVariables` (`name`, `description`, `isRequired`, `format`, `isSecret`), and `remotes` (for remote-only servers, e.g. `{"type":"streamable-http","url":"https://..."}`).
- **npm package required for package-based servers**, and it must be published to the public npm registry **before** `mcp-publisher publish`. Ownership check: **`"mcpName": "io.github.<user>/<server>"` in package.json must equal `server.json` `name`.** https://modelcontextprotocol.io/registry/package-types. A remote-only server can skip packages.
- MCPB alternative: `registryType: "mcpb"`, `identifier` = a GitHub/GitLab release URL containing "mcp", plus `fileSha256`. https://modelcontextprotocol.io/registry/package-types
- Namespaces: GitHub auth → `io.github.<username>/*`. Org `io.github.<org>/*` requires org **Owner**, and **`mcp-publisher login github` currently cannot publish to org namespaces**; use GitHub Actions OIDC or a PAT with `read:org`. DNS/HTTP auth → `com.example/*` (TXT record at the apex, or `/.well-known/mcp-registry-auth`). https://modelcontextprotocol.io/registry/authentication
- `mcp-publisher`: `brew install mcp-publisher`, or the curl tarball from GitHub releases. Commands: `init`, `login github`, `logout`, `publish`, `status`, `validate`. Verify with `curl "https://registry.modelcontextprotocol.io/v0.1/servers?search=io.github.<user>/<name>"`. https://modelcontextprotocol.io/registry/quickstart
- Versions are immutable once published. Unpublish with `mcp-publisher status --status deleted`, which hides but does not remove. Custom `_meta.io.modelcontextprotocol.registry/publisher-provided` is limited to 4 KB. https://modelcontextprotocol.io/registry/faq
- Cost: **no fee is mentioned in any page checked** (about, quickstart, auth, FAQ). Publishing needs only namespace auth. "Free" is UNVERIFIED as an explicit statement.

---

## 6. Headless Claude Code for testing/evals

Sources: local `claude --help` (2.1.332); https://code.claude.com/docs/en/headless; https://code.claude.com/docs/en/cli-reference

- Load a plugin for one run: `claude -p "<prompt>" --plugin-dir ./` (repeatable; accepts a dir, a `.zip`, or a folder of plugins). It loads as `<name>@inline` and **shadows an installed same-name plugin**. local: verified, init event `plugins: [{name:'zero-budget', source:'zero-budget@inline'}]`, `skills: ['zero-budget:zero-budget']`. Also `--plugin-url <zip-url>` or the `CLAUDE_CODE_PLUGIN_DIRS` env var.
- Invoke the skill directly in `-p`: start the prompt with `/zero-budget:zero-budget ...` ("User-invoked skills and custom commands work. To run one, start the prompt with `/skill-name`.")
- MCP for one run: `--mcp-config <file-or-json...>` with the same shape as `.mcp.json` (`{"mcpServers":{...}}`). local: verified, init event `mcp_servers: [{name:'zbtest', status:'failed', source:'dynamic'}]`. **`--strict-mcp-config` skips `.mcp.json`, `~/.claude.json`, AND plugin MCP servers.** Don't combine it with a plugin whose MCP server you want to test. With `-p`, Claude Code waits up to `MCP_TIMEOUT` (30 s) for servers.
- Tool restriction: `--tools ""|default|"Read,Bash"` (built-ins only, doesn't affect MCP). `--allowedTools "Read" "Bash(node *)"` auto-approves. `--disallowedTools "mcp__*"` removes tools.
- Permissions: `--permission-mode acceptEdits|auto|bypassPermissions|default|dontAsk|plan|manual`. `-p` starts in Manual mode (≥2.1.302), where unapproved calls are denied. `dontAsk` denies anything that would prompt. `--dangerously-skip-permissions` = `bypassPermissions` (sandbox only). `--permission-prompts none` (≥2.1.259).
- Isolation and cost: `--bare` skips auto-discovered hooks, skills, MCP, CLAUDE.md, and plugin sync, and **requires `ANTHROPIC_API_KEY`** (no OAuth). `--plugin-dir` and `--mcp-config` still work, but **plugin hooks don't run in bare mode**, and Claude doesn't get the skill list system-reminder in bare mode (so model-invoked skill triggering can't be tested that way). Also: `--setting-sources user,project,local`, `--safe-mode`, `--max-turns N`, `--max-budget-usd X`, `--no-session-persistence`, `--model haiku`, `--effort`.
- Output: `--output-format json|stream-json` (stream-json needs `--verbose`), `--json-schema '<schema>'` → `structured_output`. The `system/init` event lists `skills`, `slash_commands`, `plugins`, `plugin_errors`, `mcp_servers`, and `mcp_server_errors`. Use it to fail CI when the plugin or MCP server doesn't load.
- Built-in plugin eval runner: `claude plugin eval [target]` runs `evals/**/case.yaml` or `prompt.md` + `graders/*.md` with a no-plugin baseline arm, and `--trust-plugin` for CI. Docs: https://code.claude.com/docs/en/plugin-evals (not read in depth; UNVERIFIED details).
- `-p` skips the workspace trust dialog and runs project hooks and `.mcp.json` servers in untrusted dirs (warning in the headless docs).

Example eval invocation (verified flags, local run cost about $0.007 on haiku):

```bash
claude -p "/zero-budget:zero-budget <task>" \
  --plugin-dir . --model haiku --output-format stream-json --verbose \
  --permission-mode dontAsk --allowedTools "Read" --max-turns 8 --max-budget-usd 0.50 \
  --no-session-persistence < /dev/null
```

(Pass `< /dev/null` or the run waits 3 s for stdin: local warning "no stdin data received in 3s".)

---

## Local experiments performed (reproducible)

Temp dir `/tmp/zbtest.*`, isolated with `CLAUDE_CONFIG_DIR=<tmp>/cfgX`, so the user's real config was untouched.

| Variant | Layout | validate | install / load |
|---|---|---|---|
| A | no plugin.json; entry `source:"./"`, `strict:false`, `skills:["./zero-budget"]` | pass | Skills(1) zero-budget, version `unknown` |
| B | plugin.json `skills:["./zero-budget"]`; entry `source:"./"` | pass | Skills(1), version 0.1.0; `--plugin-dir` OK; git-url cache copy OK |
| C | B + entry `strict:false` + entry `skills` | **pass** | **load error: conflicting manifests** |
| D | plugin.json `skills:["../zero-budget"]` | **fail** (`..` + must start `./`) | n/a |
| M | B via `{"source":"url","url":"file:///…/repoB"}` | pass | copied to cache; in-repo symlink kept, external symlink dropped |
| R | only `SKILL.md` at root, no manifests | fail: "No manifest found" (validate needs a manifest) | not tested |

---

## Open questions / could not verify

1. UNVERIFIED: whether a plugin whose name equals its skill name gets a shorthand `/zero-budget` invocation. Observed only `/zero-budget:zero-budget` for plugin skills. A personal/project install (`~/.claude/skills/zero-budget/`) gives `/zero-budget`.
2. UNVERIFIED: install behaviour for a **Git-hosted** marketplace with `source: "./"` (tested only a local-dir marketplace and a `url` plugin source). Docs say relative paths in a Git-hosted marketplace are copied to cache with the version = commit SHA unless `version` is set.
3. UNVERIFIED: Anthropic directory portal rules beyond the CLI's `--profile directory` subset (README ≥ 40 words, icon). See https://claude.com/docs/plugins/pre-submission-checklist (not fetched).
4. UNVERIFIED: the MCP Registry is free. No fee is mentioned anywhere, but there's no explicit statement either.
5. UNVERIFIED: whether a newer `server.json` schema than `2025-12-11` exists. The docs still reference 2025-12-11, and the about page links a `draft` schema.
6. Not confirmed: `agentskills validate` behaviour for `compatibility` > 500 chars, `description` > 1024, or non-string `metadata` values (spec says they are errors; not exercised locally).
7. Agent Skills spec has no official npm validator. The only official one is the PyPI `skills-ref` (CLI `agentskills`), marked "demonstration purposes only".
8. `claude plugin eval` schema and `/skill-doctor` not researched.
