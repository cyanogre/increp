#!/usr/bin/env node
/**
 * Build-time sync of the RepDB free-tier exercise catalog.
 *
 *   npm run catalog:sync
 *
 * Why this exists: the RepDB Free Tier License allows in-app use (commercial
 * included, with attribution) but forbids redistributing the dataset or a
 * derived dataset "as a dataset, dataset repository, or API" (term 3). This
 * repository is public, so the data and images are NOT committed. They are
 * downloaded from RepDB's official distribution, normalized and optimized into
 * git-ignored folders that Metro bundles into the app binary.
 *
 * Sources (first available wins):
 *   1. REPDB_SOURCE_DIR=/path/to/exercise-dataset  (local checkout of
 *      https://github.com/RepDB/exercise-dataset)
 *   2. https://exercise-dataset.com/exercises.json + /images/flat/*.webp
 *
 * Outputs (git-ignored):
 *   assets/catalog/repdb.catalog       normalized JSON (read once at import)
 *   assets/catalog/images/*.webp       illustrations resized to 384 px, with
 *                                      the blue backdrop made transparent
 *   src/catalog/generated/index.ts     version + require() map for Metro
 *
 * Never feed these images to generative models (license term 5) and never
 * ship files from `premium-samples/` (term 6). Attribution is shown in-app.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { knockOutBackground } from './background.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const CACHE = path.join(ROOT, '.cache', 'repdb');
const OUT_ASSETS = path.join(ROOT, 'assets', 'catalog');
const OUT_IMAGES = path.join(OUT_ASSETS, 'images');
const OUT_GEN = path.join(ROOT, 'src', 'catalog', 'generated');
const REMOTE = 'https://exercise-dataset.com';
const IMAGE_SIZE = Number(process.env.REPDB_IMAGE_SIZE ?? 384);
const IMAGE_QUALITY = Number(process.env.REPDB_IMAGE_QUALITY ?? 76);
const LOCALES = ['en', 'es', 'de'];

const log = (...a) => console.log('[catalog]', ...a);

async function fetchBuffer(url, attempts = 4) {
  let last;
  for (let i = 0; i < attempts; i++) {
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error(`HTTP ${r.status} for ${url}`);
      return Buffer.from(await r.arrayBuffer());
    } catch (e) {
      last = e;
      await new Promise((res) => setTimeout(res, 500 * 2 ** i));
    }
  }
  throw last;
}

async function readSource(rel) {
  const dir = process.env.REPDB_SOURCE_DIR;
  if (dir && existsSync(path.join(dir, rel))) return readFileSync(path.join(dir, rel));
  const cached = path.join(CACHE, rel);
  if (existsSync(cached)) return readFileSync(cached);
  const buf = await fetchBuffer(`${REMOTE}/${rel}`);
  mkdirSync(path.dirname(cached), { recursive: true });
  writeFileSync(cached, buf);
  return buf;
}

function normalize(e) {
  const equipment = e.equipment ? [e.equipment] : [];
  // RepDB marks bench-dependent moves with a tag instead of an equipment value.
  if ((e.tags ?? []).includes('requires_bench') && !equipment.includes('flat_bench')) equipment.push('flat_bench');
  const flat = e.images?.flat ?? {};
  const key = (p) => (p ? path.basename(p).replace(/\.webp$/, '') : undefined);
  const pick = (prefix) => Object.fromEntries(LOCALES.map((l) => [l, e[`${prefix}_${l}`] ?? null]));
  const pickArr = (prefix) => Object.fromEntries(LOCALES.map((l) => [l, Array.isArray(e[`${prefix}_${l}`]) ? e[`${prefix}_${l}`] : []]));
  return {
    sourceId: e.id,
    names: pick('name'),
    descriptions: pick('description'),
    instructions: pickArr('instructions'),
    tips: pickArr('tips'),
    category: e.category ?? null,
    forceType: e.force_type ?? null,
    mechanic: e.mechanic ?? null,
    difficulty: e.difficulty ?? null,
    bodyPart: e.body_part ?? null,
    equipment,
    primaryMuscles: e.primary_muscles ?? [],
    secondaryMuscles: e.secondary_muscles ?? [],
    goals: e.goals ?? [],
    tags: e.tags ?? [],
    variationGroup: e.variation_group ?? null,
    met: typeof e.met === 'number' ? e.met : null,
    isUnilateral: !!e.is_unilateral,
    isBodyweight: !!e.is_bodyweight,
    // Holds and stretches are measured in seconds; everything else in reps.
    tracking: e.force_type === 'static' ? 'time' : 'reps',
    images: { start: key(flat.start), peak: key(flat.peak), main: key(flat.main) },
  };
}

async function main() {
  const sharp = (await import('sharp')).default;
  log('reading exercises.json…');
  const rawJson = await readSource('exercises.json');
  const data = JSON.parse(rawJson.toString('utf8'));
  if (!Array.isArray(data.exercises)) throw new Error('Unexpected RepDB format: no exercises[]');
  const hash = createHash('sha256').update(rawJson).digest('hex').slice(0, 12);
  const version = `repdb-s${data.schema_version}-${hash}`;
  const exercises = data.exercises.filter((e) => e && e.id && e.name_en).map(normalize);
  log(`${exercises.length} exercises, version ${version}`);

  rmSync(OUT_ASSETS, { recursive: true, force: true });
  mkdirSync(OUT_IMAGES, { recursive: true });
  mkdirSync(OUT_GEN, { recursive: true });

  const imageKeys = [...new Set(exercises.flatMap((e) => Object.values(e.images).filter(Boolean)))].sort();
  log(`processing ${imageKeys.length} images at ${IMAGE_SIZE}px (the first run downloads them and can take a few minutes)…`);
  let bytes = 0;
  let done = 0;
  const missing = [];
  const queue = [...imageKeys];
  const worker = async () => {
    while (queue.length) {
      const key = queue.shift();
      try {
        const src = await readSource(`images/flat/${key}.webp`);
        // Resize, then swap RepDB's blue backdrop for transparency (term 4) so
        // the app draws its own paper colour behind the figure.
        const { data: px, info } = await sharp(src).resize(IMAGE_SIZE, IMAGE_SIZE, { fit: 'cover' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
        const cut = knockOutBackground(px, info.width, info.height);
        const out = await sharp(Buffer.from(cut), { raw: { width: info.width, height: info.height, channels: 4 } })
          .webp({ quality: IMAGE_QUALITY, alphaQuality: 90, effort: 5 })
          .toBuffer();
        writeFileSync(path.join(OUT_IMAGES, `${key}.webp`), out);
        bytes += out.length;
      } catch (err) {
        missing.push(key);
      }
      done++;
      if (done % 100 === 0 || done === imageKeys.length) log(`images ${done}/${imageKeys.length}`);
    }
  };
  await Promise.all(Array.from({ length: 8 }, worker));
  if (missing.length) {
    log(`WARNING: ${missing.length} images unavailable; those exercises will show a placeholder.`);
    const gone = new Set(missing);
    for (const e of exercises) for (const k of Object.keys(e.images)) if (gone.has(e.images[k])) delete e.images[k];
  }
  log(`images: ${(bytes / 1024 / 1024).toFixed(1)} MB`);

  const catalog = {
    source: 'repdb',
    name: data.name ?? 'RepDB Exercise Dataset (free tier)',
    version,
    license: 'RepDB Free Tier License v1.0 — https://repdb.co/license/',
    url: 'https://repdb.co',
    locales: LOCALES,
    exercises,
  };
  writeFileSync(path.join(OUT_ASSETS, 'repdb.catalog'), JSON.stringify(catalog));

  const files = readdirSync(OUT_IMAGES).filter((f) => f.endsWith('.webp')).sort();
  const map = files.map((f) => `  '${f.replace(/\.webp$/, '')}': require('../../../assets/catalog/images/${f}'),`).join('\n');
  writeFileSync(
    path.join(OUT_GEN, 'index.ts'),
    `// AUTO-GENERATED by scripts/catalog/sync-repdb.mjs — do not edit, do not commit.
// Exercise data and illustrations by RepDB (https://repdb.co), RepDB Free Tier License.
/* eslint-disable */
export const CATALOG_AVAILABLE = true;
export const CATALOG_VERSION = '${version}';
export const CATALOG_COUNT = ${exercises.length};
export const CATALOG_ASSET: number | null = require('../../../assets/catalog/repdb.catalog');
export const EXERCISE_IMAGES: Record<string, number> = {
${map}
};
`,
  );
  log('done. Attribution required: "Exercise data by RepDB (repdb.co)" (shown in Settings → Licenses).');
}

main().catch((e) => {
  console.error('[catalog] sync failed:', e?.message ?? e);
  process.exit(1);
});
