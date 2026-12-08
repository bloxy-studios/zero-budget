#!/usr/bin/env node
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { createContext, readConfig } from './config.js';
import { createServer, SERVER_VERSION } from './server.js';

// stdout is the JSON-RPC channel: all diagnostics go to stderr. No telemetry is collected.
const log = (msg: string): void => {
  process.stderr.write(`[zero-budget-mcp] ${msg}\n`);
};

const config = readConfig();
const ctx = createContext(config, log);
log(
  `v${SERVER_VERSION} ready on stdio — ${ctx.catalog.plans.length} plans, ${ctx.catalog.programs.length} programs; URL checks ${config.enableUrlChecks ? 'ENABLED' : 'disabled'}.`,
);
serveStdio(() => createServer(ctx), { onerror: (e) => log(`error: ${e.message}`) });
