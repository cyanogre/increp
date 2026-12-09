#!/usr/bin/env node
/**
 * Renders the app icons and splash images from assets/brand/mark.svg.
 * Original artwork (no third-party assets). Run: npm run brand:icons
 *
 * Look: a hanko-like seal. Paper-coloured mark on a persimmon field for the
 * icon; persimmon (light) or paper (dark) mark on the splash backgrounds.
 * Corners are rounded by stroking the path with its own colour.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const root = path.resolve(import.meta.dirname, '../..');
const out = (f) => path.join(root, 'assets/brand', f);
const KAKI = '#C24D25';
const KAKI_LIGHT = '#F08F5A';
const PAPER = '#F6F0E4';
const ROUND = 56;

const markSvg = readFileSync(out('mark.svg'), 'utf8');
const pathD = markSvg.match(/ d="([^"]+)"/)[1];

/** Builds an SVG with the mark scaled by `scale` around the canvas centre. */
function svg({ size = 1024, scale = 1, color = KAKI, background = null }) {
  const t = (1 - scale) * 512;
  const bg = background ? `<rect width="1024" height="1024" fill="${background}"/>` : '';
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024">${bg}` +
      `<g transform="translate(${t} ${t}) scale(${scale})"><path d="${pathD}" fill="${color}" stroke="${color}" stroke-width="${ROUND}" stroke-linejoin="round"/></g></svg>`,
  );
}

async function render(name, opts) {
  await sharp(svg(opts)).png({ compressionLevel: 9 }).toFile(out(name));
  console.log('wrote', name);
}

await render('icon.png', { background: KAKI, color: PAPER, scale: 0.74 });
// Adaptive icon: keep the mark inside the 66 % safe zone (background colour set in app.json).
await render('android-icon-foreground.png', { scale: 0.56, color: PAPER });
await render('android-icon-monochrome.png', { scale: 0.56, color: '#FFFFFF' });
await render('splash-icon.png', { size: 512, scale: 0.92, color: KAKI });
await render('splash-icon-dark.png', { size: 512, scale: 0.92, color: KAKI_LIGHT });
await render('favicon.png', { size: 48, background: KAKI, color: PAPER, scale: 0.9 });
