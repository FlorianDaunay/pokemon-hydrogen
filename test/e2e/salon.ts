/**
 * Salons : `?salon=` lu comme `#salon=`, lien colle dans un onglet deja en jeu, et une copie de la meme sauvegarde dans un autre navigateur, vue comme un autre joueur.
 * `npx vite --port 5199`, puis `node test/e2e/salon.ts <dossier de captures>`. Passe par les vrais relais publics.
 */
import { chromium, type Page } from 'playwright-core';
import { quiz } from './quiz.ts';
const shots = process.argv[2], tag = Math.random().toString(36).slice(2);
async function join(name: string, starter: string, salon: string): Promise<Page> {
  const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await (await browser.newContext({ viewport: { width: 1100, height: 760 } })).newPage();
  page.on('pageerror', e => console.log(`[${name}] ERREUR`, e.message));
  await page.goto(`http://localhost:5199/${salon}`);
  await page.getByRole('button', { name: 'Nouvelle partie' }).click();
  await page.getByLabel('Ton nom').fill(name);
  await quiz(page, starter);
  await page.getByText('Bourg Hydrogène').click();
  await page.getByRole('button', { name: /Commencer/ }).click();
  await page.locator('nav').waitFor({ timeout: 60_000 });
  return page;
}
const seen = (p: Page) => p.evaluate(() => { const g = (window as any).game; return { room: g.room, peers: g.peers, remotes: g.remotes.size }; });
const a = await join('Alpha', 'Bulbizarre', `#salon=a-${tag}`);
const b = await join('Beta', 'Carapuce', `?salon=b-${tag}`);
console.log('avant', await seen(a), await seen(b));
// Beta colle le lien d'Alpha dans son onglet deja ouvert.
await b.evaluate(t => { location.hash = `salon=a-${t}`; }, tag);
await a.waitForFunction(() => (window as any).game.remotes.size === 1, undefined, { timeout: 60_000 });
await b.waitForFunction(() => (window as any).game.remotes.size === 1, undefined, { timeout: 60_000 });
console.log('apres le lien', await seen(a), await seen(b));
// Gamma ouvre une copie de la partie d'Alpha dans un troisieme navigateur.
const copy = await a.evaluate(() => JSON.stringify((window as any).game.save));
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const c = await (await browser.newContext({ viewport: { width: 1100, height: 760 } })).newPage();
await c.goto(`http://localhost:5199/#salon=a-${tag}`);
await c.locator('input[type=file][accept*=json]').setInputFiles({ name: 'copie.json', mimeType: 'application/json', buffer: Buffer.from(copy) });
await c.locator('nav').waitFor({ timeout: 60_000 });
await a.waitForFunction(() => (window as any).game.remotes.size === 2, undefined, { timeout: 60_000 });
await c.waitForFunction(() => (window as any).game.remotes.size === 2, undefined, { timeout: 60_000 });
await a.getByRole('button', { name: /Joueurs/ }).click();
await a.waitForTimeout(500);
await a.screenshot({ path: `${shots}/copie.png` });
console.log('copie', await seen(a), await seen(c));
process.exit(0);
