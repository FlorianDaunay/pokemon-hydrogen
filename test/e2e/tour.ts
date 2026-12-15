/** Visite de la region dans Edge : capture la carte et chaque lieu. `node test/e2e/tour.ts <dossier> [lieu...]` */
import { chromium } from 'playwright-core';
import { quiz } from './quiz.ts';

const [, , shots, ...only] = process.argv;
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
page.on('pageerror', e => { console.log('ERREUR', e.message); process.exitCode = 1; });
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('404')) { console.log('ERREUR', m.text()); process.exitCode = 1; } });
await page.goto(`${process.env.BASE ?? 'http://localhost:5173'}/#salon=visite-${Math.random().toString(36).slice(2)}`);
await page.getByRole('button', { name: 'Nouvelle partie' }).click();
await page.getByLabel('Ton nom').fill('Visite');
await quiz(page);
const t0 = Date.now();
await page.getByRole('button', { name: /Commencer/ }).click();
await page.locator('nav').waitFor({ timeout: 60_000 });
console.log(`entrée en jeu : ${Date.now() - t0} ms`);
await page.getByRole('button', { name: 'Carte' }).click();
await page.waitForTimeout(500);
await page.screenshot({ path: `${shots}/carte.png` });
await page.getByRole('button', { name: 'Fermer' }).click();
const places = await page.evaluate(() => (window as any).game.world.map.places as { name: string; x: number; y: number }[]);
for (const p of places.filter(q => !only.length || only.some(o => q.name.includes(o)))) {
  await page.evaluate(async ({ x, y }) => { const g = (window as any).game; await g.teleport(x, y); }, p);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${shots}/lieu-${p.name.normalize('NFD').replace(/[^A-Za-z]+/g, '')}.png` });
}
await browser.close();
console.log('OK');
