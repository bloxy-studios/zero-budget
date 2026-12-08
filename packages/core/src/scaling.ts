import { z } from 'zod';
import { getRecord, planToPricing, type Catalog } from './catalog.js';
import { calculatePlanCost } from './cost.js';
import { monthlyToPeriod, roundMoney } from './money.js';
import { ExchangeRates, LIMITS, LineItem, type PlanPricing, type Usage } from './schema.js';

export const ScalingInput = z.object({
  currency: z
    .string()
    .regex(/^[A-Z]{3}$/)
    .default('USD'),
  exchangeRates: ExchangeRates.optional(),
  lineItems: z.array(LineItem).min(1).max(LIMITS.maxLineItems),
  /** Workload multipliers relative to the supplied baseline usage. */
  multipliers: z
    .array(z.number().finite().positive().max(1e6))
    .min(1)
    .max(LIMITS.maxScalingLevels)
    .default([0.5, 1, 2, 5, 10, 25, 100]),
  /** Meters that do NOT grow with workload, keyed by line item id (e.g. a fixed seat count). */
  fixedMeters: z.record(z.string(), z.array(z.string()).max(LIMITS.maxMetersPerPlan)).default({}),
});
export type ScalingInput = z.input<typeof ScalingInput>;

export interface ScalingLevel {
  multiplier: number;
  monthlyCost: number | null;
  knownMonthlyCost: number;
  perItem: { id: string; monthly: number | null }[];
  overFreeQuota: string[];
  blocked: string[];
}

export interface QuotaThreshold {
  lineItemId: string;
  meterId: string;
  quotaPeriod: string;
  included: number;
  baselineUsagePerPeriod: number;
  /** Workload multiple at which this free quota is exhausted. */
  exhaustionMultiplier: number;
  afterExhaustion: string;
}

export interface ScalingResult {
  currency: string;
  levels: ScalingLevel[];
  thresholds: QuotaThreshold[];
  firstExhaustion: QuotaThreshold | null;
  warnings: string[];
}

function scaleUsage(usage: Usage, mult: number, fixed: Set<string>): Usage {
  return Object.fromEntries(Object.entries(usage).map(([k, v]) => [k, v === null || fixed.has(k) ? v : v * mult]));
}

function describeAfter(overage: string, plan: PlanPricing, meterId: string): string {
  const meter = plan.meters.find((m) => m.id === meterId);
  if (overage === 'billed' && meter?.pricing) {
    const t = meter.pricing.tiers[0];
    return t ? `billed (from ${t.price} ${plan.currency} per ${meter.pricing.unitSize} ${meter.unit})` : 'billed';
  }
  if (overage === 'billed') return 'billed at an unrecorded price';
  if (overage === 'unknown') return 'undocumented — check the provider terms';
  return `${overage} (service degrades or needs a plan upgrade)`;
}

/** Cost at multiple workload levels plus the multiplier at which each free quota runs out. */
export function estimateScaling(rawInput: ScalingInput, catalog?: Catalog): ScalingResult {
  const input = ScalingInput.parse(rawInput);
  const warnings: string[] = [];
  const resolved = input.lineItems.map((item) => {
    let plan: PlanPricing | null = item.plan ?? null;
    if (!plan && item.planId) {
      const rec = catalog ? getRecord(catalog, item.planId) : null;
      if (rec && rec.kind === 'plan' && rec.currency) plan = planToPricing(rec);
      else warnings.push(`Line item ${item.id}: plan ${item.planId} not resolvable; excluded from scaling.`);
    }
    return { item, plan, fixed: new Set(input.fixedMeters[item.id] ?? []) };
  });

  const multipliers = [...new Set(input.multipliers)].sort((a, b) => a - b);
  const levels: ScalingLevel[] = multipliers.map((mult) => {
    const perItem: ScalingLevel['perItem'] = [];
    const overFreeQuota: string[] = [];
    const blocked: string[] = [];
    let known = 0;
    let anyUnknown = false;
    for (const { item, plan, fixed } of resolved) {
      if (!plan) {
        anyUnknown = true;
        perItem.push({ id: item.id, monthly: null });
        continue;
      }
      const cost = calculatePlanCost(plan, scaleUsage(item.usage, mult, fixed), {
        currency: input.currency,
        exchangeRates: input.exchangeRates,
        peakDayFactor: item.peakDayFactor,
      });
      known += cost.knownMonthly;
      if (cost.totalMonthly === null) anyUnknown = true;
      perItem.push({ id: item.id, monthly: cost.totalMonthly });
      for (const m of cost.meters) {
        if (m.exceedsIncluded) overFreeQuota.push(`${item.id}.${m.meterId}`);
        if (m.status === 'over-free-quota-blocked') blocked.push(`${item.id}.${m.meterId}`);
      }
    }
    return {
      multiplier: mult,
      monthlyCost: anyUnknown ? null : roundMoney(known),
      knownMonthlyCost: roundMoney(known),
      perItem,
      overFreeQuota,
      blocked,
    };
  });

  const thresholds: QuotaThreshold[] = [];
  for (const { item, plan, fixed } of resolved) {
    if (!plan) continue;
    for (const meter of plan.meters) {
      const base = item.usage[meter.id];
      if (fixed.has(meter.id) || base === undefined || base === null || base <= 0) continue;
      if (meter.included === null || meter.included <= 0 || meter.quotaPeriod === 'lifetime') continue;
      const perPeriod = monthlyToPeriod(base, meter.quotaPeriod, item.peakDayFactor);
      thresholds.push({
        lineItemId: item.id,
        meterId: meter.id,
        quotaPeriod: meter.quotaPeriod,
        included: meter.included,
        baselineUsagePerPeriod: roundMoney(perPeriod),
        exhaustionMultiplier: roundMoney(meter.included / perPeriod),
        afterExhaustion: describeAfter(meter.overage, plan, meter.id),
      });
    }
  }
  thresholds.sort((a, b) => a.exhaustionMultiplier - b.exhaustionMultiplier);

  return { currency: input.currency, levels, thresholds, firstExhaustion: thresholds[0] ?? null, warnings };
}
