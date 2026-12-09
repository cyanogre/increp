#!/usr/bin/env node
/**
 * Turns the project's own illustrations (assets/illustrations/*.gif|png,
 * made by the project owner) into light WebP files the app bundles:
 *   - animated mascot GIFs → animated WebP, 384 px
 *   - program covers (program-*.gif) → animated WebP, 768 px wide
 *   - wallpapers (bg-*.png) → WebP, 1024 px wide
 * Output: assets/illustrations/app/. Run: npm run brand:illustrations
 */
import { mkdirSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = path.join(ROOT, 'assets', 'illustrations');
const OUT = path.join(SRC, 'app');
mkdirSync(OUT, { recursive: true });

let before = 0;
let after = 0;
for (const file of readdirSync(SRC).sort()) {
  const src = path.join(SRC, file);
  if (!statSync(src).isFile()) continue;
  const name = file.replace(/\.(gif|png)$/i, '');
  const dest = path.join(OUT, `${name}.webp`);
  if (file.endsWith('.gif') && name.startsWith('program-')) {
    // Program covers are 3:2 scenes: keep the shape for the card banner.
    await sharp(src, { animated: true }).resize({ width: 768 }).webp({ quality: 78, effort: 6, loop: 0 }).toFile(dest);
  } else if (file.endsWith('.gif')) {
    await sharp(src, { animated: true }).resize(384, 384, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp({ quality: 80, effort: 6, loop: 0 }).toFile(dest);
  } else if (file.endsWith('.png')) {
    await sharp(src).resize({ width: 1024 }).webp({ quality: 78, effort: 6 }).toFile(dest);
  } else continue;
  before += statSync(src).size;
  after += statSync(dest).size;
}
console.log(`[illustrations] ${(before / 1e6).toFixed(1)} MB → ${(after / 1e6).toFixed(1)} MB in ${path.relative(ROOT, OUT)}`);
