/** Revanche d'un champion dans Edge : indice, rencontre sur la carte, combat, puis repos. `node test/e2e/rematch.ts <dossier>` */
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { quiz } from './quiz.ts';

const shots = process.argv[2], b = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--mute-audio'] });
const page = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
page.on('pageerror', e => { throw e; });
// deno-lint-ignore no-explicit-any
const run = <T>(f: (g: any) => T): Promise<T> => page.evaluate(`(${f})(window.game)`) as Promise<T>;
await page.goto(`${process.env.BASE ?? 'http://localhost:5173'}/#salon=revanche-${Date.now()}`);
await page.getByRole('button', { name: 'Nouvelle partie' }).click();
await page.getByLabel('Ton nom').fill('Solo');
await quiz(page);
await page.getByRole('button', { name: /Commencer/ }).click();
await page.locator('nav').waitFor({ timeout: 60_000 });
await page.evaluate(`(async () => {
  const g = window.game, { createMon } = await import('/src/game/mons.ts');
  g.wander = () => false; g.watched = () => false;
  Object.assign(window.climate, { hour: 12, season: 'printemps', weather: 'clair' });
  g.save.party = [createMon({ species: 'kyogre', level: 100, moves: ['surf', 'icebeam'] }, { id: 'x', name: 'x' })];
  g.save.badges = ['cristallin']; g.save.flags['battu.cristallin'] = 1;
})()`);
// Une visite par lieu, pour voir que rien ne le cache.
const places: { map: string; x: number; y: number; home?: boolean; hint: string }[] = [];
for (let turn = 0; turn < 60 && places.length < 7; turn++) {
  const p = await page.evaluate(`(async () => { const c = await import('/src/game/champions.ts'); window.champions.turn = ${turn}; return c.hauntOf(c.CHAMPIONS[0], ${turn}, 8); })()`) as typeof places[number];
  if (places.some(q => q.hint === p.hint)) continue;
  places.push(p);
  await page.evaluate(`window.game.save.badges.length = 1; for (let i = 1; i < 8; i++) window.game.save.badges.push('x' + i);`);
  await page.evaluate(`window.game.travel({ map: 'centre@hydrogene', x: 8, y: 11, dir: 'up' })`);
  await page.waitForTimeout(500);
  await page.evaluate(`window.game.travel({ map: '${p.map}', x: ${p.home ? 11 : p.x}, y: ${p.home ? 4 : p.y + 1}, dir: 'up' })`);
  await page.waitForTimeout(1500);
  if (!p.home) assert.equal(await run(g => g.npcs.filter((n: { def: { id: string } }) => n.def.id === 'revanche.cristallin').length), 1, p.hint);
  if (shots) await page.screenshot({ path: `${shots}/r-${places.length}.png` });
}
assert.equal(places.length, 7);
// Le dernier lieu hors de l'arene : indice, combat, repos.
await page.evaluate(`(async () => { const c = await import('/src/game/champions.ts'); let t = 100; while (c.hauntOf(c.CHAMPIONS[0], t, 8).x !== 474) t++; window.champions.turn = t; })()`);
await page.evaluate(`window.game.travel({ map: 'centre@hydrogene', x: 8, y: 11, dir: 'up' })`);
await page.waitForTimeout(500);
await page.evaluate(`window.game.travel({ map: 'atomia', x: 474, y: 279, dir: 'up' })`);
await page.waitForTimeout(1500);
await page.getByRole('button', { name: 'Quêtes' }).click();
await page.getByText('au bout du cap').waitFor();
if (shots) await page.screenshot({ path: `${shots}/r-quetes.png` });
await page.getByRole('button', { name: 'Quêtes' }).click();
await page.keyboard.press('Space');
for (let i = 0; i < 400; i++) {
  if (await page.locator('.actions.main').isVisible()) { if (shots && i < 400) await page.screenshot({ path: `${shots}/r-combat.png` }); await page.getByRole('button', { name: 'Attaque' }).click(); }
  else if (await page.locator('.actions.moves').isVisible()) await page.locator('.actions.moves button.move').nth(i % 2).click({ timeout: 800 }).catch(() => undefined);
  else if (await page.locator('.battle').isVisible()) await page.locator('.say').click({ timeout: 500 }).catch(() => undefined);
  else if (await page.locator('.dialog').isVisible()) await page.locator('.dialog').click({ timeout: 500 }).catch(() => undefined);
  else if (await run(g => g.save.flags['revanche.cristallin.gains'] > 0 && !g.engaged)) break;
  await page.waitForTimeout(60);
}
assert.equal(await run(g => g.save.flags['revanche.cristallin.gains']), 1, 'revanche gagnée');
assert.equal(await run(g => g.save.bag.aerodactylite), 1, 'récompense');
await page.keyboard.press('Space');
await page.locator('.dialog').getByText('je serai ailleurs').waitFor();
await page.locator('.dialog').click();
assert.equal(await run(g => !!g.battle), false, 'un seul combat par période');
await b.close();
console.log('OK');
