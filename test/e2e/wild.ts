/** Sauvages visibles et climat dans Edge : contact = combat, ciel change sans erreur. Meme usage que two-players.ts. */
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { quiz } from './quiz.ts';

const shots = process.argv[2];
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] });
const page = await (await browser.newContext({ viewport: { width: 1100, height: 760 } })).newPage();
page.on('pageerror', e => { console.log('ERREUR', e.message); process.exitCode = 1; });
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('404')) { console.log('ERREUR', m.text()); process.exitCode = 1; } });
await page.goto(`${process.env.BASE ?? 'http://localhost:5173'}/#salon=sauvage-${Math.random().toString(36).slice(2)}`);
await page.getByRole('button', { name: 'Nouvelle partie' }).click();
await page.getByLabel('Ton nom').fill('Solo');
await quiz(page);
await page.evaluate(() => Object.assign((window as any).climate, { hour: 12, season: 'ete', weather: 'pluie' }));
await page.getByRole('button', { name: /Commencer/ }).click();
await page.locator('nav').waitFor({ timeout: 60_000 });
await page.evaluate(() => (window as any).game.travel({ map: 'atomia', x: 335, y: 232, dir: 'down' }));
await page.waitForFunction(() => (window as any).game.roam.list.length > 0);
assert.match(await page.locator('.almanac').innerText(), /12 h\s+Jour\s+Été\s+Pluie/);

// Repousse epuise : le jeu propose d'en reprendre un, le dernier utilise d'abord.
const repel = () => page.evaluate(() => { const g = (window as any).game; return [g.save.flags.repousse ?? 0, g.save.bag.repel ?? 0, g.save.bag.superrepel ?? 0]; });
const wearOut = async () => { await page.evaluate(() => { (window as any).game.save.flags.repousse = 1; }); for (const k of ['ArrowRight', 'ArrowLeft']) if ((await repel())[0] === 1) await page.keyboard.press(k, { delay: 250 }); };
await page.evaluate(() => { const g = (window as any).game; g.wander = () => false; Object.assign(g.save.bag, { repel: 1, superrepel: 2 }); g.use('superrepel'); });
assert.deepEqual(await repel(), [200, 1, 1]);
await wearOut();
await page.getByText('En utiliser un autre ?').waitFor();
await page.waitForTimeout(400);
await page.screenshot({ path: `${shots}/v0-repousse.png` });
assert.match(await page.locator('.choice button').first().innerText(), /Superepousse/);
await page.locator('.choice button').first().click();
assert.deepEqual(await repel(), [200, 1, 0]);
await wearOut();
await page.getByRole('button', { name: 'Non merci' }).click();
assert.deepEqual(await repel(), [0, 1, 0]);
await page.evaluate(() => { const g = (window as any).game; delete g.save.bag.repel; });
await wearOut();
await page.getByText('Le Repousse ne fait plus effet.').waitFor();
assert.equal(await page.locator('.choice').count(), 0, 'rien à proposer');
await page.evaluate(() => { delete (window as any).game.wander; });
console.log('repousse : relance proposée');

/** Se place a cote d'un sauvage, tourne vers lui. Renvoie son espece. */
const meet = () => page.evaluate(() => {
  const g = (window as any).game, w = g.world;
  for (const r of g.roam.list) for (const [dir, dx, dy] of [['left', 1, 0], ['right', -1, 0], ['up', 0, 1], ['down', 0, -1]] as const) {
    const x = r.x + dx, y = r.y + dy;
    if (!w.open(x, y) || g.roam.at(x, y) || w.move(x, y, dir) !== 'walk') continue;
    g.me.place(x, y, dir); g.save.pos.x = x; g.save.pos.y = y;
    r.wait = 99; r.mon.shiny = true;
    (window as any).foe = r;
    return { species: r.mon.species, key: { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown' }[dir] };
  }
  throw new Error('aucun sauvage abordable');
});
/** Passe les textes et prend la fuite. */
const flee = async () => {
  for (let i = 0; i < 300 && await page.locator('.battle').isVisible(); i++) {
    const run = page.getByRole('button', { name: 'Fuite' });
    if (await run.isVisible()) await run.click({ timeout: 500 }).catch(() => undefined); else await page.locator('.say').click({ timeout: 200 }).catch(() => undefined);
    await page.waitForTimeout(50);
  }
};
// 1. Le joueur marche sur un sauvage : c'est bien lui qu'on affronte, sous la pluie, meme avec un Repousse et une equipe bien plus forte.
await page.evaluate(() => { const g = (window as any).game; g.save.flags.repousse = 50; g.save.party[0].level = 90; });
const { species, key } = await meet();
await page.keyboard.down(key);
await page.locator('.battle').waitFor({ timeout: 5000 });
await page.keyboard.up(key);
assert.deepEqual(await page.evaluate(() => { const b = (window as any).game.battle; return [b.foes[0].species, b.foes[0].shiny]; }), [species, true]);
assert.equal(await page.evaluate(() => (window as any).game.roam.list.includes((window as any).foe)), false, 'il a quitté la carte');
await page.getByText('Il commence à pleuvoir').waitFor({ timeout: 20_000 });
await page.screenshot({ path: `${shots}/v1-combat.png` });
await page.evaluate(() => { (window as any).game.save.party.forEach((m: any) => { m.hp = 99; }); });
await flee();

// 2. Le sauvage marche sur le joueur, sauf s'il est tenu a distance par le Repousse.
assert.equal(await page.evaluate(() => { const g = (window as any).game; return g.repelled({ level: 5 }) && !g.repelled({ level: 95 }); }), true);
await page.evaluate(() => { delete (window as any).game.save.flags.repousse; });
await page.evaluate(() => { const g = (window as any).game; g.save.party.forEach((m: any) => { m.hp = Math.max(1, m.hp); }); return g.travel({ map: 'atomia', x: 335, y: 232, dir: 'down' }); });
await page.waitForFunction(() => (window as any).game.roam.list.length > 0);
await meet();
await page.evaluate(() => { const g = (window as any).game, tick = g.roam.tick.bind(g.roam); g.roam.tick = (dt: number, a: any) => { const f = (window as any).foe; f.wait = 0; return tick(dt, { ...a, random: () => 0.2 }); }; });
await page.locator('.battle').waitFor({ timeout: 15_000 });
console.log('contact dans les deux sens');
await browser.close();
console.log('OK');
