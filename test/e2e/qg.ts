/** Quartier general de la Team Atomic, du chercheur de Valence a la fin de l'histoire. Les combats s'ouvrent vraiment, puis sont gagnes d'office. Meme usage que two-players.ts. */
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { quiz } from './quiz.ts';

const shots = process.argv[2];
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
page.setDefaultTimeout(30_000);
page.on('pageerror', e => { console.log('ERREUR', e.message); process.exitCode = 1; });
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('404')) { console.log('ERREUR', m.text()); process.exitCode = 1; } });
await page.goto(`${process.env.BASE ?? 'http://localhost:5173'}/#salon=qg-${Math.random().toString(36).slice(2)}`);
await page.getByRole('button', { name: 'Nouvelle partie' }).click();
await page.getByLabel('Ton nom').fill('Solo');
await quiz(page);
await page.getByRole('button', { name: /Commencer/ }).click();
await page.locator('nav').waitFor({ timeout: 60_000 });

const shot = (n: string) => page.screenshot({ path: `${shots}/qg-${n}.png` });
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

const maps = (id: string, f: string) => run<number[]>(`const { MAPS } = await import('/src/game/places.ts'); const n = MAPS.${id}.npcs.find(n => n.id === '${f}'); return [n.x, n.y];`);
/** Mene le dialogue jusqu'au combat, le gagne, et rend ce qui est dit ensuite. */
const win = async (shotAs?: string) => {
  for (let i = 0; i < 30 && !await page.locator('.battle').count(); i++) { await page.waitForTimeout(250); if (await page.locator('.dialog').count()) await page.keyboard.press('Enter'); }
  await page.locator('.battle').waitFor();
  if (shotAs) { await page.waitForTimeout(2500); await shot(shotAs); }
  await run("g.battle.outcome = 'win'; g.endBattle();");
  await page.waitForTimeout(400);
  const said = await examine(false);
  await idle();
  return said;
};
/** Marche sous le nez d'un dresseur et le bat. */
const trap = async (id: string, key: string, photo?: string) => { await page.keyboard.down(key); try { await page.waitForFunction(() => (window as any).game.busy, null, { timeout: 15_000 }); } finally { await page.keyboard.up(key); } const said = await win(photo); assert.equal(await run(`return s.flags['battu.${id}'];`), 1); return said; };
const lift = async (name: string) => { const [x, y] = await run<number[]>("const { liftOf } = await import('/src/game/places.ts'); const l = liftOf(s.pos.map); return [l.x, l.y];"); await put(x, y, 'up'); await examine(); await page.getByRole('button', { name, exact: true }).click(); };
const floor = (id: string) => page.waitForFunction(m => { const g = (window as any).game; return g.save.pos.map === m && !g.fading; }, id).then(idle);

// Un sauvage sur le chemin fausserait tout.
await run('g.roam.tick = () => ({ moved: [], touch: null });');

// 1. Sans carte, la porte reste gardee. Le chercheur attend sept badges.
await run("await g.travel({ map: 'souterrain', x: 195, y: 107, dir: 'up' });");
await page.waitForTimeout(800);
await shot('1-porte');
await put(195, 106, 'up');
assert.match(await examine(), /Pas de carte/);
await run("s.flags['fission.fin'] = 1; s.quests.fission = 3; await g.teleport(412, 160, 'atomia');");
const friend = await maps('atomia', 'collegue');
await run(`await g.travel({ map: 'atomia', x: ${friend[0]}, y: ${friend[1] + 1}, dir: 'up' });`);
assert.match(await examine(), /sept Badges/);
await run("s.badges = ['1','2','3','4','5','6','7'];");
assert.match(await examine(), /Irida/);
assert.equal(await run('return s.quests.noyau;'), 0);
const neo = await maps('atomia', 'transfuge');
await run(`await g.travel({ map: 'atomia', x: ${neo[0]}, y: ${neo[1] + 1}, dir: 'up' });`);
await page.waitForTimeout(500);
await shot('2-neo');
assert.match(await examine(), /Je m’appelle Néo/);

// 2. Le garde, puis le hall : la porte blindee s'ouvre apres Cobalt.
await run("await g.travel({ map: 'souterrain', x: 195, y: 106, dir: 'up' });");
await page.keyboard.press('Enter');
await win('3-garde');
await hold('ArrowUp', "p.map === 'qg'");
await put(7, 4, 'down');
await page.waitForTimeout(100);
if (!await run('return g.busy;')) await page.waitForFunction(() => (window as any).game.busy);
await win('4-cobalt');
await put(7, 4, 'up');
await hold('ArrowUp', 'p.y <= 2');
await shot('5-hall');
await lift('Sous-sol 2');
assert.match(await examine(false), /Pola/);
await idle();

// 3. Dortoirs : Neo soigne, la couverture, Pola ouvre l'ascenseur.
await lift('Sous-sol');
await floor('qg/-1');
await run('s.party[0].hp = 1;');
await put(14, 4, 'right');
await shot('6-dortoirs');
assert.match(await examine(), /Pluto/);
assert.ok(await run<number>('return s.party[0].hp;') > 1, 'Néo soigne l’équipe');
await put(14, 3, 'up');
assert.match(await examine(), /prend la couverture/);
assert.match(await examine(), /Le lit est nu/);
await put(14, 10, 'up');
await trap('qg-polona', 'ArrowUp', '7-polona');

// 4. Laboratoire : l'arc, la grille, Pluto.
await lift('Sous-sol 2');
await floor('qg/-2');
await run("s.flags['battu.qg-muon'] = 1;");
await put(8, 1, 'down');
await shot('8-labo');
await put(7, 5, 'right');
await trap('qg-strontian', 'ArrowRight');
assert.equal(await run('return g.world.open(9, 7);'), false);
for (const [x, y, dir] of [[6, 1, 'down'], [12, 1, 'down'], [12, 6, 'up'], [7, 5, 'left']] as const) { await put(x, y, dir); await run("g.notice = '';"); await page.keyboard.press('Enter'); await page.waitForTimeout(400); assert.match(await run<string>('return g.notice;'), x === 7 ? /récepteur s’allume/ : /change de route/); }
await shot('9-arc');
await put(9, 6, 'down');
await trap('qg-plutarque', 'ArrowDown', '10-plutarque');
await put(7, 5, 'left');
await examine();
await put(1, 1, 'up');

// 5. Archives : Beryl, Rico, puis le code ouvre le dernier niveau.
await lift('Sous-sol 4');
assert.match(await examine(false), /code en deux moitiés/);
await idle();
await lift('Sous-sol 3');
await floor('qg/-3');
await put(9, 3, 'down');
await page.waitForTimeout(300);
await shot('11-archives');
await run("s.flags['battu.qg-boson'] = s.flags['battu.qg-lepton'] = 1;");
await put(7, 6, 'right');
await trap('qg-beryl', 'ArrowRight');
await put(13, 6, 'down');
await trap('qg-americo', 'ArrowDown', '12-americo');
await lift('Sous-sol 4');
await floor('qg/-4');

// 6. Reacteur : Thora, Irida, la couverture.
await put(3, 11, 'right');
await trap('qg-thora', 'ArrowRight', '13-thora');
await put(8, 11, 'up');
await page.keyboard.down('ArrowUp');
await page.waitForFunction(() => (window as any).game.busy);
await page.keyboard.up('ArrowUp');
await page.waitForTimeout(1500);
await shot('14-uranie');
assert.match(await win('15-combat'), /ce qu’elle mangeait/);
await page.waitForTimeout(300);
assert.equal(await run('return s.quests.noyau;'), 4);
await put(8, 4, 'up');
await shot('16-coeur');
assert.match(await examine(), /pose la couverture/);
assert.match(await examine(), /Elle dort/);
await put(8, 6, 'down');
const had = await run<number>('return s.party.length;');
assert.match(await examine(), /Garde-la au chaud/);
assert.equal(await run('return s.party.length;'), had + 1);
assert.match(await examine(), /rester ensemble/);

// 7. Epilogue : le chercheur, puis la maison aux volets clos.
await run(`await g.travel({ map: 'atomia', x: ${friend[0]}, y: ${friend[1] + 1}, dir: 'up' });`);
assert.match(await examine(), /Une couverture/);
assert.equal(await bag('masterball'), 1);
await run("await g.travel({ map: 'aurore-enfance', x: 4, y: 4, dir: 'up' });");
await page.waitForTimeout(400);
await shot('17-epilogue');
await put(3, 4, 'up');
assert.match(await examine(), /veilleuse/);
assert.equal(await run("return g.npcs.some(n => n.def.id === 'qg.uranie' && !n.actor.hidden);"), false);
await browser.close();
console.log('OK');
