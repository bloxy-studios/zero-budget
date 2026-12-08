import { describe, expect, it } from 'vitest';
import {
  assessFreshness,
  checkEligibility,
  checkProgramEligibility,
  registrableDomain,
  validateEvidence,
} from '../src/index.js';
import { AS_OF, programRecord } from './fixtures.js';

const opts = { asOf: AS_OF };

describe('checkProgramEligibility', () => {
  it('is ELIGIBLE when every machine-checkable condition matches', () => {
    const r = checkProgramEligibility(
      programRecord(),
      { companyAgeMonths: 12, priorCreditsReceived: false, countryOfResidence: 'US' },
      opts,
    );
    expect(r.status).toBe('ELIGIBLE');
    expect(r.actionable).toBe(true);
    expect(r.conditions.every((c) => c.outcome === 'matched')).toBe(true);
  });

  it('is INELIGIBLE with a reason when any condition fails', () => {
    const r = checkProgramEligibility(
      programRecord(),
      { companyAgeMonths: 200, priorCreditsReceived: false, countryOfResidence: 'US' },
      opts,
    );
    expect(r.status).toBe('INELIGIBLE');
    expect(r.actionable).toBe(false);
    expect(r.summary).toMatch(/companyAgeMonths=200/);
  });

  it('handles region restrictions with notIn / in', () => {
    const r = checkProgramEligibility(
      programRecord(),
      { companyAgeMonths: 1, priorCreditsReceived: false, countryOfResidence: 'KP' },
      opts,
    );
    expect(r.status).toBe('INELIGIBLE');
    const inList = programRecord({
      eligibility: [
        {
          field: 'incorporationCountry',
          operator: 'in',
          value: ['US', 'CA'],
          description: 'US/CA company',
          source: null,
        },
      ],
    });
    expect(checkProgramEligibility(inList, { incorporationCountry: 'CA' }, opts).status).toBe('ELIGIBLE');
    expect(checkProgramEligibility(inList, { incorporationCountry: 'NG' }, opts).status).toBe('INELIGIBLE');
  });

  it('is POTENTIALLY_ELIGIBLE when profile fields are missing (unknown ≠ false)', () => {
    const r = checkProgramEligibility(programRecord(), { companyAgeMonths: 12 }, opts);
    expect(r.status).toBe('POTENTIALLY_ELIGIBLE');
    expect(r.conditions.filter((c) => c.outcome === 'unknown')).toHaveLength(2);
  });

  it('routes free-text conditions to manual review', () => {
    const p = programRecord({
      eligibility: [
        { field: 'custom', operator: 'eq', value: null, description: 'Must be building on AI', source: null },
      ],
    });
    const r = checkProgramEligibility(p, {}, opts);
    expect(r.conditions[0]?.outcome).toBe('manual-review');
    expect(r.status).toBe('POTENTIALLY_ELIGIBLE');
  });

  it('is INELIGIBLE when closed, discontinued, past deadline or payment method missing', () => {
    const profile = { companyAgeMonths: 1, priorCreditsReceived: false, countryOfResidence: 'US' };
    expect(checkProgramEligibility(programRecord({ acceptingApplications: false }), profile, opts).status).toBe(
      'INELIGIBLE',
    );
    expect(
      checkProgramEligibility(programRecord({ pricingClassification: 'DISCONTINUED' }), profile, opts).status,
    ).toBe('INELIGIBLE');
    expect(checkProgramEligibility(programRecord({ deadline: '2026-01-01' }), profile, opts).status).toBe('INELIGIBLE');
    expect(
      checkProgramEligibility(
        programRecord({ paymentMethodRequired: true }),
        { ...profile, hasPaymentMethod: false },
        opts,
      ).status,
    ).toBe('INELIGIBLE');
  });

  it('never returns ELIGIBLE on unknown application status or weak evidence', () => {
    const profile = { companyAgeMonths: 1, priorCreditsReceived: false, countryOfResidence: 'US' };
    expect(checkProgramEligibility(programRecord({ acceptingApplications: null }), profile, opts).status).toBe(
      'POTENTIALLY_ELIGIBLE',
    );
    const stale = programRecord({
      verification: { status: 'verified', lastVerified: '2025-01-01', method: null, notes: null },
    });
    expect(checkProgramEligibility(stale, profile, opts).status).toBe('POTENTIALLY_ELIGIBLE');
    const unverified = programRecord({
      verification: { status: 'unverified', lastVerified: null, method: null, notes: null },
    });
    expect(checkProgramEligibility(unverified, profile, opts).status).toBe('ELIGIBILITY_UNVERIFIED');
  });

  it('marks type-mismatched numeric conditions for manual review', () => {
    const p = programRecord({
      eligibility: [{ field: 'companyAgeMonths', operator: 'lt', value: 'ten', description: 'odd', source: null }],
    });
    expect(checkProgramEligibility(p, { companyAgeMonths: 3 }, opts).conditions[0]?.outcome).toBe('manual-review');
  });

  it('sorts results ELIGIBLE → INELIGIBLE and includes the honesty notice', () => {
    const { results, notice } = checkEligibility(
      [programRecord({ id: 'fixture-a', acceptingApplications: false }), programRecord({ id: 'fixture-b' })],
      { companyAgeMonths: 1, priorCreditsReceived: false, countryOfResidence: 'US' },
      opts,
    );
    expect(results.map((r) => r.programId)).toEqual(['fixture-b', 'fixture-a']);
    expect(notice).toMatch(/Never misrepresent/);
  });
});

describe('evidence validation', () => {
  it('assesses freshness against a reference date', () => {
    expect(assessFreshness('2026-12-01', AS_OF, 90)).toEqual({ freshness: 'fresh', ageDays: 7 });
    expect(assessFreshness('2026-01-01', AS_OF, 90).freshness).toBe('stale');
    expect(assessFreshness(null, AS_OF).freshness).toBe('missing-date');
    expect(assessFreshness('12/01/2026', AS_OF).freshness).toBe('invalid-date');
    expect(assessFreshness('2027-01-01', AS_OF).freshness).toBe('future-date');
  });

  it('computes registrable domains including multi-part suffixes', () => {
    expect(registrableDomain('developers.cloudflare.com')).toBe('cloudflare.com');
    expect(registrableDomain('www.example.co.uk')).toBe('example.co.uk');
    expect(registrableDomain('localhost')).toBe('localhost');
  });

  it('accepts complete, fresh, provider-domain evidence', () => {
    const r = validateEvidence(
      [
        {
          claim: 'Free plan includes 100k requests/day',
          providerWebsite: 'https://example.com',
          sourceUrl: 'https://docs.example.com/pricing',
          sourceType: 'pricing',
          retrievedAt: '2026-12-01',
          classification: 'RECURRING_FREE',
          currency: 'USD',
          includedQuota: 100000,
          quotaPeriod: 'day',
          overageBehavior: 'blocked',
          paymentMethodRequired: false,
          commercialUse: 'allowed',
        },
      ],
      opts,
    );
    expect(r.items[0]).toMatchObject({
      valid: true,
      sourceAuthority: 'provider-domain',
      freshness: 'fresh',
      errors: [],
      warnings: [],
    });
    expect(r.disclaimer).toMatch(/does NOT prove/);
  });

  it('rejects missing/future dates, non-https and credentialed URLs', () => {
    const r = validateEvidence(
      [
        { claim: 'a', sourceUrl: 'https://example.com/p' },
        { claim: 'b', sourceUrl: 'http://example.com/p', retrievedAt: '2026-12-01' },
        { claim: 'c', sourceUrl: 'https://u:p@example.com/p', retrievedAt: '2030-01-01' },
        { claim: 'd', retrievedAt: '2026-12-01' },
        { claim: 'e', sourceUrl: 'not a url', retrievedAt: '2026-12-01' },
      ],
      opts,
    );
    expect(r.items.map((i) => i.valid)).toEqual([false, false, false, false, false]);
    expect(r.items[2]?.errors.join(' ')).toMatch(/credentials/);
    expect(r.items[2]?.errors.join(' ')).toMatch(/future/);
    expect(r.summary.invalid).toBe(5);
  });

  it('flags aggregators, third-party domains, stale data, absolute wording and trials sold as recurring', () => {
    const r = validateEvidence(
      [
        { claim: 'Forever free hosting', sourceUrl: 'https://www.reddit.com/r/x', retrievedAt: '2026-12-01' },
        {
          claim: 'x',
          providerWebsite: 'https://example.com',
          sourceUrl: 'https://othersite.io/pricing',
          retrievedAt: '2025-01-01',
        },
        {
          claim: 'Sustainable recurring credits',
          classification: 'CREDIT_BASED',
          sourceUrl: 'https://example.com/a',
          retrievedAt: '2026-12-01',
          includedQuota: 5,
        },
      ],
      opts,
    );
    expect(r.items[0]?.sourceAuthority).toBe('non-authoritative');
    expect(r.items[0]?.warnings.join(' ')).toMatch(/absolute wording/);
    expect(r.items[1]?.sourceAuthority).toBe('third-party');
    expect(r.items[1]?.freshness).toBe('stale');
    expect(r.items[2]?.warnings.join(' ')).toMatch(/must not be described as sustainable/);
    expect(r.items[2]?.errors.join(' ')).toMatch(/without quotaPeriod/);
    expect(r.summary.stale).toBe(1);
    expect(r.summary.nonAuthoritative).toBe(1);
  });
});
