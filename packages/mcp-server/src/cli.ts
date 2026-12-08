#!/usr/bin/env node
/**
 * zerobudget — offline command-line access to the ZeroBudget engine.
 * Same tools and validation as the MCP server; reads JSON input from --input <file> or stdin.
 */
import { readFileSync } from 'node:fs';
import { runTool, TOOLS } from '@zero-budget/core';
import { createContext, readConfig } from './config.js';

const ALIASES: Record<string, string> = Object.fromEntries(
  TOOLS.flatMap((t) => [
    [t.name, t.name],
    [t.name.replace(/_/g, '-'), t.name],
  ]),
);
Object.assign(ALIASES, {
  search: 'search_providers',
  details: 'get_provider_details',
  cost: 'calculate_cost',
  budget: 'check_budget',
  compare: 'compare_providers',
  eligibility: 'check_eligibility',
  scaling: 'estimate_scaling',
  evidence: 'validate_evidence',
  report: 'generate_cost_report',
});

function usage(): string {
  return [
    'Usage: zerobudget <command> [--input file.json] [--markdown]',
    '',
    'Commands (JSON input from --input or stdin):',
    ...TOOLS.map((t) => `  ${t.name.replace(/_/g, '-').padEnd(22)} ${t.title}`),
    '',
    'Short aliases: search, details, cost, budget, compare, eligibility, scaling, evidence, report',
    '  --markdown   with "report": print only the Markdown report',
    '  --schema     print the JSON Schema of the command input',
    'Examples:',
    '  echo \'{"query":"postgres","noPaymentMethod":true}\' | zerobudget search',
    '  zerobudget budget --input architecture.json',
  ].join('\n');
}

async function readStdin(): Promise<string> {
  if (process.stdin.isTTY) return '';
  const chunks: Buffer[] = [];
  for await (const c of process.stdin) chunks.push(c as Buffer);
  return Buffer.concat(chunks).toString('utf8');
}

async function main(argv: string[]): Promise<number> {
  const [cmd, ...rest] = argv;
  if (!cmd || cmd === '--help' || cmd === '-h' || cmd === 'help') {
    process.stdout.write(`${usage()}\n`);
    return cmd ? 0 : 1;
  }
  const name = ALIASES[cmd];
  if (!name) {
    process.stderr.write(`Unknown command "${cmd}".\n\n${usage()}\n`);
    return 2;
  }
  if (rest.includes('--schema')) {
    const { z } = await import('zod');
    const tool = TOOLS.find((t) => t.name === name)!;
    process.stdout.write(
      `${JSON.stringify(z.toJSONSchema(tool.inputSchema, { io: 'input', unrepresentable: 'any' }), null, 2)}\n`,
    );
    return 0;
  }
  const inputIdx = rest.indexOf('--input');
  const text = inputIdx >= 0 ? readFileSync(rest[inputIdx + 1] ?? '', 'utf8') : await readStdin();
  let input: unknown = {};
  if (text.trim()) {
    try {
      input = JSON.parse(text);
    } catch (e) {
      process.stderr.write(`Input is not valid JSON: ${(e as Error).message}\n`);
      return 2;
    }
  }
  const ctx = createContext({ ...readConfig(), enableUrlChecks: false }, (m) => process.stderr.write(`${m}\n`));
  const res = await runTool(name, input, ctx);
  if (
    rest.includes('--markdown') &&
    res.ok &&
    res.result &&
    typeof res.result === 'object' &&
    'markdown' in res.result
  ) {
    process.stdout.write(`${String((res.result as { markdown: string | null }).markdown ?? '')}\n`);
  } else {
    process.stdout.write(`${JSON.stringify(res, null, 2)}\n`);
  }
  return res.ok ? 0 : 1;
}

main(process.argv.slice(2)).then(
  (code) => process.exit(code),
  (e: unknown) => {
    process.stderr.write(`zerobudget: ${e instanceof Error ? e.message : String(e)}\n`);
    process.exit(1);
  },
);
