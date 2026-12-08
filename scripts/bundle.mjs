#!/usr/bin/env node
// Bundles the MCP server and CLI into single self-contained ESM files (no node_modules needed
// at runtime). The CLI bundle is also copied into the skill folder so the portable skill can
// run deterministic calculations with plain `node`.
import { build } from 'esbuild';
import { copyFileSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pkgDir = join(root, 'packages/mcp-server');
const version = JSON.parse(readFileSync(join(pkgDir, 'package.json'), 'utf8')).version;
const banner = [
  `// ZeroBudget v${version} — generated bundle, do not edit. Source: https://github.com/bloxy-studios/zero-budget`,
  '// Bundled third-party code (zod, @modelcontextprotocol/server) is MIT-licensed; notices are preserved below.',
  "import { createRequire as __zbCreateRequire } from 'node:module'; const require = __zbCreateRequire(import.meta.url);",
].join('\n');

const common = {
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node20',
  minify: true,
  legalComments: 'eof',
  sourcemap: false,
  banner: { js: banner },
  alias: {
    '@zero-budget/core': join(root, 'packages/core/src/index.ts'),
    '@zero-budget/provider-catalog': join(root, 'packages/provider-catalog/src/index.ts'),
  },
  logLevel: 'warning',
};

mkdirSync(join(pkgDir, 'dist'), { recursive: true });
await build({
  ...common,
  entryPoints: [join(pkgDir, 'src/index.ts')],
  outfile: join(pkgDir, 'dist/zero-budget-mcp.mjs'),
});
await build({ ...common, entryPoints: [join(pkgDir, 'src/cli.ts')], outfile: join(pkgDir, 'dist/zerobudget.mjs') });

const skillScript = join(root, 'zero-budget/scripts/zerobudget.mjs');
mkdirSync(dirname(skillScript), { recursive: true });
copyFileSync(join(pkgDir, 'dist/zerobudget.mjs'), skillScript);
copyFileSync(
  join(pkgDir, 'dist/zero-budget-mcp.mjs'),
  join(root, 'plugins/claude-code/zero-budget-mcp/server/zero-budget-mcp.mjs'),
);
for (const f of ['dist/zero-budget-mcp.mjs', 'dist/zerobudget.mjs']) {
  console.log(`${f}: ${(statSync(join(pkgDir, f)).size / 1024).toFixed(0)} KB`);
}
