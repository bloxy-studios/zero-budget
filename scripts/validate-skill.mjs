#!/usr/bin/env node
// Validates zero-budget/SKILL.md against the Agent Skills spec (agentskills.io, checked 2026-12-08)
// plus project rules: portability (no machine-specific paths), referenced files exist, generated
// files in sync. The official validator (`uvx --from skills-ref agentskills validate`) runs in CI too.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const skillDir = join(root, 'zero-budget');
const errors = [];
const warn = [];

const text = readFileSync(join(skillDir, 'SKILL.md'), 'utf8');
if (!text.startsWith('---\n')) errors.push('SKILL.md must start with YAML frontmatter (---) on line 1');
const end = text.indexOf('\n---', 4);
const fm = text.slice(4, end);
const body = text.slice(end + 4);

// Minimal YAML reader for the flat frontmatter we allow (top-level scalars + one nested map).
const fields = {};
let current = null;
for (const line of fm.split('\n')) {
  if (!line.trim()) continue;
  const top = line.match(/^([A-Za-z][\w-]*):\s*(.*)$/);
  if (top) {
    current = top[1];
    fields[current] = top[2] === '' ? {} : top[2].replace(/^["']|["']$/g, '');
  } else if (current && typeof fields[current] === 'object') {
    const kv = line.match(/^\s+([\w-]+):\s*(.*)$/);
    if (kv) fields[current][kv[1]] = kv[2].replace(/^["']|["']$/g, '');
    else errors.push(`unparseable frontmatter line: ${line}`);
  }
}

const ALLOWED = new Set(['name', 'description', 'license', 'compatibility', 'metadata', 'allowed-tools']);
for (const k of Object.keys(fields))
  if (!ALLOWED.has(k)) errors.push(`frontmatter key "${k}" is not in the Agent Skills spec (portability)`);
const name = fields.name;
if (!name) errors.push('name is required');
else {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name) || name.length > 64)
    errors.push('name must be 1-64 chars of lowercase letters, digits and single hyphens');
  if (name !== basename(skillDir)) errors.push(`name "${name}" must match directory "${basename(skillDir)}"`);
}
const desc = fields.description ?? '';
if (!desc) errors.push('description is required');
if (desc.length > 1024) errors.push(`description is ${desc.length} chars (max 1024)`);
if (/\b(I|you|we)\b/.test(desc.split('.')[0] ?? '')) warn.push('description should be third person');
if (!/\bUse when\b/i.test(desc)) errors.push('description must say when to use the skill ("Use when …")');
if (fields.compatibility && fields.compatibility.length > 500) errors.push('compatibility must be ≤ 500 chars');
if (fields.metadata && typeof fields.metadata !== 'object') errors.push('metadata must be a map');

const lines = text.split('\n').length;
if (lines > 500) errors.push(`SKILL.md is ${lines} lines (keep under 500)`);

// Portability: no local paths, no references outside the skill dir.
const walk = (d) =>
  readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
for (const f of walk(skillDir).filter((f) => /\.(md|ya?ml)$/.test(f))) {
  const t = readFileSync(f, 'utf8');
  if (/\/Users\/|\/home\/[a-z]|C:\\\\Users/i.test(t))
    errors.push(`${f.replace(root + '/', '')}: contains a machine-specific path`);
  if (/\]\(\.\.\//.test(t)) errors.push(`${f.replace(root + '/', '')}: links outside the skill directory`);
}
for (const ref of new Set(body.match(/`((?:references|scripts|assets)\/[\w./-]+)`/g) ?? [])) {
  const rel = ref.replaceAll('`', '');
  if (!existsSync(join(skillDir, rel))) errors.push(`referenced file missing: ${rel}`);
}
for (const f of walk(skillDir)) {
  if (statSync(f).isSymbolicLink?.()) errors.push(`${f}: symlinks are not allowed in the skill`);
}

// Generated files must match their sources.
const bundle = join(root, 'packages/mcp-server/dist/zerobudget.mjs');
const skillScript = join(skillDir, 'scripts/zerobudget.mjs');
if (existsSync(bundle) && readFileSync(bundle, 'utf8') !== readFileSync(skillScript, 'utf8')) {
  errors.push('zero-budget/scripts/zerobudget.mjs is out of date — run `pnpm build`');
}
const oy = join(skillDir, 'agents/openai.yaml');
if (existsSync(oy)) {
  const y = readFileSync(oy, 'utf8');
  for (const icon of y.match(/icon_(?:small|large):\s*"([^"]+)"/g) ?? []) {
    const p = icon.split('"')[1];
    if (!existsSync(join(skillDir, p))) errors.push(`openai.yaml icon missing: ${p}`);
  }
}

for (const w of warn) console.warn(`warning: ${w}`);
if (errors.length) {
  console.error(`Skill validation failed:\n- ${errors.join('\n- ')}`);
  process.exit(1);
}
console.log(`Skill OK: ${name} — description ${desc.length}/1024 chars, SKILL.md ${lines} lines.`);
