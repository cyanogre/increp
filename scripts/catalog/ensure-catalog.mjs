#!/usr/bin/env node
/**
 * Runs on `npm install` (postinstall). Makes sure the generated catalog
 * module exists so the app always compiles:
 *  - if it already exists, do nothing;
 *  - otherwise try `sync-repdb.mjs` (network or REPDB_SOURCE_DIR);
 *  - if that is impossible (offline CI, REPDB_SKIP_SYNC=1), write a stub so
 *    the app builds with an empty library and explains how to sync.
 * Never fails the install.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const GEN = path.join(ROOT, 'src', 'catalog', 'generated', 'index.ts');
const ASSET = path.join(ROOT, 'assets', 'catalog', 'repdb.catalog');

if (existsSync(GEN) && (existsSync(ASSET) || !process.argv.includes('--strict'))) process.exit(0);

if (!process.env.REPDB_SKIP_SYNC) {
  const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts', 'catalog', 'sync-repdb.mjs')], { stdio: 'inherit' });
  if (r.status === 0) process.exit(0);
}

mkdirSync(path.dirname(GEN), { recursive: true });
writeFileSync(
  GEN,
  `// AUTO-GENERATED stub: the RepDB catalog has not been synced yet.
// Run \`npm run catalog:sync\` (needs network or REPDB_SOURCE_DIR).
export const CATALOG_AVAILABLE = false;
export const CATALOG_VERSION = 'none';
export const CATALOG_COUNT = 0;
export const CATALOG_ASSET: number | null = null;
export const EXERCISE_IMAGES: Record<string, number> = {};
`,
);
console.warn('[catalog] Catalog not available: wrote a stub. Run `npm run catalog:sync` before building a release.');
