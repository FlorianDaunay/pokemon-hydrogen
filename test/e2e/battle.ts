/** Combats en solo dans Edge : sauvage, capture, dresseur, evolution, boutique, K.O. total. Meme usage que two-players.ts. */
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { quiz } from './quiz.ts';

const shots = process.argv[2];
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
page.setDefaultTimeout(30_000);
page.on('pageerror', e => { console.log('ERREUR', e.message); process.exitCode = 1; });
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('404')) { console.log('ERREUR', m.text()); process.exitCode = 1; } });
await page.goto(`${process.env.BASE ?? 'http://localhost:5173'}/#salon=combat-${Math.random().toString(36).slice(2)}`);
await page.getByRole('button', { name: 'Nouvelle partie' }).click();
await page.getByLabel('Ton nom').fill('Solo');
await quiz(page);
await page.getByRole('button', { name: /Commencer/ }).click();
await page.locator('nav').waitFor({ timeout: 60_000 });

// Le scenario est ecrit pour Salameche, quel que soit le premier Pokemon propose.
await page.evaluate(() => { const g = (window as any).game; g.receive('charmander', 5); g.save.party.shift(); g.refreshFollower(); g.save.dex = { charmander: 2 }; });
const shot = (n: string) => page.screenshot({ path: `${shots}/c-${n}.png` });
const set = (f: string) => page.evaluate(`(() => { const g = window.game, s = g.save; ${f} })()`);
const save = () => page.evaluate(() => JSON.parse(JSON.stringify((window as any).game.save)));
const said: string[] = [];
/** Passe les textes jusqu'a ce que `done` soit vrai. */
const until = async (done: () => Promise<boolean>) => {
  for (let i = 0; i < 600; i++) {
    if (await done()) return;
    const t = await page.locator('.say').textContent({ timeout: 200 }).catch(() => null);
    if (t && t !== said.at(-1)) said.push(t);
    await page.locator('.say').click({ timeout: 200 }).catch(() => undefined);
    await page.waitForTimeout(40);
  }
  await shot('blocage');
  throw new Error(`Bloqué après : ${said.slice(-4).join(' / ')}`);
};
const menu = () => until(() => page.locator('.actions.main').isVisible());
const over = () => until(async () => !(await page.locator('.battle').isVisible()));

// 1. Rencontre en marchant dans les hautes herbes.
const tall = await page.evaluate(async () => {
  const g = (window as any).game, w = g.world;
  g.save.party[0].level = 14;
  // Quatre cases de hautes herbes de suite, pres du depart.
  for (let y = 200; y < 290; y++) for (let x = 280; x < 360; x++) if ([0, 1, 2, 3].every(k => w.open(x + k, y) && w.terrain(x + k, y) === 'tall' && (!k || w.move(x + k, y, 'left') === 'walk'))) { await g.travel({ map: 'atomia', x: x + 1, y, dir: 'right' }); return x + 1; }
  throw new Error('pas de hautes herbes');
});
for (let i = 0; i < 60 && !(await page.locator('.battle').isVisible()); i++) {
  // Toujours dans les herbes : selon la vitesse du PC, un appui fait avancer d'une ou deux cases.
  await page.keyboard.press(await page.evaluate(x => (window as any).game.me.x > x, tall) ? 'ArrowLeft' : 'ArrowRight', { delay: 330 }); await page.waitForTimeout(60); }
await page.locator('.battle').waitFor();
await menu();
await shot('1-sauvage');
await page.keyboard.press('Enter');
await page.locator('.actions.moves').waitFor();
await shot('2-attaques');
await page.keyboard.press('Escape');
await page.getByRole('button', { name: 'Fuite' }).click();
await until(async () => !(await page.locator('.battle').isVisible()) || page.locator('.actions.main').isVisible());

// 2. Capture.
if (await page.locator('.battle').isVisible()) { await set("g.battle.cancel('x');"); await over(); }
await set("s.bag.masterball = 1; s.party[0].hp = 99; g.meetWild();");
await menu();
await page.getByRole('button', { name: 'Sac' }).click();
await shot('3-sac');
await page.getByRole('button', { name: /^Balls/ }).click();
await page.getByRole('button', { name: /Master Ball/ }).click();
await page.waitForTimeout(2600);
await shot('4-ball');
await over();
let s = await save();
assert.equal(s.party.length, 2);
assert.equal(s.bag.masterball, undefined);
console.log('capture :', s.party[1].species, 'N.', s.party[1].level);

// 3. Dresseur : on parle a Tom, on gagne, et Salameche evolue.
await set("const m = s.party[0]; m.level = 15; m.exp = 15 ** 3 * 6 / 5 - 15 * 225 + 1500 - 140 + 495; m.hp = 45; m.moves = [{ id: 'ember', pp: 25 }, { id: 'scratch', pp: 35 }, { id: 'growl', pp: 40 }, { id: 'smokescreen', pp: 20 }]; const t = g.world.map.npcs.find(n => n.id === 'tom'); return g.travel({ map: 'atomia', x: t.x, y: t.y + 1, dir: 'up' });");
const before = (await save()).money;
await page.keyboard.press('Enter');
await page.locator('.dialog').waitFor();
await page.keyboard.press('Enter');
await page.locator('.battle').waitFor();
await page.waitForTimeout(1200);
await shot('5-dresseur');
for (let i = 0; i < 25 && await page.locator('.battle').isVisible(); i++) {
  await until(async () => !(await page.locator('.battle').isVisible()) || await page.locator('.actions.main').isVisible() || await page.locator('.learn').isVisible());
  if (await page.locator('.learn').isVisible()) { await shot('6-apprendre'); await page.locator('.learn button').nth(2).click(); continue; }
  if (await page.locator('.battle').isVisible()) { await page.getByRole('button', { name: 'Attaque' }).click(); await page.getByRole('button', { name: /Flammèche/ }).click(); }
}
await page.getByText('évolue !').waitFor();
await shot('7-evolution');
await page.getByRole('button', { name: /Évoluer/ }).click();
for (let i = 0; i < 6 && (await page.locator('.dialog, .learn').count()); i++) {
  if (await page.locator('.learn').count()) await page.getByRole('button', { name: /Ne pas apprendre/ }).click(); else await page.locator('.dialog').click();
  await page.waitForTimeout(200);
}
s = await save();
assert.equal(s.party[0].species, 'charmeleon');
assert.ok(s.money > before, 'prime du dresseur');
assert.equal(s.flags['battu.route1-tom'], 1);
await page.waitForTimeout(500);
await shot('8-apres');

// 4. Boutique.
await set("s.money = 5000; return g.travel({ map: 'boutique@hydrogene', x: 2, y: 7, dir: 'up' });");
await page.keyboard.press('Enter');
await page.locator('.dialog').click();
await page.locator('.shop').waitFor();
await page.getByRole('button', { name: /^Balls/ }).click();
await page.locator('.goods article').first().getByRole('button', { name: '10' }).click();
await shot('9-boutique');
await page.getByRole('button', { name: 'Quitter' }).click();
await set("return g.travel({ map: 'atomia', x: 320, y: 249, dir: 'down' });");
s = await save();
assert.equal(s.money, 3000);
assert.equal(s.bag.premierball, 1);

// 5. Panneaux equipe et sac.
await page.getByRole('button', { name: 'Équipe' }).click();
await page.locator('aside .pickmon').first().click();
await shot('10-equipe');
await page.getByRole('button', { name: 'Sac', exact: true }).click();
await shot('11-sac');
await page.getByRole('button', { name: 'Sac', exact: true }).click();

// 6. K.O. total : reveil au Centre, devant l'infirmiere.
await set("s.party.length = 1; s.party[0].hp = 1; s.party[0].moves = [{ id: 'growl', pp: 40 }]; s.badges = Array(6).fill('x'); g.meetWild();");
for (let i = 0; i < 25 && await page.locator('.battle').isVisible(); i++) {
  await until(async () => !(await page.locator('.battle').isVisible()) || page.locator('.actions.main').isVisible());
  if (await page.locator('.battle').isVisible()) { await page.getByRole('button', { name: 'Attaque' }).click(); await page.locator('.actions.moves button').first().click(); }
}
await page.locator('.dialog').waitFor();
await shot('12-reveil');
assert.match(await page.locator('.dialog').innerText(), /soigner tes Pokémon/);
await page.keyboard.press('Enter');
await page.getByText('fais bien attention').waitFor();
await page.keyboard.press('Enter');
s = await save();
assert.ok(s.party[0].hp > 1, 'équipe soignée');
assert.deepEqual([s.pos.map, s.pos.x, s.pos.y], ['centre@hydrogene', 8, 6]);
assert.equal(s.home.map, 'centre@hydrogene');
console.log(said.join('\n'));
await browser.close();
console.log('OK');
