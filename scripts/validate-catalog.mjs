#!/usr/bin/env node
// Validates every catalog record against the core schema and reports staleness/structure problems.
import { readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCatalog, validateEvidence } from '../packages/core/dist/index.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = join(root, 'packages/provider-catalog/data');

export function loadRawRecords(dir = dataDir) {
  const out = [];
  for (const sub of ['providers', 'programs']) {
    for (const f of readdirSync(join(dir, sub))
      .filter((n) => n.endsWith('.json'))
      .sort()) {
      const path = join(dir, sub, f);
      let json;
      try {
        json = JSON.parse(readFileSync(path, 'utf8'));
      } catch (e) {
        throw new Error(`${sub}/${f}: invalid JSON — ${e.message}`, { cause: e });
      }
      out.push({ file: `${sub}/${f}`, sub, json });
    }
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const raw = loadRawRecords();
  const problems = [];
  for (const r of raw) {
    const expectedKind = r.sub === 'providers' ? 'plan' : 'program';
    if (r.json.kind !== expectedKind) problems.push(`${r.file}: kind must be "${expectedKind}"`);
    if (`${r.json.id}.json` !== r.file.split('/')[1])
      problems.push(`${r.file}: file name must equal id ("${r.json.id}.json")`);
    if (r.json.fixture === true) problems.push(`${r.file}: fixtures do not belong in the real catalog`);
    // Every source must be dated and point at a non-aggregator site.
    const ev = validateEvidence(
      (r.json.sources ?? []).map((s) => ({
        claim: `${r.json.id} source`,
        providerWebsite: r.json.website,
        sourceUrl: s.url,
        retrievedAt: s.retrievedAt ?? undefined,
      })),
      { maxAgeDays: 100000 },
    );
    for (const item of ev.items) {
      for (const e of item.errors) problems.push(`${r.file}: source ${item.index}: ${e}`);
      if (item.sourceAuthority === 'non-authoritative')
        problems.push(`${r.file}: source ${item.index} is a non-authoritative site`);
    }
  }
  const { catalog, issues } = createCatalog(raw.map((r) => r.json));
  for (const i of issues) problems.push(`${raw[i.index]?.file ?? i.id}: ${i.message}`);
  if (problems.length) {
    console.error(`Catalog validation failed (${problems.length} problems):\n- ${problems.join('\n- ')}`);
    process.exit(1);
  }
  console.log(`Catalog OK: ${catalog.plans.length} plans, ${catalog.programs.length} programs.`);
}
