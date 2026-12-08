import { z } from 'zod';
import { assessFreshness, DEFAULT_MAX_EVIDENCE_AGE_DAYS, todayIso } from './evidence.js';
import type { EligibilityCondition, ProgramRecord } from './schema.js';

/** What the applicant says about themselves. Omitted fields are treated as unknown, never as false. */
export const EligibilityProfile = z.object({
  countryOfResidence: z
    .string()
    .regex(/^[A-Z]{2}$/)
    .optional(),
  incorporationCountry: z
    .string()
    .regex(/^[A-Z]{2}$/)
    .optional(),
  isIncorporated: z.boolean().optional(),
  companyAgeMonths: z.number().finite().min(0).max(2400).optional(),
  totalFundingUsd: z.number().finite().min(0).optional(),
  annualRevenueUsd: z.number().finite().min(0).optional(),
  hasInstitutionalFunding: z.boolean().optional(),
  inAccelerator: z.boolean().optional(),
  isStudent: z.boolean().optional(),
  studentAgeYears: z.number().finite().min(0).max(150).optional(),
  hasBusinessEmail: z.boolean().optional(),
  hasWebsite: z.boolean().optional(),
  priorCreditsReceived: z.boolean().optional(),
  hasPaymentMethod: z.boolean().optional(),
  isOpenSourceProject: z.boolean().optional(),
  isNonprofit: z.boolean().optional(),
});
export type EligibilityProfile = z.infer<typeof EligibilityProfile>;

export type ConditionOutcome = 'matched' | 'failed' | 'unknown' | 'manual-review';
export type EligibilityStatus = 'ELIGIBLE' | 'POTENTIALLY_ELIGIBLE' | 'INELIGIBLE' | 'ELIGIBILITY_UNVERIFIED';

export interface ConditionResult {
  field: string;
  description: string;
  outcome: ConditionOutcome;
  reason: string;
  source: string | null;
}

export interface ProgramEligibility {
  programId: string;
  program: string;
  provider: string;
  status: EligibilityStatus;
  actionable: boolean;
  summary: string;
  conditions: ConditionResult[];
  programIssues: string[];
  benefit: ProgramRecord['benefit'];
  applicationUrl: string | null;
}

export const ELIGIBILITY_NOTICE =
  'Eligibility is evaluated only against the self-reported profile and the recorded program terms. Never misrepresent identity, location, funding or company status; the provider makes the final decision.';

function compare(
  actual: unknown,
  op: EligibilityCondition['operator'],
  expected: EligibilityCondition['value'],
): boolean | null {
  switch (op) {
    case 'eq':
      return actual === expected;
    case 'neq':
      return actual !== expected;
    case 'in':
      return Array.isArray(expected) ? expected.includes(String(actual)) : null;
    case 'notIn':
      return Array.isArray(expected) ? !expected.includes(String(actual)) : null;
    case 'lt':
    case 'lte':
    case 'gt':
    case 'gte': {
      if (typeof actual !== 'number' || typeof expected !== 'number') return null;
      if (op === 'lt') return actual < expected;
      if (op === 'lte') return actual <= expected;
      if (op === 'gt') return actual > expected;
      return actual >= expected;
    }
  }
}

function describeExpectation(c: EligibilityCondition): string {
  const v = Array.isArray(c.value) ? `[${c.value.join(', ')}]` : String(c.value);
  return `${c.field} ${c.operator} ${v}`;
}

export function evaluateCondition(c: EligibilityCondition, profile: EligibilityProfile): ConditionResult {
  const base = { field: c.field, description: c.description, source: c.source ?? null };
  if (c.field === 'custom') {
    return {
      ...base,
      outcome: 'manual-review',
      reason: 'Free-text requirement; confirm manually against the official terms.',
    };
  }
  const actual = profile[c.field as keyof EligibilityProfile];
  if (actual === undefined) {
    return {
      ...base,
      outcome: 'unknown',
      reason: `Profile does not state ${c.field}; required: ${describeExpectation(c)}.`,
    };
  }
  const ok = compare(actual, c.operator, c.value);
  if (ok === null) {
    return {
      ...base,
      outcome: 'manual-review',
      reason: `Condition ${describeExpectation(c)} could not be evaluated mechanically.`,
    };
  }
  return {
    ...base,
    outcome: ok ? 'matched' : 'failed',
    reason: ok
      ? `${c.field}=${JSON.stringify(actual)} satisfies ${describeExpectation(c)}.`
      : `${c.field}=${JSON.stringify(actual)} does not satisfy ${describeExpectation(c)}.`,
  };
}

export interface EligibilityOptions {
  asOf?: string;
  maxEvidenceAgeDays?: number;
}

/** Evaluate one program against a profile. Any failed hard condition makes it INELIGIBLE. */
export function checkProgramEligibility(
  program: ProgramRecord,
  profile: EligibilityProfile,
  options: EligibilityOptions = {},
): ProgramEligibility {
  const asOf = options.asOf ?? todayIso();
  const conditions = program.eligibility.map((c) => evaluateCondition(c, profile));
  const programIssues: string[] = [];

  if (program.pricingClassification === 'DISCONTINUED') programIssues.push('Program is discontinued.');
  if (program.acceptingApplications === false) programIssues.push('Program is not accepting applications.');
  if (program.acceptingApplications === null)
    programIssues.push('Unknown whether the program is currently accepting applications.');
  if (program.deadline && program.deadline < asOf)
    programIssues.push(`Application deadline ${program.deadline} has passed.`);
  if (program.paymentMethodRequired === true && profile.hasPaymentMethod === false) {
    programIssues.push('Program requires a payment method on file, which the applicant does not have.');
  }
  const fresh = assessFreshness(
    program.verification.lastVerified,
    asOf,
    options.maxEvidenceAgeDays ?? DEFAULT_MAX_EVIDENCE_AGE_DAYS,
  );
  const evidenceWeak = program.verification.status === 'unverified' || fresh.freshness !== 'fresh';
  if (evidenceWeak)
    programIssues.push(
      `Program terms evidence is ${program.verification.status} / ${fresh.freshness}; re-check the official page.`,
    );

  const failed = conditions.filter((c) => c.outcome === 'failed');
  const open = conditions.filter((c) => c.outcome === 'unknown' || c.outcome === 'manual-review');
  const closed =
    program.pricingClassification === 'DISCONTINUED' ||
    program.acceptingApplications === false ||
    Boolean(program.deadline && program.deadline < asOf) ||
    (program.paymentMethodRequired === true && profile.hasPaymentMethod === false);

  let status: EligibilityStatus;
  if (failed.length || closed) status = 'INELIGIBLE';
  else if (program.verification.status === 'unverified') status = 'ELIGIBILITY_UNVERIFIED';
  else if (open.length || program.acceptingApplications === null || evidenceWeak) status = 'POTENTIALLY_ELIGIBLE';
  else status = 'ELIGIBLE';

  const summary =
    status === 'INELIGIBLE'
      ? `Not actionable: ${[...failed.map((f) => f.reason), ...programIssues.filter((i) => !i.startsWith('Program terms evidence') && !i.startsWith('Unknown whether'))].join(' ')}`
      : status === 'ELIGIBLE'
        ? 'All recorded conditions are met by the stated profile.'
        : status === 'ELIGIBILITY_UNVERIFIED'
          ? 'Program terms could not be verified from an official source.'
          : `No condition failed, but ${open.length} condition(s) need confirmation${program.acceptingApplications === null ? ' and application status is unknown' : ''}.`;

  return {
    programId: program.id,
    program: program.program,
    provider: program.provider,
    status,
    actionable: status === 'ELIGIBLE' || status === 'POTENTIALLY_ELIGIBLE',
    summary,
    conditions,
    programIssues,
    benefit: program.benefit,
    applicationUrl: program.applicationUrl ?? null,
  };
}

export function checkEligibility(
  programs: readonly ProgramRecord[],
  profile: EligibilityProfile,
  options: EligibilityOptions = {},
): { results: ProgramEligibility[]; notice: string } {
  const order: Record<EligibilityStatus, number> = {
    ELIGIBLE: 0,
    POTENTIALLY_ELIGIBLE: 1,
    ELIGIBILITY_UNVERIFIED: 2,
    INELIGIBLE: 3,
  };
  const results = programs
    .map((p) => checkProgramEligibility(p, profile, options))
    .sort((a, b) => order[a.status] - order[b.status]);
  return { results, notice: ELIGIBILITY_NOTICE };
}
