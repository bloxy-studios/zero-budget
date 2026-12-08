import { z } from 'zod';
import { getRecord, planToPricing, type Catalog } from './catalog.js';
import { calculatePlanCost, type PlanCostResult } from './cost.js';
import { assessFreshness, DEFAULT_MAX_EVIDENCE_AGE_DAYS, todayIso } from './evidence.js';
import { convert, MONTHS_PER_YEAR, roundMoney } from './money.js';
import { Credit, ExchangeRates, LIMITS, LineItem, UserConstraints, type PlanPricing } from './schema.js';

export const BudgetInput = z.object({
  currency: z
    .string()
    .regex(/^[A-Z]{3}$/)
    .default('USD'),
  budget: z.object({
    monthly: z.number().finite().min(0).max(LIMITS.maxMoney),
    oneTime: z.number().finite().min(0).max(LIMITS.maxMoney).default(0),
  }),
  horizonMonths: z.number().int().min(1).max(LIMITS.maxHorizonMonths).default(12),
  lineItems: z.array(LineItem).min(1).max(LIMITS.maxLineItems),
  credits: z.array(Credit).max(50).default([]),
  exchangeRates: ExchangeRates.optional(),
  constraints: UserConstraints.default({}),
  /** Utilization (0–1) above which a free quota is flagged as at risk. */
  utilizationWarningThreshold: z.number().min(0.1).max(1).default(0.8),
  asOf: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  maxEvidenceAgeDays: z.number().int().min(1).max(3650).default(DEFAULT_MAX_EVIDENCE_AGE_DAYS),
});
export type BudgetInput = z.input<typeof BudgetInput>;
type ParsedBudgetInput = z.output<typeof BudgetInput>;

export type BudgetVerdict =
  'VERIFIED_BUDGET_FIT' | 'CONDITIONAL_BUDGET_FIT' | 'BUDGET_EXCEEDED' | 'INSUFFICIENT_EVIDENCE';

export const VERDICT_LABELS: Record<BudgetVerdict, string> = {
  VERIFIED_BUDGET_FIT: 'Verified budget fit',
  CONDITIONAL_BUDGET_FIT: 'Conditional budget fit',
  BUDGET_EXCEEDED: 'Budget exceeded',
  INSUFFICIENT_EVIDENCE: 'Insufficient evidence',
};

export type IssueSeverity = 'blocker' | 'condition' | 'info';
export interface Issue {
  severity: IssueSeverity;
  lineItemId: string | null;
  code: string;
  message: string;
}

export interface LineItemResult {
  id: string;
  label: string | null;
  essential: boolean;
  planId: string | null;
  pricingClassification: string | null;
  monthly: number | null;
  knownMonthly: number;
  oneTime: number | null;
  plan: PlanCostResult | null;
  unknowns: string[];
}

export interface MonthProjection {
  month: number;
  gross: number;
  creditApplied: number;
  net: number;
}

export interface BudgetResult {
  verdict: BudgetVerdict;
  verdictLabel: string;
  feasible: boolean;
  currency: string;
  budget: { monthly: number; oneTime: number };
  totals: {
    /** Sustainable recurring monthly cost of essential items, before any credits. null if any essential cost is unknown. */
    essentialMonthly: number | null;
    essentialKnownMonthly: number;
    optionalMonthly: number | null;
    oneTime: number | null;
    /** First-year gross (no credits): 12 × monthly + one-time. */
    firstYearGross: number | null;
    /** First-year net of credits, known components only. */
    firstYearCreditAdjusted: number;
    /** Steady-state monthly after all credits expire (= sustainable monthly). */
    postCreditMonthly: number | null;
  };
  credits: {
    months: MonthProjection[];
    /** Months (from month 1) in which credits fully cover a non-zero bill. */
    fullyCoveredMonths: number;
    unusedAtExpiry: { creditId: string; amount: number }[];
  };
  /** Months for which credits keep an over-budget architecture within budget. 0 if none. */
  temporaryFitMonths: number;
  lineItems: LineItemResult[];
  issues: Issue[];
  unknowns: string[];
  assumptions: string[];
}

function resolvePlan(
  item: ParsedBudgetInput['lineItems'][number],
  catalog: Catalog | undefined,
  issues: Issue[],
): PlanPricing | null {
  if (item.plan) return item.plan;
  if (!item.planId) return null;
  const rec = catalog ? getRecord(catalog, item.planId) : null;
  if (!rec || rec.kind !== 'plan') {
    issues.push({
      severity: 'blocker',
      lineItemId: item.id,
      code: 'unknown-plan',
      message: `Plan "${item.planId}" not found in the catalog; supply the plan inline.`,
    });
    return null;
  }
  try {
    return planToPricing(rec);
  } catch (e) {
    issues.push({
      severity: 'blocker',
      lineItemId: item.id,
      code: 'unpriceable-plan',
      message: e instanceof Error ? e.message : String(e),
    });
    return null;
  }
}

function constraintIssues(
  item: ParsedBudgetInput['lineItems'][number],
  plan: PlanPricing,
  input: ParsedBudgetInput,
  asOf: string,
): Issue[] {
  const out: Issue[] = [];
  const c = input.constraints;
  const add = (severity: IssueSeverity, code: string, message: string): void => {
    out.push({ severity, lineItemId: item.id, code, message });
  };
  const essentialSeverity: IssueSeverity = item.essential ? 'blocker' : 'condition';

  if (c.commercial) {
    if (plan.commercialUse === 'prohibited')
      add(essentialSeverity, 'commercial-prohibited', 'Plan prohibits commercial use, but the project is commercial.');
    else if (plan.commercialUse === 'restricted')
      add(
        'condition',
        'commercial-restricted',
        'Commercial use is restricted on this plan; confirm the terms allow this project.',
      );
    else if (plan.commercialUse === 'unknown' || plan.commercialUse === undefined)
      add('condition', 'commercial-unknown', 'Commercial-use terms not documented for this plan.');
  }
  if (c.hasPaymentMethod === false) {
    if (plan.paymentMethodRequired === true)
      add(essentialSeverity, 'payment-method-required', 'Plan requires a payment method, but none is available.');
    else if (plan.paymentMethodRequired === null || plan.paymentMethodRequired === undefined)
      add('condition', 'payment-method-unknown', 'Unknown whether a payment method is required.');
  }
  if (c.region && plan.regions) {
    const r = plan.regions;
    const blocked =
      r.excluded.includes(c.region) ||
      (r.availability === 'restricted' && r.included.length > 0 && !r.included.includes(c.region));
    if (blocked) add(essentialSeverity, 'region-unavailable', `Plan is not available in ${c.region}.`);
    else if (r.availability !== 'global')
      add('condition', 'region-unconfirmed', `Availability in ${c.region} is not confirmed.`);
  }

  switch (plan.pricingClassification) {
    case 'DISCONTINUED':
      add(essentialSeverity, 'discontinued', 'Offer is discontinued.');
      break;
    case 'FREE_TRIAL':
    case 'CREDIT_BASED':
      add(
        'condition',
        'temporary-offer',
        `Plan is ${plan.pricingClassification}; it is temporary and not sustainable free infrastructure.`,
      );
      break;
    case 'UNVERIFIED':
      add('condition', 'unverified-pricing', 'Pricing classification is UNVERIFIED.');
      break;
    case 'CONDITIONAL_FREE':
      add('condition', 'conditional-free', 'Plan is free only while its stated conditions are met.');
      break;
    default:
      break;
  }

  const status = plan.verificationStatus ?? 'unverified';
  if (status !== 'verified') {
    const sev: IssueSeverity = c.requireVerifiedEvidence && item.essential ? 'blocker' : 'condition';
    add(sev, 'evidence-not-verified', `Pricing evidence is ${status}.`);
  } else {
    const f = assessFreshness(plan.lastVerified, asOf, input.maxEvidenceAgeDays);
    if (f.freshness !== 'fresh')
      add(
        'condition',
        'evidence-stale',
        `Pricing evidence freshness: ${f.freshness}${f.ageDays !== null ? ` (${f.ageDays} days)` : ''}.`,
      );
  }
  return out;
}

function quotaIssues(
  item: ParsedBudgetInput['lineItems'][number],
  cost: PlanCostResult,
  plan: PlanPricing,
  threshold: number,
): Issue[] {
  const out: Issue[] = [];
  for (const m of cost.meters) {
    if (m.status === 'over-free-quota-blocked') {
      const verb =
        m.overage === 'throttled'
          ? 'throttles'
          : m.overage === 'requires-upgrade'
            ? 'requires a plan upgrade'
            : 'blocks requests';
      out.push({
        severity: item.essential ? 'blocker' : 'condition',
        lineItemId: item.id,
        code: 'quota-exceeded',
        message: `${m.meterId}: usage ${fmtNum(m.usagePerQuotaPeriod)} per ${m.quotaPeriod} exceeds the free quota of ${fmtNum(m.includedPerQuotaPeriod)}; past the quota the provider ${verb} instead of billing.`,
      });
    } else if (m.utilization !== null && m.utilization >= threshold && m.status === 'within-free') {
      const billingRisk = m.overage === 'billed' || plan.overagesPossible === true;
      out.push({
        severity: 'condition',
        lineItemId: item.id,
        code: billingRisk ? 'overage-billing-risk' : 'near-quota',
        message: `${m.meterId} is at ${(m.utilization * 100).toFixed(0)}% of its free ${m.quotaPeriod} quota${billingRisk ? ' — overage will be billed automatically; set a spend cap/alert' : ' — service will block/throttle at the limit'}.`,
      });
    } else if (m.status === 'unknown-usage' && m.monthlyCost === 0) {
      out.push({
        severity: 'info',
        lineItemId: item.id,
        code: 'usage-not-modelled',
        message: `${m.meterId}: no usage supplied; plan cannot bill for it, but quota fit is unconfirmed.`,
      });
    }
  }
  return out;
}

function fmtNum(n: number | null): string {
  if (n === null) return 'unknown';
  return Math.abs(n) >= 100 ? Math.round(n).toLocaleString('en-US') : String(Math.round(n * 1000) / 1000);
}

function sumOrNull(values: (number | null)[]): number | null {
  return values.some((v) => v === null) ? null : roundMoney(values.reduce<number>((a, v) => a + (v ?? 0), 0));
}

/** Evaluate whether a whole architecture fits a budget, including temporary credits. */
export function checkBudget(rawInput: BudgetInput, catalog?: Catalog): BudgetResult {
  const input = BudgetInput.parse(rawInput);
  const asOf = input.asOf ?? todayIso();
  const issues: Issue[] = [];
  const unknowns: string[] = [];
  const assumptions: string[] = [
    'Usage is constant month to month at the supplied level; growth is modelled separately (estimate_scaling).',
    `Daily quotas use an average month of 30.4375 days${input.lineItems.some((l) => l.peakDayFactor > 1) ? ' with the supplied peak-day factors' : ''}.`,
    'Credits are applied to recurring costs, earliest-expiring first, and never counted as sustainable.',
    'Taxes, VAT and payment fees are excluded unless supplied as recurring or one-time costs.',
  ];

  const lineItems: LineItemResult[] = input.lineItems.map((item) => {
    const plan = resolvePlan(item, catalog, issues);
    const itemUnknowns: string[] = [];
    let cost: PlanCostResult | null = null;

    if (plan) {
      cost = calculatePlanCost(plan, item.usage, {
        currency: input.currency,
        exchangeRates: input.exchangeRates,
        peakDayFactor: item.peakDayFactor,
      });
      itemUnknowns.push(...cost.unknowns);
      issues.push(
        ...cost.warnings
          .filter((w) => !w.startsWith('Meter'))
          .map((w): Issue => ({ severity: 'info', lineItemId: item.id, code: 'calculation-note', message: w })),
      );
      issues.push(...constraintIssues(item, plan, input, asOf));
      issues.push(...quotaIssues(item, cost, plan, input.utilizationWarningThreshold));
    } else if (item.planId) {
      itemUnknowns.push(`plan ${item.planId} unresolved`);
    }

    const conv = (amount: number, currency: string, label: string): number | null => {
      const r = convert(amount, currency, input.currency, input.exchangeRates);
      if (r.warning) itemUnknowns.push(`${label}: ${r.warning}`);
      return r.amount;
    };
    const extraMonthly = item.recurringCosts.map((rc) =>
      conv(rc.interval === 'year' ? rc.amount / MONTHS_PER_YEAR : rc.amount, rc.currency, rc.description),
    );
    const extraOneTime = item.oneTimeCosts.map((oc) => conv(oc.amount, oc.currency, oc.description));
    for (const u of item.unknownCosts) itemUnknowns.push(`${u} (declared unknown)`);

    const planMonthly = cost ? cost.totalMonthly : item.planId ? null : 0;
    const monthly = item.unknownCosts.length ? null : sumOrNull([planMonthly, ...extraMonthly]);
    const knownMonthly = roundMoney((cost?.knownMonthly ?? 0) + extraMonthly.reduce<number>((a, v) => a + (v ?? 0), 0));
    const oneTime = sumOrNull([cost ? cost.oneTime : 0, ...extraOneTime]);

    unknowns.push(...itemUnknowns.map((u) => `${item.id}: ${u}`));
    if (monthly === null) {
      issues.push({
        severity: item.essential ? 'condition' : 'info',
        lineItemId: item.id,
        code: 'unknown-cost',
        message: `Monthly cost cannot be fully determined (${itemUnknowns.join('; ') || 'unresolved plan'}).`,
      });
    }

    return {
      id: item.id,
      label: item.label ?? item.component ?? null,
      essential: item.essential,
      planId: plan?.id ?? item.planId ?? null,
      pricingClassification: plan?.pricingClassification ?? null,
      monthly,
      knownMonthly,
      oneTime,
      plan: cost,
      unknowns: itemUnknowns,
    };
  });

  const essential = lineItems.filter((l) => l.essential);
  const optional = lineItems.filter((l) => !l.essential);
  const essentialMonthly = sumOrNull(essential.map((l) => l.monthly));
  const essentialKnownMonthly = roundMoney(essential.reduce((a, l) => a + l.knownMonthly, 0));
  const optionalMonthly = optional.length ? sumOrNull(optional.map((l) => l.monthly)) : 0;
  const oneTime = sumOrNull(essential.map((l) => l.oneTime));
  const oneTimeKnown = roundMoney(essential.reduce((a, l) => a + (l.oneTime ?? 0), 0));

  const creditResult = simulateCredits(input, essential, issues);
  const firstYear = creditResult.months.slice(0, MONTHS_PER_YEAR);
  const firstYearCreditAdjusted = roundMoney(firstYear.reduce((a, m) => a + m.net, 0) + oneTimeKnown);

  // Temporary fit: consecutive months from month 1 where credits bring the bill under budget.
  let temporaryFitMonths = 0;
  if (essentialKnownMonthly > input.budget.monthly) {
    for (const m of creditResult.months) {
      if (m.net <= input.budget.monthly) temporaryFitMonths += 1;
      else break;
    }
  }

  const essentialBlockers = issues.filter((i) => i.severity === 'blocker');
  const quotaBlockers = essentialBlockers.filter((i) => i.code === 'quota-exceeded');
  const otherBlockers = essentialBlockers.filter((i) => i.code !== 'quota-exceeded');
  const conditions = issues.filter((i) => i.severity === 'condition');

  let verdict: BudgetVerdict;
  if (essentialKnownMonthly > input.budget.monthly || oneTimeKnown > input.budget.oneTime) {
    verdict = 'BUDGET_EXCEEDED';
  } else if (quotaBlockers.length) {
    verdict = input.budget.monthly === 0 ? 'BUDGET_EXCEEDED' : 'INSUFFICIENT_EVIDENCE';
    if (input.budget.monthly > 0) {
      issues.push({
        severity: 'info',
        lineItemId: null,
        code: 'upgrade-cost-unmodelled',
        message: 'A free quota is exceeded; price the next plan tier to know whether the budget still fits.',
      });
    }
  } else if (
    essentialMonthly === null ||
    oneTime === null ||
    otherBlockers.some(
      (b) => b.code === 'unknown-plan' || b.code === 'unpriceable-plan' || b.code === 'evidence-not-verified',
    )
  ) {
    verdict = 'INSUFFICIENT_EVIDENCE';
  } else if (conditions.length || otherBlockers.length) {
    verdict = 'CONDITIONAL_BUDGET_FIT';
  } else {
    verdict = 'VERIFIED_BUDGET_FIT';
  }
  const hardViolations = otherBlockers.filter(
    (b) => !['unknown-plan', 'unpriceable-plan', 'evidence-not-verified'].includes(b.code),
  );
  const feasible =
    (verdict === 'VERIFIED_BUDGET_FIT' || verdict === 'CONDITIONAL_BUDGET_FIT') && hardViolations.length === 0;
  if (hardViolations.length && verdict === 'CONDITIONAL_BUDGET_FIT') {
    issues.push({
      severity: 'info',
      lineItemId: null,
      code: 'constraint-violation',
      message: 'Costs fit, but at least one essential component violates a hard constraint (see blockers); replace it.',
    });
  }

  return {
    verdict,
    verdictLabel: VERDICT_LABELS[verdict],
    feasible,
    currency: input.currency,
    budget: { monthly: input.budget.monthly, oneTime: input.budget.oneTime },
    totals: {
      essentialMonthly,
      essentialKnownMonthly,
      optionalMonthly,
      oneTime,
      firstYearGross:
        essentialMonthly === null || oneTime === null ? null : roundMoney(essentialMonthly * MONTHS_PER_YEAR + oneTime),
      firstYearCreditAdjusted,
      postCreditMonthly: essentialMonthly,
    },
    credits: creditResult,
    temporaryFitMonths,
    lineItems,
    issues,
    unknowns,
    assumptions,
  };
}

interface CreditState {
  id: string;
  remaining: number;
  start: number;
  end: number;
  appliesTo: Set<string> | null;
}

function simulateCredits(
  input: ParsedBudgetInput,
  essential: LineItemResult[],
  issues: Issue[],
): BudgetResult['credits'] {
  const states: CreditState[] = [];
  for (const c of input.credits) {
    const r = convert(c.amount, c.currency, input.currency, input.exchangeRates);
    if (r.amount === null) {
      issues.push({
        severity: 'condition',
        lineItemId: null,
        code: 'credit-unconvertible',
        message: `Credit ${c.id}: ${r.warning}`,
      });
      continue;
    }
    states.push({
      id: c.id,
      remaining: r.amount,
      start: c.startMonth,
      end: c.validityMonths === null ? Number.POSITIVE_INFINITY : c.startMonth + c.validityMonths - 1,
      appliesTo: c.appliesTo ? new Set(c.appliesTo) : null,
    });
  }
  states.sort((a, b) => a.end - b.end);

  const months: MonthProjection[] = [];
  const unusedAtExpiry: { creditId: string; amount: number }[] = [];
  let fullyCoveredMonths = 0;
  let stillCovering = true;

  for (let month = 1; month <= input.horizonMonths; month += 1) {
    const remainingByItem = new Map(essential.map((l) => [l.id, l.knownMonthly]));
    const gross = roundMoney([...remainingByItem.values()].reduce((a, v) => a + v, 0));
    let applied = 0;
    for (const s of states) {
      if (month < s.start || month > s.end || s.remaining <= 0) continue;
      for (const [itemId, owed] of remainingByItem) {
        if (owed <= 0 || (s.appliesTo && !s.appliesTo.has(itemId))) continue;
        const use = Math.min(owed, s.remaining);
        s.remaining = roundMoney(s.remaining - use);
        remainingByItem.set(itemId, roundMoney(owed - use));
        applied += use;
      }
    }
    for (const s of states) {
      if (s.end === month && s.remaining > 0) unusedAtExpiry.push({ creditId: s.id, amount: s.remaining });
    }
    const net = roundMoney(gross - applied);
    months.push({ month, gross, creditApplied: roundMoney(applied), net });
    if (stillCovering && gross > 0 && net === 0) fullyCoveredMonths += 1;
    else stillCovering = false;
  }
  return { months, fullyCoveredMonths, unusedAtExpiry };
}
