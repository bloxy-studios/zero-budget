import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { mergeCatalogs, parseCatalogRecords, type Catalog, type ToolContext } from '@zero-budget/core';
import { loadBundledCatalog } from '@zero-budget/provider-catalog';
import { checkUrl } from './net.js';

const MAX_EXTRA_FILES = 500;
const MAX_FILE_BYTES = 1_000_000;

export interface ServerConfig {
  enableUrlChecks: boolean;
  extraCatalogDir: string | null;
}

/** Configuration comes only from the operator's environment, never from tool input. */
export function readConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  return {
    enableUrlChecks: env.ZEROBUDGET_ENABLE_URL_CHECKS === '1',
    extraCatalogDir: env.ZEROBUDGET_CATALOG_DIR ? resolve(env.ZEROBUDGET_CATALOG_DIR) : null,
  };
}

/** Load *.json records from one operator-configured directory (non-recursive, size-capped). */
export function loadExtraCatalog(dir: string, log: (msg: string) => void): Catalog {
  const files = readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .slice(0, MAX_EXTRA_FILES);
  const raw: unknown[] = [];
  for (const f of files) {
    const p = join(dir, f);
    const st = statSync(p);
    if (!st.isFile() || st.size > MAX_FILE_BYTES) {
      log(`skipping ${f}: not a regular file or larger than ${MAX_FILE_BYTES} bytes`);
      continue;
    }
    try {
      const parsed: unknown = JSON.parse(readFileSync(p, 'utf8'));
      if (Array.isArray(parsed)) raw.push(...parsed);
      else raw.push(parsed);
    } catch (e) {
      log(`skipping ${f}: invalid JSON (${(e as Error).message})`);
    }
  }
  const { catalog, issues } = parseCatalogRecords(raw);
  for (const i of issues) log(`extra catalog record ${i.id ?? `#${i.index}`} rejected: ${i.message}`);
  return catalog;
}

export function createContext(config: ServerConfig, log: (msg: string) => void): ToolContext {
  let catalog = loadBundledCatalog();
  if (config.extraCatalogDir) {
    catalog = mergeCatalogs(catalog, loadExtraCatalog(config.extraCatalogDir, log));
  }
  return { catalog, ...(config.enableUrlChecks ? { checkUrl: (u: string) => checkUrl(u) } : {}) };
}
