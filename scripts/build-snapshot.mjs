#!/usr/bin/env node
// Renders the catalog into a Markdown snapshot shipped inside the skill, for agents that have
// neither web access nor the MCP server. Deterministic: no "today" timestamps.
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCatalog } from '../packages/core/dist/index.js';
import { loadRawRecords } from './validate-catalog.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { catalog } = createCatalog(loadRawRecords().map((r) => r.json));
const cell = (s) =>
  String(s ?? '—')
    .replace(/\|/g, '\\|')
    .replace(/\n/g, ' ');
const fmtQty = (n) =>
  n === null
    ? 'unknown'
    : n >= 1e6 && n % 1e5 === 0
      ? `${n / 1e6}M`
      : n >= 1e3 && n % 100 === 0
        ? `${n / 1e3}k`
        : String(n);
const yn = (b) => (b === true ? 'yes' : b === false ? 'no' : 'unknown');
const dates = [...catalog.plans, ...catalog.programs]
  .map((r) => r.verification.lastVerified)
  .filter(Boolean)
  .sort();

const lines = [
  '# Catalog snapshot (generated — do not edit)',
  '',
  `Generated from \`packages/provider-catalog/data\` — ${catalog.plans.length} plans, ${catalog.programs.length} programs, verified between ${dates[0]} and ${dates.at(-1)}.`,
  '',
  '**These are leads, not live truth.** Each row was checked against the official source on the date shown; providers change terms without notice. Before recommending, re-open the source URL if you have web access; otherwise label the figure `UNVERIFIED (catalog, <date>)`. "unknown" means the official page did not say.',
  '',
  'Columns: free quota = first meters with a documented allowance · card = payment method required · commercial = commercial use on this plan · overage = what happens past the free quota.',
  '',
];
const byCat = new Map();
for (const p of catalog.plans) byCat.set(p.category, [...(byCat.get(p.category) ?? []), p]);
for (const cat of [...byCat.keys()].sort()) {
  lines.push(
    `## ${cat}`,
    '',
    '| Plan | Class | Free quota | Overage | Card | Commercial | Verified | Source |',
    '|---|---|---|---|---|---|---|---|',
  );
  for (const p of byCat.get(cat).sort((a, b) => a.id.localeCompare(b.id))) {
    const quota =
      p.meters
        .filter((m) => m.included !== null && m.included > 0)
        .slice(0, 3)
        .map((m) => `${fmtQty(m.included)} ${m.unit}/${m.quotaPeriod}`)
        .join('; ') || (p.meters.length ? 'see record' : '—');
    const overage = [...new Set(p.meters.map((m) => m.overage))].join('/') || '—';
    lines.push(
      `| \`${p.id}\` ${cell(`${p.provider} ${p.product ?? ''} ${p.plan}`.replace(/\s+/g, ' '))} | ${p.pricingClassification} | ${cell(quota)} | ${overage} | ${yn(p.paymentMethodRequired)} | ${p.commercialUse} | ${p.verification.status} ${p.verification.lastVerified ?? ''} | ${p.sources[0]?.url ?? '—'} |`,
    );
  }
  const notes = byCat.get(cat).flatMap((p) => p.limitations.slice(0, 2).map((l) => `- \`${p.id}\`: ${cell(l)}`));
  if (notes.length) lines.push('', 'Key limitations:', ...notes);
  lines.push('');
}
lines.push(
  '## Credit, student and developer programs',
  '',
  '| Program | Class | Benefit | Accepting | Card | Verified | Source |',
  '|---|---|---|---|---|---|---|',
);
for (const p of [...catalog.programs].sort((a, b) => a.id.localeCompare(b.id))) {
  lines.push(
    `| \`${p.id}\` ${cell(p.program)} | ${p.pricingClassification} | ${cell(p.benefit.description)} | ${yn(p.acceptingApplications)} | ${yn(p.paymentMethodRequired)} | ${p.verification.status} ${p.verification.lastVerified ?? ''} | ${p.applicationUrl ?? p.sources[0]?.url} |`,
  );
}
lines.push(
  '',
  'Eligibility conditions per program are in the catalog records (`get_provider_details` / `zerobudget details`). Never treat a program as actionable without checking them.',
  '',
);
writeFileSync(join(root, 'zero-budget/references/catalog-snapshot.md'), lines.join('\n'));
console.log(`Wrote zero-budget/references/catalog-snapshot.md (${lines.length} lines)`);
