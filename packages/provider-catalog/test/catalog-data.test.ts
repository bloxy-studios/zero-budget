/**
 * Checks on the REAL catalog data (not fixtures): integrity rules that schema validation
 * alone cannot express.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { assessFreshness, CatalogRecord, createCatalog, type PlanRecord, type ProgramRecord } from '@zero-budget/core';
import { bundledRecords, loadBundledCatalog } from '../src/index.js';

const dataDir = fileURLToPath(new URL('../data/', import.meta.url));
const read = (sub: string): (PlanRecord | ProgramRecord)[] =>
  readdirSync(join(dataDir, sub))
    .filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(readFileSync(join(dataDir, sub, f), 'utf8')) as PlanRecord | ProgramRecord);

const plans = read('providers') as PlanRecord[];
const programs = read('programs') as ProgramRecord[];

describe('catalog data integrity', () => {
  it('every record validates and none is a fixture', () => {
    const { issues } = createCatalog([...plans, ...programs]);
    expect(issues).toEqual([]);
    expect([...plans, ...programs].filter((r) => r.fixture)).toEqual([]);
  });

  it('the generated bundle is in sync with the source files', () => {
    const ids = (rs: readonly unknown[]) => rs.map((r) => (r as { id: string }).id).sort();
    expect(ids(bundledRecords)).toEqual(ids([...plans, ...programs]));
    const byId = new Map(bundledRecords.map((r) => [(r as { id: string }).id, r]));
    for (const p of [...plans, ...programs]) {
      const { $schema: _ignored, ...rest } = CatalogRecord.parse(p) as PlanRecord & { $schema?: string };
      expect(byId.get(p.id)).toEqual(rest);
    }
    expect(loadBundledCatalog().plans.length).toBe(plans.length);
  });

  it('verified records have a verification date and at least one dated official source', () => {
    for (const r of [...plans, ...programs]) {
      if (r.verification.status === 'unverified') continue;
      expect(r.verification.lastVerified, r.id).toBeTruthy();
      expect(
        r.sources.some((s) => s.retrievedAt),
        r.id,
      ).toBe(true);
    }
  });

  it('no verification date is in the future relative to the source dates', () => {
    for (const r of [...plans, ...programs]) {
      for (const s of r.sources) {
        if (!s.retrievedAt || !r.verification.lastVerified) continue;
        expect(assessFreshness(s.retrievedAt, r.verification.lastVerified, 100000).freshness, r.id).not.toBe(
          'future-date',
        );
      }
    }
  });

  it('trials and credits are never classified as recurring free', () => {
    for (const p of plans) {
      if (p.expiration.type === 'fixed-duration' || p.expiration.type === 'fixed-date') {
        expect(['FREE_TRIAL', 'CREDIT_BASED', 'DISCONTINUED'], p.id).toContain(p.pricingClassification);
      }
    }
    for (const p of programs) expect(p.pricingClassification, p.id).not.toBe('RECURRING_FREE');
  });

  it('billed overage on a meter implies overages are possible on the plan', () => {
    for (const p of plans) {
      if (p.meters.some((m) => m.overage === 'billed')) expect(p.overagesPossible, p.id).not.toBe(false);
    }
  });

  it('no record describes itself as forever / permanently free', () => {
    // `notes` may quote provider marketing verbatim to explain why the claim was NOT adopted.
    const text = JSON.stringify([...plans, ...programs], (key, value: unknown) =>
      key === 'notes' ? undefined : value,
    );
    expect(text).not.toMatch(/\b(free forever|forever free|permanently free)\b/i);
  });
});
