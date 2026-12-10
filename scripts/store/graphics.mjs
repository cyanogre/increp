#!/usr/bin/env node
/**
 * Play Store graphics from the app's own brand assets (original artwork):
 *   store/graphics/icon-512.png        hi-res icon (512×512)
 *   store/graphics/feature-graphic.png feature graphic (1024×500)
 * Text is set in Lexend (SIL OFL 1.1) through a headless browser.
 * Run: npm run store:graphics
 */
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { createRequire } from 'node:module';

// Playwright is a dev tool, not a dependency: use a global install (npm i -g playwright).
const { chromium } = createRequire(import.meta.url)('playwright');

const root = path.resolve(import.meta.dirname, '../..');
const outDir = path.join(root, 'store/graphics');
mkdirSync(outDir, { recursive: true });

await sharp(path.join(root, 'assets/brand/icon.png')).resize(512, 512).png({ compressionLevel: 9 }).toFile(path.join(outDir, 'icon-512.png'));
console.log('wrote store/graphics/icon-512.png');

const font = (w) => readFileSync(path.join(root, `node_modules/@expo-google-fonts/lexend/${w}/Lexend_${w}.ttf`)).toString('base64');
const pathD = readFileSync(path.join(root, 'assets/brand/mark.svg'), 'utf8').match(/ d="([^"]+)"/)[1];
const KAKI = '#C24D25';
const PAPER = '#F6F0E4';

// Seigaiha waves, drawn as concentric arcs (same motif as the in-app decor).
const waves = [];
for (let row = 0; row < 9; row++)
  for (let col = 0; col < 13; col++) {
    const cx = col * 96 + (row % 2 ? 48 : 0);
    const cy = row * 30 + 260;
    for (const r of [46, 34, 22]) waves.push(`<path d="M${cx - r} ${cy} A${r} ${r} 0 0 1 ${cx + r} ${cy}" />`);
  }

const html = `<!DOCTYPE html><html><head><style>
@font-face{font-family:L;font-weight:800;src:url(data:font/ttf;base64,${font('800ExtraBold')})}
@font-face{font-family:L;font-weight:500;src:url(data:font/ttf;base64,${font('500Medium')})}
html,body{margin:0}
.c{position:relative;width:1024px;height:500px;background:${KAKI};overflow:hidden;font-family:L;color:${PAPER}}
.w{position:absolute;inset:0;opacity:.12}
.m{position:absolute;left:96px;top:122px;width:256px;height:256px}
.t{position:absolute;left:400px;top:136px}
h1{margin:0;font-weight:800;font-size:112px;letter-spacing:4px;line-height:1}
p{margin:18px 0 0;font-weight:500;font-size:34px;line-height:1.3}
</style></head><body><div class="c">
<svg class="w" viewBox="0 0 1024 500"><g fill="none" stroke="${PAPER}" stroke-width="4">${waves.join('')}</g></svg>
<svg class="m" viewBox="0 0 1024 1024"><path d="${pathD}" fill="${PAPER}" stroke="${PAPER}" stroke-width="56" stroke-linejoin="round"/></svg>
<div class="t"><h1>INCREP</h1><p>You vs. You<br>Every set goes further</p></div>
</div></body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1024, height: 500 }, deviceScaleFactor: 1 });
await page.setContent(html);
await page.evaluate(() => document.fonts.ready);
const png = await page.locator('.c').screenshot();
await browser.close();
// Play wants a 24-bit PNG or JPEG without alpha.
await sharp(png).flatten({ background: KAKI }).removeAlpha().png().toFile(path.join(outDir, 'feature-graphic.png'));
console.log('wrote store/graphics/feature-graphic.png');
