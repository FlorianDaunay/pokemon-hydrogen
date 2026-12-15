/** Mega-Evolutions et type Fee dans Edge : quete du bracelet, bouton en combat, formes de dos et de face. `node test/e2e/mega.ts <dossier>` */
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { quiz } from './quiz.ts';

const shots = process.argv[2], b = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--mute-audio'] });
const page = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
page.on('pageerror', e => { throw e; });
// deno-lint-ignore no-explicit-any
const run = <T>(f: (g: any) => T): Promise<T> => page.evaluate(`(${f})(window.game)`) as Promise<T>;
const shot = (n: string) => shots ? page.screenshot({ path: `${shots}/m-${n}.png` }) : undefined;
/** Passe textes et dialogues (premier choix) jusqu'a ce que `end` soit vrai. */
async function until(end: () => Promise<boolean>, label: string): Promise<void> {
  for (let i = 0; i < 900; i++) {
    if (await end()) return;
    if (await page.locator('.battle').isVisible()) await page.locator('.say').click({ timeout: 300 }).catch(() => undefined);
    else if (await run(g => !!g.choice)) await run(g => g.choose(0));
    else if (await page.locator('.dialog').isVisible()) await page.locator('.dialog').click({ timeout: 300 }).catch(() => undefined);
    await page.waitForTimeout(40);
  }
  await shot('bloque');
  throw new Error(`jamais atteint : ${label}`);
}
const menu = () => until(() => page.locator('.actions.main').isVisible(), 'menu');
await page.goto(`${process.env.BASE ?? 'http://localhost:5173'}/#salon=mega-${Date.now()}`);
await page.getByRole('button', { name: 'Nouvelle partie' }).click();
await page.getByLabel('Ton nom').fill('Solo');
await quiz(page);
await page.getByRole('button', { name: /Commencer/ }).click();
await page.locator('nav').waitFor({ timeout: 60_000 });
await page.evaluate(`(async () => {
  const g = window.game, { createMon } = await import('/src/game/mons.ts');
  g.wander = () => false;
  const ivs = { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 }, evs = { hp: 252, atk: 0, def: 252, spa: 0, spd: 4, spe: 0 };
  window.mk = (species, level, item, moves, shiny = false) => createMon({ species, level, item, moves, ivs, evs, shiny }, { id: 'x', name: 'x' });
  g.save.party = [window.mk('metagross', 70, undefined, ['protect', 'meteormash', 'irondefense', 'psychic']), window.mk('gardevoir', 70, undefined, ['moonblast', 'psychic', 'protect', 'calmmind'])];
  g.save.badges = ['a', 'b', 'c', 'd', 'e'];
  Object.assign(g.save.flags, { 'battu.irradie-tesla': 1, 'battu.irradie-luce': 1 });
  await g.travel({ map: 'atomia', x: 443, y: 187, dir: 'left' });
})()`);
await page.waitForTimeout(1500);
for (let i = 0; i < 3 && !(await run(g => g.save.flags['mega.fin'])); i++) {
  await page.keyboard.press('Space');
  await page.waitForTimeout(400);
  if (!i) await shot('quete');
  await until(async () => await run(g => !g.engaged && !g.dialog), 'fin du dialogue');
}
assert.equal(await run(g => [g.save.flags['mega.fin'], g.save.bag.megaring, g.save.bag.gengarite].join()), '1,1,1', 'bracelet et gemme');

// Sac : icones des gemmes.
await run(g => { Object.assign(g.save.bag, { metagrossite: 1, gardevoirite: 1, charizarditex: 1, charizarditey: 1, lucarionite: 1 }); });
await page.getByRole('button', { name: 'Sac' }).click();
await page.waitForTimeout(400);
await page.getByText('À tenir', { exact: true }).first().click();
await page.waitForTimeout(300);
await shot('sac');
await page.keyboard.press('Escape');
await page.waitForTimeout(300);
await run(g => { g.save.party[0].item = 'metagrossite'; g.save.party[1].item = 'gardevoirite'; });

/** Combat de dresseur contre un seul Pokemon. */
const fight = async (foe: string) => {
  await page.evaluate(`(async () => { const g = window.game, { BattleSession } = await import('/src/battle/session.ts'), { heal } = await import('/src/game/mons.ts'); g.save.party.forEach(heal); g.fight(new BattleSession({ kind: 'trainer', save: g.save, foes: [${foe}], foeName: 'Maître Marya', money: 1 }), g.backdrop()); })()`);
  await menu();
};
const attack = async (name: string, mega = false) => {
  await page.getByRole('button', { name: 'Attaque' }).click();
  if (mega) { await page.getByRole('button', { name: 'Méga-Évolution' }).click(); await page.waitForTimeout(150); await shot(`bouton-${name}`); }
  await page.locator('.actions.moves button.move').first().click();
  await page.waitForTimeout(300);
};
const form = (who: string) => page.locator(`.plate.${who} b`).first().textContent();

await fight(`window.mk('gengar', 60, 'gengarite', ['splash'])`);
await shot('avant');
await attack('metagross', true);
await menu();
assert.equal(await form('me'), 'Méga-Métalosse');
assert.equal(await form('foe'), 'Méga-Ectoplasma');
await shot('metalosse');
await page.getByRole('button', { name: 'Attaque' }).click();
assert.equal(await page.locator('.megabtn').count(), 0, 'une seule fois par combat');
await page.keyboard.press('Escape');
await run(g => g.battle.cancel('fin'));
await until(async () => !(await page.locator('.battle').isVisible()), 'fin du combat');

// Fee, et forme chromatique.
await run(g => { g.save.party.reverse(); g.save.party[0].shiny = true; });
await fight(`window.mk('garchomp', 100, 'garchompite', ['splash'], true)`);
await attack('gardevoir', true);
await until(async () => await run(g => !g.battle || g.battle.foes[0].hp === 0) || page.locator('.actions.main').isVisible(), 'tour joué');
await shot('gardevoir');
await run(g => g.battle?.cancel('fin'));
await until(async () => !(await page.locator('.battle').isVisible()), 'fin du combat');
assert.equal(await run(g => g.save.party[0].species), 'gardevoir');
console.log('OK : bracelet, gemmes, méga-évolutions');
await b.close();
