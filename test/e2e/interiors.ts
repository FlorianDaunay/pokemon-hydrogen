/** Interieurs dans Edge : Centre, Boutique, arene (vent, rochers, dresseur aux aguets, Champion). Meme usage que two-players.ts. */
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { quiz } from './quiz.ts';

const shots = process.argv[2];
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
page.setDefaultTimeout(30_000);
page.on('pageerror', e => { console.log('ERREUR', e.message); process.exitCode = 1; });
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('404')) { console.log('ERREUR', m.text()); process.exitCode = 1; } });
await page.goto(`${process.env.BASE ?? 'http://localhost:5173'}/#salon=interieur-${Math.random().toString(36).slice(2)}`);
await page.getByRole('button', { name: 'Nouvelle partie' }).click();
await page.getByLabel('Ton nom').fill('Solo');
await quiz(page);
await page.getByRole('button', { name: /Commencer/ }).click();
await page.locator('nav').waitFor({ timeout: 60_000 });

const shot = (n: string) => page.screenshot({ path: `${shots}/i-${n}.png` });
const run = <T>(f: string) => page.evaluate(`(async () => { const g = window.game, s = g.save; ${f} })()`) as Promise<T>;
const pos = () => run<{ map: string; x: number; y: number }>('return { ...s.pos };');
const idle = async () => { await page.waitForFunction(() => { const g = (window as any).game; return !g.me.moving && !g.fading; }); };
/** Maintient une touche jusqu'a ce que la condition soit remplie. */
const hold = async (key: string, done: string) => {
  await page.keyboard.down(key);
  try { await page.waitForFunction(`(() => { const g = window.game, p = g.save.pos; return ${done}; })()`, null, { timeout: 20_000 }); } finally { await page.keyboard.up(key); }
  await idle();
};
const put = (x: number, y: number, dir = 'up') => run(`g.settle(${x}, ${y}, '${dir}');`);
const door = (model: string, town: string) => run<[number, number]>(`const p = g.world.map.props.find(q => q.model === '${model}' && q.id === '${town}'); await g.teleport(p.x + (p.model === 'gym' ? 3 : p.model === 'mart' ? 1 : 2), p.y + (p.model === 'gym' ? 5 : p.model === 'mart' ? 3 : 4)); return [g.save.pos.x, g.save.pos.y];`);
const read = async () => { const t = await page.locator('.dialog').innerText(); await page.keyboard.press('Enter'); await page.waitForTimeout(150); return t; };

// 1. Centre Pokemon : on entre, on se fait soigner par-dessus le comptoir, on ressort au meme endroit.
const centre = await door('pokecenter', 'cristallin');
await page.waitForTimeout(500);
await shot('1-facade');
await hold('ArrowUp', "p.map === 'centre@cristallin'");
await page.waitForTimeout(400);
await shot('2-centre');
assert.equal(await run('return s.home.map;'), 'centre@cristallin', 'entrer suffit à fixer le lieu de réveil');
await run('s.party[0].hp = 1;');
await put(8, 6);
await page.keyboard.press('Enter');
await page.locator('.dialog').waitFor();
await shot('3-infirmiere');
for (let i = 0; i < 5 && await page.locator('.dialog').count(); i++) await read();
assert.ok(await run<number>('return s.party[0].hp;') > 1, 'équipe soignée');
assert.equal(await run('return s.home.map;'), 'centre@cristallin');
await page.getByRole('button', { name: 'Carte' }).click();
await page.waitForTimeout(400);
await shot('4-carte');
await page.getByRole('button', { name: 'Fermer' }).click();
await put(8, 12, 'down');
await hold('ArrowDown', "p.map === 'atomia'");
assert.deepEqual([(await pos()).x, (await pos()).y], centre);

// 2. Boutique.
await door('mart', 'cristallin');
await page.waitForTimeout(400);
await shot('5-facade-boutique');
await hold('ArrowUp', "p.map === 'boutique@cristallin'");
await put(2, 7);
await page.waitForTimeout(300);
await shot('6-boutique');
await page.keyboard.press('Enter');
await page.locator('.dialog').waitFor();
await read();
await page.locator('.shop').waitFor();
await page.getByRole('button', { name: 'Quitter' }).click();
await put(3, 11, 'down');
await hold('ArrowDown', "p.map === 'atomia'");

// 3. Arene.
await door('gym', 'cristallin');
await page.waitForTimeout(400);
await shot('7-facade-arene');
await hold('ArrowUp', "p.map === 'arene-cristallin'");
await page.waitForTimeout(400);
await shot('8-hall');
// Le rocher du hall comble le vide de gauche.
await put(10, 35);
await hold('ArrowUp', 'p.y === 34');
await put(11, 33);
await hold('ArrowLeft', 'p.x === 7');
await put(6, 34);
await hold('ArrowUp', 'p.y === 31');
await page.waitForTimeout(500);
await shot('9-vide-comble');
// Theo finit par nous voir.
await put(6, 26);
await page.locator('.alert').waitFor({ state: 'attached' });
await shot('10-repere');
await page.locator('.dialog').waitFor();
await read();
await page.locator('.battle').waitFor();
await page.waitForTimeout(2500);
await shot('11-combat');
await run("g.battle.outcome = 'win'; s.flags['battu.cristallin-theo'] = 1; g.endBattle();");
for (let i = 0; i < 4; i++) { await page.waitForTimeout(300); if (await page.locator('.dialog').count()) await read(); }
await page.waitForFunction(() => !(window as any).game.busy);
// Le vent porte le joueur par-dessus le vide.
await put(5, 24);
await page.keyboard.press('ArrowUp', { delay: 300 });
await page.waitForTimeout(120);
await shot('12-vol');
await page.waitForFunction(() => (window as any).game.save.pos.y === 17);
await page.waitForTimeout(600);
await shot('13-bourrasque');
// Champion : badge au bout du combat.
await put(11, 5);
await page.waitForTimeout(400);
await shot('14-champion');
await hold('ArrowUp', 'p.y === 3');
await page.keyboard.press('Enter');
await page.locator('.dialog').waitFor();
await shot('15-defi');
await read();
await page.locator('.battle').waitFor();
await run("g.battle.outcome = 'win'; g.endBattle();");
for (let i = 0; i < 8; i++) { await page.waitForTimeout(200); if (await page.locator('.dialog').count()) await read(); }
assert.deepEqual(await run('return s.badges;'), ['cristallin']);
// Retour par le courant d'air.
await put(17, 6, 'right');
await hold('ArrowRight', 'p.x === 18');
await page.keyboard.press('ArrowDown', { delay: 300 });
await page.waitForFunction(() => (window as any).game.save.pos.y === 34);
// K.O. total dans l'arene : reveil au Centre.
await run('g.blackout();');
await page.waitForFunction(() => (window as any).game.save.pos.map === 'centre@cristallin');
// Recharger dans un interieur y ramene.
await page.waitForTimeout(600);
await page.reload();
await page.getByRole('button', { name: /Continuer/ }).click();
await page.locator('nav').waitFor({ timeout: 60_000 });
assert.equal((await pos()).map, 'centre@cristallin');
await browser.close();
console.log('OK');
