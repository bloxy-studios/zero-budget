#!/usr/bin/env node
// Lists catalog records whose verification is older than --max-age days (default 90) or missing.
// Report only — never edits data.
import { assessFreshness } from '../packages/core/dist/index.js';
import { loadRawRecords } from './validate-catalog.mjs';

const i = process.argv.indexOf('--max-age');
const maxAge = i > 0 ? Number(process.argv[i + 1]) : 90;
const rows = loadRawRecords()
  .map(({ json }) => ({
    id: json.id,
    status: json.verification?.status,
    date: json.verification?.lastVerified,
    ...assessFreshness(json.verification?.lastVerified, undefined, maxAge),
  }))
  .filter((r) => r.freshness !== 'fresh' || r.status !== 'verified');
console.log(`## Catalog evidence older than ${maxAge} days or not fully verified\n`);
if (!rows.length) console.log('All records are verified within the threshold.');
else {
  console.log('| Record | Status | Last verified | Freshness |\n|---|---|---|---|');
  for (const r of rows)
    console.log(
      `| \`${r.id}\` | ${r.status} | ${r.date ?? '—'} | ${r.freshness}${r.ageDays !== null ? ` (${r.ageDays} d)` : ''} |`,
    );
  console.log('\nRe-read each official source, update the record and its dates in a pull request.');
}
