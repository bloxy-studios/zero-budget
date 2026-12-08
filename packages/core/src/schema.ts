/**
 * ZeroBudget data model — the single source of truth.
 *
 * Catalog JSON Schemas in /schemas are generated from these definitions
 * (scripts/build-schemas.mjs). Keep "unknown" explicit: null means "not stated by an
 * official source", never "zero".
 */
import { z } from 'zod';

export const SCHEMA_VERSION = '1.0.0';

export const LIMITS = {
  maxLineItems: 200,
  maxMetersPerPlan: 50,
  maxTiers: 50,
  maxStringLength: 2000,
  maxIdLength: 120,
  maxArrayItems: 500,
  maxHorizonMonths: 120,
  maxScalingLevels: 25,
  maxQuantity: 1e15,
  maxMoney: 1e12,
} as const;

// ---------- primitives ----------

const shortText = z.string().max(LIMITS.maxStringLength);
const id = z
  .string()
  .min(1)
  .max(LIMITS.maxIdLength)
  .regex(/^[a-z0-9]+(?:[-_.][a-z0-9]+)*$/, 'must be lowercase kebab-case (a-z, 0-9, -, _, .)');
const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'must be an ISO date (YYYY-MM-DD)')
  .refine(isRealCalendarDate, 'must be a real calendar date');

/** Strict YYYY-MM-DD check: rejects roll-over dates like 2026-02-31 that Date.parse accepts. */
export function isRealCalendarDate(s: string): boolean {
  const t = Date.parse(`${s}T00:00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === s;
}
const currencyCode = z.string().regex(/^[A-Z]{3}$/, 'must be an ISO 4217 currency code, e.g. USD');
const countryCode = z.string().regex(/^[A-Z]{2}$/, 'must be an ISO 3166-1 alpha-2 country code, e.g. US');
const httpsUrl = z
  .string()
  .max(2048)
  .url()
  .refine((u) => u.startsWith('https://'), 'source URLs must use https');
const quantity = z.number().finite().min(0).max(LIMITS.maxQuantity);
const money = z.number().finite().min(0).max(LIMITS.maxMoney);

// ---------- enums ----------

export const PricingClassification = z.enum([
  'RECURRING_FREE',
  'FREE_TRIAL',
  'CREDIT_BASED',
  'OPEN_SOURCE_SELF_HOSTED',
  'CONDITIONAL_FREE',
  'PAID',
  'UNVERIFIED',
  'DISCONTINUED',
]);
export type PricingClassification = z.infer<typeof PricingClassification>;

export const PlanCategory = z.enum([
  'static-hosting',
  'serverless-compute',
  'container-hosting',
  'vm-compute',
  'database-postgres',
  'database-mysql',
  'database-sqlite',
  'database-nosql',
  'vector-database',
  'cache-kv',
  'object-storage',
  'authentication',
  'email',
  'ai-inference',
  'speech',
  'image-generation',
  'search-scraping',
  'browser-automation',
  'realtime',
  'observability',
  'analytics',
  'ci-cd',
  'dns-domains',
  'queue',
  'other',
]);
export type PlanCategory = z.infer<typeof PlanCategory>;

export const ProgramCategory = z.enum([
  'startup-credits',
  'student-program',
  'open-source-program',
  'nonprofit-program',
  'developer-program',
]);

export const MeterUnit = z.enum([
  'request',
  'GB',
  'GB-month',
  'GB-transferred',
  'token',
  'input-token',
  'output-token',
  'hour',
  'vCPU-hour',
  'GB-hour',
  'build-minute',
  'email',
  'MAU',
  'row-read',
  'row-written',
  'neuron',
  'image',
  'second',
  'character',
  'other',
]);

export const QuotaPeriod = z.enum(['day', 'month', 'year', 'lifetime', 'none']);
export type QuotaPeriod = z.infer<typeof QuotaPeriod>;

export const OverageBehavior = z.enum(['billed', 'blocked', 'throttled', 'requires-upgrade', 'unknown']);
export type OverageBehavior = z.infer<typeof OverageBehavior>;

export const CommercialUse = z.enum(['allowed', 'prohibited', 'restricted', 'unknown']);
export const VerificationStatus = z.enum(['verified', 'partially-verified', 'unverified']);
export type VerificationStatus = z.infer<typeof VerificationStatus>;
export const SourceType = z.enum(['pricing', 'docs', 'terms', 'eligibility', 'announcement']);

// ---------- shared structures ----------

export const Source = z.object({
  url: httpsUrl,
  title: shortText.nullable().optional(),
  type: SourceType,
  retrievedAt: isoDate.nullable(),
});
export type Source = z.infer<typeof Source>;

export const Verification = z.object({
  status: VerificationStatus,
  lastVerified: isoDate.nullable(),
  method: shortText.nullable().optional(),
  notes: shortText.nullable().optional(),
});
export type Verification = z.infer<typeof Verification>;

export const PriceTier = z.object({
  /** Upper bound (inclusive) of this tier in meter units; null = unbounded. */
  upTo: quantity.nullable(),
  /** Price in the plan currency per `unitSize` units. */
  price: money,
});
export type PriceTier = z.infer<typeof PriceTier>;

export const MeterPricing = z
  .object({
    model: z.enum(['graduated', 'volume', 'flat']),
    unitSize: z.number().finite().positive().max(LIMITS.maxQuantity).default(1),
    /**
     * "billable" (default): tiers apply to usage after the free allowance is subtracted.
     * "total": tiers apply to gross usage; encode any free allowance as a zero-priced first
     * tier and the allowance is NOT subtracted again.
     */
    appliesTo: z.enum(['billable', 'total']).default('billable'),
    tiers: z.array(PriceTier).min(1).max(LIMITS.maxTiers),
  })
  .superRefine((p, ctx) => {
    let prev = -1;
    p.tiers.forEach((t, i) => {
      const isLast = i === p.tiers.length - 1;
      if (t.upTo === null && !isLast) {
        ctx.addIssue({ code: 'custom', message: 'only the last tier may have upTo: null', path: ['tiers', i] });
      }
      if (t.upTo !== null) {
        if (t.upTo <= prev) {
          ctx.addIssue({ code: 'custom', message: 'tier upTo values must strictly increase', path: ['tiers', i] });
        }
        prev = t.upTo;
      }
    });
    if (p.model === 'flat' && p.tiers.length !== 1) {
      ctx.addIssue({ code: 'custom', message: 'flat pricing must have exactly one tier', path: ['tiers'] });
    }
  });
export type MeterPricing = z.infer<typeof MeterPricing>;

export const Meter = z.object({
  id,
  description: shortText.nullable().optional(),
  unit: MeterUnit,
  /** Free allowance per quotaPeriod. null = unknown, 0 = none. */
  included: quantity.nullable(),
  quotaPeriod: QuotaPeriod,
  overage: OverageBehavior,
  pricing: MeterPricing.nullable(),
  notes: shortText.nullable().optional(),
});
export type Meter = z.infer<typeof Meter>;

export const FixedCharge = z.object({
  amount: money,
  interval: z.enum(['month', 'year', 'one-time']),
  description: shortText.nullable().optional(),
});
export type FixedCharge = z.infer<typeof FixedCharge>;

export const Regions = z.object({
  availability: z.enum(['global', 'restricted', 'unknown']),
  included: z.array(countryCode).max(300).default([]),
  excluded: z.array(countryCode).max(300).default([]),
  notes: shortText.nullable().optional(),
});
export type Regions = z.infer<typeof Regions>;

export const Expiration = z.object({
  type: z.enum(['none-stated', 'fixed-duration', 'fixed-date', 'inactivity', 'unknown']),
  durationDays: z.number().int().positive().max(36500).nullable().optional(),
  date: isoDate.nullable().optional(),
  notes: shortText.nullable().optional(),
});

// ---------- catalog records ----------

export const PlanRecord = z.object({
  $schema: z.string().optional(),
  schemaVersion: z.literal(SCHEMA_VERSION),
  kind: z.literal('plan'),
  id,
  provider: shortText.min(1),
  product: shortText.nullable().optional(),
  plan: shortText.min(1),
  category: PlanCategory,
  website: httpsUrl,
  pricingClassification: PricingClassification,
  currency: currencyCode.nullable(),
  fixedCharges: z.array(FixedCharge).max(20).default([]),
  meters: z.array(Meter).max(LIMITS.maxMetersPerPlan).default([]),
  paymentMethodRequired: z.boolean().nullable(),
  overagesPossible: z.boolean().nullable(),
  commercialUse: CommercialUse,
  regions: Regions,
  license: z.object({ spdx: shortText.nullable(), notes: shortText.nullable().optional() }).nullable().optional(),
  expiration: Expiration,
  capabilities: z.array(z.string().max(80)).max(100).default([]),
  limitations: z.array(shortText).max(50).default([]),
  sources: z.array(Source).min(1).max(30),
  verification: Verification,
  fixture: z.boolean().default(false),
});
export type PlanRecord = z.infer<typeof PlanRecord>;

export const EligibilityField = z.enum([
  'countryOfResidence',
  'incorporationCountry',
  'isIncorporated',
  'companyAgeMonths',
  'totalFundingUsd',
  'annualRevenueUsd',
  'hasInstitutionalFunding',
  'inAccelerator',
  'isStudent',
  'studentAgeYears',
  'hasBusinessEmail',
  'hasWebsite',
  'priorCreditsReceived',
  'hasPaymentMethod',
  'isOpenSourceProject',
  'isNonprofit',
  'custom',
]);
export type EligibilityField = z.infer<typeof EligibilityField>;

export const EligibilityOperator = z.enum(['eq', 'neq', 'in', 'notIn', 'lt', 'lte', 'gt', 'gte']);

const conditionValue = z.union([
  z.string().max(200),
  z.number().finite(),
  z.boolean(),
  z.array(z.string().max(200)).max(300),
  z.null(),
]);

export const EligibilityCondition = z.object({
  field: EligibilityField,
  operator: EligibilityOperator,
  value: conditionValue,
  description: shortText,
  source: httpsUrl.nullable().optional(),
});
export type EligibilityCondition = z.infer<typeof EligibilityCondition>;

export const ProgramRecord = z.object({
  $schema: z.string().optional(),
  schemaVersion: z.literal(SCHEMA_VERSION),
  kind: z.literal('program'),
  id,
  provider: shortText.min(1),
  program: shortText.min(1),
  category: ProgramCategory,
  website: httpsUrl,
  pricingClassification: PricingClassification,
  benefit: z.object({
    creditAmount: money.nullable(),
    currency: currencyCode.nullable(),
    validityDays: z.number().int().positive().max(36500).nullable(),
    description: shortText,
  }),
  acceptingApplications: z.boolean().nullable(),
  applicationUrl: httpsUrl.nullable().optional(),
  deadline: isoDate.nullable().optional(),
  eligibility: z.array(EligibilityCondition).max(60),
  paymentMethodRequired: z.boolean().nullable(),
  limitations: z.array(shortText).max(50).default([]),
  sources: z.array(Source).min(1).max(30),
  verification: Verification,
  fixture: z.boolean().default(false),
});
export type ProgramRecord = z.infer<typeof ProgramRecord>;

export const CatalogRecord = z.discriminatedUnion('kind', [PlanRecord, ProgramRecord]);
export type CatalogRecord = z.infer<typeof CatalogRecord>;

// ---------- tool inputs ----------

/** Pricing-only view of a plan — what calculations need. Inline plans use this shape. */
export const PlanPricing = z.object({
  id: id.optional(),
  name: shortText.optional(),
  currency: currencyCode,
  fixedCharges: z.array(FixedCharge).max(20).default([]),
  meters: z.array(Meter).max(LIMITS.maxMetersPerPlan).default([]),
  pricingClassification: PricingClassification.optional(),
  paymentMethodRequired: z.boolean().nullable().optional(),
  overagesPossible: z.boolean().nullable().optional(),
  commercialUse: CommercialUse.optional(),
  regions: Regions.optional(),
  capabilities: z.array(z.string().max(80)).max(100).optional(),
  verificationStatus: VerificationStatus.optional(),
  lastVerified: isoDate.nullable().optional(),
});
export type PlanPricing = z.infer<typeof PlanPricing>;

/** Usage per meter id, expressed PER MONTH. null = unknown. */
export const Usage = z.record(z.string().max(LIMITS.maxIdLength), quantity.nullable());
export type Usage = z.infer<typeof Usage>;

export const ExchangeRates = z
  .record(currencyCode, z.number().finite().positive().max(1e9))
  .describe('Units of the target currency per 1 unit of the keyed currency, supplied by the caller.');
export type ExchangeRates = z.infer<typeof ExchangeRates>;

export const MoneyItem = z.object({
  amount: money,
  currency: currencyCode,
  description: shortText,
});
export type MoneyItem = z.infer<typeof MoneyItem>;

export const LineItem = z
  .object({
    id,
    label: shortText.optional(),
    component: shortText.optional(),
    essential: z.boolean().default(true),
    planId: id.optional(),
    plan: PlanPricing.optional(),
    usage: Usage.default({}),
    /** Peak-day multiplier applied when comparing against DAILY quotas (default 1 = uniform). */
    peakDayFactor: z.number().finite().min(1).max(100).default(1),
    oneTimeCosts: z.array(MoneyItem).max(50).default([]),
    /** Extra recurring costs not modelled by meters (domain renewal, electricity, hardware amortization). */
    recurringCosts: z
      .array(MoneyItem.extend({ interval: z.enum(['month', 'year']) }))
      .max(50)
      .default([]),
    /** Explicitly unknown recurring costs to keep visible in totals. */
    unknownCosts: z.array(shortText).max(50).default([]),
  })
  .refine((li) => !(li.planId && li.plan), {
    message: 'provide either planId or plan, not both',
  });
export type LineItem = z.infer<typeof LineItem>;

export const Credit = z.object({
  id,
  amount: money,
  currency: currencyCode,
  /** Months from start until the credit expires. null = no stated expiry (still finite amount). */
  validityMonths: z.number().int().positive().max(LIMITS.maxHorizonMonths).nullable(),
  /** Restrict to these line item ids; omitted = applies to all line items. */
  appliesTo: z.array(id).max(LIMITS.maxLineItems).optional(),
  /** Month (1-based) the credit becomes available. */
  startMonth: z.number().int().min(1).max(LIMITS.maxHorizonMonths).default(1),
  source: shortText.optional(),
});
export type Credit = z.infer<typeof Credit>;

export const UserConstraints = z.object({
  commercial: z.boolean().optional(),
  hasPaymentMethod: z.boolean().optional(),
  region: countryCode.optional(),
  requireVerifiedEvidence: z.boolean().optional(),
});
export type UserConstraints = z.infer<typeof UserConstraints>;
