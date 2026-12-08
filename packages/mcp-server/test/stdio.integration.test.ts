/**
 * End-to-end: spawn the BUILT bundles (exactly what users run) and talk to them.
 */
import { spawn, spawnSync, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const serverBin = join(root, 'packages/mcp-server/dist/zero-budget-mcp.mjs');
const cliBin = join(root, 'zero-budget/scripts/zerobudget.mjs');

beforeAll(() => {
  if (!existsSync(serverBin) || !existsSync(cliBin)) {
    const r = spawnSync('node', [join(root, 'scripts/bundle.mjs')], { encoding: 'utf8' });
    if (r.status !== 0) throw new Error(`bundle failed: ${r.stderr}`);
  }
}, 120_000);

interface RpcMessage {
  id?: number;
  result?: Record<string, unknown> & {
    tools?: { name: string; inputSchema: unknown; outputSchema: unknown; annotations?: { readOnlyHint?: boolean } }[];
  };
  error?: { message: string };
}

class Client {
  private buf = '';
  private nextId = 0;
  private waiters = new Map<number, (m: RpcMessage) => void>();
  stderr = '';
  constructor(private proc: ChildProcessWithoutNullStreams) {
    proc.stdout.on('data', (d: Buffer) => {
      this.buf += d.toString();
      let i: number;
      while ((i = this.buf.indexOf('\n')) >= 0) {
        const line = this.buf.slice(0, i).trim();
        this.buf = this.buf.slice(i + 1);
        if (!line) continue;
        const msg = JSON.parse(line) as RpcMessage;
        if (msg.id !== undefined) this.waiters.get(msg.id)?.(msg);
      }
    });
    proc.stderr.on('data', (d: Buffer) => {
      this.stderr += d.toString();
    });
  }
  request(method: string, params: unknown): Promise<RpcMessage> {
    this.nextId += 1;
    const id = this.nextId;
    return new Promise((resolve) => {
      this.waiters.set(id, resolve);
      this.proc.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
    });
  }
  notify(method: string): void {
    this.proc.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method })}\n`);
  }
}

async function start(
  env: Record<string, string> = {},
): Promise<{ client: Client; proc: ChildProcessWithoutNullStreams }> {
  const proc = spawn('node', [serverBin], { env: { PATH: process.env.PATH ?? '', ...env } });
  const client = new Client(proc);
  const init = await client.request('initialize', {
    protocolVersion: '2025-06-18',
    capabilities: {},
    clientInfo: { name: 'vitest', version: '0' },
  });
  expect(init.result?.serverInfo).toMatchObject({ name: 'zero-budget' });
  client.notify('notifications/initialized');
  return { client, proc };
}

describe('MCP server over stdio', () => {
  let client: Client;
  let proc: ChildProcessWithoutNullStreams;
  beforeAll(async () => {
    ({ client, proc } = await start());
  }, 30_000);
  afterAll(() => proc.kill());

  it('lists nine read-only tools with input and output schemas', async () => {
    const res = await client.request('tools/list', {});
    const tools = res.result?.tools ?? [];
    expect(tools).toHaveLength(9);
    for (const t of tools) {
      expect(t.inputSchema).toBeTruthy();
      expect(t.outputSchema).toBeTruthy();
      expect(t.annotations?.readOnlyHint).toBe(true);
    }
  });

  it('returns structured, typed results', async () => {
    const res = await client.request('tools/call', {
      name: 'check_budget',
      arguments: {
        budget: { monthly: 0 },
        lineItems: [{ id: 'api', planId: 'cloudflare-workers-free', usage: { requests: 1_000_000 } }],
      },
    });
    const sc = res.result?.structuredContent as { ok: boolean; result: { verdict: string } };
    expect(sc.ok).toBe(true);
    expect(['VERIFIED_BUDGET_FIT', 'CONDITIONAL_BUDGET_FIT']).toContain(sc.result.verdict);
  });

  it('rejects invalid input without crashing', async () => {
    const res = await client.request('tools/call', {
      name: 'calculate_cost',
      arguments: { planId: 'cloudflare-workers-free', usage: { requests: -1 } },
    });
    expect(res.result?.isError).toBe(true);
    const after = await client.request('tools/call', {
      name: 'get_provider_details',
      arguments: { id: 'neon-postgres-free' },
    });
    expect((after.result?.structuredContent as { ok: boolean }).ok).toBe(true);
  });

  it('logs only to stderr and reports URL checks disabled by default', async () => {
    expect(client.stderr).toMatch(/URL checks disabled/);
    const res = await client.request('tools/call', {
      name: 'validate_evidence',
      arguments: { catalogIds: ['neon-postgres-free'], checkUrls: true },
    });
    expect(JSON.stringify(res.result?.structuredContent)).toMatch(/disabled on this server/);
  });
});

describe('MCP server with an operator catalog directory', () => {
  it('serves extra valid records', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'zb-extra-'));
    writeFileSync(
      join(dir, 'mine.json'),
      JSON.stringify({
        schemaVersion: '1.0.0',
        kind: 'plan',
        id: 'my-homelab-box',
        provider: 'Homelab',
        plan: 'Raspberry Pi',
        category: 'vm-compute',
        website: 'https://example.com/',
        pricingClassification: 'OPEN_SOURCE_SELF_HOSTED',
        currency: 'USD',
        paymentMethodRequired: false,
        overagesPossible: false,
        commercialUse: 'allowed',
        regions: { availability: 'global' },
        expiration: { type: 'none-stated' },
        sources: [{ url: 'https://example.com/', type: 'docs', retrievedAt: '2026-12-08' }],
        verification: { status: 'unverified', lastVerified: null },
      }),
    );
    const { client, proc } = await start({ ZEROBUDGET_CATALOG_DIR: dir });
    const res = await client.request('tools/call', {
      name: 'get_provider_details',
      arguments: { id: 'my-homelab-box' },
    });
    expect((res.result?.structuredContent as { result: { found: boolean } }).result.found).toBe(true);
    proc.kill();
  }, 30_000);
});

describe('standalone CLI bundled in the skill', () => {
  const run = (args: string[], input?: string) => spawnSync('node', [cliBin, ...args], { input, encoding: 'utf8' });

  it('prints help and lists every command', () => {
    const r = run(['--help']);
    expect(r.status).toBe(0);
    for (const c of ['check-budget', 'calculate-cost', 'check-eligibility', 'generate-cost-report'])
      expect(r.stdout).toContain(c);
  });

  it('runs commands from stdin and aliases', () => {
    const r = run(['search'], JSON.stringify({ query: 'postgres' }));
    expect(r.status).toBe(0);
    expect(JSON.parse(r.stdout).ok).toBe(true);
  });

  it('prints Markdown reports and input schemas', () => {
    const md = run(
      ['report', '--markdown'],
      JSON.stringify({
        project: { name: 'CLI' },
        budget: { monthly: 0 },
        lineItems: [{ id: 'web', planId: 'cloudflare-pages-free', usage: {} }],
      }),
    );
    expect(md.stdout).toContain('# Cost report: CLI');
    const schema = run(['check-budget', '--schema']);
    expect(JSON.parse(schema.stdout).type).toBe('object');
  });

  it('fails clearly on bad JSON, invalid input and unknown commands', () => {
    expect(run(['budget'], '{oops').status).toBe(2);
    const invalid = run(['budget'], '{}');
    expect(invalid.status).toBe(1);
    expect(JSON.parse(invalid.stdout).error).toMatch(/Invalid input/);
    expect(run(['frobnicate']).status).toBe(2);
  });
});
