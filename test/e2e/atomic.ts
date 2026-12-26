/** Team Atomic au clavier : recrutement, commande du jour, revente. `node test/e2e/atomic.ts <dossier>` (BASE = adresse du jeu). */
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { quiz } from './quiz.ts';

const shots = process.argv[2], b = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--mute-audio'] });
const page = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
page.on('pageerror', e => { console.error('ERREUR', e.message); process.exitCode = 1; });
const shot = (n: string) => shots ? page.screenshot({ path: `${shots}/a-${n}.png` }) : undefined;
const run = <T>(f: (g: any) => T): Promise<T> => page.evaluate(`(${f.toString()})(window.game)`) as Promise<T>;
const go = async (x: number, y: number, dir = 'up') => { await page.evaluate(`window.game.travel({ map: 'atomia', x: ${x}, y: ${y}, dir: '${dir}' })`); await page.waitForTimeout(1600); };
/** Fait defiler les textes jusqu'a une question, puis choisit la reponse qui contient `want`. */
async function answer(want: string, name = ''): Promise<void> {
  for (let i = 0; i < 60 && !(await run(g => !!g.choice)); i++) { await page.locator('.dialog').click({ timeout: 400 }).catch(() => undefined); await page.waitForTimeout(80); }
  if (name) await shot(name);
  const labels = await run(g => g.choice.map((c: { label: string }) => c.label));
  const i = labels.findIndex((l: string) => l.includes(want));
  assert.ok(i >= 0, `« ${want} » absent de ${labels.join(' | ')}`);
  await page.evaluate(`window.game.choose(${i})`);
  await page.waitForTimeout(150);
}
const idle = async () => { for (let i = 0; i < 60 && await run(g => g.engaged); i++) { await page.locator('.dialog').click({ timeout: 400 }).catch(() => undefined); await page.waitForTimeout(80); } };

await page.goto(`${process.env.BASE ?? 'http://localhost:5173'}/#salon=atomic-${Date.now()}`);
await page.getByRole('button', { name: 'Nouvelle partie' }).click();
await page.getByLabel('Ton nom').fill('Espion');
await quiz(page);
await page.getByRole('button', { name: /Commencer/ }).click();
await page.locator('nav').waitFor({ timeout: 60_000 });
await run(g => { g.save.flags['reaction.fin'] = 1; });

// Recrutement : le Masque est en 438,293.
await go(438, 294);
await shot('masque');
await page.keyboard.press('Space');
await answer('Accepter', 'recrutement');
await idle();
assert.equal(await run(g => g.save.flags['atomic.recrue']), 1);

// Une commande du jour : on ajoute a l'equipe le Pokemon demande.
const order = await page.evaluate(`import('/src/game/atomic.ts').then(a => a.ordersOf(a.dayOf())[0].order)`) as { species: string; level: number; gender?: string };
await page.evaluate(`import('/src/game/mons.ts').then(m => { const p = m.createMon({ species: '${order.species}', level: ${order.level + 1} }, { id: 'x', name: 'x' }); p.gender = '${order.gender ?? 'M'}'; window.game.save.party.push(p); })`);
const money = await run(g => g.save.money);
await page.keyboard.press('Space');
await answer('commandes');
await answer('Petite commande', 'commandes');
await answer('N. ', 'livrer');
await answer('Oui');
await idle();
assert.equal(await run(g => g.save.party.length), 1);
assert.ok(await run(g => g.save.money) > money);

// Revente au comptoir : l'equipe et la boite, la fiche et le devis, puis la vente confirmee.
await page.evaluate(`import('/src/game/mons.ts').then(m => { window.game.save.party.push(m.createMon({ species: 'rattata', level: 8 }, { id: 'x', name: 'x' })); window.game.save.box.push(m.createMon({ species: 'raikou', level: 40, shiny: true }, { id: 'x', name: 'x' }), m.createMon({ species: 'zubat', level: 9, shiny: false }, { id: 'x', name: 'x' }), m.createMon({ species: 'geodude', level: 9, shiny: false }, { id: 'x', name: 'x' })); })`);
await page.keyboard.press('Space');
await answer('Revendre');
await page.locator('.window.market').waitFor();
await page.locator('.market .boxgrid .slot').first().click();
await page.locator('.quote').getByText('Légendaire').waitFor();
await page.locator('.quote').getByText('Chromatique').waitFor();
await shot('comptoir');
await page.locator('.market .teamrow .slot').nth(1).click();
await page.getByRole('button', { name: /Vendre pour/ }).click();
await page.getByRole('button', { name: 'Oui, je le vends' }).click();
await page.locator('.market [role=status]').getByText('Marché conclu').waitFor();
// Un lot : deux Pokemon de la boite, le total affiche avant de confirmer.
await page.getByRole('button', { name: 'Choisir plusieurs' }).click();
const slots = page.locator('.market .boxgrid .slot');
await slots.nth(1).click(); await slots.nth(2).click();
const sum = await page.evaluate(`import('/src/game/atomic.ts').then(a => { const s = window.game.save; return s.box.slice(1).reduce((n, m) => n + a.price(m, s), 0); })`) as number;
await page.locator('.market .lot').getByText('Lot : 2 Pokémon').waitFor();
assert.equal((await page.locator('.market .lot .sum').innerText()).replace(/\s/g, ''), `${sum.toLocaleString('fr-FR')}₽`.replace(/\s/g, ''));
await page.getByRole('button', { name: /Vendre le lot/ }).click();
await shot('lot');
await page.getByRole('button', { name: 'Oui, je vends le lot' }).click();
await page.locator('.market [role=status]').getByText('2 Pokémon').waitFor();
await page.getByRole('button', { name: 'Quitter' }).click();
await idle();
await shot('fin');
assert.equal(await run(g => g.save.flags['atomic.points']), 5);
assert.equal(await run(g => g.save.party.length), 1);
assert.equal(await run(g => g.save.box.length), 1);
await b.close();
console.log('OK : recrutement, commande, revente');
