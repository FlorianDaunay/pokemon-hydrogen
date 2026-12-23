/**
 * Salons : `?salon=` lu comme `#salon=`, lien colle dans un onglet deja en jeu, et une copie de la meme sauvegarde dans un autre navigateur, vue comme un autre joueur.
 * `npx vite --port 5199`, puis `node test/e2e/salon.ts <dossier de captures>`. Passe par les vrais relais publics.
 */
import { chromium, type Page } from 'playwright-core';
import { quiz } from './quiz.ts';
const shots = process.argv[2], tag = Math.random().toString(36).slice(2);
// Un seul navigateur, un contexte par joueur : deux Edge lances cote a cote se bloquent sur certains PC.
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
async function join(name: string, starter: string, salon: string): Promise<Page> {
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
// Gamma ouvre une copie de la partie d'Alpha dans un troisieme contexte.
const copy = await a.evaluate(() => JSON.stringify((window as any).game.save));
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
// Alpha cree un salon a code, Beta le tape : sans lien.
await a.getByRole('button', { name: 'Nouveau salon' }).click();
const code = await a.locator('.salon .code').innerText();
await b.getByRole('button', { name: /Joueurs/ }).click();
await b.getByLabel("Code d'un salon").fill(code.toLowerCase());
await b.getByRole('button', { name: 'Rejoindre' }).click();
await a.waitForFunction(() => (window as any).game.remotes.size === 1, undefined, { timeout: 60_000 });
await b.waitForFunction(() => (window as any).game.remotes.size === 1, undefined, { timeout: 60_000 });
await b.screenshot({ path: `${shots}/code.png` });
console.log('code', code, await seen(a), await seen(b), b.url());
// Beta recharge : le salon est garde, le vieux lien ne le remplace pas.
await b.reload();
await b.getByRole('button', { name: /^Continuer/ }).click();
await b.locator('nav').waitFor({ timeout: 60_000 });
await b.waitForFunction(() => (window as any).game.remotes.size === 1, undefined, { timeout: 60_000 });
console.log('rechargement', await seen(b));
process.exit(0);
