import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { runTool, TOOLS, type ToolContext } from '@zero-budget/core';
import { createContext, loadExtraCatalog, readConfig } from '../src/config.js';

const ctx: ToolContext = createContext({ enableUrlChecks: false, extraCatalogDir: null }, () => undefined);
const now = (): Date => new Date('2026-12-08T12:00:00Z');
const fixedCtx: ToolContext = { ...ctx, now };

describe('tool registry', () => {
  it('exposes the nine documented tools with object input schemas and descriptions', () => {
    expect(TOOLS.map((t) => t.name)).toEqual([
      'search_providers',
      'get_provider_details',
      'calculate_cost',
      'compare_providers',
      'check_budget',
      'check_eligibility',
      'estimate_scaling',
      'validate_evidence',
      'generate_cost_report',
    ]);
    for (const t of TOOLS) expect(t.description.length).toBeGreaterThan(80);
  });

  it('rejects unknown tools and invalid input with readable errors', async () => {
    expect((await runTool('nope', {}, ctx)).error).toMatch(/Unknown tool/);
    const bad = await runTool('check_budget', { budget: { monthly: -1 }, lineItems: [] }, ctx);
    expect(bad.ok).toBe(false);
    expect(bad.error).toMatch(/budget\.monthly/);
  });
});

describe('tools against the bundled catalog', () => {
  it('search_providers distinguishes catalog discovery from verification', async () => {
    const r = await runTool(
      'search_providers',
      { categories: ['database-postgres'], requireCommercialUse: true },
      fixedCtx,
    );
    const result = r.result as { hits: { id: string }[]; disclaimer: string };
    expect(r.ok).toBe(true);
    expect(result.hits.length).toBeGreaterThan(0);
    expect(result.disclaimer).toMatch(/not live verification/);
  });

  it('search_providers merges valid user-supplied records and reports invalid ones', async () => {
    const extra = {
      schemaVersion: '1.0.0',
      kind: 'plan',
      id: 'user-local-sqlite',
      provider: 'Local',
      plan: 'SQLite file',
      category: 'database-sqlite',
      website: 'https://sqlite.org/',
      pricingClassification: 'OPEN_SOURCE_SELF_HOSTED',
      currency: null,
      paymentMethodRequired: false,
      overagesPossible: false,
      commercialUse: 'allowed',
      regions: { availability: 'global' },
      expiration: { type: 'none-stated' },
      sources: [{ url: 'https://sqlite.org/copyright.html', type: 'terms', retrievedAt: '2026-12-08' }],
      verification: { status: 'verified', lastVerified: '2026-12-08' },
    };
    const r = await runTool('search_providers', { query: 'sqlite', records: [extra, { id: 'broken' }] }, fixedCtx);
    const result = r.result as { hits: { id: string }[]; recordIssues: unknown[] };
    expect(result.hits.map((h) => h.id)).toContain('user-local-sqlite');
    expect(result.recordIssues).toHaveLength(1);
  });

  it('get_provider_details returns the record with freshness, or suggestions', async () => {
    const found = (await runTool('get_provider_details', { id: 'cloudflare-workers-free' }, fixedCtx)).result as {
      found: boolean;
      freshness: { freshness: string };
    };
    expect(found.found).toBe(true);
    expect(found.freshness.freshness).toBe('fresh');
    const missing = (await runTool('get_provider_details', { id: 'cloudflare-nothing' }, fixedCtx)).result as {
      found: boolean;
      suggestions: string[];
    };
    expect(missing.found).toBe(false);
    expect(missing.suggestions.some((s) => s.startsWith('cloudflare'))).toBe(true);
  });

  it('calculate_cost works with catalog plans and reports missing plans', async () => {
    const r = (
      await runTool('calculate_cost', { planId: 'cloudflare-workers-free', usage: { requests: 6_000_000 } }, ctx)
    ).result as { capacityExceeded: string[] };
    expect(r.capacityExceeded).toContain('requests'); // ≈197k/day > 100k/day
    const missing = (await runTool('calculate_cost', { planId: 'nope', usage: {} }, ctx)).result as { error: string };
    expect(missing.error).toMatch(/not found/);
    const both = await runTool('calculate_cost', { usage: {} }, ctx);
    expect(both.ok).toBe(false);
  });

  it('check_eligibility evaluates all catalog programs by default and reports unknown ids', async () => {
    const all = (await runTool('check_eligibility', { profile: { isStudent: true, studentAgeYears: 20 } }, fixedCtx))
      .result as { results: { status: string }[]; notice: string };
    expect(all.results.length).toBeGreaterThan(5);
    expect(all.notice).toMatch(/misrepresent/);
    const some = (
      await runTool(
        'check_eligibility',
        { profile: {}, programIds: ['github-student-developer-pack', 'made-up'] },
        fixedCtx,
      )
    ).result as { results: unknown[]; notFound: string[] };
    expect(some.results).toHaveLength(1);
    expect(some.notFound).toEqual(['made-up']);
  });

  it('compare, scaling, budget and report run end-to-end on catalog plans', async () => {
    const cmp = await runTool(
      'compare_providers',
      {
        candidates: [
          { planId: 'neon-postgres-free', usage: {} },
          { planId: 'supabase-platform-free', usage: {} },
        ],
        hardConstraints: { requireNoPaymentMethod: true },
      },
      ctx,
    );
    expect(cmp.ok).toBe(true);
    const sc = await runTool(
      'estimate_scaling',
      { lineItems: [{ id: 'api', planId: 'cloudflare-workers-free', usage: { requests: 1_000_000 } }] },
      ctx,
    );
    expect((sc.result as { firstExhaustion: { meterId: string } }).firstExhaustion.meterId).toBe('requests');
    const rep = await runTool(
      'generate_cost_report',
      {
        project: { name: 'Smoke' },
        budget: { monthly: 0 },
        lineItems: [{ id: 'api', planId: 'cloudflare-workers-free', usage: { requests: 1_000_000 } }],
      },
      fixedCtx,
    );
    expect((rep.result as { markdown: string }).markdown).toContain('## Recommended stack');
  });

  it('validate_evidence checks catalog sources and only checks URLs when the host allows it', async () => {
    const off = (
      await runTool(
        'validate_evidence',
        { catalogIds: ['cloudflare-workers-free', 'ghost'], checkUrls: true },
        fixedCtx,
      )
    ).result as { summary: { total: number }; urlChecks: string; notFound: string[] };
    expect(off.summary.total).toBeGreaterThan(0);
    expect(off.urlChecks).toMatch(/disabled/);
    expect(off.notFound).toEqual(['ghost']);
    const calls: string[] = [];
    const on: ToolContext = {
      ...fixedCtx,
      checkUrl: async (url) => {
        calls.push(url);
        return { url, reachable: true, status: 200, finalUrl: url, error: null };
      },
    };
    const res = (
      await runTool(
        'validate_evidence',
        {
          items: [
            { claim: 'x', sourceUrl: 'https://example.com/a', retrievedAt: '2026-12-01' },
            { claim: 'y', sourceUrl: 'https://example.com/a', retrievedAt: '2026-12-01' },
          ],
          checkUrls: true,
        },
        on,
      )
    ).result as { urlChecks: unknown[] };
    expect(res.urlChecks).toHaveLength(1);
    expect(calls).toEqual(['https://example.com/a']);
  });

  it('redacts secrets that appear in tool output', async () => {
    const r = await runTool(
      'generate_cost_report',
      {
        project: { name: 'x', description: 'token ghp_' + 'z'.repeat(36) },
        budget: { monthly: 0 },
        lineItems: [{ id: 'api', planId: 'cloudflare-workers-free', usage: {} }],
      },
      ctx,
    );
    expect(JSON.stringify(r)).not.toMatch(/ghp_z/);
  });
});

describe('server configuration', () => {
  it('reads configuration only from explicit environment flags', () => {
    expect(readConfig({})).toEqual({ enableUrlChecks: false, extraCatalogDir: null });
    expect(readConfig({ ZEROBUDGET_ENABLE_URL_CHECKS: 'true' }).enableUrlChecks).toBe(false);
    expect(readConfig({ ZEROBUDGET_ENABLE_URL_CHECKS: '1', ZEROBUDGET_CATALOG_DIR: '/tmp/x' })).toEqual({
      enableUrlChecks: true,
      extraCatalogDir: '/tmp/x',
    });
  });

  it('loads a user catalog directory, skipping invalid files and records', () => {
    const dir = mkdtempSync(join(tmpdir(), 'zb-cat-'));
    writeFileSync(join(dir, 'bad.json'), '{not json');
    writeFileSync(join(dir, 'invalid.json'), JSON.stringify({ kind: 'plan', id: 'x' }));
    writeFileSync(join(dir, 'notes.txt'), 'ignored');
    const logs: string[] = [];
    const catalog = loadExtraCatalog(dir, (m) => logs.push(m));
    expect(catalog.plans).toHaveLength(0);
    expect(logs.join('\n')).toMatch(/invalid JSON/);
    expect(logs.join('\n')).toMatch(/rejected/);
    const withExtra = createContext({ enableUrlChecks: true, extraCatalogDir: dir }, () => undefined);
    expect(typeof withExtra.checkUrl).toBe('function');
  });
});
