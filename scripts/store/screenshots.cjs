#!/usr/bin/env node
/**
 * Phone screenshots for the Play listing (1080×1920) taken from the web build.
 * Needs the dev server running (npx expo start --web) and a global Playwright.
 * Output goes to store/screenshots/<lang>/ which is git-ignored: the images
 * contain RepDB illustrations and must never be committed.
 * Run: node scripts/store/screenshots.cjs [es|en] [light|dark]
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const LANG = process.argv[2] || 'es';
const SCHEME = process.argv[3] || 'light';
const BASE = process.env.BASE_URL || 'http://localhost:8081';
const OUT = path.resolve(__dirname, '../../store/screenshots', `${LANG}-${SCHEME}`);
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 3, locale: LANG === 'es' ? 'es-ES' : 'en-US', colorScheme: SCHEME });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const id = (t) => page.locator(`[data-testid="${t}"]:visible`).first();
  const shot = async (n) => { await page.waitForTimeout(900); await page.screenshot({ path: path.join(OUT, `${n}.png`) }); console.log('shot', n); };

  await page.goto(BASE, { timeout: 240000 });
  await id('onboarding').waitFor({ timeout: 240000 });
  await id('onboarding-skip').click();
  await id('today').waitFor({ timeout: 60000 });

  // A circuit template, so the shots show the ladder and the circuit badge.
  await page.goto(`${BASE}/template/escalera-enganchada`);
  await page.waitForTimeout(2500);
  await id('template-use').click();
  await page.waitForTimeout(1500);
  const activate = LANG === 'es' ? 'Activar' : 'Activate';
  for (let k = 0; k < 5; k++) {
    if (await page.getByTestId('swap-confirm').first().isVisible().catch(() => false)) { await page.getByTestId('swap-confirm').first().click(); await page.waitForTimeout(1200); continue; }
    const act = page.getByRole('button', { name: activate, exact: true });
    if (await act.first().isVisible().catch(() => false)) { await act.first().click(); await page.waitForTimeout(1500); break; }
    if (await page.getByTestId('dialog-confirm').first().isVisible().catch(() => false)) { await page.getByTestId('dialog-confirm').first().click(); await page.waitForTimeout(1200); continue; }
    await page.waitForTimeout(1000);
  }
  await page.getByTestId('program-start').first().click();
  await page.getByTestId('workout-ladder').first().waitFor({ timeout: 30000 });
  await shot('02-workout');
  await page.getByTestId('entry-done').first().click();
  await page.mouse.move(180, 400); await page.mouse.wheel(0, 260);
  await page.waitForTimeout(4500); // let the "set logged" toast fade
  await shot('03-rest');
  await page.mouse.wheel(0, -2000);
  for (let i = 0; i < 5; i++) {
    await page.getByTestId('rest-skip').first().click(); await page.waitForTimeout(500);
    await page.getByTestId('entry-done').first().click(); await page.waitForTimeout(600);
  }
  await page.getByTestId('rest-skip').first().click(); await page.waitForTimeout(500);
  await page.getByTestId('workout-menu').first().click(); await page.waitForTimeout(500);
  await page.getByTestId('workout-menu-finish').first().click(); await page.waitForTimeout(1200);
  await page.getByText(LANG === 'es' ? 'Finalizar' : 'Finish', { exact: true }).last().click();
  await page.waitForTimeout(3500);
  await shot('04-summary');
  await page.getByTestId('summary-close').first().click(); await page.waitForTimeout(1500);
  await page.mouse.move(180, 400); await page.mouse.wheel(0, -2000);
  await shot('01-today');
  await page.getByTestId('level-card').first().click(); await page.waitForTimeout(2500);
  await shot('05-path');
  await page.mouse.move(180, 400);
  await page.mouse.wheel(0, 900); await page.waitForTimeout(1200);
  await shot('06-stamps');

  await page.goto(`${BASE}/progress`); await page.waitForTimeout(2500);
  await shot('07-progress');
  await page.goto(`${BASE}/exercises`); await page.waitForTimeout(3000);
  await shot('08-library');

  console.log(errors.length ? `page errors:\n${errors.join('\n')}` : 'no page errors');
  await browser.close();
})();
