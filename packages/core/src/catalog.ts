import { assessFreshness, DEFAULT_MAX_EVIDENCE_AGE_DAYS, todayIso, type Freshness } from './evidence.js';
import {
  CatalogRecord,
  type PlanPricing,
  type PlanRecord,
  type ProgramRecord,
  type PricingClassification,
} from './schema.js';

export const CATALOG_DISCLAIMER =
  'Catalog results are a discovery aid recorded at the listed verification date. They are not live verification — re-check the official source before presenting a price as current.';

export interface Catalog {
  readonly plans: readonly PlanRecord[];
  readonly programs: readonly ProgramRecord[];
}

export interface CatalogLoadIssue {
  index: number;
  id: string | null;
  message: string;
}

/** Parse and validate raw records. Invalid records are reported, never silently used. */
export function createCatalog(raw: readonly unknown[]): { catalog: Catalog; issues: CatalogLoadIssue[] } {
  const plans: PlanRecord[] = [];
  const programs: ProgramRecord[] = [];
  const issues: CatalogLoadIssue[] = [];
  const seen = new Set<string>();

  raw.forEach((item, index) => {
    const parsed = CatalogRecord.safeParse(item);
    const rawId =
      typeof item === 'object' && item !== null && 'id' in item ? String((item as { id: unknown }).id) : null;
    if (!parsed.success) {
      issues.push({
        index,
        id: rawId,
        message: parsed.error.issues.map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`).join('; '),
      });
      return;
    }
    if (seen.has(parsed.data.id)) {
      issues.push({ index, id: parsed.data.id, message: 'duplicate id' });
      return;
    }
    seen.add(parsed.data.id);
    if (parsed.data.kind === 'plan') plans.push(parsed.data);
    else programs.push(parsed.data);
  });

  return { catalog: { plans, programs }, issues };
}

export function mergeCatalogs(...catalogs: Catalog[]): Catalog {
  const plans = new Map<string, PlanRecord>();
  const programs = new Map<string, ProgramRecord>();
  for (const c of catalogs) {
    for (const p of c.plans) plans.set(p.id, p);
    for (const p of c.programs) programs.set(p.id, p);
  }
  return { plans: [...plans.values()], programs: [...programs.values()] };
}

/** Convert a catalog plan into the pricing shape used by calculations. */
export function planToPricing(plan: PlanRecord): PlanPricing {
  if (!plan.currency) {
    throw new Error(`Plan "${plan.id}" has no documented currency; cannot calculate costs from it.`);
  }
  return {
    id: plan.id,
    name: `${plan.provider} ${plan.product ? `${plan.product} ` : ''}${plan.plan}`,
    currency: plan.currency,
    fixedCharges: plan.fixedCharges,
    meters: plan.meters,
    pricingClassification: plan.pricingClassification,
    paymentMethodRequired: plan.paymentMethodRequired,
    overagesPossible: plan.overagesPossible,
    commercialUse: plan.commercialUse,
    regions: plan.regions,
    capabilities: plan.capabilities,
    verificationStatus: plan.verification.status,
    lastVerified: plan.verification.lastVerified,
  };
}

export interface SearchFilters {
  query?: string;
  kind?: 'plan' | 'program' | 'any';
  categories?: string[];
  classifications?: PricingClassification[];
  /** ISO country code the service must be usable from. */
  region?: string;
  requireCommercialUse?: boolean;
  /** Only offers usable without adding a payment method. */
  noPaymentMethod?: boolean;
  /** All listed capabilities must be present. */
  capabilities?: string[];
  verifiedOnly?: boolean;
  includeFixtures?: boolean;
  asOf?: string;
  maxAgeDays?: number;
  limit?: number;
}

export interface EvidenceSummary {
  status: string;
  lastVerified: string | null;
  freshness: Freshness;
  ageDays: number | null;
}

export interface SearchHit {
  kind: 'plan' | 'program';
  id: string;
  provider: string;
  name: string;
  category: string;
  pricingClassification: PricingClassification;
  paymentMethodRequired: boolean | null;
  commercialUse: string | null;
  evidence: EvidenceSummary;
  /** Caveats the caller must surface (unknown region, unknown commercial terms …). */
  flags: string[];
}

export interface SearchResult {
  hits: SearchHit[];
  totalMatched: number;
  excluded: { id: string; reasons: string[] }[];
  disclaimer: string;
}

function evidenceOf(rec: PlanRecord | ProgramRecord, asOf: string, maxAgeDays: number): EvidenceSummary {
  const f = assessFreshness(rec.verification.lastVerified, asOf, maxAgeDays);
  return {
    status: rec.verification.status,
    lastVerified: rec.verification.lastVerified,
    freshness: f.freshness,
    ageDays: f.ageDays,
  };
}

function regionCheck(regions: PlanRecord['regions'], region: string): { ok: boolean; flag?: string } {
  if (regions.excluded.includes(region)) return { ok: false };
  if (regions.availability === 'restricted' && regions.included.length > 0 && !regions.included.includes(region)) {
    return { ok: false };
  }
  if (regions.availability === 'unknown') return { ok: true, flag: `Availability in ${region} is not documented.` };
  if (regions.availability === 'restricted' && regions.included.length === 0) {
    return { ok: true, flag: `Regional restrictions exist; confirm availability in ${region}.` };
  }
  return { ok: true };
}

function matchesQuery(rec: PlanRecord | ProgramRecord, q: string): boolean {
  const name = rec.kind === 'plan' ? `${rec.product ?? ''} ${rec.plan}` : rec.program;
  const hay = [rec.id, rec.provider, name, rec.category, ...(rec.kind === 'plan' ? rec.capabilities : [])]
    .join(' ')
    .toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((term) => hay.includes(term));
}

/** Filter the catalog. Hard filters exclude; soft unknowns are kept but flagged. */
export function searchCatalog(catalog: Catalog, filters: SearchFilters = {}): SearchResult {
  const asOf = filters.asOf ?? todayIso();
  const maxAgeDays = filters.maxAgeDays ?? DEFAULT_MAX_EVIDENCE_AGE_DAYS;
  const kind = filters.kind ?? 'any';
  const limit = Math.min(Math.max(filters.limit ?? 25, 1), 200);
  const records: (PlanRecord | ProgramRecord)[] = [
    ...(kind === 'program' ? [] : catalog.plans),
    ...(kind === 'plan' ? [] : catalog.programs),
  ];

  const hits: SearchHit[] = [];
  const excluded: SearchResult['excluded'] = [];

  for (const rec of records) {
    if (rec.fixture && !filters.includeFixtures) continue;
    if (filters.query && !matchesQuery(rec, filters.query)) continue;
    if (filters.categories?.length && !filters.categories.includes(rec.category)) continue;

    const reasons: string[] = [];
    const flags: string[] = [];
    if (filters.classifications?.length && !filters.classifications.includes(rec.pricingClassification)) {
      reasons.push(`classification ${rec.pricingClassification} not requested`);
    }
    if (filters.noPaymentMethod) {
      if (rec.paymentMethodRequired === true) reasons.push('requires a payment method');
      if (rec.paymentMethodRequired === null) flags.push('Payment-method requirement is undocumented.');
    }
    if (filters.verifiedOnly && rec.verification.status !== 'verified') {
      reasons.push(`evidence status is ${rec.verification.status}`);
    }
    if (rec.kind === 'plan') {
      if (filters.region) {
        const r = regionCheck(rec.regions, filters.region);
        if (!r.ok) reasons.push(`not available in ${filters.region}`);
        if (r.flag) flags.push(r.flag);
      }
      if (filters.requireCommercialUse) {
        if (rec.commercialUse === 'prohibited') reasons.push('commercial use prohibited on this plan');
        if (rec.commercialUse === 'restricted') flags.push('Commercial use is restricted — read the terms.');
        if (rec.commercialUse === 'unknown') flags.push('Commercial-use terms are undocumented.');
      }
      if (filters.capabilities?.length) {
        const missing = filters.capabilities.filter((c) => !rec.capabilities.includes(c));
        if (missing.length) reasons.push(`missing capabilities: ${missing.join(', ')}`);
      }
    }
    if (rec.pricingClassification === 'DISCONTINUED') reasons.push('offer is discontinued');

    const evidence = evidenceOf(rec, asOf, maxAgeDays);
    if (evidence.freshness === 'stale') flags.push(`Evidence is ${evidence.ageDays} days old; re-verify.`);
    if (rec.verification.status !== 'verified') flags.push(`Evidence status: ${rec.verification.status}.`);

    if (reasons.length) {
      excluded.push({ id: rec.id, reasons });
      continue;
    }
    hits.push({
      kind: rec.kind,
      id: rec.id,
      provider: rec.provider,
      name: rec.kind === 'plan' ? [rec.product, rec.plan].filter(Boolean).join(' ') : rec.program,
      category: rec.category,
      pricingClassification: rec.pricingClassification,
      paymentMethodRequired: rec.paymentMethodRequired,
      commercialUse: rec.kind === 'plan' ? rec.commercialUse : null,
      evidence,
      flags,
    });
  }

  return { hits: hits.slice(0, limit), totalMatched: hits.length, excluded, disclaimer: CATALOG_DISCLAIMER };
}

export function getRecord(catalog: Catalog, id: string): PlanRecord | ProgramRecord | null {
  return catalog.plans.find((p) => p.id === id) ?? catalog.programs.find((p) => p.id === id) ?? null;
}
