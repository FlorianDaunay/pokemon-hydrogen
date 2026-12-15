/** Maisons et immeubles au clavier : porte, escalier, objet au sol, fouille, combat refuse puis accepte, ascenseur, etage ferme, reprise. Meme usage que two-players.ts. */
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { quiz } from './quiz.ts';

const shots = process.argv[2];
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
page.setDefaultTimeout(30_000);
page.on('pageerror', e => { console.log('ERREUR', e.message); process.exitCode = 1; });
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('404')) { console.log('ERREUR', m.text()); process.exitCode = 1; } });
await page.goto(`${process.env.BASE ?? 'http://localhost:5173'}/#salon=maisons-${Math.random().toString(36).slice(2)}`);
await page.getByRole('button', { name: 'Nouvelle partie' }).click();
await page.getByLabel('Ton nom').fill('Solo');
await quiz(page);
await page.getByRole('button', { name: /Commencer/ }).click();
await page.locator('nav').waitFor({ timeout: 60_000 });

const shot = (n: string) => page.screenshot({ path: `${shots}/m-${n}.png` });
const run = <T>(f: string) => page.evaluate(`(async () => { const g = window.game, s = g.save; ${f} })()`) as Promise<T>;
const idle = () => page.waitForFunction(() => { const g = (window as any).game; return !g.me.moving && !g.fading && !g.busy; });
const hold = async (key: string, done: string) => {
  await page.keyboard.down(key);
  try { await page.waitForFunction(`(() => { const g = window.game, p = g.save.pos; return ${done}; })()`, null, { timeout: 20_000 }); } finally { await page.keyboard.up(key); }
  await page.waitForFunction(() => { const g = (window as any).game; return !g.me.moving && !g.fading; });
  await page.waitForTimeout(200);
};
const put = async (x: number, y: number, dir: string) => { await run(`g.settle(${x}, ${y}, '${dir}');`); await page.waitForTimeout(150); };
/** Examine la case devant soi et rend ce qui est dit, jusqu'a une question ou la fin. */
const examine = async (press = true) => {
  const said: string[] = [];
  if (press) await page.keyboard.press('Enter');
  for (let i = 0; i < 20; i++) {
    await page.waitForTimeout(150);
    if (await page.locator('.choice').count()) break;
    if (!await page.locator('.dialog').count()) break;
    said.push(await page.locator('.dialog').innerText());
    await page.keyboard.press('Enter');
  }
  return said.join(' | ');
};
const bag = (id: string) => run<number>(`return s.bag['${id}'] ?? 0;`);

// 1. Maison du bourg : porte, habitante, escalier.
await run('await g.teleport(330, 251);');
await hold('ArrowUp', "p.map === 'hydrogene-famille'");
await shot('1-maison');
await put(3, 6, 'up');
assert.match(await examine(), /soupe/);
await put(8, 2, 'right');
await hold('ArrowRight', "p.map === 'hydrogene-famille/1'");
assert.deepEqual(await run('return [s.pos.x, s.pos.y];'), [2, 2]);
await shot('2-etage');
// Objet au sol : donne une fois, puis disparait.
const balls = await bag('pokeball');
await put(8, 4, 'right');
assert.match(await examine(), /Poké Ball × 3/);
assert.equal(await bag('pokeball'), balls + 3);
assert.equal(await examine(), '');
// Objet cache dans un meuble, puis texte ordinaire.
await put(6, 2, 'up');
assert.match(await examine(), /obtient : Baie Oran × 2/);
assert.match(await examine(), /miettes/);
// Combat refuse, puis accepte au clavier.
await put(4, 4, 'left');
assert.match(await examine(), /en secret/);
await shot('3-defi');
await page.keyboard.press('ArrowDown');
await page.keyboard.press('Enter');
assert.match(await examine(false), /Mais ne dis à personne/);
await idle();
assert.equal(await run('return !!g.battle;'), false);
await examine();
await page.keyboard.press('Enter');
await examine(false);
await page.locator('.battle').waitFor();
await run("g.battle.outcome = 'win'; g.endBattle();");
assert.match(await examine(false), /pleurer/);
await idle();
assert.match(await examine(), /numéro trois/);
// Recharger a l'etage y ramene ; on redescend et on sort devant la porte.
await page.waitForTimeout(600);
await page.reload();
await page.getByRole('button', { name: /Continuer/ }).click();
await page.locator('nav').waitFor({ timeout: 60_000 });
assert.equal(await run('return s.pos.map;'), 'hydrogene-famille/1');
await put(2, 2, 'left');
await hold('ArrowLeft', "p.map === 'hydrogene-famille'");
await put(4, 7, 'down');
await hold('ArrowDown', "p.map === 'atomia'");
assert.deepEqual(await run('return [s.pos.x, s.pos.y];'), [330, 251]);

// 2. Tour Atomique : ascenseur, etage ferme.
await run('await g.teleport(322, 161);');
await hold('ArrowUp', "p.map === 'metropole-atomique'");
await put(7, 1, 'up');
await examine();
await page.locator('.choice').waitFor();
await shot('4-ascenseur');
await page.getByRole('button', { name: '30e étage' }).click();
assert.match(await examine(false), /badge de direction/);
await idle();
await examine();
await page.getByRole('button', { name: '18e étage' }).click();
await page.waitForFunction(() => (window as any).game.save.pos.map === 'metropole-atomique/18');
await idle();
await shot('5-laboratoire');
await run("s.flags['fission.fin'] = 1;");
await put(6, 1, 'up');
await examine();
await page.getByRole('button', { name: '30e étage' }).click();
await page.waitForFunction(() => (window as any).game.save.pos.map === 'metropole-atomique/30');
await idle();
await shot('6-direction');

// 3. Quete de la peluche : trouvee avant meme de connaitre l'enfant, puis rendue.
await run("await g.travel({ map: 'metropole-hotel/2', x: 2, y: 3, dir: 'down' });");
assert.match(await examine(), /Timéo/);
await run("await g.travel({ map: 'metropole-vert/1', x: 9, y: 4, dir: 'right' });");
assert.match(await examine(), /PIKACHU/);
assert.equal(await bag('lightball'), 1);
await idle();
await page.waitForTimeout(300);
assert.equal(await run('return s.quests.peluche;'), 2);
// Une defaite dans un immeuble ramene au dernier Centre visite.
await run('g.blackout();');
await page.waitForFunction(() => (window as any).game.save.pos.map.startsWith('centre@'));
await browser.close();
console.log('OK');
