/** Refuges dans Edge : la cascade de la mangrove au clavier, puis un combat sauvage en plein jour dans chaque nouveau lieu. `node test/e2e/refuges.ts <dossier>` (BASE = adresse du jeu). */
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { quiz } from './quiz.ts';

const shots = process.argv[2], browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] });
const page = await (await browser.newContext({ viewport: { width: 1100, height: 760 } })).newPage();
page.on('pageerror', e => { console.log('ERREUR', e.message); process.exitCode = 1; });
page.on('console', m => { if (m.type() === 'error' && !/404|WebSocket|relay/i.test(m.text())) { console.log('ERREUR', m.text()); process.exitCode = 1; } });
await page.goto(`${process.env.BASE ?? 'http://localhost:5173'}/#salon=refuges-${Math.random().toString(36).slice(2)}`);
await page.getByRole('button', { name: 'Nouvelle partie' }).click();
await page.getByLabel('Ton nom').fill('Refuge');
await quiz(page);
await page.evaluate(() => Object.assign((window as any).climate, { hour: 12, season: 'ete', weather: 'clair' }));
await page.getByRole('button', { name: /Commencer/ }).click();
await page.locator('nav').waitFor({ timeout: 60_000 });
const state = () => page.evaluate(() => { const g = (window as any).game, { x, y } = g.save.pos; return { x, y, level: g.world.level(x, y), wet: g.world.wet(x, y), riding: g.riding, notice: g.notice }; });
const press = async (key: string, done: () => Promise<boolean>) => { await page.keyboard.down(key); for (let i = 0; i < 200 && !await done(); i++) await page.waitForTimeout(50); await page.keyboard.up(key); await page.waitForTimeout(300); assert.ok(await done(), `${key} sans effet : ${JSON.stringify(await state())}`); };

// 1. La mangrove : sans Cascade on reste en bas, avec on monte, et on debarque.
await page.evaluate(() => { const g = (window as any).game; g.save.flags.repousse = 1e6; g.save.party[0].level = 100; g.roam.tick = () => ({ moved: [], touch: null }); g.save.bag = { ...g.save.bag, cs03: 1 }; return g.travel({ map: 'atomia', x: 28, y: 245, dir: 'up' }); });
await page.keyboard.down('ArrowUp'); await page.waitForTimeout(1800); await page.keyboard.up('ArrowUp');
assert.deepEqual([(await state()).y, (await state()).level], [243, 1], 'arrêté au pied de la chute');
await page.screenshot({ path: `${shots}/r0-chute.png` });
await page.evaluate(() => { (window as any).game.save.bag.cs05 = 1; });
await press('ArrowUp', async () => (await state()).y <= 234);
await press('ArrowRight', async () => { const s = await state(); return !s.wet && !s.riding; });
assert.equal((await state()).level, 3);
await page.evaluate(() => { delete (window as any).game.roam.tick; });
console.log('mangrove : chute fermée, remontée, débarquement');

// 2. Chaque lieu en plein jour, puis un combat contre un sauvage du coin.
for (const [name, season, weather] of [['Bambouseraie des Brumes', 'printemps', 'clair'], ['Savane Dorée', 'ete', 'clair'], ['Île des Lianes', 'printemps', 'clair'], ['Mangrove du Couchant', 'ete', 'clair'], ['Forge du Volcan', 'ete', 'clair']]) {
  await page.evaluate(async ([name, season, weather]) => {
    Object.assign((window as any).climate, { hour: 12, season, weather });
    const g = (window as any).game, p = g.world.map.places.find((q: any) => q.name === name);
    g.save.flags.repousse = 0; await g.travel({ map: 'atomia', x: p.x, y: p.y, dir: 'down' });
  }, [name, season, weather]);
  const id = name.normalize('NFD').replace(/[^A-Za-z]+/g, '');
  await page.waitForFunction(() => (window as any).game.roam.list.length > 2, undefined, { timeout: 20_000 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${shots}/r1-${id}.png` });
  const species = await page.evaluate(() => {
    const g = (window as any).game, w = g.world;
    for (const r of g.roam.list) for (const [dir, dx, dy] of [['left', 1, 0], ['right', -1, 0], ['up', 0, 1], ['down', 0, -1]] as const) {
      const x = r.x + dx, y = r.y + dy;
      if (!w.open(x, y) || g.roam.at(x, y) || w.move(x, y, dir) !== 'walk') continue;
      g.me.place(x, y, dir); g.save.pos.x = x; g.save.pos.y = y; g.save.pos.dir = dir;
      return { species: r.mon?.species ?? r.species, key: `Arrow${dir[0].toUpperCase()}${dir.slice(1)}` };
    }
    return null;
  });
  assert.ok(species, `${name} : un sauvage à portée`);
  await page.keyboard.press(species.key, { delay: 300 });
  await page.locator('.battle').waitFor({ timeout: 8000 });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${shots}/r2-${id}.png` });
  console.log(`${name} : combat contre ${species.species}, décor ${await page.evaluate(() => (window as any).game.arena.biome)}`);
  for (let i = 0; i < 300 && await page.locator('.battle').isVisible(); i++) {
    const run = page.getByRole('button', { name: 'Fuite' });
    if (await run.isVisible()) await run.click({ timeout: 5000 }).catch(() => undefined); else await page.locator('.say').click({ timeout: 200 }).catch(() => undefined);
    await page.waitForTimeout(60);
  }
}
await browser.close();
console.log('Refuges : OK');
