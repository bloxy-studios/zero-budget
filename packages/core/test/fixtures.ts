/**
 * MOCK PRICING FIXTURES — fictional providers ("Example Cloud", "Sample DB" …).
 * These numbers are invented for repeatable tests and are NOT real provider information.
 */
import type { PlanPricing, PlanRecord, ProgramRecord } from '../src/index.js';

export const AS_OF = '2026-12-08';

export const freeServerless: PlanPricing = {
  id: 'fixture-example-cloud-functions-free',
  name: 'Example Cloud Functions Free (fixture)',
  currency: 'USD',
  fixedCharges: [],
  meters: [
    { id: 'requests', unit: 'request', included: 100_000, quotaPeriod: 'day', overage: 'blocked', pricing: null },
    { id: 'storage', unit: 'GB-month', included: 1, quotaPeriod: 'month', overage: 'blocked', pricing: null },
  ],
  pricingClassification: 'RECURRING_FREE',
  paymentMethodRequired: false,
  overagesPossible: false,
  commercialUse: 'allowed',
  regions: { availability: 'global', included: [], excluded: [] },
  capabilities: ['javascript'],
  verificationStatus: 'verified',
  lastVerified: '2026-12-01',
};

export const meteredStorage: PlanPricing = {
  id: 'fixture-sample-storage',
  name: 'Sample Storage (fixture)',
  currency: 'USD',
  fixedCharges: [],
  meters: [
    {
      id: 'storage',
      unit: 'GB-month',
      included: 10,
      quotaPeriod: 'month',
      overage: 'billed',
      pricing: {
        model: 'graduated',
        unitSize: 1,
        appliesTo: 'billable',
        tiers: [
          { upTo: 100, price: 0.02 },
          { upTo: null, price: 0.01 },
        ],
      },
    },
    {
      id: 'egress',
      unit: 'GB-transferred',
      included: 0,
      quotaPeriod: 'month',
      overage: 'billed',
      pricing: { model: 'flat', unitSize: 1, appliesTo: 'billable', tiers: [{ upTo: null, price: 0.09 }] },
    },
  ],
  pricingClassification: 'RECURRING_FREE',
  paymentMethodRequired: true,
  overagesPossible: true,
  commercialUse: 'allowed',
  regions: { availability: 'global', included: [], excluded: [] },
  verificationStatus: 'verified',
  lastVerified: '2026-12-01',
};

export const hobbyNoCommercial: PlanPricing = {
  ...freeServerless,
  id: 'fixture-hobby-host',
  name: 'Hobby Host (fixture)',
  commercialUse: 'prohibited',
};

export const paidDb: PlanPricing = {
  id: 'fixture-sample-db-pro',
  name: 'Sample DB Pro (fixture)',
  currency: 'EUR',
  fixedCharges: [{ amount: 20, interval: 'month' }],
  meters: [],
  pricingClassification: 'PAID',
  paymentMethodRequired: true,
  overagesPossible: true,
  commercialUse: 'allowed',
  regions: { availability: 'restricted', included: ['DE', 'FR', 'NL'], excluded: [] },
  verificationStatus: 'verified',
  lastVerified: '2026-11-30',
};

export function planRecord(overrides: Partial<PlanRecord> = {}): PlanRecord {
  return {
    schemaVersion: '1.0.0',
    kind: 'plan',
    id: 'fixture-example-cloud-functions-free',
    provider: 'Example Cloud',
    product: 'Functions',
    plan: 'Free',
    category: 'serverless-compute',
    website: 'https://example.com/',
    pricingClassification: 'RECURRING_FREE',
    currency: 'USD',
    fixedCharges: [],
    meters: freeServerless.meters,
    paymentMethodRequired: false,
    overagesPossible: false,
    commercialUse: 'allowed',
    regions: { availability: 'global', included: [], excluded: [] },
    license: null,
    expiration: { type: 'none-stated', durationDays: null, date: null, notes: null },
    capabilities: ['javascript', 'cron'],
    limitations: ['Fixture limitation'],
    sources: [{ url: 'https://example.com/pricing', title: 'Pricing', type: 'pricing', retrievedAt: '2026-12-01' }],
    verification: { status: 'verified', lastVerified: '2026-12-01', method: 'fixture', notes: null },
    fixture: true,
    ...overrides,
  };
}

export function programRecord(overrides: Partial<ProgramRecord> = {}): ProgramRecord {
  return {
    schemaVersion: '1.0.0',
    kind: 'program',
    id: 'fixture-example-startup-credits',
    provider: 'Example Cloud',
    program: 'Example Startup Credits',
    category: 'startup-credits',
    website: 'https://example.com/',
    pricingClassification: 'CREDIT_BASED',
    benefit: { creditAmount: 1000, currency: 'USD', validityDays: 365, description: 'Fixture credits' },
    acceptingApplications: true,
    applicationUrl: 'https://example.com/apply',
    deadline: null,
    eligibility: [
      {
        field: 'companyAgeMonths',
        operator: 'lte',
        value: 120,
        description: 'Company younger than 10 years',
        source: 'https://example.com/terms',
      },
      {
        field: 'priorCreditsReceived',
        operator: 'eq',
        value: false,
        description: 'No prior credits',
        source: 'https://example.com/terms',
      },
      {
        field: 'countryOfResidence',
        operator: 'notIn',
        value: ['KP', 'IR'],
        description: 'Not in sanctioned countries',
        source: 'https://example.com/terms',
      },
    ],
    paymentMethodRequired: false,
    limitations: [],
    sources: [{ url: 'https://example.com/terms', title: 'Terms', type: 'eligibility', retrievedAt: '2026-12-01' }],
    verification: { status: 'verified', lastVerified: '2026-12-01', method: 'fixture', notes: null },
    fixture: true,
    ...overrides,
  };
}
