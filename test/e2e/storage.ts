/**
 * Rangement : glisser de la boite vers l'equipe, echanger, double-clic, tri.
 * `npx vite --port 5199`, puis `node test/e2e/storage.ts <dossier de captures>`.
 */
import assert from 'node:assert/strict';
import { chromium, type Page } from 'playwright-core';
import { quiz } from './quiz.ts';
const shots = process.argv[2];
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 1100, height: 760 } })).newPage();
page.on('pageerror', e => console.log('ERREUR', e.message));
await page.goto('http://localhost:5199/#salon=rangement-' + Math.random());
await page.getByRole('button', { name: 'Nouvelle partie' }).click();
await page.getByLabel('Ton nom').fill('Flo');
await quiz(page, 'Salamèche');
await page.getByText('Bourg Hydrogène').click();
await page.getByRole('button', { name: /Commencer/ }).click();
await page.locator('nav').waitFor({ timeout: 60_000 });
// Une boite garnie.
await page.evaluate(`(async () => {
  const g = window.game, { createMon } = await import('/src/game/mons.ts');
  for (const [sp, lv] of [['geodude', 12], ['pikachu', 30], ['onix', 20], ['zubat', 8], ['eevee', 15]]) g.save.box.push(createMon({ species: sp, level: lv }, { id: g.save.playerId, name: 'Flo' }));
  g.progressed();
})()`);
const species = (p: Page) => p.evaluate(() => { const s = (window as any).game.save; return { party: s.party.map((m: any) => m.species), box: s.box.map((m: any) => m.species) }; });
const drag = async (from: string, to: string) => {
  const a = (await page.locator(from).boundingBox())!, b = (await page.locator(to).boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2 + 20, a.y + a.height / 2 + 10, { steps: 3 });
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 });
  await page.mouse.up(); await page.waitForTimeout(250);
};
await page.getByRole('button', { name: /Équipe/ }).first().click();
await page.getByRole('button', { name: /Boîte/ }).click();
await page.screenshot({ path: `${shots}/rangement-1.png` });
// Pikachu de la boite vers une case libre de l'equipe.
await drag('.boxgrid [data-index="1"]', '.teamrow [data-index="1"]');
assert.deepEqual(await species(page), { party: ['charmander', 'pikachu'], box: ['geodude', 'onix', 'zubat', 'eevee'] });
// Onix pose sur Salameche : ils s'echangent.
await drag('.boxgrid [data-index="1"]', '.teamrow [data-index="0"]');
assert.deepEqual(await species(page), { party: ['onix', 'pikachu'], box: ['geodude', 'charmander', 'zubat', 'eevee'] });
// Double-clic : Evoli passe dans l'equipe.
await page.locator('.boxgrid [data-index="3"]').dblclick(); await page.waitForTimeout(200);
assert.deepEqual((await species(page)).party, ['onix', 'pikachu', 'eevee']);
// Mode « Deplacer » au clic : Racaillou sur la case libre.
await page.locator('.boxgrid [data-index="0"]').click();
await page.getByRole('button', { name: 'Déplacer…' }).click();
await page.screenshot({ path: `${shots}/rangement-2.png` });
await page.locator('.teamrow [data-index="3"]').click(); await page.waitForTimeout(200);
assert.deepEqual((await species(page)).party, ['onix', 'pikachu', 'eevee', 'geodude']);
// Tri par niveau.
await page.getByLabel('Trier la boîte').selectOption('level'); await page.waitForTimeout(200);
assert.deepEqual((await species(page)).box, ['zubat', 'charmander']);
await page.screenshot({ path: `${shots}/rangement-3.png` });
console.log('rangement OK');
process.exit(0);
