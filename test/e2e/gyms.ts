/** Arenes a mecanismes dans Edge : vannes, parterres, reflets, badge au bout. `node test/e2e/gyms.ts <dossier>` */
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { quiz } from './quiz.ts';

const shots = process.argv[2];
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
page.setDefaultTimeout(30_000);
page.on('pageerror', e => { console.log('ERREUR', e.message); process.exitCode = 1; });
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('404')) { console.log('ERREUR', m.text()); process.exitCode = 1; } });
await page.goto(`${process.env.BASE ?? 'http://localhost:5173'}/#salon=arenes-${Math.random().toString(36).slice(2)}`);
await page.getByRole('button', { name: 'Nouvelle partie' }).click();
await page.getByLabel('Ton nom').fill('Solo');
await quiz(page);
await page.getByRole('button', { name: /Commencer/ }).click();
await page.locator('nav').waitFor({ timeout: 60_000 });

const shot = async (n: string) => { await page.waitForTimeout(700); await page.screenshot({ path: `${shots}/a-${n}.png` }); };
const run = <T>(f: string) => page.evaluate(`(async () => { const g = window.game, s = g.save, p = g.puzzle; ${f} })()`) as Promise<T>;
const put = (x: number, y: number, dir = 'up') => run(`g.settle(${x}, ${y}, '${dir}');`);
const idle = () => page.waitForFunction(() => { const g = (window as any).game; return !g.me.moving && !g.fading; });
const KEY = { u: 'ArrowUp', d: 'ArrowDown', l: 'ArrowLeft', r: 'ArrowRight' };
/** Suite de pas au clavier, un par lettre. */
const walk = async (path: string) => {
  for (const c of path.replaceAll(' ', '')) {
    const { x, y } = await run<{ x: number; y: number }>('return s.pos;'), [dx, dy] = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] }[c]!;
    await page.keyboard.down(KEY[c as keyof typeof KEY]);
    await page.waitForFunction(([a, b]) => { const p = (window as any).game.save.pos; return p.x !== a || p.y !== b; }, [x, y]);
    await page.keyboard.up(KEY[c as keyof typeof KEY]);
    await idle();
    assert.deepEqual(await run('return [s.pos.x, s.pos.y];'), [x + dx, y + dy]);
  }
};
const enter = async (town: string) => {
  await run(`const [m] = [g.world.map.id]; const at = g.outside(); await g.travel({ map: 'atomia', x: at.x, y: at.y, dir: 'up' }); const q = g.world.map.props.find(q => q.model === 'gym' && q.id === '${town}'); await g.teleport(q.x + 3, q.y + 5, 'atomia');`);
  await page.keyboard.down('ArrowUp');
  await page.waitForFunction(t => (window as any).game.save.pos.map === `arene-${t}`, town);
  await page.keyboard.up('ArrowUp');
  await idle();
};
const read = async () => { await page.keyboard.press('Enter'); await page.waitForTimeout(200); };
/** Bat le Champion et verifie le badge. */
const win = async (town: string, x: number, y: number) => {
  await put(x, y);
  await shot(`${town}-champion`);
  await page.keyboard.press('Enter');
  await page.locator('.dialog').waitFor();
  await read();
  await page.locator('.battle').waitFor();
  await page.waitForTimeout(2500);
  await shot(`${town}-combat`);
  await run("g.battle.outcome = 'win'; g.endBattle();");
  for (let i = 0; i < 10; i++) { await page.waitForTimeout(200); if (await page.locator('.dialog').count()) await read(); }
  assert.ok((await run<string[]>('return s.badges;')).includes(town), `badge ${town}`);
};

/** Un appui, puis l'arrivee attendue : glissade, rail ou portail. */
const ride = async (c: keyof typeof KEY, x: number, y: number) => {
  await page.keyboard.down(KEY[c]);
  await page.waitForTimeout(90);
  await page.keyboard.up(KEY[c]);
  await page.waitForFunction(([a, b]) => { const g = (window as any).game, p = g.save.pos; return p.x === a && p.y === b && !g.me.moving && !g.fading; }, [x, y], { timeout: 8000 }).catch(async () => assert.fail(`${c} : attendu ${x},${y}, arrivé en ${await run('return [s.pos.x, s.pos.y];')}`));
};
const calm = (town: string) => run(`for (const f of g.world.map.npcs) if (f.trainer && f.trainer !== '${town}') s.flags['battu.' + f.trainer] = 1;`);

// 1. Marais Salins : la vanne, les deux marees, la vase.
await enter('salins');
await shot('salins-entree');
await put(14, 24, 'down');
await shot('salins-haute');
await page.keyboard.press('Enter');
await page.waitForFunction(() => !(window as any).game.puzzle.high);
await put(10, 24);
await shot('salins-basse');
await walk('uuuu');
await put(19, 20, 'right');
await page.keyboard.press('Enter');
await page.waitForFunction(() => (window as any).game.puzzle.high);
await put(18, 17);
await shot('salins-est');
await walk('uuuu');
await run("for (const f of g.world.map.npcs) if (f.trainer !== 'salins') s.flags['battu.' + f.trainer] = 1;");
await put(4, 24);
const hp = await run<number>('return s.party[0].hp;');
await walk('uu');
assert.ok(await run<number>('return s.party[0].hp;') < hp, 'la vase fait perdre des PV');
await shot('salins-vase');
await win('salins', 10, 4);

// 2. Port Alluvial : le premier parterre ouvre la galerie.
await enter('alluvial');
await run("for (const f of g.world.map.npcs) if (f.trainer !== 'alluvial') s.flags['battu.' + f.trainer] = 1;");
await shot('alluvial-entree');
await put(9, 26);
await walk('uuu rr dd');
await shot('alluvial-parterre');
assert.equal(await run("return p.solved.has('1');"), false);
// Sortir une case trop tot fait tout faner.
await walk('d');
assert.ok(!(await run<string>('return p.snapshot();')).includes('"1"'));
await put(9, 26);
await walk('uuu rr dd l');
assert.equal(await run("return p.solved.has('1');"), true);
await shot('alluvial-fleuri');
await put(4, 21);
await walk('uuuu');
await put(8, 14);
await shot('alluvial-galerie');
await put(15, 16);
await shot('alluvial-grand');
await win('alluvial', 15, 4);

// 3. Gorges Anciennes : lanterne, reflet, grille.
await enter('gorges');
await run("for (const f of g.world.map.npcs) if (f.trainer !== 'gorges') s.flags['battu.' + f.trainer] = 1;");
await shot('gorges-entree');
await put(8, 27);
await walk('u');
assert.deepEqual(await run('return [p.twins[0].x, p.twins[0].y];'), [12, 26], 'le reflet attend qu’on soit dans la salle');
await shot('gorges-reflet');
await walk('l');
assert.deepEqual(await run('return [p.twins[0].x, p.twins[0].y];'), [13, 26], 'il va dans l’autre sens');
await page.waitForTimeout(400);
assert.deepEqual(await run('return [g.twins[0].x, g.twins[0].y];'), [13, 26], 'et on le voit bouger');
// Chemin calcule par le moteur lui-meme, puis joue au clavier.
const solve = () => run<string>(`
  const P = p.constructor, W = g.world.constructor, q = new P(new W(g.world.map, g.world.kinds)), D = { u: 'up', d: 'down', l: 'left', r: 'right' }, start = p.snapshot(), n = p.solved.size;
  const list = [{ x: s.pos.x, y: s.pos.y, st: start, path: '' }], seen = new Set();
  for (const e of list) for (const c in D) { q.load(e.st); const to = q.step(e.x, e.y, D[c]); if (!to) continue; const st = q.snapshot(), k = to.x + ',' + to.y + st; if (q.solved.size > n) return e.path + c; if (!seen.has(k)) { seen.add(k); list.push({ x: to.x, y: to.y, st, path: e.path + c }); } }
  return '';`);
const ground = await solve();
console.log('rez-de-chaussée :', ground);
await walk(ground);
assert.equal(await run("return p.solved.has('rez');"), true);
await shot('gorges-grille');
await put(8, 22);
await walk('uu');
await put(10, 18);
await walk('u');
const floor = await solve();
console.log('étage :', floor);
await walk(floor.slice(0, -4));
await shot('gorges-etage');
await walk(floor.slice(-4));
await put(13, 15);
await walk('rr');
await win('gorges', 11, 4);
assert.equal(await run('return s.badges.length;'), 3);

// 4. Collines Calcaires : on prend son elan, la cloison vole en eclats.
await enter('calcaires');
await calm('calcaires');
await shot('calcaires-entree');
await put(4, 34);
await shot('calcaires-couloir');
await walk('u');
await page.keyboard.down('ArrowUp'); await page.waitForTimeout(400); await page.keyboard.up('ArrowUp');
assert.deepEqual(await run('return [s.pos.x, s.pos.y];'), [4, 33], 'sans élan, la cloison tient');
await put(4, 37);
await walk('uuuu');
await walk('u');
await walk('u');
await shot('calcaires-cloison');
await put(8, 28);
await shot('calcaires-cloisons');
await put(8, 15);
await shot('calcaires-grande');
await win('calcaires', 8, 4);

// 5. Sources d'Alkali : la bobine tourne, le foyer s'allume, la grille s'ouvre.
await enter('alcalins');
await calm('alcalins');
await shot('alcalins-entree');
await put(8, 35, 'left');
await shot('alcalins-bobine');
assert.equal(await run("return p.solved.has('1');"), false);
await page.keyboard.press('Enter');
await page.waitForFunction(() => (window as any).game.puzzle.solved.has('1'));
await shot('alcalins-foyer');
await put(13, 33);
await walk('uu');
await put(8, 28);
await shot('alcalins-cinq');
await put(8, 15);
await shot('alcalins-quatre');
await win('alcalins', 8, 4);

// 6. Monts Metalliques : attire, change de couleur, repousse.
await enter('metallique');
await calm('metallique');
await shot('metallique-entree');
await put(10, 41);
await ride('u', 10, 37);
await ride('u', 10, 36);
await put(8, 35, 'left');
await shot('metallique-portails');
await ride('l', 13, 35);
assert.equal(await run('return p.pole;'), 'bleu');
await put(10, 34);
await shot('metallique-bleu');
await ride('u', 10, 30);
await ride('u', 10, 29);
await shot('metallique-depart');
await put(10, 17);
await shot('metallique-plateformes');
await win('metallique', 10, 4);

// 7. Cimes d'Aurore : le dragon tourne la tete, on glisse, on s'arrete dans son souffle.
await enter('aurore');
await calm('aurore');
await shot('aurore-entree');
await put(9, 46);
await walk('ur');
await shot('aurore-dragon');
await page.keyboard.press('ArrowRight');
await page.keyboard.press('Enter');
await page.waitForFunction(() => (window as any).game.world.decor.get(45 * 19 + 11).tile === 'dragon-up');
await ride('u', 10, 41);
await shot('aurore-glisse');
await ride('r', 11, 41);
await ride('u', 11, 40);
await put(9, 34);
await shot('aurore-premiere');
await put(9, 18);
await shot('aurore-seconde');
await win('aurore', 9, 4);
assert.equal(await run('return s.badges.length;'), 7);
await enter('gorges');
await put(8, 24);
// Recharger au milieu d'une enigme ramene a l'entree de l'arene.
await run('await g.persist();');
await page.reload();
await page.getByRole('button', { name: /Continuer/ }).click();
await page.locator('nav').waitFor({ timeout: 60_000 });
assert.deepEqual(await run('return [s.pos.map, s.pos.x, s.pos.y];'), ['arene-gorges', 11, 32]);
await browser.close();
console.log('OK');
