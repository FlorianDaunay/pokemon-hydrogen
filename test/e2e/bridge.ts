/** Pont suspendu de la Dorsale : dessus, dessous, avec le suiveur, et vu par un second joueur. Meme usage que two-players.ts. */
import assert from 'node:assert/strict';
import { chromium, type Page } from 'playwright-core';
import { quiz } from './quiz.ts';

const shots = process.argv[2], url = `${process.env.BASE ?? 'http://localhost:5173'}/#salon=pont-${Math.random().toString(36).slice(2)}`;
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] });
const open = async (name: string, look: string): Promise<Page> => {
  const page = await (await browser.newContext({ viewport: { width: 1100, height: 760 } })).newPage();
  page.on('pageerror', e => { console.log('ERREUR', name, e.message); process.exitCode = 1; });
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
const flo = await open('Flo', 'Platine, garçon en été'), ana = await open('Ana', 'Platine, fille en été');
const go = (p: Page, x: number, y: number, dir: string) => p.evaluate(a => (window as any).game.travel(a), { map: 'atomia', x, y, dir });
const walk = async (p: Page, key: string, until: (s: { x: number; y: number }) => boolean) => {
  const at = () => p.evaluate(() => { const { x, y } = (window as any).game.me; return { x, y }; });
  await p.keyboard.down(key);
  for (let i = 0; i < 200 && !until(await at()); i++) await p.waitForTimeout(30);
  await p.keyboard.up(key); await p.waitForTimeout(500);
  assert.ok(until(await at()), `${key} : ${JSON.stringify(await at())}`);
};
const height = (p: Page, who = 'me') => p.evaluate(w => { const g = (window as any).game, a = w === 'me' ? g.me : w === 'follower' ? g.follower : [...g.remotes.values()][0].actor; return a.mesh.position.y / 16; }, who);

await go(flo, 305, 139, 'right');
await go(ana, 312, 146, 'up');
await walk(flo, 'ArrowRight', s => s.x >= 312);
assert.ok(await height(flo) > 8, `Flo est sur le pont : ${await height(flo)}`);
assert.ok(await height(flo, 'follower') > 8, 'son suiveur aussi');
await walk(ana, 'ArrowUp', s => s.y <= 138);
assert.ok(await height(ana) < 4, `Ana passe dessous : ${await height(ana)}`);
await ana.waitForTimeout(500);
assert.ok(await height(ana, 'other') > 8, 'Ana voit Flo sur le pont');
assert.ok(await height(flo, 'other') < 4, 'Flo voit Ana dessous');
await flo.screenshot({ path: `${shots}/b1-dessus.png` });
await ana.screenshot({ path: `${shots}/b2-dessous.png` });
const before = await flo.evaluate(() => (window as any).game.me.y);
await flo.keyboard.press('ArrowDown', { delay: 400 }); await flo.keyboard.press('ArrowDown', { delay: 400 });
assert.ok(await flo.evaluate(() => (window as any).game.me.y) <= before + 1, 'on ne tombe pas du pont');
await walk(flo, 'ArrowRight', s => s.x >= 319);
assert.ok(Math.abs(await height(flo) - 9) < 0.3, 'arrivée de l’autre côté');
await browser.close();
console.log('pont : OK');
