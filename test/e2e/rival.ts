/**
 * Lio, le rival : ecran VS, starter qui bat celui du joueur.
 * `npx vite --port 5199`, puis `node test/e2e/rival.ts <dossier de captures>`.
 */
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { quiz } from './quiz.ts';
const shots = process.argv[2];
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 1100, height: 700 } })).newPage();
page.on('pageerror', e => console.log('ERREUR', e.message));
await page.goto('http://localhost:5199/#salon=rival-' + Math.random());
await page.getByRole('button', { name: 'Nouvelle partie' }).click();
await page.getByLabel('Ton nom').fill('Flo');
await quiz(page, 'Salamèche');
await page.getByText('Bourg Hydrogène').click();
await page.getByRole('button', { name: /Commencer/ }).click();
await page.locator('nav').waitFor({ timeout: 60_000 });
await page.evaluate(() => { void (window as any).game.meetTrainer('rival-1'); });
await page.locator('.versus').waitFor();
await page.waitForTimeout(900);
if (shots) await page.screenshot({ path: `${shots}/rival-vs.png` });
await page.locator('.versus').waitFor({ state: 'detached', timeout: 5000 });
await page.waitForTimeout(800);
if (shots) await page.screenshot({ path: `${shots}/rival-combat.png` });
const foe = await page.evaluate(() => (window as any).game.save.flags['rival.starter']) as number;
assert.ok(foe > 0, 'starter du rival non retenu');
console.log('rival OK, starter n°', foe, 'du vivier');
process.exit(0);
