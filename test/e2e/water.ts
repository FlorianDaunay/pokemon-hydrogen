/** Surf, cascade, plongee et peche dans Edge, vus aussi par un second joueur. Meme usage que two-players.ts. */
import assert from 'node:assert/strict';
import { chromium, type Page } from 'playwright-core';
import { quiz } from './quiz.ts';

const shots = process.argv[2], url = `${process.env.BASE ?? 'http://localhost:5173'}/#salon=eau-${Math.random().toString(36).slice(2)}`;
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] });
const open = async (name: string, look: string): Promise<Page> => {
  const page = await (await browser.newContext({ viewport: { width: 1100, height: 760 } })).newPage();
  page.on('pageerror', e => { console.log('ERREUR', name, e.message); process.exitCode = 1; });
  page.on('console', m => { if (m.type() === 'error' && !/404|WebSocket|relay/i.test(m.text())) { console.log('ERREUR', name, m.text()); process.exitCode = 1; } });
  await page.goto(url);
  await page.getByRole('button', { name: 'Nouvelle partie' }).click();
  await page.getByLabel('Ton nom').fill(name);
  await quiz(page);
  await page.getByLabel(look).check({ force: true });
  await page.evaluate(() => Object.assign((window as any).climate, { hour: 12, season: 'ete', weather: 'clair' }));
  await page.getByRole('button', { name: /Commencer/ }).click();
  await page.locator('nav').waitFor({ timeout: 60_000 });
  await page.evaluate(() => { const g = (window as any).game; g.roam.tick = () => ({ moved: [], touch: null }); });
  return page;
};
const flo = await open('Flo', 'Platine, garçon en été');
const state = (p = flo) => p.evaluate(() => { const g = (window as any).game, { x, y, map } = g.save.pos; return { map, x, y, riding: g.riding, wet: g.world.wet(x, y), notice: g.notice }; });
const go = (map: string, x: number, y: number, dir = 'down', p = flo) => p.evaluate(a => { const g = (window as any).game; g.notice = ''; return g.travel(a); }, { map, x, y, dir });
const face = (dir: string) => flo.evaluate(d => { const g = (window as any).game; g.me.dir = g.save.pos.dir = d; }, dir);
const press = async (key: string, done: () => Promise<boolean>) => { await flo.keyboard.down(key); for (let i = 0; i < 100 && !await done(); i++) await flo.waitForTimeout(50); await flo.keyboard.up(key); await flo.waitForTimeout(400); assert.ok(await done(), `${key} sans effet : ${JSON.stringify(await state())}`); };
await flo.evaluate(() => { const g = (window as any).game; g.save.flags.repousse = 1e6; g.save.party[0].level = 100; });

// 1. Sans rien : un message, et l'eau reste fermee.
const shore = await flo.evaluate(() => { const g = (window as any).game, w = g.world; for (let y = 300; y < 330; y++) for (let x = 240; x < 300; x++) if (w.open(x, y) && w.wet(x, y + 1) && w.wet(x, y + 2) && w.wet(x, y + 3) && w.level(x, y) === w.level(x, y + 1) && w.terrain(x, y) !== 'bridge') return { x, y }; return null; });
assert.ok(shore, 'une plage au sud');
await go('atomia', shore.x, shore.y);
await flo.keyboard.press('KeyE');
assert.match((await state()).notice, /connaît Surf pour la traverser/);

// 2. Canne et surf : le choix, puis la peche jusqu'au combat.
await flo.evaluate(() => { const g = (window as any).game; g.save.bag = { ...g.save.bag, oldrod: 1, cs03: 1 }; });
await flo.keyboard.press('KeyE');
await flo.getByRole('button', { name: 'Pêcher avec la Canne' }).waitFor();
await flo.screenshot({ path: `${shots}/w1-choix.png` });
await flo.getByRole('button', { name: 'Pêcher avec la Canne' }).click();
await flo.waitForTimeout(900);
await flo.screenshot({ path: `${shots}/w2-peche.png` });
await flo.keyboard.press('KeyE');
assert.match((await state()).notice, /Trop tôt|mord pas/);
await flo.evaluate(() => { const r = Math.random; (window as any).random = r; Math.random = () => 0.5; });
await flo.keyboard.press('KeyE');
await flo.getByRole('button', { name: 'Pêcher avec la Canne' }).click();
await flo.locator('.labels .alert').waitFor({ timeout: 10_000 });
await flo.screenshot({ path: `${shots}/w3-touche.png` });
await flo.keyboard.press('KeyE');
await flo.locator('.battle').waitFor({ timeout: 5000 });
await flo.evaluate(() => { Math.random = (window as any).random; });
assert.equal(await flo.evaluate(() => (window as any).game.arena.biome), 'mer');
await flo.waitForTimeout(2500);
await flo.screenshot({ path: `${shots}/w4-combat.png` });
for (let i = 0; i < 300 && await flo.locator('.battle').isVisible(); i++) {
  const run = flo.getByRole('button', { name: 'Fuite' });
  if (await run.isVisible()) await run.click({ timeout: 500 }).catch(() => undefined); else await flo.locator('.say').click({ timeout: 200 }).catch(() => undefined);
  await flo.waitForTimeout(50);
}
console.log('pêche : choix, ferrage, combat');

// 3. Surf, vu par un second joueur, puis rechargement de la page en pleine mer.
const lea = await open('Léa', 'Platine, fille en été');
await go('atomia', shore.x, shore.y, 'down', lea);
await face('down');
await flo.keyboard.press('KeyE');
await flo.getByRole('button', { name: /Surfer/ }).click();
await flo.waitForTimeout(600);
assert.deepEqual([(await state()).riding, (await state()).wet, (await state()).y], [true, true, shore.y + 1]);
await press('ArrowDown', async () => (await state()).y >= shore.y + 3);
await flo.screenshot({ path: `${shots}/w5-surf.png` });
for (let i = 0; i < 80 && !await lea.evaluate(() => [...(window as any).game.remotes.values()].some((r: any) => r.at?.ride)); i++) await lea.waitForTimeout(500);
assert.ok(await lea.evaluate(() => [...(window as any).game.remotes.values()].some((r: any) => r.at?.ride && r.actor.lift > 0 && r.trail.x === r.actor.x)), 'Léa voit la monture');
await lea.screenshot({ path: `${shots}/w6-vu.png` });
await lea.context().close();
const before = await state();
await flo.evaluate(() => (window as any).game.persist());
await flo.reload();
await flo.getByRole('button', { name: /Continuer/ }).click();
await flo.locator('nav').waitFor({ timeout: 60_000 });
assert.deepEqual([(await state()).x, (await state()).y, (await state()).riding], [before.x, before.y, true], 'reprise en pleine mer');
await flo.evaluate(() => { const g = (window as any).game; g.roam.tick = () => ({ moved: [], touch: null }); });
await press('ArrowUp', async () => { const s = await state(); return s.y <= shore.y && !s.riding; });
console.log('surf : embarquer, être vu, recharger, débarquer');

// 4. Cascade : on descend, on ne remonte qu'avec la CS.
const fall = await flo.evaluate(() => { const w = (window as any).game.world; for (let y = 160; y < 180; y++) for (let x = 260; x < 280; x++) if (w.wet(x, y) && w.wet(x, y + 1) && w.level(x, y) > w.level(x, y + 1)) return { x, y }; return null; });
assert.ok(fall);
await go('atomia', fall.x, fall.y);
await press('ArrowDown', async () => (await state()).y === fall.y + 1);
await flo.screenshot({ path: `${shots}/w7-cascade.png` });
await flo.keyboard.down('ArrowUp'); await flo.waitForTimeout(700); await flo.keyboard.up('ArrowUp');
assert.equal((await state()).y, fall.y + 1);
assert.match((await state()).notice, /Cascade/);
await flo.evaluate(() => { (window as any).game.save.bag.cs05 = 1; });
await press('ArrowUp', async () => (await state()).y === fall.y);
console.log('cascade : descendre, être arrêté, remonter');

// 5. Plongee au Lac Central, puis remontee dans les egouts.
const spot = await flo.evaluate(() => (window as any).game.world.map.dives.find((d: any) => d.id === 'lac'));
await go('atomia', spot.x + 2, spot.y + 1);
await flo.evaluate(() => { delete (window as any).game.save.bag.oldrod; });
await flo.waitForTimeout(400);
await flo.screenshot({ path: `${shots}/w8-profond.png` });
await flo.keyboard.press('KeyE');
assert.match((await state()).notice, /Plongée/);
await flo.evaluate(() => { (window as any).game.save.bag.cs06 = 1; });
await flo.keyboard.press('KeyE');
await flo.waitForFunction(() => (window as any).game.save.pos.map === 'fonds' && !(window as any).game.fading, null, { timeout: 20_000 });
await flo.waitForTimeout(600);
await flo.screenshot({ path: `${shots}/w9-fond.png` });
await flo.getByRole('button', { name: 'Carte' }).click();
await flo.waitForTimeout(400);
await flo.screenshot({ path: `${shots}/w10-carte.png` });
await flo.getByRole('button', { name: 'Fermer' }).click();
await go('fonds', 146, 91);
await flo.keyboard.press('KeyE');
await flo.waitForFunction(() => (window as any).game.save.pos.map === 'souterrain' && !(window as any).game.fading, null, { timeout: 20_000 });
assert.equal((await state()).riding, true);
await flo.waitForTimeout(600);
await flo.screenshot({ path: `${shots}/w11-egouts.png` });
console.log('plongée : lac, fonds marins, égouts');

// 6. Herbes : joueur et sauvages.
await go('atomia', 335, 232);
await flo.reload();
await flo.getByRole('button', { name: /Continuer/ }).click();
await flo.locator('nav').waitFor({ timeout: 60_000 });
const grass = await flo.evaluate(() => { const g = (window as any).game, w = g.world; for (let r = 1; r < 20; r++) for (let x = 335 - r; x < 335 + r; x++) for (let y = 232 - r; y < 232 + r; y++) if ([0, 1, 2].every(k => w.terrain(x + k, y) === 'tall')) return { x, y }; return null; });
await go('atomia', grass!.x, grass!.y);
await flo.keyboard.down('ArrowRight'); await flo.waitForTimeout(380);
await flo.screenshot({ path: `${shots}/w12-herbes.png` });
await flo.keyboard.up('ArrowRight');
await browser.close();
console.log('herbes');
