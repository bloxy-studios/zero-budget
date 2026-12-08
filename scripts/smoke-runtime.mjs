#!/usr/bin/env node
// Dependency-free runtime smoke test for the BUILT bundles. Used in CI on the minimum supported
// Node version (the dev toolchain itself needs Node 22+, the shipped bundles target Node 20).
import { spawn, spawnSync } from 'node:child_process';

const server = process.argv[2] ?? 'packages/mcp-server/dist/zero-budget-mcp.mjs';
const cli = process.argv[3] ?? 'zero-budget/scripts/zerobudget.mjs';
const fail = (msg) => {
  console.error(`smoke FAILED: ${msg}`);
  process.exit(1);
};

const help = spawnSync(process.execPath, [cli, '--help'], { encoding: 'utf8' });
if (help.status !== 0 || !help.stdout.includes('check-budget')) fail(`CLI --help: ${help.stderr}`);
const search = spawnSync(process.execPath, [cli, 'search'], { input: '{"query":"postgres"}', encoding: 'utf8' });
if (search.status !== 0 || !JSON.parse(search.stdout).ok) fail(`CLI search: ${search.stderr}`);

const p = spawn(process.execPath, [server], { stdio: ['pipe', 'pipe', 'inherit'] });
let buf = '';
const waiters = new Map();
p.stdout.on('data', (d) => {
  buf += d;
  let i;
  while ((i = buf.indexOf('\n')) >= 0) {
    const line = buf.slice(0, i).trim();
    buf = buf.slice(i + 1);
    if (line) {
      const m = JSON.parse(line);
      waiters.get(m.id)?.(m);
    }
  }
});
let id = 0;
const rpc = (method, params) =>
  new Promise((resolve, reject) => {
    id += 1;
    waiters.set(id, resolve);
    setTimeout(() => reject(new Error(`${method} timed out`)), 20000);
    p.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
  });
try {
  const init = await rpc('initialize', {
    protocolVersion: '2025-06-18',
    capabilities: {},
    clientInfo: { name: 'smoke', version: '0' },
  });
  if (init.result?.serverInfo?.name !== 'zero-budget') fail('initialize');
  p.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })}\n`);
  const list = await rpc('tools/list', {});
  if (list.result?.tools?.length !== 9) fail(`expected 9 tools, got ${list.result?.tools?.length}`);
  const call = await rpc('tools/call', {
    name: 'check_budget',
    arguments: {
      budget: { monthly: 0 },
      lineItems: [{ id: 'api', planId: 'cloudflare-workers-free', usage: { requests: 1000000 } }],
    },
  });
  if (!call.result?.structuredContent?.ok) fail('check_budget call');
} catch (e) {
  fail(e.message);
} finally {
  p.kill();
}
console.log(`runtime smoke OK on Node ${process.version}`);
