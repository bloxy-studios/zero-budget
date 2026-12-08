import { createCatalog, type Catalog, type CatalogLoadIssue } from '@zero-budget/core';
import records from './catalog.generated.json' with { type: 'json' };

/** Raw bundled records (generated from data/**.json by scripts/build-catalog.mjs). */
export const bundledRecords: readonly unknown[] = records;

/** Validate and return the bundled catalog. Throws if the bundle is invalid (a build bug). */
export function loadBundledCatalog(): Catalog {
  const { catalog, issues } = createCatalog(bundledRecords);
  if (issues.length) {
    throw new Error(
      `Bundled catalog is invalid: ${issues.map((i: CatalogLoadIssue) => `${i.id}: ${i.message}`).join('; ')}`,
    );
  }
  return catalog;
}
