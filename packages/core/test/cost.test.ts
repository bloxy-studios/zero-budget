import { describe, expect, it } from 'vitest';
import {
  calculatePlanCost,
  convert,
  DAYS_PER_MONTH,
  monthlyToPeriod,
  priceQuantity,
  roundMoney,
  type MeterPricing,
  type PlanPricing,
} from '../src/index.js';
import { freeServerless, meteredStorage, paidDb } from './fixtures.js';

const graduated: MeterPricing = {
  model: 'graduated',
  unitSize: 1_000_000,
  appliesTo: 'billable',
  tiers: [
    { upTo: 10_000_000, price: 0.5 },
    { upTo: 50_000_000, price: 0.4 },
    { upTo: null, price: 0.3 },
  ],
};

describe('priceQuantity — tiered billing', () => {
  it('charges each slice of a graduated schedule at its own tier price', () => {
    // 10M @0.50/M + 40M @0.40/M + 10M @0.30/M = 5 + 16 + 3 = 24
    const r = priceQuantity(60_000_000, graduated);
    expect(r.cost).toBe(24);
    expect(r.breakdown.map((b) => b.quantity)).toEqual([10_000_000, 40_000_000, 10_000_000]);
  });

  it('charges the whole quantity at one tier for volume pricing (not graduated)', () => {
    const volume: MeterPricing = { ...graduated, model: 'volume' };
    // 60M lands in the third tier: 60 × 0.30 = 18 (graduated would be 24)
    expect(priceQuantity(60_000_000, volume).cost).toBe(18);
    expect(priceQuantity(5_000_000, volume).cost).toBe(2.5);
  });

  it('respects tier boundaries exactly (inclusive upper bound)', () => {
    expect(priceQuantity(10_000_000, graduated).cost).toBe(5);
    expect(priceQuantity(10_000_000, { ...graduated, model: 'volume' }).breakdown[0]?.price).toBe(0.5);
  });

  it('handles flat pricing with a unit size', () => {
    const flat: MeterPricing = {
      model: 'flat',
      unitSize: 1000,
      appliesTo: 'billable',
      tiers: [{ upTo: null, price: 0.011 }],
    };
    expect(priceQuantity(250_000, flat).cost).toBe(2.75);
  });

  it('returns zero for zero quantity and rejects invalid quantities', () => {
    expect(priceQuantity(0, graduated)).toEqual({ cost: 0, breakdown: [] });
    expect(() => priceQuantity(-1, graduated)).toThrow(RangeError);
    expect(() => priceQuantity(Number.NaN, graduated)).toThrow(RangeError);
  });

  it('charges quantity beyond a bounded last tier at the last price', () => {
    const bounded: MeterPricing = {
      model: 'graduated',
      unitSize: 1,
      appliesTo: 'billable',
      tiers: [{ upTo: 10, price: 1 }],
    };
    expect(priceQuantity(15, bounded).cost).toBe(15);
  });
});

describe('unit and currency normalization', () => {
  it('converts monthly usage into quota periods', () => {
    expect(monthlyToPeriod(DAYS_PER_MONTH * 100, 'day')).toBeCloseTo(100);
    expect(monthlyToPeriod(DAYS_PER_MONTH * 100, 'day', 3)).toBeCloseTo(300);
    expect(monthlyToPeriod(10, 'year')).toBe(120);
    expect(monthlyToPeriod(10, 'month')).toBe(10);
  });

  it('converts currencies only with caller-supplied rates', () => {
    expect(convert(10, 'EUR', 'USD', { EUR: 1.1 })).toEqual({ amount: 11 });
    expect(convert(10, 'USD', 'USD', undefined)).toEqual({ amount: 10 });
    const missing = convert(10, 'EUR', 'USD', {});
    expect(missing.amount).toBeNull();
    expect(missing.warning).toMatch(/No exchange rate/);
    expect(convert(0, 'EUR', 'USD', {})).toEqual({ amount: 0 });
  });

  it('rounds away float noise', () => {
    expect(roundMoney(0.1 + 0.2)).toBe(0.3);
  });
});

describe('calculatePlanCost', () => {
  it('reports zero cost and within-free when usage fits daily and monthly quotas', () => {
    const r = calculatePlanCost(freeServerless, { requests: 1_000_000, storage: 0.5 });
    expect(r.totalMonthly).toBe(0);
    expect(r.withinFreeAllowances).toBe(true);
    const req = r.meters.find((m) => m.meterId === 'requests');
    expect(req?.usagePerQuotaPeriod).toBeCloseTo(1_000_000 / DAYS_PER_MONTH, 3);
    expect(req?.utilization).toBeLessThan(1);
  });

  it('flags a daily quota exceeded on peak days even when the monthly average fits', () => {
    const monthly = 90_000 * DAYS_PER_MONTH; // avg 90k/day vs 100k/day quota
    expect(calculatePlanCost(freeServerless, { requests: monthly, storage: 0 }).capacityExceeded).toEqual([]);
    const peak = calculatePlanCost(freeServerless, { requests: monthly, storage: 0 }, { peakDayFactor: 2 });
    expect(peak.capacityExceeded).toEqual(['requests']);
    expect(peak.withinFreeAllowances).toBe(false);
    expect(peak.totalMonthly).toBe(0); // blocked, not billed
    expect(peak.warnings.join(' ')).toMatch(/blocks\/throttles/);
  });

  it('bills overage beyond the free allowance with graduated tiers', () => {
    // storage 210 GB: 10 free, 100 @0.02 = 2, 100 @0.01 = 1 → 3; egress 50 GB @0.09 = 4.5
    const r = calculatePlanCost(meteredStorage, { storage: 210, egress: 50 });
    expect(r.usageMonthly).toBe(7.5);
    expect(r.totalMonthly).toBe(7.5);
    expect(r.annual).toBe(90);
    expect(r.withinFreeAllowances).toBe(false);
  });

  it('never treats missing usage on a billable meter as zero', () => {
    const r = calculatePlanCost(meteredStorage, { storage: 5 });
    expect(r.totalMonthly).toBeNull();
    expect(r.knownMonthly).toBe(0);
    expect(r.unknowns.join(' ')).toMatch(/egress/);
  });

  it('treats missing usage on a never-billing meter as zero cost but unconfirmed fit', () => {
    const r = calculatePlanCost(freeServerless, { requests: 10 });
    expect(r.totalMonthly).toBe(0);
    expect(r.withinFreeAllowances).toBeNull();
  });

  it('marks cost unknown when the free allowance is undocumented', () => {
    const plan: PlanPricing = {
      ...meteredStorage,
      meters: [{ id: 'x', unit: 'request', included: null, quotaPeriod: 'month', overage: 'billed', pricing: null }],
    };
    const r = calculatePlanCost(plan, { x: 100 });
    expect(r.meters[0]?.status).toBe('unknown-allowance');
    expect(r.totalMonthly).toBeNull();
    expect(calculatePlanCost(plan, { x: 0 }).totalMonthly).toBe(0);
  });

  it('prices gross usage when tiers apply to total and the allowance is unknown', () => {
    const plan: PlanPricing = {
      ...meteredStorage,
      meters: [
        {
          id: 'x',
          unit: 'request',
          included: null,
          quotaPeriod: 'month',
          overage: 'billed',
          pricing: { model: 'flat', unitSize: 1, appliesTo: 'total', tiers: [{ upTo: null, price: 2 }] },
        },
      ],
    };
    expect(calculatePlanCost(plan, { x: 3 }).totalMonthly).toBe(6);
  });

  it('does not subtract the allowance twice when tiers apply to total usage', () => {
    const plan: PlanPricing = {
      ...meteredStorage,
      meters: [
        {
          id: 'egress',
          unit: 'GB-transferred',
          included: 100,
          quotaPeriod: 'month',
          overage: 'billed',
          pricing: {
            model: 'graduated',
            unitSize: 1,
            appliesTo: 'total',
            tiers: [
              { upTo: 100, price: 0 },
              { upTo: null, price: 0.1 },
            ],
          },
        },
      ],
    };
    expect(calculatePlanCost(plan, { egress: 150 }).totalMonthly).toBe(5);
  });

  it('marks overage with unknown behaviour or missing price as unknown cost', () => {
    const plan: PlanPricing = {
      ...meteredStorage,
      meters: [
        { id: 'a', unit: 'request', included: 10, quotaPeriod: 'month', overage: 'unknown', pricing: null },
        { id: 'b', unit: 'request', included: 10, quotaPeriod: 'month', overage: 'billed', pricing: null },
      ],
    };
    const r = calculatePlanCost(plan, { a: 20, b: 20 });
    expect(r.meters.map((m) => m.status)).toEqual(['unknown-price', 'unknown-price']);
    expect(r.totalMonthly).toBeNull();
  });

  it('handles yearly quotas and annual / one-time fixed charges', () => {
    const plan: PlanPricing = {
      id: 'fixture-yearly',
      currency: 'USD',
      fixedCharges: [
        { amount: 12, interval: 'year' },
        { amount: 5, interval: 'month' },
        { amount: 100, interval: 'one-time' },
      ],
      meters: [
        {
          id: 'builds',
          unit: 'build-minute',
          included: 1200,
          quotaPeriod: 'year',
          overage: 'billed',
          pricing: { model: 'flat', unitSize: 1, appliesTo: 'billable', tiers: [{ upTo: null, price: 0.01 }] },
        },
      ],
    };
    // 150/month = 1800/year, 600 over → 6/year → 0.5/month; fixed 1 + 5
    const r = calculatePlanCost(plan, { builds: 150 });
    expect(r.fixedMonthly).toBe(6);
    expect(r.oneTime).toBe(100);
    expect(r.usageMonthly).toBe(0.5);
    expect(r.totalMonthly).toBe(6.5);
  });

  it('models lifetime allowances as spent in steady state', () => {
    const plan: PlanPricing = {
      id: 'fixture-lifetime',
      currency: 'USD',
      fixedCharges: [],
      meters: [
        {
          id: 'tokens',
          unit: 'token',
          included: 1_000_000,
          quotaPeriod: 'lifetime',
          overage: 'billed',
          pricing: { model: 'flat', unitSize: 1_000_000, appliesTo: 'billable', tiers: [{ upTo: null, price: 1 }] },
        },
      ],
    };
    const r = calculatePlanCost(plan, { tokens: 500_000 });
    expect(r.totalMonthly).toBe(0.5);
    expect(r.meters[0]?.notes.join(' ')).toMatch(/≈2\.0 months/);
  });

  it('converts plan currency into the target currency', () => {
    const r = calculatePlanCost(paidDb, {}, { currency: 'USD', exchangeRates: { EUR: 1.1 } });
    expect(r.totalMonthly).toBe(22);
    expect(r.sourceCurrency).toBe('EUR');
  });

  it('keeps the total unknown when a needed exchange rate is missing', () => {
    const r = calculatePlanCost(paidDb, {}, { currency: 'USD' });
    expect(r.totalMonthly).toBeNull();
    expect(r.warnings.join(' ')).toMatch(/exchange rate/);
  });

  it('warns about usage keys that match no meter', () => {
    const r = calculatePlanCost(freeServerless, { requests: 1, storage: 0, bogus: 5 });
    expect(r.warnings.join(' ')).toMatch(/"bogus"/);
  });
});
