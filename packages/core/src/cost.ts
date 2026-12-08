import { convert, monthlyToPeriod, MONTHS_PER_YEAR, periodsPerMonth, roundMoney } from './money.js';
import type { ExchangeRates, Meter, PlanPricing, Usage } from './schema.js';
import { priceQuantity, type TierCharge } from './tiers.js';

export type MeterStatus =
  'within-free' | 'billed' | 'over-free-quota-blocked' | 'unknown-usage' | 'unknown-allowance' | 'unknown-price';

export interface MeterResult {
  meterId: string;
  unit: string;
  quotaPeriod: string;
  usagePerMonth: number | null;
  /** Usage expressed in the meter's quota period (peak-adjusted for daily quotas). */
  usagePerQuotaPeriod: number | null;
  includedPerQuotaPeriod: number | null;
  /** usage / included; null when either is unknown or included is 0. */
  utilization: number | null;
  exceedsIncluded: boolean | null;
  overage: Meter['overage'];
  status: MeterStatus;
  /** Monthly cost in the target currency; null = unknown (never silently 0). */
  monthlyCost: number | null;
  tierBreakdown: TierCharge[];
  notes: string[];
}

export interface PlanCostResult {
  planId: string | null;
  currency: string;
  sourceCurrency: string;
  meters: MeterResult[];
  fixedMonthly: number | null;
  oneTime: number | null;
  usageMonthly: number | null;
  /** Total monthly cost; null when any component is unknown. */
  totalMonthly: number | null;
  /** Sum of the components that are known (a lower bound when totalMonthly is null). */
  knownMonthly: number;
  annual: number | null;
  /** true only if every meter is known to be inside its free allowance. */
  withinFreeAllowances: boolean | null;
  /** Meters whose usage exceeds a free quota that blocks/throttles instead of billing. */
  capacityExceeded: string[];
  unknowns: string[];
  warnings: string[];
}

export interface CostOptions {
  currency?: string;
  exchangeRates?: ExchangeRates;
  peakDayFactor?: number;
}

/** Calculate the monthly/annual cost of one plan for a monthly usage profile. */
export function calculatePlanCost(plan: PlanPricing, usage: Usage, options: CostOptions = {}): PlanCostResult {
  const target = options.currency ?? plan.currency;
  const peak = options.peakDayFactor ?? 1;
  const warnings: string[] = [];
  const unknowns: string[] = [];

  const meterIds = new Set(plan.meters.map((m) => m.id));
  for (const key of Object.keys(usage)) {
    if (!meterIds.has(key)) {
      warnings.push(
        `Usage supplied for "${key}" but plan has no such meter (known: ${[...meterIds].join(', ') || 'none'}); it was ignored.`,
      );
    }
  }

  const toTarget = (amount: number | null, label: string): number | null => {
    if (amount === null) return null;
    const res = convert(amount, plan.currency, target, options.exchangeRates);
    if (res.warning) {
      warnings.push(`${label}: ${res.warning}`);
      unknowns.push(`${label} (currency conversion)`);
    }
    return res.amount;
  };

  const meters: MeterResult[] = plan.meters.map((m) => {
    const evaluated = evaluateMeter(m, usage[m.id], peak);
    const monthlyCost = toTarget(evaluated.monthlyCost, `meter ${evaluated.meterId}`);
    if (monthlyCost === null) unknowns.push(`meter ${evaluated.meterId}: ${evaluated.status}`);
    return { ...evaluated, monthlyCost };
  });

  let fixedMonthlySrc = 0;
  let oneTimeSrc = 0;
  for (const fc of plan.fixedCharges) {
    if (fc.interval === 'month') fixedMonthlySrc += fc.amount;
    else if (fc.interval === 'year') fixedMonthlySrc += fc.amount / MONTHS_PER_YEAR;
    else oneTimeSrc += fc.amount;
  }
  const fixedMonthly = toTarget(roundMoney(fixedMonthlySrc), 'fixed charges');
  const oneTime = toTarget(roundMoney(oneTimeSrc), 'one-time charges');

  const meterCosts = meters.map((m) => m.monthlyCost);
  const usageMonthly = meterCosts.some((c) => c === null)
    ? null
    : roundMoney(meterCosts.reduce<number>((a, c) => a + (c ?? 0), 0));
  const knownMonthly = roundMoney(meterCosts.reduce<number>((a, c) => a + (c ?? 0), 0) + (fixedMonthly ?? 0));
  const totalMonthly = usageMonthly === null || fixedMonthly === null ? null : roundMoney(usageMonthly + fixedMonthly);

  const capacityExceeded = meters.filter((m) => m.status === 'over-free-quota-blocked').map((m) => m.meterId);
  for (const id of capacityExceeded) {
    warnings.push(
      `Meter "${id}" exceeds its free quota and the plan blocks/throttles instead of billing — the workload will not fit this plan without an upgrade.`,
    );
  }

  const withinFreeAllowances = meters.every((m) => m.exceedsIncluded === false)
    ? true
    : meters.some((m) => m.exceedsIncluded === true)
      ? false
      : null;

  return {
    planId: plan.id ?? null,
    currency: target,
    sourceCurrency: plan.currency,
    meters,
    fixedMonthly,
    oneTime,
    usageMonthly,
    totalMonthly,
    knownMonthly,
    annual: totalMonthly === null ? null : roundMoney(totalMonthly * MONTHS_PER_YEAR),
    withinFreeAllowances,
    capacityExceeded,
    unknowns,
    warnings,
  };
}

function evaluateMeter(meter: Meter, usageMonthly: number | null | undefined, peak: number): MeterResult {
  const notes: string[] = [];
  const base: Omit<MeterResult, 'status' | 'monthlyCost' | 'exceedsIncluded' | 'utilization'> = {
    meterId: meter.id,
    unit: meter.unit,
    quotaPeriod: meter.quotaPeriod,
    usagePerMonth: usageMonthly ?? null,
    usagePerQuotaPeriod: null,
    includedPerQuotaPeriod: meter.included,
    overage: meter.overage,
    tierBreakdown: [],
    notes,
  };

  if (usageMonthly === undefined || usageMonthly === null) {
    notes.push('No usage supplied for this meter.');
    // If the plan can never bill for this meter, missing usage cannot add cost.
    const canBill = meter.overage === 'billed' || meter.overage === 'unknown';
    return {
      ...base,
      utilization: null,
      exceedsIncluded: null,
      status: 'unknown-usage',
      monthlyCost: canBill ? null : 0,
    };
  }

  const isLifetime = meter.quotaPeriod === 'lifetime';
  const peakUsage = monthlyToPeriod(usageMonthly, meter.quotaPeriod, peak);
  const avgUsage = monthlyToPeriod(usageMonthly, meter.quotaPeriod, 1);
  base.usagePerQuotaPeriod = roundMoney(peakUsage);

  if (meter.quotaPeriod === 'day' && peak > 1) {
    notes.push(`Daily quota checked against peak day (factor ${peak}); billing uses the average day.`);
  }

  const included = meter.included;
  if (included === null) {
    if (usageMonthly === 0) {
      return { ...base, utilization: null, exceedsIncluded: false, status: 'within-free', monthlyCost: 0 };
    }
    notes.push('Free allowance is not documented (null); cannot tell whether usage is free.');
    if (meter.pricing?.appliesTo === 'total') {
      const priced = priceQuantity(avgUsage, meter.pricing);
      return {
        ...base,
        utilization: null,
        exceedsIncluded: null,
        status: 'billed',
        monthlyCost: roundMoney(priced.cost * periodsPerMonth(meter.quotaPeriod)),
        tierBreakdown: priced.breakdown,
      };
    }
    return { ...base, utilization: null, exceedsIncluded: null, status: 'unknown-allowance', monthlyCost: null };
  }

  if (isLifetime) {
    const months = usageMonthly > 0 ? included / usageMonthly : Number.POSITIVE_INFINITY;
    notes.push(
      Number.isFinite(months)
        ? `Lifetime allowance of ${included} covers ≈${months.toFixed(1)} months at this usage; steady-state cost shown assumes the pool is spent.`
        : 'Lifetime allowance is not consumed at zero usage.',
    );
  }

  const utilization = included > 0 ? peakUsage / included : null;
  // Lifetime pools are a one-off: in steady state the whole usage is beyond the allowance.
  const exceeds = isLifetime ? usageMonthly > 0 : peakUsage > included;
  const result = {
    ...base,
    utilization: utilization === null ? null : roundMoney(utilization),
    exceedsIncluded: exceeds,
  };

  if (!exceeds) {
    return { ...result, status: 'within-free', monthlyCost: 0 };
  }

  switch (meter.overage) {
    case 'blocked':
    case 'throttled':
    case 'requires-upgrade':
      notes.push(
        `Usage exceeds the free quota; the provider ${meter.overage === 'requires-upgrade' ? 'requires an upgrade' : meter.overage === 'blocked' ? 'blocks further usage' : 'throttles usage'} rather than billing.`,
      );
      return { ...result, status: 'over-free-quota-blocked', monthlyCost: 0 };
    case 'unknown':
      notes.push('Usage exceeds the free quota and overage behaviour is undocumented.');
      return { ...result, status: 'unknown-price', monthlyCost: null };
    case 'billed': {
      if (!meter.pricing) {
        notes.push('Overage is billed but no price is recorded.');
        return { ...result, status: 'unknown-price', monthlyCost: null };
      }
      const billable =
        meter.pricing.appliesTo === 'total' ? avgUsage : Math.max(0, avgUsage - (isLifetime ? 0 : included));
      const priced = priceQuantity(billable, meter.pricing);
      const monthly = roundMoney(priced.cost * periodsPerMonth(meter.quotaPeriod));
      return { ...result, status: 'billed', monthlyCost: monthly, tierBreakdown: priced.breakdown };
    }
  }
}
