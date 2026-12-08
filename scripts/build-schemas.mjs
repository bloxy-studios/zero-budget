#!/usr/bin/env node
// Generates versioned JSON Schemas from the zod source of truth in packages/core/src/schema.ts.
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { PlanRecord, ProgramRecord, SCHEMA_VERSION, TOOLS } from '../packages/core/dist/index.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'schemas');
mkdirSync(join(out, 'tools'), { recursive: true });
const BASE = 'https://raw.githubusercontent.com/bloxy-studios/zero-budget/main/schemas';

function emit(file, schema, title, description) {
  const json = {
    $id: `${BASE}/${file}`,
    title,
    description,
    'x-schema-version': SCHEMA_VERSION,
    ...z.toJSONSchema(schema, { io: 'input', unrepresentable: 'any', target: 'draft-2020-12' }),
  };
  writeFileSync(join(out, file), `${JSON.stringify(json, null, 2)}\n`);
}

emit(
  'provider.schema.json',
  PlanRecord,
  'ZeroBudget plan record',
  'A provider plan or free tier with quotas, overage behaviour, terms and dated official sources. null means "not stated by an official source".',
);
emit(
  'program.schema.json',
  ProgramRecord,
  'ZeroBudget program record',
  'A startup, student, open-source or developer credit program with machine-checkable eligibility conditions.',
);
for (const t of TOOLS) emit(`tools/${t.name}.input.schema.json`, t.inputSchema, `${t.name} input`, t.description);
console.log(`Wrote 2 record schemas and ${TOOLS.length} tool input schemas to schemas/`);
