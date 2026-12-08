/**
 * Transport-agnostic tool definitions shared by the MCP server and the standalone CLI.
 * Every tool is deterministic and offline except validate_evidence's optional URL check,
 * which the host injects (the MCP server only enables it by explicit opt-in).
 */
import { z } from 'zod';
import { BudgetInput, checkBudget } from './budget.js';
import { CATALOG_DISCLAIMER, createCatalog, getRecord, mergeCatalogs, searchCatalog, type Catalog } from './catalog.js';
import { CompareInput, compareProviders } from './compare.js';
import { calculatePlanCost } from './cost.js';
import { checkEligibility, EligibilityProfile } from './eligibility.js';
import {
  assessFreshness,
  DEFAULT_MAX_EVIDENCE_AGE_DAYS,
  EvidenceItem,
  todayIso,
  validateEvidence,
} from './evidence.js';
import { redactDeep } from './redact.js';
import { generateCostReport, ReportInput } from './report.js';
import { ScalingInput, estimateScaling } from './scaling.js';
import {
  ExchangeRates,
  LIMITS,
  PlanCategory,
  PlanPricing,
  PricingClassification,
  ProgramCategory,
  ProgramRecord,
  Usage,
} from './schema.js';

export interface UrlCheckResult {
  url: string;
  reachable: boolean;
  status: number | null;
  finalUrl: string | null;
  error: string | null;
}

export interface ToolContext {
  catalog: Catalog;
  /** Optional, host-provided network check. Absent = URL checks unavailable. */
  checkUrl?: (url: string) => Promise<UrlCheckResult>;
  now?: () => Date;
}

export interface ToolDefinition<S extends z.ZodType = z.ZodType> {
  name: string;
  title: string;
  description: string;
  inputSchema: S;
  run: (input: z.output<S>, ctx: ToolContext) => Promise<unknown> | unknown;
}

function defineTool<S extends z.ZodType>(def: ToolDefinition<S>): ToolDefinition<S> {
  return def;
}

const extraRecords = z
  .array(z.unknown())
  .max(LIMITS.maxArrayItems)
  .optional()
  .describe(
    'Optional user-supplied catalog records (same schema as the bundled catalog). Invalid records are reported, not used.',
  );

function withExtra(
  ctx: ToolContext,
  records: unknown[] | undefined,
): { catalog: Catalog; issues: { id: string | null; message: string }[] } {
  if (!records?.length) return { catalog: ctx.catalog, issues: [] };
  const { catalog, issues } = createCatalog(records);
  return { catalog: mergeCatalogs(ctx.catalog, catalog), issues };
}

const isoDateOpt = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .optional();

export const searchProvidersTool = defineTool({
  name: 'search_providers',
  title: 'Search provider catalog',
  description:
    'Search the bundled (and optional user-supplied) catalog of free tiers, plans and credit programs. Filters: text query, kind, category, pricing classification, region (ISO country), commercial use, no-payment-method, capabilities, verified-only. Results carry verification dates and staleness flags. This is catalog DISCOVERY, not live verification — re-check official pages before presenting prices as current.',
  inputSchema: z.object({
    query: z.string().max(200).optional(),
    kind: z.enum(['plan', 'program', 'any']).default('any'),
    categories: z
      .array(z.union([PlanCategory, ProgramCategory]))
      .max(30)
      .optional(),
    classifications: z.array(PricingClassification).max(8).optional(),
    region: z
      .string()
      .regex(/^[A-Z]{2}$/)
      .optional(),
    requireCommercialUse: z.boolean().optional(),
    noPaymentMethod: z.boolean().optional(),
    capabilities: z.array(z.string().max(80)).max(30).optional(),
    verifiedOnly: z.boolean().optional(),
    maxAgeDays: z.number().int().min(1).max(3650).optional(),
    asOf: isoDateOpt,
    limit: z.number().int().min(1).max(200).default(25),
    records: extraRecords,
  }),
  run: (input, ctx) => {
    const { records, ...filters } = input;
    const { catalog, issues } = withExtra(ctx, records);
    return { ...searchCatalog(catalog, filters), recordIssues: issues };
  },
});

export const getProviderDetailsTool = defineTool({
  name: 'get_provider_details',
  title: 'Get provider/program details',
  description:
    'Return the full structured record for a catalog plan or program id: meters (quotas, reset periods, overage behaviour, tiered prices), payment/commercial/region terms, limitations, eligibility conditions, official sources and verification status with freshness.',
  inputSchema: z.object({
    id: z.string().min(1).max(LIMITS.maxIdLength),
    maxAgeDays: z.number().int().min(1).max(3650).optional(),
    asOf: isoDateOpt,
    records: extraRecords,
  }),
  run: (input, ctx) => {
    const { catalog } = withExtra(ctx, input.records);
    const rec = getRecord(catalog, input.id);
    if (!rec) {
      const near = [...catalog.plans, ...catalog.programs]
        .map((r) => r.id)
        .filter((id) => id.includes(input.id.split('-')[0] ?? input.id))
        .slice(0, 10);
      return { found: false, id: input.id, suggestions: near };
    }
    const freshness = assessFreshness(
      rec.verification.lastVerified,
      input.asOf ?? todayIso(ctx.now?.()),
      input.maxAgeDays ?? DEFAULT_MAX_EVIDENCE_AGE_DAYS,
    );
    return { found: true, record: rec, freshness, disclaimer: CATALOG_DISCLAIMER };
  },
});

export const calculateCostTool = defineTool({
  name: 'calculate_cost',
  title: 'Calculate plan cost',
  description:
    'Deterministically calculate monthly and annual cost of ONE plan for a monthly usage profile: free allowances per quota period (day/month/year/lifetime), graduated/volume/flat tiers, fixed fees, currency conversion with caller-supplied rates. Unknown usage, allowances or prices produce null (never zero) plus warnings. Supply planId (catalog) or an inline plan.',
  inputSchema: z
    .object({
      planId: z.string().max(LIMITS.maxIdLength).optional(),
      plan: PlanPricing.optional(),
      usage: Usage.default({}).describe('Monthly usage keyed by meter id, e.g. {"requests": 2000000}. null = unknown.'),
      currency: z
        .string()
        .regex(/^[A-Z]{3}$/)
        .optional(),
      exchangeRates: ExchangeRates.optional(),
      peakDayFactor: z.number().min(1).max(100).default(1),
    })
    .refine((v) => Boolean(v.planId) !== Boolean(v.plan), 'provide exactly one of planId or plan'),
  run: (input, ctx) => {
    let plan = input.plan;
    if (!plan) {
      const rec = getRecord(ctx.catalog, input.planId ?? '');
      if (!rec || rec.kind !== 'plan') return { error: `Plan "${input.planId}" not found in catalog.` };
      if (!rec.currency) return { error: `Plan "${rec.id}" has no documented currency.` };
      plan = {
        id: rec.id,
        name: `${rec.provider} ${rec.product ?? ''} ${rec.plan}`.replace(/\s+/g, ' ').trim(),
        currency: rec.currency,
        fixedCharges: rec.fixedCharges,
        meters: rec.meters,
      };
    }
    return calculatePlanCost(plan, input.usage, {
      currency: input.currency,
      exchangeRates: input.exchangeRates,
      peakDayFactor: input.peakDayFactor,
    });
  },
});

export const compareProvidersTool = defineTool({
  name: 'compare_providers',
  title: 'Compare providers',
  description:
    'Compare candidate plans for one component. Hard constraints (max monthly cost, commercial use, no payment method, region, capabilities, allowed classifications, verified evidence, within free quota) are applied BEFORE scoring. Cost score is computed; other criteria are caller-supplied 0–10 judgements. Default weights: cost 30%, functional 25%, reliability 15%, scalability 10%, developer experience 10%, portability 10%.',
  inputSchema: CompareInput,
  run: (input, ctx) => compareProviders(input, ctx.catalog),
});

export const checkBudgetTool = defineTool({
  name: 'check_budget',
  title: 'Check architecture budget',
  description:
    'Evaluate whether a whole architecture fits a monthly and one-time budget. Line items reference catalog plans or inline plans with monthly usage, plus extra recurring/one-time/unknown costs (domains, electricity …). Simulates expiring credits month by month and keeps them separate from sustainable cost. Returns verdict VERIFIED_BUDGET_FIT | CONDITIONAL_BUDGET_FIT | BUDGET_EXCEEDED | INSUFFICIENT_EVIDENCE with blockers, conditions and unknowns.',
  inputSchema: BudgetInput,
  run: (input, ctx) => checkBudget(input, ctx.catalog),
});

export const checkEligibilityTool = defineTool({
  name: 'check_eligibility',
  title: 'Check program eligibility',
  description:
    'Evaluate startup/student/open-source credit programs against a self-reported profile (country, incorporation, company age, funding, revenue, accelerator, student status, business email, prior credits, payment method). Returns ELIGIBLE / POTENTIALLY_ELIGIBLE / INELIGIBLE / ELIGIBILITY_UNVERIFIED per program with the reason for every matched, failed, unknown or manual-review condition. Omitted profile fields are unknown, never false.',
  inputSchema: z.object({
    profile: EligibilityProfile,
    programIds: z.array(z.string().max(LIMITS.maxIdLength)).max(100).optional(),
    programs: z
      .array(ProgramRecord)
      .max(100)
      .optional()
      .describe('Inline program records to evaluate in addition to programIds.'),
    asOf: isoDateOpt,
    maxEvidenceAgeDays: z.number().int().min(1).max(3650).optional(),
  }),
  run: (input, ctx) => {
    const fromCatalog = input.programIds
      ? input.programIds.map((id) => ctx.catalog.programs.find((p) => p.id === id) ?? id)
      : input.programs?.length
        ? []
        : [...ctx.catalog.programs];
    const missing = fromCatalog.filter((p): p is string => typeof p === 'string');
    const programs = [
      ...fromCatalog.filter((p): p is ProgramRecord => typeof p !== 'string'),
      ...(input.programs ?? []),
    ];
    return {
      ...checkEligibility(programs, input.profile, {
        asOf: input.asOf ?? todayIso(ctx.now?.()),
        maxEvidenceAgeDays: input.maxEvidenceAgeDays,
      }),
      notFound: missing,
    };
  },
});

export const estimateScalingTool = defineTool({
  name: 'estimate_scaling',
  title: 'Estimate scaling costs',
  description:
    'Calculate architecture cost at multiple workload multipliers (default 0.5×–100×) and the multiplier at which each free quota is exhausted, plus what happens afterwards (billed price, blocked, throttled).',
  inputSchema: ScalingInput,
  run: (input, ctx) => estimateScaling(input, ctx.catalog),
});

export const validateEvidenceTool = defineTool({
  name: 'validate_evidence',
  title: 'Validate pricing evidence',
  description:
    'Validate the structure of pricing evidence: official-looking https source, real verification date (not future), freshness against a max age, required pricing fields, non-authoritative sources (blogs/forums/aggregators), and absolute "forever free" wording. Can also validate the sources of catalog records by id. Optional checkUrls tests reachability only when the server operator enabled network checks. Passing validation does NOT prove the pricing claim is true.',
  inputSchema: z.object({
    items: z.array(EvidenceItem).max(LIMITS.maxArrayItems).default([]),
    catalogIds: z.array(z.string().max(LIMITS.maxIdLength)).max(200).optional(),
    asOf: isoDateOpt,
    maxAgeDays: z.number().int().min(1).max(3650).default(DEFAULT_MAX_EVIDENCE_AGE_DAYS),
    checkUrls: z.boolean().default(false),
  }),
  run: async (input, ctx) => {
    const fromCatalog: z.infer<typeof EvidenceItem>[] = [];
    const notFound: string[] = [];
    for (const id of input.catalogIds ?? []) {
      const rec = getRecord(ctx.catalog, id);
      if (!rec) {
        notFound.push(id);
        continue;
      }
      for (const s of rec.sources) {
        fromCatalog.push({
          claim: `${rec.id}: ${s.title ?? s.type}`,
          provider: rec.provider,
          providerWebsite: rec.website,
          sourceUrl: s.url,
          sourceType: s.type,
          retrievedAt: s.retrievedAt ?? undefined,
        });
      }
    }
    const items = [...input.items, ...fromCatalog];
    const result = validateEvidence(items, { asOf: input.asOf ?? todayIso(ctx.now?.()), maxAgeDays: input.maxAgeDays });
    let urlChecks: UrlCheckResult[] | string = 'not requested';
    if (input.checkUrls) {
      if (!ctx.checkUrl) {
        urlChecks =
          'URL checks are disabled on this server (set ZEROBUDGET_ENABLE_URL_CHECKS=1 to allow outbound HTTPS HEAD requests).';
      } else {
        const unique = [...new Set(items.map((i) => i.sourceUrl).filter((u): u is string => Boolean(u)))].slice(0, 25);
        urlChecks = await Promise.all(unique.map((u) => ctx.checkUrl!(u)));
      }
    }
    return { ...result, urlChecks, notFound };
  },
});

export const generateCostReportTool = defineTool({
  name: 'generate_cost_report',
  title: 'Generate cost report',
  description:
    'Turn a structured architecture (same line items as check_budget plus project, requirements, assumptions, roadmap, alternatives, sources) into a consistent JSON report and a Markdown report with the standard ZeroBudget sections: executive summary, requirements/assumptions, recommended stack, cost breakdown, capacity/scaling, hidden costs, roadmap, alternatives, sources. Secrets in input are redacted.',
  inputSchema: ReportInput,
  run: (input, ctx) => generateCostReport(input, ctx.catalog, ctx.now?.()),
});

export const TOOLS = [
  searchProvidersTool,
  getProviderDetailsTool,
  calculateCostTool,
  compareProvidersTool,
  checkBudgetTool,
  checkEligibilityTool,
  estimateScalingTool,
  validateEvidenceTool,
  generateCostReportTool,
] as const;

export interface ToolRunResult {
  ok: boolean;
  tool: string;
  result?: unknown;
  error?: string;
}

/** Validate input, run a tool, and redact secrets from the output. Never throws. */
export async function runTool(name: string, rawInput: unknown, ctx: ToolContext): Promise<ToolRunResult> {
  const tool = TOOLS.find((t) => t.name === name) as ToolDefinition | undefined;
  if (!tool)
    return {
      ok: false,
      tool: name,
      error: `Unknown tool "${name}". Available: ${TOOLS.map((t) => t.name).join(', ')}`,
    };
  const parsed = tool.inputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, tool: name, error: `Invalid input: ${formatZodError(parsed.error)}` };
  }
  try {
    const result = await tool.run(parsed.data, ctx);
    return redactDeep({ ok: true, tool: name, result });
  } catch (e) {
    return redactDeep({ ok: false, tool: name, error: e instanceof Error ? e.message : String(e) });
  }
}

export function formatZodError(error: z.ZodError): string {
  return error.issues
    .slice(0, 20)
    .map((i) => `${i.path.length ? i.path.join('.') : '(root)'}: ${i.message}`)
    .join('; ');
}

/** Exposed for hosts that need to validate a record set (e.g. user catalog directories). */
export function parseCatalogRecords(raw: unknown[]): ReturnType<typeof createCatalog> {
  return createCatalog(raw);
}
