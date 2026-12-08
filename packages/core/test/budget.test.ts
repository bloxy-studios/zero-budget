import { describe, expect, it } from 'vitest';
import { checkBudget, createCatalog, type BudgetInput } from '../src/index.js';
import { AS_OF, freeServerless, hobbyNoCommercial, meteredStorage, paidDb, planRecord } from './fixtures.js';

const base = (overrides: Partial<BudgetInput> = {}): BudgetInput => ({
  currency: 'USD',
  budget: { monthly: 0, oneTime: 0 },
  asOf: AS_OF,
  lineItems: [{ id: 'api', plan: freeServerless, usage: { requests: 300_000, storage: 0.2 } }],
  ...overrides,
});

describe('checkBudget verdicts', () => {
  it('returns a verified fit when everything is free, verified and fresh', () => {
    const r = checkBudget(base());
    expect(r.verdict).toBe('VERIFIED_BUDGET_FIT');
    expect(r.verdictLabel).toBe('Verified budget fit');
    expect(r.feasible).toBe(true);
    expect(r.totals.essentialMonthly).toBe(0);
  });

  it('returns budget exceeded when sustainable costs are over budget', () => {
    const r = checkBudget(
      base({ lineItems: [{ id: 'files', plan: meteredStorage, usage: { storage: 210, egress: 50 } }] }),
    );
    expect(r.verdict).toBe('BUDGET_EXCEEDED');
    expect(r.totals.essentialMonthly).toBe(7.5);
    expect(r.feasible).toBe(false);
  });

  it('treats a $0 budget as a hard constraint when a blocking free quota is exceeded', () => {
    const r = checkBudget(
      base({ lineItems: [{ id: 'api', plan: freeServerless, usage: { requests: 10_000_000, storage: 0 } }] }),
    );
    expect(r.verdict).toBe('BUDGET_EXCEEDED');
    expect(r.issues.some((i) => i.code === 'quota-exceeded' && i.severity === 'blocker')).toBe(true);
  });

  it('asks for more evidence when a quota is exceeded but the budget is non-zero', () => {
    const r = checkBudget(
      base({
        budget: { monthly: 50, oneTime: 0 },
        lineItems: [{ id: 'api', plan: freeServerless, usage: { requests: 10_000_000, storage: 0 } }],
      }),
    );
    expect(r.verdict).toBe('INSUFFICIENT_EVIDENCE');
    expect(r.issues.some((i) => i.code === 'upgrade-cost-unmodelled')).toBe(true);
  });

  it('returns insufficient evidence when an essential cost is unknown (never zero)', () => {
    const r = checkBudget(base({ lineItems: [{ id: 'files', plan: meteredStorage, usage: { storage: 5 } }] }));
    expect(r.verdict).toBe('INSUFFICIENT_EVIDENCE');
    expect(r.totals.essentialMonthly).toBeNull();
    expect(r.unknowns.some((u) => u.includes('egress'))).toBe(true);
  });

  it('includes declared unknown costs and keeps them visible', () => {
    const r = checkBudget(
      base({
        lineItems: [
          { id: 'api', plan: freeServerless, usage: { requests: 1, storage: 0 }, unknownCosts: ['GPU electricity'] },
        ],
      }),
    );
    expect(r.verdict).toBe('INSUFFICIENT_EVIDENCE');
    expect(r.unknowns.join(' ')).toMatch(/GPU electricity/);
  });

  it('counts hidden domain costs (annual renewal + one-time registration)', () => {
    const r = checkBudget(
      base({
        budget: { monthly: 0, oneTime: 0 },
        lineItems: [
          { id: 'api', plan: freeServerless, usage: { requests: 1, storage: 0 } },
          {
            id: 'domain',
            label: 'Custom domain',
            recurringCosts: [{ amount: 12, currency: 'USD', description: '.example renewal', interval: 'year' }],
            oneTimeCosts: [{ amount: 12, currency: 'USD', description: 'first-year registration' }],
          },
        ],
      }),
    );
    expect(r.totals.essentialMonthly).toBe(1);
    expect(r.totals.oneTime).toBe(12);
    expect(r.verdict).toBe('BUDGET_EXCEEDED');
  });

  it('lets optional components exceed the budget without failing the essential architecture', () => {
    const r = checkBudget(
      base({
        lineItems: [
          { id: 'api', plan: freeServerless, usage: { requests: 1, storage: 0 } },
          { id: 'cdn', essential: false, plan: meteredStorage, usage: { storage: 210, egress: 50 } },
        ],
      }),
    );
    expect(r.verdict).toBe('VERIFIED_BUDGET_FIT');
    expect(r.totals.optionalMonthly).toBe(7.5);
  });
});

describe('checkBudget hard constraints', () => {
  it('blocks a commercial project on a non-commercial plan', () => {
    const r = checkBudget(
      base({
        constraints: { commercial: true },
        lineItems: [{ id: 'web', plan: hobbyNoCommercial, usage: { requests: 1, storage: 0 } }],
      }),
    );
    expect(r.issues.some((i) => i.code === 'commercial-prohibited' && i.severity === 'blocker')).toBe(true);
    expect(r.feasible).toBe(false);
  });

  it('blocks plans requiring a payment method when the user has none', () => {
    const r = checkBudget(
      base({
        budget: { monthly: 10, oneTime: 0 },
        constraints: { hasPaymentMethod: false },
        lineItems: [{ id: 'files', plan: meteredStorage, usage: { storage: 1, egress: 0 } }],
      }),
    );
    expect(r.issues.some((i) => i.code === 'payment-method-required')).toBe(true);
    expect(r.feasible).toBe(false);
  });

  it('blocks plans unavailable in the user region', () => {
    const r = checkBudget(
      base({
        budget: { monthly: 100, oneTime: 0 },
        exchangeRates: { EUR: 1.1 },
        constraints: { region: 'BR' },
        lineItems: [{ id: 'db', plan: paidDb }],
      }),
    );
    expect(r.issues.some((i) => i.code === 'region-unavailable')).toBe(true);
    expect(r.feasible).toBe(false);
  });

  it('downgrades to conditional fit for free trials and unverified or stale evidence', () => {
    const trial = { ...freeServerless, pricingClassification: 'FREE_TRIAL' as const };
    expect(
      checkBudget(base({ lineItems: [{ id: 'api', plan: trial, usage: { requests: 1, storage: 0 } }] })).verdict,
    ).toBe('CONDITIONAL_BUDGET_FIT');
    const stale = { ...freeServerless, lastVerified: '2025-01-01' };
    const r = checkBudget(base({ lineItems: [{ id: 'api', plan: stale, usage: { requests: 1, storage: 0 } }] }));
    expect(r.verdict).toBe('CONDITIONAL_BUDGET_FIT');
    expect(r.issues.some((i) => i.code === 'evidence-stale')).toBe(true);
    const unverified = { ...freeServerless, verificationStatus: 'unverified' as const };
    expect(
      checkBudget(base({ lineItems: [{ id: 'api', plan: unverified, usage: { requests: 1, storage: 0 } }] })).verdict,
    ).toBe('CONDITIONAL_BUDGET_FIT');
    expect(
      checkBudget(
        base({
          constraints: { requireVerifiedEvidence: true },
          lineItems: [{ id: 'api', plan: unverified, usage: { requests: 1, storage: 0 } }],
        }),
      ).verdict,
    ).toBe('INSUFFICIENT_EVIDENCE');
  });

  it('flags billing risk when a billed meter is near its free allowance', () => {
    const r = checkBudget(
      base({ lineItems: [{ id: 'files', plan: meteredStorage, usage: { storage: 9, egress: 0 } }] }),
    );
    expect(r.issues.some((i) => i.code === 'overage-billing-risk')).toBe(true);
    expect(r.verdict).toBe('CONDITIONAL_BUDGET_FIT');
  });
});

describe('checkBudget credits', () => {
  const overBudget = base({
    budget: { monthly: 0, oneTime: 0 },
    horizonMonths: 12,
    lineItems: [{ id: 'files', plan: meteredStorage, usage: { storage: 210, egress: 50 } }], // 7.50/month
    credits: [{ id: 'promo', amount: 30, currency: 'USD', validityMonths: 6 }],
  });

  it('separates temporary credit coverage from sustainable cost', () => {
    const r = checkBudget(overBudget);
    expect(r.verdict).toBe('BUDGET_EXCEEDED');
    expect(r.totals.postCreditMonthly).toBe(7.5);
    expect(r.credits.fullyCoveredMonths).toBe(4);
    expect(r.temporaryFitMonths).toBe(4);
    expect(r.credits.months[4]).toMatchObject({ month: 5, gross: 7.5, creditApplied: 0, net: 7.5 });
    expect(r.totals.firstYearGross).toBe(90);
    expect(r.totals.firstYearCreditAdjusted).toBe(60);
  });

  it('expires credits and reports unused amounts', () => {
    const r = checkBudget({ ...overBudget, credits: [{ id: 'big', amount: 100, currency: 'USD', validityMonths: 3 }] });
    expect(r.credits.fullyCoveredMonths).toBe(3);
    expect(r.credits.unusedAtExpiry).toEqual([{ creditId: 'big', amount: 77.5 }]);
  });

  it('honours credit start month, appliesTo restrictions and currency conversion', () => {
    const r = checkBudget({
      ...overBudget,
      exchangeRates: { EUR: 2 },
      lineItems: [
        { id: 'files', plan: meteredStorage, usage: { storage: 210, egress: 50 } },
        { id: 'other', plan: meteredStorage, usage: { storage: 210, egress: 50 } },
      ],
      credits: [{ id: 'eur', amount: 10, currency: 'EUR', validityMonths: null, appliesTo: ['other'], startMonth: 2 }],
    });
    expect(r.credits.months[0]?.creditApplied).toBe(0);
    expect(r.credits.months[1]?.creditApplied).toBe(7.5);
    expect(r.credits.months[2]?.creditApplied).toBe(7.5);
    expect(r.credits.months[3]?.creditApplied).toBe(5);
  });

  it('reports unconvertible credits instead of counting them', () => {
    const r = checkBudget({
      ...overBudget,
      credits: [{ id: 'jpy', amount: 1000, currency: 'JPY', validityMonths: 12 }],
    });
    expect(r.issues.some((i) => i.code === 'credit-unconvertible')).toBe(true);
    expect(r.credits.months[0]?.creditApplied).toBe(0);
  });
});

describe('checkBudget with catalog plans', () => {
  it('resolves planId from the catalog and reports unknown plans as blockers', () => {
    const { catalog } = createCatalog([planRecord()]);
    const ok = checkBudget(
      base({
        lineItems: [{ id: 'api', planId: 'fixture-example-cloud-functions-free', usage: { requests: 1, storage: 0 } }],
      }),
      catalog,
    );
    expect(ok.verdict).toBe('VERIFIED_BUDGET_FIT');
    const missing = checkBudget(base({ lineItems: [{ id: 'api', planId: 'nope', usage: {} }] }), catalog);
    expect(missing.verdict).toBe('INSUFFICIENT_EVIDENCE');
    expect(missing.issues.some((i) => i.code === 'unknown-plan')).toBe(true);
  });

  it('rejects plans without a documented currency', () => {
    const { catalog } = createCatalog([planRecord({ id: 'fixture-nocurrency', currency: null })]);
    const r = checkBudget(base({ lineItems: [{ id: 'x', planId: 'fixture-nocurrency' }] }), catalog);
    expect(r.issues.some((i) => i.code === 'unpriceable-plan')).toBe(true);
  });

  it('rejects malformed input', () => {
    expect(() => checkBudget({ ...base(), budget: { monthly: -1, oneTime: 0 } })).toThrow();
    expect(() => checkBudget({ ...base(), lineItems: [] })).toThrow();
    expect(() => checkBudget({ ...base(), lineItems: [{ id: 'x', planId: 'a', plan: freeServerless }] })).toThrow(
      /either planId or plan/,
    );
  });
});
