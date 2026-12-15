/** Musique dans Edge : du son sort vraiment, et le morceau suit le lieu, les combats et les victoires. Meme usage que two-players.ts. */
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { quiz } from './quiz.ts';

const shots = process.argv[2];
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] });
const page = await (await browser.newContext({ viewport: { width: 1100, height: 760 } })).newPage();
page.on('pageerror', e => { console.log('ERREUR', e.message); process.exitCode = 1; });
page.on('console', m => { if (['error', 'warning'].includes(m.type()) && /musique|audio|worklet/i.test(m.text())) { console.log('ERREUR', m.text()); process.exitCode = 1; } });
await page.goto(`${process.env.BASE ?? 'http://localhost:5173'}/#salon=son-${Math.random().toString(36).slice(2)}`);
await page.getByRole('button', { name: 'Nouvelle partie' }).waitFor();
await page.screenshot({ path: `${shots}/m1-titre.png` });

const track = () => page.evaluate(() => (window as any).music.current);
/** Volume de sortie maximal sur une demi-seconde. */
const heard = () => page.evaluate(async () => {
  const m = (window as any).music;
  if (!m.out) return -1;
  m.ear ??= (() => { const a = m.out.context.createAnalyser(); a.fftSize = 2048; m.out.connect(a); return a; })();
  const b = new Float32Array(2048);
  let max = 0;
  for (let i = 0; i < 12; i++) { await new Promise(ok => setTimeout(ok, 45)); m.ear.getFloatTimeDomainData(b); for (const v of b) max = Math.max(max, Math.abs(v)); }
  return max;
});
const until = async (id: string | RegExp) => {
  for (let i = 0; i < 60; i++) { const t = await track(); if (typeof id === 'string' ? t === id : id.test(t)) { await page.waitForTimeout(1700); const h = await heard(); console.log(`${t} : ${h.toFixed(3)}`); assert.ok(h > 0.005, `${t} est muet`); return; } await page.waitForTimeout(100); }
  assert.fail(`attendu ${id}, entendu ${await track()}`);
};
assert.equal(await heard(), -1, 'aucun son avant le premier clic');
await page.getByRole('button', { name: 'Nouvelle partie' }).click();
await until('pl.TITLE00');
await page.getByLabel('Ton nom').fill('Solo');
await quiz(page);
await page.getByRole('button', { name: /Commencer/ }).click();
await page.locator('nav').waitFor({ timeout: 60_000 });
await until(/^pl\.TOWN01_[DN]$/);

const go = (map: string, x: number, y: number) => page.evaluate(([map, x, y]) => (window as any).game.travel({ map, x, y, dir: 'down' }), [map, x, y] as const);
await go('centre@hydrogene', 8, 9);
await until('pl.PC_01');
await page.evaluate(() => (window as any).music.jingle('heal'));
await page.waitForTimeout(300);
assert.ok(await heard() > 0.005, 'jingle');
await page.waitForTimeout(3500);
assert.ok(await heard() > 0.005, 'la musique revient après le jingle');
await go('atomia', 335, 232);
await until(/^pl\.ROAD_A_[DN]$/);

// Combat sauvage puis capture : la victoire se lance avant la fin des textes.
await page.evaluate(() => { const g = (window as any).game; g.save.bag.masterball = 1; g.meetWild(); });
await until('pl.BA_POKE');
for (let i = 0; i < 100 && !(await page.locator('.actions.main').isVisible()); i++) { await page.locator('.say').click(); await page.waitForTimeout(60); }
await page.getByRole('button', { name: 'Sac' }).click();
await page.getByRole('button', { name: /^Balls/ }).click();
await page.getByRole('button', { name: /Master Ball/ }).click();
await page.waitForFunction(() => (window as any).music.current === 'pl.WINPOKE', undefined, { timeout: 20_000 });
for (let i = 0; i < 200 && await page.locator('.battle').isVisible(); i++) { await page.locator('.say').click({ timeout: 200 }).catch(() => undefined); await page.waitForTimeout(60); }
await until(/^pl\.ROAD_A_[DN]$/);

// Dresseur : son theme des qu'on lui parle, puis le combat.
await page.evaluate(() => { const g = (window as any).game, t = g.world.map.npcs.find((n: any) => n.id === 'tom'); return g.travel({ map: 'atomia', x: t.x, y: t.y + 1, dir: 'up' }); });
await page.keyboard.press('Enter');
await until('pl.EYE_KID');
await page.keyboard.press('Enter');
await until('pl.BA_TRAIN');
await page.evaluate(() => (window as any).game.battle.cancel('fin'));
for (let i = 0; i < 100 && await page.locator('.battle').isVisible(); i++) { await page.locator('.say').click({ timeout: 200 }).catch(() => undefined); await page.waitForTimeout(60); }
await until(/^pl\.ROAD_A_[DN]$/);

// Volume a zero : silence, et le choix survit au rechargement.
await page.getByRole('button', { name: 'Options' }).click();
await page.locator('aside input[type=range]').fill('0');
await page.screenshot({ path: `${shots}/m2-options.png` });
await page.waitForTimeout(500);
assert.ok(await heard() < 0.001, 'volume coupé');
await page.reload();
assert.equal(await page.evaluate(() => (window as any).music.volume), 0);
await browser.close();
console.log('OK');
