#!/usr/bin/env node
// Aggregates the individually-editable catalog files into one generated JSON bundle that the
// MCP server and CLI embed. Validation runs first; invalid data never reaches the bundle.
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCatalog } from '../packages/core/dist/index.js';
import { loadRawRecords } from './validate-catalog.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const raw = loadRawRecords();
const { catalog, issues } = createCatalog(raw.map((r) => r.json));
if (issues.length) {
  console.error('Refusing to build: catalog has invalid records. Run `pnpm catalog:validate`.');
  process.exit(1);
}
const records = [...catalog.plans, ...catalog.programs].map(({ $schema: _schema, ...rest }) => rest);
records.sort((a, b) => a.id.localeCompare(b.id));
const out = join(root, 'packages/provider-catalog/src/catalog.generated.json');
writeFileSync(out, JSON.stringify(records, null, 0) + '\n');
console.log(`Wrote ${records.length} records → ${out.replace(root + '/', '')}`);
