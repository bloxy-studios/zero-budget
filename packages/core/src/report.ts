import { z } from 'zod';
import { checkBudget, BudgetInput, type BudgetResult } from './budget.js';
import { getRecord, type Catalog } from './catalog.js';
import { formatMoney } from './money.js';
import { redactDeep } from './redact.js';
import { estimateScaling, type ScalingResult } from './scaling.js';

const text = z.string().max(2000);

export const ReportInput = BudgetInput.extend({
  project: z.object({ name: z.string().min(1).max(200), description: text.optional() }),
  requirements: z.array(text).max(50).default([]),
  assumptions: z.array(text).max(50).default([]),
  limitations: z.array(text).max(50).default([]),
  roadmap: z.array(text).max(50).default([]),
  alternatives: z
    .array(z.object({ component: z.string().max(200), option: text }))
    .max(50)
    .default([]),
  sources: z
    .array(
      z.object({
        title: z.string().max(300),
        url: z.string().url().max(2048),
        retrievedAt: z.string().max(40).nullable(),
      }),
    )
    .max(100)
    .default([]),
  scalingMultipliers: z.array(z.number().positive().max(1e6)).max(25).optional(),
  format: z.enum(['json', 'markdown', 'both']).default('both'),
});
export type ReportInput = z.input<typeof ReportInput>;

export interface StackRow {
  component: string;
  providerPlan: string;
  classification: string;
  includedUsage: string;
  monthly: string;
  payment: string;
  verification: string;
  source: string;
}

export interface CostReport {
  schemaVersion: '1.0.0';
  generatedAt: string;
  project: { name: string; description: string | null };
  budget: BudgetResult;
  scaling: ScalingResult;
  stack: StackRow[];
  markdown: string | null;
}

function cell(value: string): string {
  return value.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

function buildStack(input: z.output<typeof ReportInput>, budget: BudgetResult, catalog?: Catalog): StackRow[] {
  return budget.lineItems.map((li) => {
    const item = input.lineItems.find((l) => l.id === li.id);
    const rec = li.planId && catalog ? getRecord(catalog, li.planId) : null;
    const plan = rec?.kind === 'plan' ? rec : null;
    const inline = item?.plan;
    const meters = plan?.meters ?? inline?.meters ?? [];
    const included = meters
      .filter((m) => m.included !== null && m.included > 0)
      .slice(0, 3)
      .map((m) => `${m.included} ${m.unit}/${m.quotaPeriod}`)
      .join('; ');
    const payment = plan?.paymentMethodRequired ?? inline?.paymentMethodRequired;
    const status = plan?.verification.status ?? inline?.verificationStatus ?? 'unverified';
    const date = plan?.verification.lastVerified ?? inline?.lastVerified ?? null;
    const src = plan?.sources[0]?.url ?? '—';
    return {
      component: li.label ?? li.id,
      providerPlan: plan
        ? `${plan.provider} ${plan.product ?? ''} ${plan.plan}`.replace(/\s+/g, ' ').trim()
        : (inline?.name ?? li.planId ?? 'custom / none'),
      classification: li.pricingClassification ?? '—',
      includedUsage: included || '—',
      monthly: formatMoney(li.monthly, budget.currency),
      payment: payment === true ? 'required' : payment === false ? 'not required' : 'unknown',
      verification: date ? `${status} (${date})` : status,
      source: src,
    };
  });
}

function renderMarkdown(input: z.output<typeof ReportInput>, report: Omit<CostReport, 'markdown'>): string {
  const b = report.budget;
  const cur = b.currency;
  const lines: string[] = [];
  const blockers = b.issues.filter((i) => i.severity === 'blocker');
  const conditions = b.issues.filter((i) => i.severity === 'condition');

  lines.push(`# Cost report: ${input.project.name}`, '');
  lines.push('## Executive summary', '');
  lines.push(
    `**Feasibility: ${b.verdictLabel}.** Essential recurring cost: ${formatMoney(b.totals.essentialMonthly, cur)}/month (known lower bound ${formatMoney(b.totals.essentialKnownMonthly, cur)}) against a budget of ${formatMoney(b.budget.monthly, cur)}/month; one-time ${formatMoney(b.totals.oneTime, cur)} against ${formatMoney(b.budget.oneTime, cur)}.`,
  );
  if (b.temporaryFitMonths > 0)
    lines.push(
      '',
      `Credits keep the bill within budget for the first ${b.temporaryFitMonths} month(s) only; the sustainable cost exceeds the budget.`,
    );
  if (blockers.length) lines.push('', `Blockers: ${blockers.map((i) => i.message).join(' ')}`);
  if (input.project.description) lines.push('', input.project.description);
  lines.push('');

  lines.push('## Requirements and assumptions', '');
  for (const r of input.requirements) lines.push(`- ${r}`);
  for (const a of [...input.assumptions, ...b.assumptions]) lines.push(`- Assumption: ${a}`);
  lines.push('');

  lines.push('## Recommended stack', '');
  lines.push(
    '| Component | Provider and plan | Classification | Included usage | Est. monthly | Payment method | Verification | Official source |',
  );
  lines.push('|---|---|---|---|---|---|---|---|');
  for (const r of report.stack) {
    lines.push(
      `| ${[r.component, r.providerPlan, r.classification, r.includedUsage, r.monthly, r.payment, r.verification, r.source].map(cell).join(' | ')} |`,
    );
  }
  lines.push('');

  lines.push('## Cost breakdown', '');
  lines.push(`| | Amount (${cur}) |`, '|---|---|');
  lines.push(`| One-time | ${formatMoney(b.totals.oneTime, cur)} |`);
  lines.push(`| Sustainable monthly (no credits) | ${formatMoney(b.totals.essentialMonthly, cur)} |`);
  lines.push(`| First year, gross | ${formatMoney(b.totals.firstYearGross, cur)} |`);
  lines.push(`| First year, credit-adjusted (known costs) | ${formatMoney(b.totals.firstYearCreditAdjusted, cur)} |`);
  lines.push(`| Monthly after credits expire | ${formatMoney(b.totals.postCreditMonthly, cur)} |`);
  lines.push(`| Optional components, monthly | ${formatMoney(b.totals.optionalMonthly, cur)} |`);
  const trials = b.lineItems.filter(
    (l) => l.pricingClassification === 'FREE_TRIAL' || l.pricingClassification === 'CREDIT_BASED',
  );
  if (trials.length)
    lines.push(
      '',
      `Trial/credit-based components (not sustainable): ${trials.map((t) => t.label ?? t.id).join(', ')}.`,
    );
  if (b.unknowns.length) {
    lines.push('', '**Unknown or unverified costs (not counted as zero):**');
    for (const u of b.unknowns) lines.push(`- ${u}`);
  }
  lines.push('');

  lines.push('## Capacity and scaling', '');
  const s = report.scaling;
  if (s.thresholds.length) {
    lines.push('| Quota | Free allowance | Exhausted at | After exhaustion |', '|---|---|---|---|');
    for (const t of s.thresholds.slice(0, 15)) {
      lines.push(
        `| ${cell(`${t.lineItemId}.${t.meterId}`)} | ${t.included}/${t.quotaPeriod} | ${t.exhaustionMultiplier}× current workload | ${cell(t.afterExhaustion)} |`,
      );
    }
  } else {
    lines.push('No usage-based free quotas were modelled.');
  }
  lines.push('', `| Workload | Monthly cost (${cur}) | Over free quota |`, '|---|---|---|');
  for (const l of s.levels) {
    lines.push(
      `| ${l.multiplier}× | ${formatMoney(l.monthlyCost, cur)} | ${cell(l.overFreeQuota.join(', ') || '—')} |`,
    );
  }
  lines.push('');

  lines.push('## Hidden costs and limitations', '');
  for (const i of [...blockers, ...conditions])
    lines.push(`- **${i.severity}** (${i.lineItemId ?? 'architecture'}): ${i.message}`);
  for (const l of input.limitations) lines.push(`- ${l}`);
  if (!blockers.length && !conditions.length && !input.limitations.length)
    lines.push('- None identified beyond the assumptions above.');
  lines.push('');

  if (input.roadmap.length) {
    lines.push('## Implementation roadmap', '');
    input.roadmap.forEach((r, i) => lines.push(`${i + 1}. ${r}`));
    lines.push('');
  }
  if (input.alternatives.length) {
    lines.push('## Alternatives', '');
    for (const a of input.alternatives) lines.push(`- **${a.component}:** ${a.option}`);
    lines.push('');
  }
  lines.push('## Sources', '');
  const seen = new Set<string>();
  for (const src of input.sources) {
    if (seen.has(src.url)) continue;
    seen.add(src.url);
    lines.push(`- ${src.title} — ${src.url} (verified ${src.retrievedAt ?? 'date unknown'})`);
  }
  for (const row of report.stack) {
    if (row.source !== '—' && !seen.has(row.source)) {
      seen.add(row.source);
      lines.push(`- ${row.providerPlan} — ${row.source} (catalog record, ${row.verification})`);
    }
  }
  if (!seen.size) lines.push('- No sources supplied. Treat all pricing as unverified.');
  lines.push(
    '',
    '_Generated by ZeroBudget. Catalog data reflects the listed verification dates; providers can change terms at any time._',
  );
  return lines.join('\n');
}

/** Produce a consistent machine-readable report and (optionally) Markdown. */
export function generateCostReport(rawInput: ReportInput, catalog?: Catalog, now: Date = new Date()): CostReport {
  const input = ReportInput.parse(rawInput);
  const budget = checkBudget(input, catalog);
  const scaling = estimateScaling(
    {
      currency: input.currency,
      exchangeRates: input.exchangeRates,
      lineItems: input.lineItems,
      ...(input.scalingMultipliers ? { multipliers: input.scalingMultipliers } : {}),
    },
    catalog,
  );
  const base = {
    schemaVersion: '1.0.0' as const,
    generatedAt: now.toISOString(),
    project: { name: input.project.name, description: input.project.description ?? null },
    budget,
    scaling,
    stack: buildStack(input, budget, catalog),
  };
  const markdown = input.format === 'json' ? null : renderMarkdown(input, base);
  return redactDeep({ ...base, markdown });
}
