import { describe, expect, it } from 'vitest';
import {
  compareProviders,
  createCatalog,
  estimateScaling,
  generateCostReport,
  mergeCatalogs,
  PlanRecord,
  planToPricing,
  redactDeep,
  redactSecrets,
  searchCatalog,
} from '../src/index.js';
import { AS_OF, freeServerless, hobbyNoCommercial, meteredStorage, planRecord, programRecord } from './fixtures.js';

const records = [
  planRecord(),
  planRecord({ id: 'fixture-hobby', provider: 'Hobby Host', commercialUse: 'prohibited', capabilities: ['static'] }),
  planRecord({ id: 'fixture-card', provider: 'Card Cloud', paymentMethodRequired: true, category: 'object-storage' }),
  planRecord({
    id: 'fixture-eu',
    provider: 'EU Only',
    regions: { availability: 'restricted', included: ['DE', 'FR'], excluded: [] },
  }),
  planRecord({ id: 'fixture-old', provider: 'Old Co', pricingClassification: 'DISCONTINUED' }),
  planRecord({
    id: 'fixture-stale',
    provider: 'Stale Co',
    verification: { status: 'partially-verified', lastVerified: '2025-01-01', method: null, notes: null },
  }),
  programRecord(),
];

describe('catalog', () => {
  const { catalog, issues } = createCatalog(records);

  it('validates records and reports invalid or duplicate ones', () => {
    expect(issues).toEqual([]);
    const bad = createCatalog([planRecord(), planRecord(), { kind: 'plan', id: 'X' }]);
    expect(bad.issues.map((i) => i.message)).toEqual(expect.arrayContaining(['duplicate id']));
    expect(bad.issues).toHaveLength(2);
  });

  it('hides fixtures unless asked', () => {
    expect(searchCatalog(catalog, { asOf: AS_OF }).hits).toHaveLength(0);
    expect(searchCatalog(catalog, { asOf: AS_OF, includeFixtures: true }).totalMatched).toBe(6);
  });

  it('filters by commercial use, payment method, region and capabilities with reasons', () => {
    const r = searchCatalog(catalog, {
      asOf: AS_OF,
      includeFixtures: true,
      kind: 'plan',
      requireCommercialUse: true,
      noPaymentMethod: true,
      region: 'US',
      capabilities: ['javascript'],
    });
    expect(r.hits.map((h) => h.id).sort()).toEqual(['fixture-example-cloud-functions-free', 'fixture-stale']);
    const reasons = Object.fromEntries(r.excluded.map((e) => [e.id, e.reasons.join('; ')]));
    expect(reasons['fixture-hobby']).toMatch(/commercial use prohibited/);
    expect(reasons['fixture-card']).toMatch(/payment method/);
    expect(reasons['fixture-eu']).toMatch(/not available in US/);
    expect(reasons['fixture-old']).toMatch(/discontinued/);
    expect(r.hits.find((h) => h.id === 'fixture-stale')?.flags.join(' ')).toMatch(/days old/);
    expect(r.disclaimer).toMatch(/not live verification/);
  });

  it('supports query, category, classification and verifiedOnly filters', () => {
    expect(searchCatalog(catalog, { includeFixtures: true, query: 'card cloud' }).hits.map((h) => h.id)).toEqual([
      'fixture-card',
    ]);
    expect(searchCatalog(catalog, { includeFixtures: true, categories: ['object-storage'] }).hits).toHaveLength(1);
    expect(
      searchCatalog(catalog, { includeFixtures: true, kind: 'program', classifications: ['CREDIT_BASED'] }).hits,
    ).toHaveLength(1);
    expect(
      searchCatalog(catalog, { includeFixtures: true, verifiedOnly: true, asOf: AS_OF }).excluded.some(
        (e) => e.id === 'fixture-stale',
      ),
    ).toBe(true);
  });

  it('merges catalogs with later records overriding earlier ones', () => {
    const { catalog: extra } = createCatalog([planRecord({ provider: 'Overridden' })]);
    const merged = mergeCatalogs(catalog, extra);
    expect(merged.plans.find((p) => p.id === 'fixture-example-cloud-functions-free')?.provider).toBe('Overridden');
  });

  it('converts records to pricing and refuses plans with no currency', () => {
    expect(planToPricing(planRecord()).name).toBe('Example Cloud Functions Free');
    expect(() => planToPricing(planRecord({ currency: null }))).toThrow(/no documented currency/);
  });

  it('enforces schema rules on tiers and sources', () => {
    const badTiers = PlanRecord.safeParse(
      planRecord({
        meters: [
          {
            id: 'm',
            unit: 'request',
            included: 0,
            quotaPeriod: 'month',
            overage: 'billed',
            pricing: {
              model: 'graduated',
              unitSize: 1,
              appliesTo: 'billable',
              tiers: [
                { upTo: null, price: 1 },
                { upTo: 5, price: 1 },
              ],
            },
          },
        ],
      }),
    );
    expect(badTiers.success).toBe(false);
    const httpSource = PlanRecord.safeParse(
      planRecord({ sources: [{ url: 'http://example.com', type: 'pricing', retrievedAt: '2026-12-01' }] }),
    );
    expect(httpSource.success).toBe(false);
    const badDate = PlanRecord.safeParse(
      planRecord({ verification: { status: 'verified', lastVerified: '2026-02-31', method: null, notes: null } }),
    );
    expect(badDate.success).toBe(false);
  });
});

describe('estimateScaling', () => {
  it('finds the workload multiple at which each free quota is exhausted', () => {
    const r = estimateScaling({
      lineItems: [
        { id: 'api', plan: freeServerless, usage: { requests: 30.4375 * 20_000, storage: 0.25 } },
        { id: 'files', plan: meteredStorage, usage: { storage: 5, egress: 1 } },
      ],
      multipliers: [1, 5, 10],
    });
    expect(r.firstExhaustion).toMatchObject({ lineItemId: 'files', meterId: 'storage', exhaustionMultiplier: 2 });
    const api = r.thresholds.find((t) => t.meterId === 'requests');
    expect(api?.exhaustionMultiplier).toBeCloseTo(5);
    expect(api?.afterExhaustion).toMatch(/blocked/);
    expect(r.levels.map((l) => l.multiplier)).toEqual([1, 5, 10]);
    const ten = r.levels[2];
    expect(ten?.blocked).toContain('api.requests');
    expect(ten?.monthlyCost).toBeGreaterThan(0);
  });

  it('keeps fixed meters constant and reports unresolvable plans', () => {
    const r = estimateScaling({
      lineItems: [
        { id: 'files', plan: meteredStorage, usage: { storage: 50, egress: 0 } },
        { id: 'ghost', planId: 'missing' },
      ],
      fixedMeters: { files: ['storage'] },
      multipliers: [1, 100],
    });
    expect(r.levels[0]?.knownMonthlyCost).toBe(r.levels[1]?.knownMonthlyCost);
    expect(r.levels[0]?.monthlyCost).toBeNull();
    expect(r.warnings.join(' ')).toMatch(/ghost/);
  });
});

describe('compareProviders', () => {
  it('applies hard constraints before scoring and ranks the rest', () => {
    const r = compareProviders({
      candidates: [
        { plan: freeServerless, usage: { requests: 1000, storage: 0 }, ratings: { functional: 8, reliability: 7 } },
        {
          plan: hobbyNoCommercial,
          usage: { requests: 1000, storage: 0 },
          ratings: { functional: 10, reliability: 10, scalability: 10, developerExperience: 10, portability: 10 },
        },
        { plan: meteredStorage, usage: { storage: 210, egress: 50 }, ratings: { functional: 9 } },
      ],
      hardConstraints: { requireCommercialUse: true },
    });
    expect(r.rejected.map((x) => x.id)).toEqual(['fixture-hobby-host']);
    expect(r.ranking[0]?.id).toBe('fixture-example-cloud-functions-free');
    expect(r.ranking[0]?.scores.cost).toBe(10);
    expect(r.ranking[1]?.scores.cost).toBe(0);
    expect(r.ranking[0]?.scoreCoverage).toBeCloseTo(0.7);
    expect(r.disclaimer).toMatch(/not independently measured/);
  });

  it('rejects on budget, payment method, capabilities, classification, region and evidence', () => {
    const r = compareProviders({
      candidates: [
        { plan: meteredStorage, usage: { storage: 210, egress: 50 } },
        { plan: freeServerless, usage: { requests: 10_000_000, storage: 0 } },
        { planId: 'missing' },
      ],
      hardConstraints: {
        maxMonthlyCost: 1,
        requireNoPaymentMethod: true,
        requiredCapabilities: ['postgres'],
        allowedClassifications: ['RECURRING_FREE'],
        region: 'US',
        requireVerifiedEvidence: true,
        requireWithinFreeQuota: true,
      },
    });
    expect(r.ranking).toHaveLength(0);
    const reasons = r.rejected.map((x) => x.rejectionReasons.join('; ')).join(' | ');
    expect(reasons).toMatch(/exceeds 1/);
    expect(reasons).toMatch(/payment method/);
    expect(reasons).toMatch(/missing capabilities: postgres/);
    expect(reasons).toMatch(/free quota exhausted/);
    expect(reasons).toMatch(/not found/);
  });

  it('normalizes custom weights and rejects all-zero weights', () => {
    const r = compareProviders({
      candidates: [{ plan: freeServerless, usage: { requests: 1, storage: 0 } }],
      weights: { cost: 1, functional: 1, reliability: 0, scalability: 0, developerExperience: 0, portability: 0 },
    });
    expect(r.weights.cost).toBe(0.5);
    expect(() =>
      compareProviders({
        candidates: [{ plan: freeServerless }],
        weights: { cost: 0, functional: 0, reliability: 0, scalability: 0, developerExperience: 0, portability: 0 },
      }),
    ).toThrow(/weight/);
  });
});

describe('generateCostReport', () => {
  it('renders every standard section and redacts secrets', () => {
    const { catalog } = createCatalog([planRecord()]);
    const r = generateCostReport(
      {
        asOf: AS_OF,
        project: { name: 'Fixture app', description: 'key sk-proj-abcdefghijklmnopqrstuv should vanish' },
        budget: { monthly: 0, oneTime: 0 },
        lineItems: [
          {
            id: 'api',
            label: 'API | backend',
            planId: 'fixture-example-cloud-functions-free',
            usage: { requests: 100_000, storage: 0.1 },
          },
          { id: 'files', plan: meteredStorage, usage: { storage: 5, egress: 0 } },
        ],
        credits: [{ id: 'c', amount: 10, currency: 'USD', validityMonths: 3 }],
        requirements: ['Must be commercial'],
        roadmap: ['Create account'],
        alternatives: [{ component: 'API', option: 'Self-host' }],
        sources: [{ title: 'Fixture pricing', url: 'https://example.com/pricing', retrievedAt: '2026-12-01' }],
      },
      catalog,
      new Date('2026-12-08T00:00:00Z'),
    );
    const md = r.markdown ?? '';
    for (const h of [
      'Executive summary',
      'Requirements and assumptions',
      'Recommended stack',
      'Cost breakdown',
      'Capacity and scaling',
      'Hidden costs and limitations',
      'Implementation roadmap',
      'Alternatives',
      'Sources',
    ]) {
      expect(md).toContain(`## ${h}`);
    }
    expect(md).toContain('API \\| backend');
    expect(md).not.toContain('sk-proj-abcdefghijklmnopqrstuv');
    expect(r.stack[0]?.source).toBe('https://example.com/pricing');
    expect(r.generatedAt).toBe('2026-12-08T00:00:00.000Z');
  });

  it('omits markdown for json format', () => {
    const r = generateCostReport({
      project: { name: 'x' },
      budget: { monthly: 0 },
      lineItems: [{ id: 'a', plan: freeServerless, usage: { requests: 1, storage: 0 } }],
      format: 'json',
    });
    expect(r.markdown).toBeNull();
  });
});

describe('redaction', () => {
  it('redacts common credential formats', () => {
    const s = redactSecrets(
      'AKIAABCDEFGHIJKLMNOP ghp_' +
        'a'.repeat(36) +
        ' Bearer abcdefghijklmnopqrstu https://user:pw@host.com/x?api_key=123&ok=1',
    );
    expect(s).not.toMatch(/AKIAABCDEFGHIJKLMNOP|ghp_a|abcdefghijklmnopqrstu|user:pw|api_key=123/);
    expect(s).toContain('ok=1');
  });

  it('deep-redacts without mutating input', () => {
    const input = { a: ['sk-ant-' + 'x'.repeat(30)], n: 1 };
    const out = redactDeep(input);
    expect(out.a[0]).toBe('[REDACTED_API_KEY]');
    expect(input.a[0]).toMatch(/^sk-ant-/);
  });
});
