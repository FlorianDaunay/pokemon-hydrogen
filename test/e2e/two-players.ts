/**
 * Essai reel a deux joueurs dans Edge : `npm run dev -- --port 5199`, puis `node test/e2e/two-players.ts <dossier de captures>`.
 * Passe par les vrais relais publics : une connexion internet est necessaire.
 */
import assert from 'node:assert/strict';
import { chromium, type Page } from 'playwright-core';

const shots = process.argv[2];
const url = `${process.env.BASE ?? 'http://localhost:5173'}/#salon=essai-${Math.random().toString(36).slice(2)}`;
const step = (t: string) => console.log(`${new Date().toISOString().slice(14, 19)} ${t}`);

async function join(name: string, starter: string, spawn: string): Promise<Page> {
  const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await (await browser.newContext({ viewport: { width: 1100, height: 760 } })).newPage();
  page.on('pageerror', e => console.log(`[${name}] ERREUR`, e.message));
  page.on('console', m => { if (m.type() === 'error') console.log(`[${name}]`, m.text()); });
  await page.goto(url);
  await page.getByRole('button', { name: 'Nouvelle partie' }).click();
  await page.getByLabel('Ton nom').fill(name);
  if (starter === 'Carapuce') await page.getByLabel('Où te sens-tu le mieux ?').selectOption('eau');
  await page.getByText(starter).click();
  await page.getByText(spawn).click();
  if (name === 'Alpha') await page.screenshot({ path: `${shots}/1-creation.png` });
  await page.getByRole('button', { name: /Commencer/ }).click();
  await page.locator('nav').waitFor({ timeout: 60_000 });
  // Un sauvage sur le chemin fausserait les pas comptes plus bas.
  await page.evaluate(() => { (window as any).game.wander = () => false; });
  return page;
}
const state = (p: Page) => p.evaluate(() => {
  const g = (window as any).game;
  return { pos: { ...g.save.pos }, party: g.save.party.map((m: any) => m.species), uid: g.save.party[0].uid, quests: { ...g.save.quests }, bag: { ...g.save.bag }, pending: g.save.trades.pending.length,
    remotes: [...g.remotes.values()].map((r: any) => ({ name: r.profile.name, x: r.actor.x, y: r.actor.y })) };
});
const press = async (p: Page, key: string, ms: number) => { await p.keyboard.down(key); await p.waitForTimeout(ms); await p.keyboard.up(key); await p.waitForTimeout(350); };

const a = await join('Alpha', 'Bulbizarre', 'Bourg Hydrogène');
step('Alpha est en jeu');
await a.waitForTimeout(1500);
await a.screenshot({ path: `${shots}/2-village.png` });
const before = await state(a);
await press(a, 'ArrowRight', 700);
const after = await state(a);
assert.ok(after.pos.x > before.pos.x, 'le joueur avance');

const b = await join('Beta', 'Carapuce', 'Bourg Hydrogène');
step('Beta est en jeu');
await a.waitForFunction(() => (window as any).game.remotes.size === 1, undefined, { timeout: 90_000 });
await b.waitForFunction(() => (window as any).game.remotes.size === 1, undefined, { timeout: 90_000 });
step('les deux joueurs se voient');
await press(b, 'ArrowRight', 500);
await a.waitForTimeout(800);
const [sa, sb] = [await state(a), await state(b)];
assert.deepEqual([sa.remotes[0].x, sa.remotes[0].y], [sb.pos.x, sb.pos.y], 'Alpha voit Beta au bon endroit');
await a.screenshot({ path: `${shots}/3-deux-joueurs.png` });

// Echange
await a.getByRole('button', { name: /Joueurs/ }).click();
await a.getByRole('button', { name: 'Échanger' }).click();
await b.locator('.modal').getByRole('button', { name: 'Échanger' }).click();
await a.locator('.choices button').first().click();
await b.locator('.choices button').first().click();
await a.locator('.side').nth(1).getByText('Carapuce').waitFor();
await b.locator('.side').nth(1).getByText('Bulbizarre').waitFor();
await a.screenshot({ path: `${shots}/4-echange.png` });
await a.getByRole('button', { name: 'Accepter' }).click();
await b.getByRole('button', { name: 'Accepter' }).click();
await a.getByText('a rejoint ton équipe').waitFor();
await b.getByText('a rejoint ton équipe').waitFor();
const [ta, tb] = [await state(a), await state(b)];
assert.deepEqual([ta.party, tb.party], [['squirtle'], ['bulbasaur']]);
assert.deepEqual([ta.uid, tb.uid], [sb.uid, sa.uid], 'ce sont bien les memes Pokemon');
assert.equal(ta.pending + tb.pending, 0);
step('échange réussi');
for (const p of [a, b]) await p.getByRole('button', { name: 'Fermer' }).click();

// Duel au niveau 50 : les deux ecrans doivent arriver au meme resultat, sans toucher aux equipes.
const challenge = async () => {
  if (!(await a.locator('aside').isVisible())) await a.getByRole('button', { name: /Joueurs/ }).click();
  await a.locator('aside').getByRole('button', { name: 'Duel niveau 50' }).click();
  await b.getByRole('button', { name: 'Accepter le duel' }).click();
  await a.locator('.battle').waitFor(); await b.locator('.battle').waitFor();
};
const parties = async () => JSON.stringify([await a.evaluate(() => (window as any).game.save.party), await b.evaluate(() => (window as any).game.save.party)]);
const unharmed = await parties();
await challenge();
let turns = 0;
const results: string[] = [];
for (const p of [a, b]) await p.evaluate(() => { const g = (window as any).game, b = g.battle; (window as any).duel = b; });
for (let i = 0; i < 900 && ((await a.locator('.battle').isVisible()) || (await b.locator('.battle').isVisible())); i++) for (const p of [a, b]) {
  if (await p.locator('.actions.main').isVisible()) await p.getByRole('button', { name: 'Attaque' }).click({ timeout: 1000 }).catch(() => undefined);
  else if (await p.locator('.actions.moves').isVisible()) {
    await p.locator('.actions.moves button.move').first().click({ timeout: 1000 }).catch(() => undefined);
    if (++turns === 4) await p.screenshot({ path: `${shots}/6-duel.png` });
  } else await p.locator('.say').click({ timeout: 300 }).catch(() => undefined);
  await p.waitForTimeout(30);
}
for (const p of [a, b]) results.push(await p.evaluate(() => (window as any).duel.outcome));
assert.deepEqual([...results].sort(), ['loss', 'win'], `résultats ${results}`);
assert.equal(await parties(), unharmed, 'le duel ne change rien aux équipes');
step(`duel terminé : Alpha ${results[0]}, Beta ${results[1]}, ${turns} choix`);

// Alpha entre dans un Centre : Beta ne le voit plus, puis Beta le rejoint, et chacun ressort.
const go = (p: typeof a, map: string, x: number, y: number) => p.evaluate(([map, x, y]) => (window as any).game.travel({ map, x, y, dir: 'down' }), [map, x, y] as const);
const sees = (p: typeof a, yes: boolean) => p.waitForFunction(yes => [...(window as any).game.remotes.values()].every((r: any) => r.actor.hidden !== yes && r.actor.mesh.visible === yes), yes, { timeout: 15_000 });
const outA = (await state(a)).pos, outB = (await state(b)).pos;
await go(a, 'centre@hydrogene', 8, 9);
await sees(b, false);
await sees(a, false);
await go(b, 'centre@hydrogene', 6, 9);
await sees(a, true);
await sees(b, true);
await a.waitForTimeout(400);
await a.screenshot({ path: `${shots}/7-centre.png` });
await go(a, outA.map, outA.x, outA.y);
await sees(b, false);
await go(b, outB.map, outB.x, outB.y);
await sees(a, true);
step('intérieurs : visibles seulement dans le même lieu');

// Deuxieme duel, coupe par le depart de Beta.
await challenge();
await a.locator('.actions.main').waitFor({ timeout: 30_000 });

// Depart brutal de Beta : Alpha continue.
await b.context().browser()!.close();
await a.waitForFunction(() => (window as any).game.remotes.size === 0, undefined, { timeout: 90_000 });
step('Beta coupé, Alpha ne le voit plus');
await a.locator('.battle').waitFor({ state: 'detached', timeout: 30_000 });
assert.equal(JSON.stringify(await a.evaluate(() => (window as any).game.save.party)), JSON.stringify(JSON.parse(unharmed)[0]), 'équipe intacte après la coupure');
step('duel annulé proprement');
const p1 = await state(a);
// Sans carte graphique, la premiere image apres un combat prend plus d'une seconde : on attend que l'affichage ait repris.
await a.evaluate(() => new Promise<void>(r => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
await press(a, 'ArrowLeft', 1500);
assert.ok((await state(a)).pos.x < p1.pos.x, 'Alpha joue toujours');

// Coupure internet d'Alpha, puis rechargement.
await a.context().setOffline(true);
const p2 = await state(a);
await press(a, 'ArrowRight', 1500);
const p3 = await state(a);
assert.ok(p3.pos.x > p2.pos.x, 'le jeu continue hors ligne');
await a.waitForTimeout(500);
await a.context().setOffline(false);
await a.reload();
await a.getByRole('button', { name: /Continuer/ }).click();
await a.locator('nav').waitFor({ timeout: 60_000 });
const p4 = await state(a);
assert.deepEqual([p4.pos, p4.party], [p3.pos, ['squirtle']], 'reprise exacte');
step('reprise exacte après rechargement');
await a.screenshot({ path: `${shots}/5-reprise.png` });
await a.context().browser()!.close();
console.log('OK');
