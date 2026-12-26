/** Legendaires, Ligue, coupes, Grand magasin et Metropole TV dans Edge. `node test/e2e/legends.ts <dossier>` */
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { quiz } from './quiz.ts';

const shots = process.argv[2], b = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--mute-audio'] });
const page = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
page.on('pageerror', e => { throw e; });
// deno-lint-ignore no-explicit-any
const run = <T>(f: (g: any) => T): Promise<T> => page.evaluate(`(${f})(window.game)`) as Promise<T>;
const shot = (n: string) => shots ? page.screenshot({ path: `${shots}/l-${n}.png` }) : undefined;
const go = async (map: string, x: number, y: number, dir = 'up') => { await page.evaluate(`window.game.travel({ map: '${map}', x: ${x}, y: ${y}, dir: '${dir}' })`); await page.waitForTimeout(1600); };
/** Joue jusqu'a ce que `end` soit vrai : textes, choix (le premier), attaques. */
async function play(end: string, name = ''): Promise<void> {
  let seen = false;
  for (let i = 0; i < 4000; i++) {
    if (await page.evaluate(`(g => ${end})(window.game)`)) return;
    if (await page.locator('.actions.main').isVisible()) { if (name && !seen) { seen = true; await shot(name); } await page.getByRole('button', { name: 'Attaque' }).click({ timeout: 800 }).catch(() => undefined); }
    else if (await page.locator('.actions.moves').isVisible()) await page.locator('.actions.moves button.move').nth(i % 2).click({ timeout: 800 }).catch(() => undefined);
    else if (await run(g => !!g.battle?.asking && g.battle.view.forced) && await page.getByText('Quel Pokémon envoyer ?').isVisible()) await page.locator('.battle button:enabled').filter({ hasText: 'N. 100' }).first().click({ timeout: 800 }).catch(() => undefined);
    else if (await page.locator('.battle').isVisible()) await page.locator('.say').click({ timeout: 400 }).catch(() => undefined);
    else if (await run(g => !!g.choice)) await run(g => g.choose(0));
    else if (await page.locator('.dialog').isVisible()) await page.locator('.dialog').click({ timeout: 400 }).catch(() => undefined);
    await page.waitForTimeout(40);
  }
  await shot('bloque');
  throw new Error(`jamais atteint : ${end}`);
}
await page.goto(`${process.env.BASE ?? 'http://localhost:5173'}/#salon=legendes-${Date.now()}`);
await page.getByRole('button', { name: 'Nouvelle partie' }).click();
await page.getByLabel('Ton nom').fill('Solo');
await quiz(page);
await page.getByRole('button', { name: /Commencer/ }).click();
await page.locator('nav').waitFor({ timeout: 60_000 });
await page.evaluate(`(async () => {
  const g = window.game, { createMon } = await import('/src/game/mons.ts');
  g.wander = () => false;
  Object.assign(window.climate, { hour: 12, season: 'printemps', weather: 'clair' });
  const ivs = { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 }, evs = { hp: 252, spa: 252, spe: 6, atk: 0, def: 0, spd: 0 };
  g.save.party = ['kyogre', 'arceus', 'kyogre'].map(species => createMon({ species, level: 100, moves: species === 'arceus' ? ['judgment', 'earthpower'] : ['surf', 'icebeam'], ivs, evs, item: 'leftovers' }, { id: 'x', name: 'x' }));
  g.save.badges = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']; g.save.bag.masterball = 3;
  Object.assign(g.save.flags, { 'eclairs.libres': 1, 'freres.libres': 1 }); g.save.bag.grelot = 1;
})()`);

// --- Fuyards : sur la carte, puis en vrai ---
await page.getByRole('button', { name: 'Carte' }).click();
await page.waitForTimeout(500);
assert.equal(await page.locator('.runaway').count(), 5, 'cinq fuyards sur la carte');
assert.ok((await page.locator('.runaway .monicon').first().boundingBox())!.width > 20, 'icône visible');
await shot('carte');
await page.getByRole('button', { name: 'Fermer' }).click();
const at = await page.evaluate(`(async () => (await import('/src/game/legends.ts')).runaways(window.game.save, Date.now())[0])()`) as { x: number; y: number };
await go('atomia', at.x, at.y + 1);
await shot('raikou');
await page.keyboard.down('ArrowUp'); await page.waitForTimeout(300); await page.keyboard.up('ArrowUp');
await play('!!g.battle');
await page.evaluate(`window.game.save.party[0].level = 100`);
await play(`g.save.flags['legende.raikou.vu'] === 1 && !g.engaged`, 'raikou-combat');
const left = await page.evaluate(`(async () => { const l = await import('/src/game/legends.ts'), s = window.game.save; return { hiding: l.runaways(s, Date.now()).find(r => r.id === 'raikou')?.hiding, ko: s.flags['legende.raikou.ko'] }; })()`) as { hiding?: boolean; ko?: number };
assert.ok(left.hiding || left.ko, 'Raikou a fui ou est K.O.');
assert.equal(await run(g => g.npcs.filter((n: { def: { id: string } }) => n.def.id === 'legende.raikou').length), 0);

// --- Un gardien, appele par une action puis attrape ---
// Le Glas tinte devant le vieil arbre : Celebi apparait aussitot, sans qu'il faille s'eloigner.
await go('atomia', 244, 208);
assert.equal(await run(g => g.npcs.filter((n: { def: { id: string } }) => n.def.id === 'legende.celebi').length), 0);
await page.keyboard.press('Space');
await play(`g.save.flags['temps.sonne'] === 1 && !g.engaged`);
assert.equal(await run(g => g.npcs.filter((n: { def: { id: string }; actor: { hidden: boolean } }) => n.def.id === 'legende.celebi' && !n.actor.hidden).length), 1, 'Celebi apparaît tout de suite');
await go('atomia', 245, 209);
await shot('celebi');
await page.keyboard.press('Space');
await play('!!g.battle');
await page.locator('.actions.main').waitFor({ timeout: 30_000 }).catch(() => undefined);
for (let i = 0; i < 60 && !(await page.locator('.actions.main').isVisible()); i++) { await page.locator('.say').click({ timeout: 400 }).catch(() => undefined); await page.waitForTimeout(80); }
await shot('celebi-combat');
await run(g => { g.battle.act({ item: 'masterball' }); });
// Pendant les secousses, la jauge ne dit pas encore « deja attrape ».
let spoiled = false, shaking = 0;
for (let i = 0; i < 120 && await run(g => !!g.battle); i++) {
  if (await page.locator('.battle .ball:not([hidden]):not(.shut)').count()) { shaking++; if (await page.locator('.plate.foe .dot').count()) spoiled = true; }
  await page.waitForTimeout(40);
}
assert.ok(shaking > 3, 'les secousses ont été observées');
assert.ok(!spoiled, 'la capture ne se voit pas avant la fin des secousses');
await play('!g.battle && !g.engaged');
assert.equal(await run(g => g.save.flags['legende.celebi.pris']), 1, 'Celebi attrapé');
assert.ok(await run(g => [...g.save.party, ...g.save.box].some((m: { species: string }) => m.species === 'celebi')));

// --- Ligue ---
const heal = () => page.evaluate(`(async () => { const { heal } = await import('/src/game/mons.ts'); window.game.save.party.forEach(heal); })()`);
await go('atomia', 585, 190);
await shot('ligue');
await page.keyboard.down('ArrowUp'); await page.waitForTimeout(1800); await page.keyboard.up('ArrowUp');
await page.waitForTimeout(1500);
assert.equal(await run(g => g.save.pos.map), 'ligue');
await shot('ligue-0');
await go('ligue', 12, 2, 'up');
await page.keyboard.press('Space');
await play(`g.save.flags['serie.ligue.0'] === 1 && !g.engaged`);
for (const n of [1, 2, 3, 4]) {
  await heal();
  await go(`ligue/${n}`, 10, 5);
  await shot(`ligue-${n}`);
  await page.keyboard.press('Space');
  await play(`g.save.flags['serie.ligue.${n}'] === 1 && !g.engaged`, `ligue-${n}-combat`);
}
// La porte s'est ouverte : on monte au clavier.
await go('ligue/4', 10, 2, 'up');
await page.keyboard.down('ArrowUp'); await page.waitForTimeout(1500); await page.keyboard.up('ArrowUp');
await page.waitForTimeout(1200);
assert.equal(await run(g => g.save.pos.map), 'ligue/5');
await heal();
await go('ligue/5', 10, 5);
await shot('ligue-5');
await page.keyboard.press('Space');
await play(`g.save.flags['ligue.victoires'] === 1 && !g.engaged`, 'ligue-5-combat');
await go('atomia', 585, 190);
assert.equal(await run(g => Object.keys(g.save.flags).filter(f => f.startsWith('serie.')).length), 0, 'série effacée en sortant');

// --- Coupe ---
await heal();
await go('metropole-stade/1', 7, 8, 'down');
await page.evaluate(`window.game.save.flags['coupe.atomia.essais'] = 4`);
await page.keyboard.press('Space');
for (let i = 0; i < 40 && !(await run(g => !!g.choice)); i++) { await page.locator('.dialog').click({ timeout: 400 }).catch(() => undefined); await page.waitForTimeout(80); }
await shot('coupes');
await run(g => g.choose(4));
await play(`g.save.flags['serie.rival'] === 1 && !!g.dialog`);
await page.locator('.dialog').waitFor();
await page.waitForTimeout(300);
await shot('coupe-rival');
await play(`g.save.flags['coupe.atomia.gains'] === 1 && !g.engaged`, 'coupe-combat');

// --- Grand magasin ---
await page.evaluate(`window.game.save.flags['magasin.fin'] = 1`);
await go('metropole-magasin', 2, 5, 'left');
await shot('magasin');
await go('metropole-magasin/1', 10, 5);
await shot('magasin-1');
await go('metropole-magasin/2', 5, 5, 'down');
await shot('magasin-2');
await go('metropole-magasin/1', 9, 5, 'down');
await page.keyboard.press('Space');

// --- Television ---
await page.evaluate(`{ window.game.save.quests.direct = 0; window.game.refreshNpcs(); }`);
for (const n of [1, 2, 3]) { await go(`metropole-television/${n}`, 7, 1, 'down'); await shot(`tv-${n}`); }
await heal();
await go('metropole-television/3', 6, 6);
await page.keyboard.press('Space');
await play(`g.save.flags['tv.fin'] === 1 && !g.engaged`);
console.log('OK : légendaires, Ligue, coupe, magasin et télévision');
await b.close();
