import { z } from 'zod';
import {
  isRealCalendarDate,
  CommercialUse,
  OverageBehavior,
  PricingClassification,
  QuotaPeriod,
  SourceType,
} from './schema.js';

export const DEFAULT_MAX_EVIDENCE_AGE_DAYS = 90;
const MS_PER_DAY = 86_400_000;

export const EVIDENCE_DISCLAIMER =
  'Structural validation checks that evidence is complete, dated, fresh and points at a plausible official source. It does NOT prove the pricing claim is true — a human or agent must read the cited page.';

export type Freshness = 'fresh' | 'stale' | 'missing-date' | 'invalid-date' | 'future-date';

export interface FreshnessResult {
  freshness: Freshness;
  ageDays: number | null;
}

export function todayIso(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/** Compare a YYYY-MM-DD verification date against `asOf` (default: today, UTC). */
export function assessFreshness(
  date: string | null | undefined,
  asOf: string = todayIso(),
  maxAgeDays: number = DEFAULT_MAX_EVIDENCE_AGE_DAYS,
): FreshnessResult {
  if (!date) return { freshness: 'missing-date', ageDays: null };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { freshness: 'invalid-date', ageDays: null };
  if (!isRealCalendarDate(date) || !isRealCalendarDate(asOf)) return { freshness: 'invalid-date', ageDays: null };
  const t = Date.parse(`${date}T00:00:00Z`);
  const ref = Date.parse(`${asOf}T00:00:00Z`);
  const ageDays = Math.floor((ref - t) / MS_PER_DAY);
  if (ageDays < 0) return { freshness: 'future-date', ageDays };
  return { freshness: ageDays > maxAgeDays ? 'stale' : 'fresh', ageDays };
}

// Second-level public suffixes common enough to matter for "same organisation" checks.
const MULTI_PART_SUFFIXES = new Set([
  'co.uk',
  'org.uk',
  'ac.uk',
  'gov.uk',
  'com.au',
  'net.au',
  'org.au',
  'co.jp',
  'co.in',
  'com.br',
  'com.cn',
  'co.kr',
  'co.nz',
  'com.mx',
  'com.sg',
  'com.tr',
  'co.za',
]);

/** Approximate registrable domain (eTLD+1) without a full public-suffix list. */
export function registrableDomain(hostname: string): string {
  const parts = hostname.toLowerCase().replace(/\.$/, '').split('.');
  if (parts.length <= 2) return parts.join('.');
  const lastTwo = parts.slice(-2).join('.');
  if (MULTI_PART_SUFFIXES.has(lastTwo)) return parts.slice(-3).join('.');
  return lastTwo;
}

/** Hosts that are useful for discovery but can never establish current pricing on their own. */
const NON_AUTHORITATIVE_DOMAINS = new Set([
  'reddit.com',
  'medium.com',
  'dev.to',
  'stackoverflow.com',
  'stackexchange.com',
  'news.ycombinator.com',
  'ycombinator.com',
  'quora.com',
  'substack.com',
  'hashnode.dev',
  'wikipedia.org',
  'youtube.com',
  'x.com',
  'twitter.com',
  'linkedin.com',
  'free-for.dev',
]);

export const EvidenceItem = z.object({
  claim: z.string().min(1).max(2000),
  provider: z.string().max(200).optional(),
  providerWebsite: z.string().max(2048).optional(),
  sourceUrl: z.string().max(2048).optional(),
  sourceType: SourceType.optional(),
  retrievedAt: z.string().max(40).optional(),
  classification: PricingClassification.optional(),
  currency: z.string().max(10).nullable().optional(),
  includedQuota: z.number().finite().nullable().optional(),
  quotaPeriod: QuotaPeriod.optional(),
  overageBehavior: OverageBehavior.optional(),
  paymentMethodRequired: z.boolean().nullable().optional(),
  commercialUse: CommercialUse.optional(),
});
export type EvidenceItem = z.infer<typeof EvidenceItem>;

export type SourceAuthority = 'provider-domain' | 'non-authoritative' | 'third-party' | 'unknown';

export interface EvidenceItemResult {
  index: number;
  claim: string;
  valid: boolean;
  errors: string[];
  warnings: string[];
  freshness: Freshness;
  ageDays: number | null;
  sourceAuthority: SourceAuthority;
}

export interface EvidenceValidationResult {
  asOf: string;
  maxAgeDays: number;
  items: EvidenceItemResult[];
  summary: { total: number; valid: number; invalid: number; stale: number; nonAuthoritative: number };
  disclaimer: string;
}

const ABSOLUTE_WORDING = /\b(forever|permanent(ly)?|lifetime free|free for life|guaranteed free)\b/i;

function parseUrl(raw: string): URL | null {
  try {
    return new URL(raw);
  } catch {
    return null;
  }
}

function checkSource(item: EvidenceItem, errors: string[], warnings: string[]): SourceAuthority {
  if (!item.sourceUrl) {
    errors.push('Missing sourceUrl — every material pricing claim needs an official source.');
    return 'unknown';
  }
  const url = parseUrl(item.sourceUrl);
  if (!url) {
    errors.push('sourceUrl is not a valid URL.');
    return 'unknown';
  }
  if (url.protocol !== 'https:') errors.push('sourceUrl must use https.');
  if (url.username || url.password) errors.push('sourceUrl must not embed credentials.');

  const sourceDomain = registrableDomain(url.hostname);
  if (NON_AUTHORITATIVE_DOMAINS.has(sourceDomain)) {
    warnings.push(
      `${sourceDomain} is a discovery source (blog/forum/aggregator); it cannot establish current pricing. Cite the provider's own pricing page.`,
    );
    return 'non-authoritative';
  }
  if (!item.providerWebsite) return 'unknown';
  const site = parseUrl(item.providerWebsite);
  if (!site) {
    warnings.push('providerWebsite is not a valid URL; source authority not assessed.');
    return 'unknown';
  }
  if (registrableDomain(site.hostname) === sourceDomain) return 'provider-domain';
  warnings.push(
    `Source domain ${sourceDomain} differs from provider domain ${registrableDomain(site.hostname)}. Confirm it is an official property (e.g. a separate docs domain) before treating it as verified.`,
  );
  return 'third-party';
}

function checkPricingFields(item: EvidenceItem, warnings: string[], errors: string[]): void {
  const isPricingClaim = item.sourceType === 'pricing' || item.classification !== undefined;
  if (!isPricingClaim) return;
  if (!item.classification) warnings.push('Missing pricing classification.');
  const needsCurrency = item.classification !== 'OPEN_SOURCE_SELF_HOSTED' && item.classification !== 'DISCONTINUED';
  if (needsCurrency && (item.currency === undefined || item.currency === null)) {
    warnings.push('Missing pricing currency.');
  }
  if (item.includedQuota !== undefined && item.includedQuota !== null && !item.quotaPeriod) {
    errors.push('includedQuota given without quotaPeriod — a quota is meaningless without its reset period.');
  }
  if (item.overageBehavior === undefined)
    warnings.push('Overage behaviour not recorded (billed / blocked / throttled).');
  if (item.paymentMethodRequired === undefined) warnings.push('Payment-method requirement not recorded.');
  if (item.commercialUse === undefined) warnings.push('Commercial-use permission not recorded.');
}

/** Validate the structure and freshness of pricing evidence. Synchronous and offline. */
export function validateEvidence(
  items: EvidenceItem[],
  options: { asOf?: string; maxAgeDays?: number } = {},
): EvidenceValidationResult {
  const asOf = options.asOf ?? todayIso();
  const maxAgeDays = options.maxAgeDays ?? DEFAULT_MAX_EVIDENCE_AGE_DAYS;

  const results = items.map((item, index): EvidenceItemResult => {
    const errors: string[] = [];
    const warnings: string[] = [];
    const sourceAuthority = checkSource(item, errors, warnings);

    const fresh = assessFreshness(item.retrievedAt, asOf, maxAgeDays);
    if (fresh.freshness === 'missing-date')
      errors.push('Missing retrievedAt — record the date the source was actually read.');
    if (fresh.freshness === 'invalid-date') errors.push('retrievedAt is not a valid YYYY-MM-DD date.');
    if (fresh.freshness === 'future-date')
      errors.push('retrievedAt is in the future — verification dates must be real.');
    if (fresh.freshness === 'stale')
      warnings.push(`Evidence is ${fresh.ageDays} days old (> ${maxAgeDays}); re-verify before relying on it.`);

    checkPricingFields(item, warnings, errors);

    if (ABSOLUTE_WORDING.test(item.claim)) {
      warnings.push(
        'Claim uses absolute wording ("forever"/"permanently"). Providers can change terms; describe the documented current state instead.',
      );
    }
    if (
      (item.classification === 'FREE_TRIAL' || item.classification === 'CREDIT_BASED') &&
      /recurring|sustainab/i.test(item.claim)
    ) {
      warnings.push('Trials and credits must not be described as sustainable recurring free infrastructure.');
    }

    return {
      index,
      claim: item.claim,
      valid: errors.length === 0,
      errors,
      warnings,
      freshness: fresh.freshness,
      ageDays: fresh.ageDays,
      sourceAuthority,
    };
  });

  return {
    asOf,
    maxAgeDays,
    items: results,
    summary: {
      total: results.length,
      valid: results.filter((r) => r.valid).length,
      invalid: results.filter((r) => !r.valid).length,
      stale: results.filter((r) => r.freshness === 'stale').length,
      nonAuthoritative: results.filter((r) => r.sourceAuthority === 'non-authoritative').length,
    },
    disclaimer: EVIDENCE_DISCLAIMER,
  };
}
