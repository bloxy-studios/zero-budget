import { z } from 'zod';
import { getRecord, planToPricing, type Catalog } from './catalog.js';
import { calculatePlanCost } from './cost.js';
import { roundMoney } from './money.js';
import { ExchangeRates, PlanPricing, PricingClassification, Usage } from './schema.js';

export const DEFAULT_WEIGHTS = {
  cost: 0.3,
  functional: 0.25,
  reliability: 0.15,
  scalability: 0.1,
  developerExperience: 0.1,
  portability: 0.1,
} as const;

const score = z.number().min(0).max(10);

export const CompareInput = z.object({
  currency: z
    .string()
    .regex(/^[A-Z]{3}$/)
    .default('USD'),
  exchangeRates: ExchangeRates.optional(),
  candidates: z
    .array(
      z.object({
        planId: z.string().max(120).optional(),
        plan: PlanPricing.optional(),
        usage: Usage.default({}),
        peakDayFactor: z.number().min(1).max(100).default(1),
        /**
         * Judgement-based 0–10 ratings for non-cost criteria, supplied by the caller with a
         * rationale. They are opinions, not measured benchmarks.
         */
        ratings: z
          .object({
            functional: score.optional(),
            reliability: score.optional(),
            scalability: score.optional(),
            developerExperience: score.optional(),
            portability: score.optional(),
          })
          .default({}),
        rationale: z.string().max(2000).optional(),
      }),
    )
    .min(1)
    .max(30),
  hardConstraints: z
    .object({
      maxMonthlyCost: z.number().min(0).optional(),
      requireCommercialUse: z.boolean().optional(),
      requireNoPaymentMethod: z.boolean().optional(),
      region: z
        .string()
        .regex(/^[A-Z]{2}$/)
        .optional(),
      requiredCapabilities: z.array(z.string().max(80)).max(50).optional(),
      allowedClassifications: z.array(PricingClassification).optional(),
      requireVerifiedEvidence: z.boolean().optional(),
      requireWithinFreeQuota: z.boolean().optional(),
    })
    .default({}),
  weights: z
    .object({
      cost: z.number().min(0).max(1).optional(),
      functional: z.number().min(0).max(1).optional(),
      reliability: z.number().min(0).max(1).optional(),
      scalability: z.number().min(0).max(1).optional(),
      developerExperience: z.number().min(0).max(1).optional(),
      portability: z.number().min(0).max(1).optional(),
    })
    .default({}),
});
export type CompareInput = z.input<typeof CompareInput>;

type Criterion = keyof typeof DEFAULT_WEIGHTS;

export interface CandidateResult {
  id: string;
  name: string | null;
  monthlyCost: number | null;
  withinFreeAllowances: boolean | null;
  eligible: boolean;
  rejectionReasons: string[];
  cautions: string[];
  scores: Record<Criterion, number | null>;
  weightedScore: number | null;
  /** Share of total weight that had a score; < 1 means the score rests on partial inputs. */
  scoreCoverage: number;
  rank: number | null;
  rationale: string | null;
}

export const SCORE_DISCLAIMER =
  'Cost scores are computed from the supplied pricing and usage. All other scores are caller-supplied judgements, not independently measured benchmarks. Hard constraints are applied before scoring and a high score never overrides them.';

/** Compare candidates: apply hard constraints first, then an explainable weighted score. */
export function compareProviders(rawInput: CompareInput, catalog?: Catalog) {
  const input = CompareInput.parse(rawInput);
  const weights: Record<Criterion, number> = { ...DEFAULT_WEIGHTS, ...input.weights };
  const weightSum = Object.values(weights).reduce((a, b) => a + b, 0);
  if (weightSum <= 0) throw new Error('At least one weight must be positive.');
  const normalized = Object.fromEntries(Object.entries(weights).map(([k, v]) => [k, v / weightSum])) as Record<
    Criterion,
    number
  >;
  const hc = input.hardConstraints;

  const evaluated = input.candidates.map((c, index) => {
    const reasons: string[] = [];
    const cautions: string[] = [];
    let plan: PlanPricing | null = c.plan ?? null;
    if (!plan && c.planId) {
      const rec = catalog ? getRecord(catalog, c.planId) : null;
      if (rec?.kind === 'plan' && rec.currency) plan = planToPricing(rec);
      else reasons.push(`plan ${c.planId} not found or not priceable`);
    }
    if (!plan && !c.planId) reasons.push('candidate needs planId or plan');
    const id = plan?.id ?? c.planId ?? `candidate-${index + 1}`;
    const cost = plan
      ? calculatePlanCost(plan, c.usage, {
          currency: input.currency,
          exchangeRates: input.exchangeRates,
          peakDayFactor: c.peakDayFactor,
        })
      : null;

    if (plan) {
      if (hc.maxMonthlyCost !== undefined) {
        if (cost?.totalMonthly === null) cautions.push('monthly cost unknown; budget constraint unconfirmed');
        else if ((cost?.totalMonthly ?? 0) > hc.maxMonthlyCost)
          reasons.push(`monthly cost ${cost?.totalMonthly} exceeds ${hc.maxMonthlyCost}`);
      }
      if (hc.requireWithinFreeQuota && cost?.withinFreeAllowances === false)
        reasons.push('workload exceeds the free allowance');
      if (cost?.capacityExceeded.length)
        reasons.push(`free quota exhausted with no billing path: ${cost.capacityExceeded.join(', ')}`);
      if (hc.requireCommercialUse) {
        if (plan.commercialUse === 'prohibited') reasons.push('commercial use prohibited');
        else if (plan.commercialUse !== 'allowed') cautions.push(`commercial use ${plan.commercialUse ?? 'unknown'}`);
      }
      if (hc.requireNoPaymentMethod) {
        if (plan.paymentMethodRequired === true) reasons.push('requires a payment method');
        else if (plan.paymentMethodRequired !== false) cautions.push('payment-method requirement unknown');
      }
      if (hc.region && plan.regions) {
        const r = plan.regions;
        if (
          r.excluded.includes(hc.region) ||
          (r.availability === 'restricted' && r.included.length && !r.included.includes(hc.region))
        ) {
          reasons.push(`not available in ${hc.region}`);
        } else if (r.availability !== 'global') cautions.push(`availability in ${hc.region} unconfirmed`);
      }
      if (hc.requiredCapabilities?.length) {
        const missing = hc.requiredCapabilities.filter((cap) => !(plan?.capabilities ?? []).includes(cap));
        if (missing.length) reasons.push(`missing capabilities: ${missing.join(', ')}`);
      }
      if (
        hc.allowedClassifications?.length &&
        plan.pricingClassification &&
        !hc.allowedClassifications.includes(plan.pricingClassification)
      ) {
        reasons.push(`classification ${plan.pricingClassification} not allowed`);
      }
      if (plan.pricingClassification === 'DISCONTINUED') reasons.push('discontinued');
      if (hc.requireVerifiedEvidence && plan.verificationStatus !== 'verified')
        reasons.push(`evidence ${plan.verificationStatus ?? 'unverified'}`);
    }

    return { c, id, name: plan?.name ?? null, cost, reasons, cautions };
  });

  const eligibleCosts = evaluated
    .filter((e) => e.reasons.length === 0 && e.cost?.totalMonthly !== null && e.cost !== null)
    .map((e) => e.cost?.totalMonthly as number);
  const minCost = eligibleCosts.length ? Math.min(...eligibleCosts) : 0;
  const maxCost = eligibleCosts.length ? Math.max(...eligibleCosts) : 0;

  const results: CandidateResult[] = evaluated.map((e) => {
    const monthly = e.cost?.totalMonthly ?? null;
    const costScore =
      monthly === null
        ? null
        : maxCost === minCost
          ? 10
          : roundMoney(10 * (1 - (monthly - minCost) / (maxCost - minCost)));
    const scores: Record<Criterion, number | null> = {
      cost: costScore,
      functional: e.c.ratings.functional ?? null,
      reliability: e.c.ratings.reliability ?? null,
      scalability: e.c.ratings.scalability ?? null,
      developerExperience: e.c.ratings.developerExperience ?? null,
      portability: e.c.ratings.portability ?? null,
    };
    let covered = 0;
    let total = 0;
    for (const k of Object.keys(scores) as Criterion[]) {
      const s = scores[k];
      if (s === null) continue;
      covered += normalized[k];
      total += normalized[k] * s;
    }
    const eligible = e.reasons.length === 0;
    return {
      id: e.id,
      name: e.name,
      monthlyCost: monthly,
      withinFreeAllowances: e.cost?.withinFreeAllowances ?? null,
      eligible,
      rejectionReasons: e.reasons,
      cautions: e.cautions,
      scores,
      weightedScore: eligible && covered > 0 ? roundMoney(total / covered) : null,
      scoreCoverage: roundMoney(covered),
      rank: null,
      rationale: e.c.rationale ?? null,
    };
  });

  const ranked = results
    .filter((r) => r.eligible && r.weightedScore !== null)
    .sort((a, b) => (b.weightedScore ?? 0) - (a.weightedScore ?? 0));
  const withRank = results.map((r) => {
    const idx = ranked.findIndex((x) => x.id === r.id);
    return idx === -1 ? r : { ...r, rank: idx + 1 };
  });

  return {
    currency: input.currency,
    weights: normalized,
    ranking: withRank.filter((r) => r.rank !== null).sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0)),
    rejected: withRank.filter((r) => !r.eligible),
    disclaimer: SCORE_DISCLAIMER,
  };
}
export type CompareResult = ReturnType<typeof compareProviders>;
