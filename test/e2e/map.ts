/** Carte (zooms, niveaux) et reseau souterrain dans Edge. Meme usage que two-players.ts. */
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { quiz } from './quiz.ts';

const shots = process.argv[2];
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
page.setDefaultTimeout(30_000);
page.on('pageerror', e => { console.log('ERREUR', e.message); process.exitCode = 1; });
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('404')) { console.log('ERREUR', m.text()); process.exitCode = 1; } });
await page.goto(`${process.env.BASE ?? 'http://localhost:5173'}/#salon=carte-${Math.random().toString(36).slice(2)}`);
await page.getByRole('button', { name: 'Nouvelle partie' }).click();
await page.getByLabel('Ton nom').fill('Solo');
await quiz(page);
await page.getByRole('button', { name: /Commencer/ }).click();
await page.locator('nav').waitFor({ timeout: 60_000 });
await page.evaluate(() => { (window as any).game.meetWild = () => undefined; });

const shot = (n: string) => page.screenshot({ path: `${shots}/m-${n}.png` });
const open = () => page.getByRole('button', { name: 'Carte' }).click();
const close = () => page.getByRole('button', { name: 'Fermer' }).click();
const pos = () => page.evaluate(() => ({ ...(window as any).game.save.pos }));
/** Le point du joueur est dans la partie visible de la carte. */
const visible = () => page.evaluate(() => { const v = document.querySelector('.mapview')!.getBoundingClientRect(), d = document.querySelector('.place.me')!.getBoundingClientRect(); return d.left >= v.left && d.right <= v.right + 8 && d.top >= v.top - 8 && d.bottom <= v.bottom + 8; });
const enter = async (map: string) => {
  await page.keyboard.down('ArrowUp');
  await page.waitForFunction(m => (window as any).game.save.pos.map === m, map);
  await page.keyboard.up('ArrowUp');
  await page.waitForFunction(() => !(window as any).game.fading);
  await page.waitForTimeout(400);
};

await open();
await page.waitForTimeout(300);
await shot('1-region');
for (const z of [2, 4, 8]) { await page.getByRole('button', { name: 'Zoomer', exact: true }).click(); await page.waitForTimeout(200); assert.ok(await visible(), `joueur visible au zoom ${z}`); await shot(`2-zoom${z}`); }
assert.ok(await page.getByRole('button', { name: 'Zoomer', exact: true }).isDisabled());
await page.mouse.move(600, 400);
await page.mouse.wheel(0, 100);
await page.waitForTimeout(200);
assert.equal(await page.locator('output').innerText(), '×4');
await page.getByRole('button', { name: 'Souterrain' }).click();
await page.mouse.wheel(0, 100); await page.waitForTimeout(150); await page.mouse.wheel(0, 100); await page.waitForTimeout(200);
await shot('3-souterrain');
await close();

// Aller-retour par la grotte de Bourg Hydrogene, puis barrage a moins de 4 badges.
const hole = () => page.evaluate(async () => { const g = (window as any).game, p = g.world.map.props.find((q: any) => q.model === 'grotte' && q.id === 'hydrogene'); await g.teleport(p.x, p.y + 1, g.world.map.id); return [g.save.pos.x, g.save.pos.y]; });
const top = await hole();
await page.waitForTimeout(400);
await shot('4-grotte');
await enter('souterrain');
await shot('5-galerie');
await page.evaluate(() => { const g = (window as any).game, n = g.world.map.npcs[0]; g.settle(n.x, n.y + 1, 'up'); });
await page.keyboard.press('ArrowUp', { delay: 500 });
await page.waitForTimeout(300);
const y = (await pos()).y;
await shot('6-barrage');
assert.equal(y, await page.evaluate(() => (window as any).game.world.map.npcs[0].y + 1), 'barrage à moins de 4 badges');
await page.evaluate(() => { const g = (window as any).game; g.save.badges = ['a', 'b', 'c', 'd']; g.refreshNpcs(); });
await page.keyboard.press('ArrowUp', { delay: 500 });
await page.waitForTimeout(300);
assert.ok((await pos()).y < y, 'passage ouvert avec 4 badges');
await page.evaluate(() => { const g = (window as any).game, s = g.world.map.spawns[0]; return g.teleport(s.x, s.y, 'souterrain'); });
await page.waitForTimeout(700);
await shot('7-sub-atoma');
await open();
assert.equal(await page.getByRole('button', { name: 'Souterrain' }).getAttribute('aria-pressed'), 'true');
await page.waitForTimeout(300);
await shot('8-carte-dessous');
await close();
await hole();
await enter('atomia');
assert.deepEqual([(await pos()).x, (await pos()).y], top, 'ressort devant la grotte');
await page.evaluate(() => { const g = (window as any).game, s = g.world.map.props.find((q: any) => q.model === 'station'); return g.teleport(s.x + 2, s.y + 4).then(() => g.travel({ map: 'souterrain', x: 152, y: 84, dir: 'down' })); });
await page.waitForTimeout(700);
await shot('9-egouts');
await browser.close();
console.log('OK');
