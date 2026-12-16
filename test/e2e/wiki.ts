/** Guide public, sans pack : toutes les pages s'ouvrent, sans erreur. `node test/e2e/wiki.ts [dossier]` (BASE = adresse du site). */
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const shots = process.argv[2], base = process.env.BASE ?? 'http://localhost:5198';
const b = await chromium.launch({ channel: 'msedge' });
const page = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
page.on('pageerror', e => { console.error('ERREUR', e.message); process.exitCode = 1; });

// Depuis l'ecran titre du jeu.
await page.goto(`${base}/`);
await page.getByText('Guide du jeu').click();
await page.locator('.wiki nav').waitFor();
await page.getByText('Images absentes').waitFor();

const want: Record<string, string> = { progression: 'Réaction en chaîne', arenes: 'Arène de Port Alluvial', ligue: 'Marya', quetes: 'Fragile !', legendaires: 'Lugia', sauvages: 'Prairies', coupes: 'Coupe Électron', mecaniques: 'Veilleuses et carte' };
for (const [id, text] of Object.entries(want)) {
  await page.locator(`.wiki nav a[href="#${id}"]`).click();
  await page.locator('.wiki main').getByText(text).first().waitFor({ timeout: 3000 });
  if (shots) await page.screenshot({ path: `${shots}/wiki-${id}.png`, fullPage: false });
}
await page.locator('.wiki nav a[href="#quetes"]').click();
await page.getByText('Fragile !').click();
await page.locator('details', { hasText: 'Fragile !' }).getByText('Gagné').waitFor();
assert.equal(await page.locator('main img').count(), 0, 'aucune image sans pack');
console.log('Guide : OK');
await b.close();
