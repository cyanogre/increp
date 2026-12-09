#!/usr/bin/env node
/**
 * Renders the app icons and splash image from assets/brand/mark.svg.
 * Original artwork (no third-party assets). Run: npm run brand:icons
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const root = path.resolve(import.meta.dirname, '../..');
const out = (f) => path.join(root, 'assets/brand', f);
const BG = '#101210';
const ACCENT = '#C5FA49';

const markSvg = readFileSync(out('mark.svg'), 'utf8');
const pathD = markSvg.match(/ d="([^"]+)"/)[1];

/** Builds an SVG with the mark scaled by `scale` around the canvas centre. */
function svg({ size = 1024, scale = 1, color = ACCENT, background = null }) {
  const t = (1 - scale) * 512;
  const bg = background ? `<rect width="1024" height="1024" fill="${background}"/>` : '';
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024">${bg}` +
      `<g transform="translate(${t} ${t}) scale(${scale})"><path d="${pathD}" fill="${color}"/></g></svg>`,
  );
}

async function render(name, opts) {
  await sharp(svg(opts)).png({ compressionLevel: 9 }).toFile(out(name));
  console.log('wrote', name);
}

await render('icon.png', { background: BG, scale: 0.82 });
// Adaptive icon: keep the mark inside the 66 % safe zone.
await render('android-icon-foreground.png', { scale: 0.62 });
await render('android-icon-monochrome.png', { scale: 0.62, color: '#FFFFFF' });
await render('splash-icon.png', { size: 512, scale: 1 });
await render('favicon.png', { size: 48, background: BG, scale: 1.1 });
