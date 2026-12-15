/** Parcours solo dans Edge : quete dans le desordre, captures des lieux. Meme usage que two-players.ts. */
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { quiz } from './quiz.ts';

const shots = process.argv[2];
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 1100, height: 760 } })).newPage();
page.on('pageerror', e => { console.log('ERREUR', e.message); process.exitCode = 1; });
await page.goto(`${process.env.BASE ?? 'http://localhost:5173'}/#salon=solo-${Math.random().toString(36).slice(2)}`);
await page.getByRole('button', { name: 'Nouvelle partie' }).click();
await page.getByLabel('Ton nom').fill('Solo');
await quiz(page);
await page.waitForTimeout(400);
await page.screenshot({ path: `${shots}/s1-creation.png` });
await page.getByText('Bourg Hydrogène').click();
await page.getByRole('button', { name: /Commencer/ }).click();
await page.locator('nav').waitFor({ timeout: 60_000 });

/** Va se placer sous un PNJ (deplacement direct) puis lui parle jusqu'au bout. */
const talk = async (id: string) => {
  await page.evaluate(async id => { const g = (window as any).game, n = g.world.map.npcs.find((n: any) => n.id === id); await g.travel({ map: 'atomia', x: n.x, y: n.y + 1, dir: 'up' }); }, id);
  await page.keyboard.press('Enter');
  await page.locator('.dialog').waitFor();
  const text = await page.locator('.dialog').innerText();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${shots}/s-${id}.png` });
  await page.keyboard.press('Enter');
  await page.locator('.dialog').waitFor({ state: 'detached' });
  return text;
};
const quest = () => page.evaluate(() => (window as any).game.save.quests['reperage']);
// Les deux visites sont faites AVANT de recevoir la quete.
await talk('randonneur');
await talk('garcon');
assert.equal(await quest(), undefined);
assert.match(await talk('fille'), /Salut Solo/);
assert.equal(await quest(), 1, 'les etapes deja faites comptent');
assert.match(await talk('fille'), /Potion/);
assert.equal(await quest(), 2);
assert.equal(await page.evaluate(() => (window as any).game.save.bag.potion), 4);
await page.keyboard.press('Escape');
await page.waitForTimeout(300);
await page.screenshot({ path: `${shots}/s2-equipe.png` });
const before = await page.evaluate(() => (window as any).game.save.pos.y);
await page.keyboard.press('ArrowDown', { delay: 300 });
assert.ok(await page.evaluate(() => (window as any).game.save.pos.y) > before, 'on marche');
await page.waitForTimeout(400);
await page.screenshot({ path: `${shots}/s3-marche.png` });
// Rebord du plateau : on saute vers le bas au clavier, on ne remonte pas.
const at = () => page.evaluate(() => { const { me, world } = (window as any).game; return [me.x, me.y, world.level(me.x, me.y)]; });
const ledge = await page.evaluate(() => {
  const g = (window as any).game, w = g.world;
  for (let y = 180; y < w.map.height - 1; y++) for (let x = 250; x < 400; x++) if (w.open(x, y) && w.move(x, y, 'down') === 'jump' && w.move(x, y + 1, 'down') === 'walk') { return [x, y, w.level(x, y)]; }
  return null;
});
assert.ok(ledge, 'la region a un rebord a sauter');
await page.evaluate(([x, y]) => (window as any).game.travel({ map: 'atomia', x, y, dir: 'down' }), ledge);
await page.waitForTimeout(300);
await page.keyboard.down('ArrowDown');
await page.waitForTimeout(150);
await page.screenshot({ path: `${shots}/s4-saut.png` });
await page.keyboard.up('ArrowDown');
await page.waitForTimeout(700);
const landed = await at();
assert.ok(landed[1] > ledge[1] && landed[2] === ledge[2] - 1, `saut ${ledge} -> ${landed}`);
await page.evaluate(([x, y]) => { (window as any).game.me.place(x, y + 1, 'up'); }, ledge);
await page.keyboard.press('ArrowUp', { delay: 400 });
await page.waitForTimeout(400);
assert.equal((await at())[1], ledge[1] + 1, 'on ne remonte pas un rebord');

// Le meme PNJ garde exactement la meme taille en haut et en bas de l'ecran.
await page.evaluate(() => { const g = (window as any).game, n = g.world.map.npcs.find((n: any) => n.id === 'fille'); return g.travel({ map: 'atomia', x: n.x, y: n.y + 5, dir: 'up' }); });
await page.waitForTimeout(400);
await page.screenshot({ path: `${shots}/s5-pnj-haut.png` });
await page.evaluate(() => { const g = (window as any).game, n = g.world.map.npcs.find((n: any) => n.id === 'fille'); g.me.place(n.x, n.y - 4, 'down'); });
await page.waitForTimeout(400);
await page.screenshot({ path: `${shots}/s6-pnj-bas.png` });
await browser.close();
console.log('OK');
