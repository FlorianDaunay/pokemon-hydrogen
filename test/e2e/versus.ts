/**
 * Ecran « VS » : un combat de championne l'affiche avant les premiers messages, un clic l'abrege.
 * `npx vite --port 5199`, puis `node test/e2e/versus.ts <dossier de captures>`.
 */
import { chromium } from 'playwright-core';
import { quiz } from './quiz.ts';
const shots = process.argv[2];
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 1100, height: 700 } })).newPage();
page.on('pageerror', e => console.log('ERREUR', e.message));
await page.goto('http://localhost:5199/#salon=vs-' + Math.random());
await page.getByRole('button', { name: 'Nouvelle partie' }).click();
await page.getByLabel('Ton nom').fill('Flo');
await quiz(page, 'Salamèche');
await page.getByText('Bourg Hydrogène').click();
await page.getByRole('button', { name: /Commencer/ }).click();
await page.locator('nav').waitFor({ timeout: 60_000 });
await page.evaluate(() => { void (window as any).game.meetTrainer('alcalins'); });
await page.locator('.versus').waitFor();
for (const [ms, n] of [[150, 1], [450, 2], [900, 3]] as const) { await page.waitForTimeout(n === 1 ? ms : ms - [0, 150, 450][n - 1]); await page.screenshot({ path: `${shots}/vs-${n}.png` }); }
await page.locator('.versus').waitFor({ state: 'detached', timeout: 5000 });
await page.waitForTimeout(600);
await page.screenshot({ path: `${shots}/vs-4.png` });
console.log('texte', await page.locator('.say').textContent());
// Un clic abrege l'ecran : nouveau combat, clic aussitot.
await page.evaluate(() => { const g = (window as any).game; g.battle.outcome = 'win'; g.endBattle(); void g.meetTrainer('ligue-maitre'); });
await page.locator('.versus').waitFor();
const t0 = Date.now(); await page.mouse.click(550, 350);
await page.locator('.versus').waitFor({ state: 'detached', timeout: 5000 });
if (Date.now() - t0 > 1000) throw new Error('le clic n’abrège pas l’écran VS');
console.log('abrégé en', Date.now() - t0, 'ms');
process.exit(0);
