/** Telephone et fenetres etroites dans Edge : rien ne deborde, et l'on joue au doigt. `node test/e2e/phone.ts <dossier>` */
import assert from 'node:assert/strict';
import { chromium, type Page } from 'playwright-core';
import { quiz } from './quiz.ts';

const shots = process.argv[2], b = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--mute-audio'] });
const state = (p: Page) => p.evaluate('(() => { const { x, y, dir } = window.game.save.pos; return { x, y, dir }; })()') as Promise<{ x: number; y: number; dir: string }>;
/** Boutons et textes qui sortent de l'ecran ou de leur cadre. */
const spill = (p: Page) => p.evaluate(`(() => {
  const out = [], W = innerWidth;
  if (document.documentElement.scrollWidth > W) out.push('page');
  for (const e of document.querySelectorAll('button, .window, .plate, .squad, .dialog, .say, .almanac')) {
    const r = e.getBoundingClientRect();
    if (e.className === 'shut' && r.top - e.parentElement.getBoundingClientRect().top > 20) out.push('croix de fermeture à la ligne');
    if (r.width && !e.closest('.mapview') && (r.left < -1 || r.right > W + 1)) out.push((e.getAttribute('aria-label') || e.textContent || e.className).slice(0, 40) + ' ' + Math.round(r.left) + '-' + Math.round(r.right));
  }
  for (const e of document.querySelectorAll('.body, .actions, .console, .plate > div, .movecard .grow small, .window > header')) if (e.scrollWidth > e.clientWidth + 1) out.push('defilement horizontal : ' + e.className);
  for (const e of document.querySelectorAll('.plate, .squad')) if (e.getBoundingClientRect().top < -1) out.push('trop haut : ' + e.className);
  return out;
})()`) as Promise<string[]>;

for (const [width, height, touch] of [[390, 844, true], [360, 640, true], [844, 390, true], [667, 375, true], [775, 908, false], [620, 720, false], [1024, 768, false], [1500, 900, false]] as const) {
  const page = await (await b.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 })).newPage(), where = `${width}x${height}`;
  page.on('pageerror', e => { throw e; });
  const check = async (what: string) => { await page.waitForTimeout(120); if (shots) await page.screenshot({ path: `${shots}/tel-${where}-${what}.png` }); assert.deepEqual(await spill(page), [], `${where} ${what}`); };
  await page.goto(`${process.env.BASE ?? 'http://localhost:5173'}/#salon=tel-${Date.now()}`);
  await page.getByRole('button', { name: 'Nouvelle partie' }).click();
  await check('creer');
  await page.getByLabel('Ton nom').fill('Solo');
  await quiz(page);
  await page.getByRole('button', { name: /Commencer/ }).click();
  await page.locator('nav').waitFor({ timeout: 60_000 });
  await page.evaluate(`(async () => {
    const g = window.game, { createMon } = await import('/src/game/mons.ts');
    g.wander = () => false; g.watched = () => false;
    for (const species of ['garchomp', 'vaporeon', 'typhlosion', 'kingdra', 'fearow']) g.save.party.push(createMon({ species, level: 100, shiny: true }, { id: 'x', name: 'x' }));
    Object.assign(g.save.bag, { superpotion: 12, hyperpotion: 5, revive: 3, ether: 2, greatball: 4, xattack: 2, leftovers: 1, sitrusberry: 3 });
    g.save.badges = [1, 2, 3, 4, 5, 6, 7, 8].map(String); g.emit();
  })()`);
  await check('jeu');

  if (touch) {
    // Croix : glisser du bas vers la droite sans lever le doigt.
    const r = (await page.locator('.cross').boundingBox())!, cx = r.x + r.width / 2, cy = r.y + r.height / 2, client = await page.context().newCDPSession(page);
    const finger = (type: string, x?: number, y?: number) => client.send('Input.dispatchTouchEvent', { type: type as 'touchStart', touchPoints: x === undefined ? [] : [{ x, y: y! }] });
    const a = await state(page);
    await finger('touchStart', cx, cy + 45);
    await page.waitForTimeout(900);
    const down = await state(page);
    assert.ok(down.y > a.y, `${where} : descend`);
    await finger('touchMove', cx + 45, cy);
    await page.waitForTimeout(700);
    assert.equal((await state(page)).dir, 'right', `${where} : tourne sans lever le doigt`);
    await finger('touchEnd');
    await page.waitForTimeout(500);
    const stop = await state(page);
    await page.waitForTimeout(400);
    assert.deepEqual(await state(page), stop, `${where} : s'arrête`);
    // Bouton A devant un habitant.
    await page.evaluate(`(() => { const g = window.game, n = g.world.map.npcs.find(n => n.script && !n.when && g.world.open(n.x, n.y + 1)); return g.travel({ map: 'atomia', x: n.x, y: n.y + 1, dir: 'up' }); })()`);
    await page.waitForTimeout(900);
    await page.getByRole('button', { name: 'Action' }).tap();
    await page.locator('.dialog').waitFor();
    await check('dialogue');
    assert.equal(await page.locator('.pad').count(), 0, 'la croix laisse la place au dialogue');
    for (let i = 0; i < 20 && await page.locator('.dialog').count(); i++) { await page.locator('.dialog').tap(); await page.waitForTimeout(80); }
  } else assert.equal(await page.locator('.pad').count(), 0, 'pas de croix sans écran tactile');

  for (const name of ['Équipe', 'Sac', 'Quêtes', 'Joueurs', 'Options', 'Sauvegarde', 'Carte']) {
    await page.locator('nav').getByRole('button', { name, exact: true }).click();
    if (name === 'Équipe') await page.locator('aside .pickmon').nth(1).click();
    await check(name);
  }
  await page.locator('.map .shut').click();
  await page.evaluate('window.game.shop = true; window.game.emit()');
  await check('boutique');
  await page.evaluate('window.game.shop = false; window.game.save.party.reverse(); void window.game.meetTrainer("cristallin")');
  for (let i = 0; i < 100 && !(await page.locator('.actions.main').isVisible()); i++) { await page.locator('.say').click({ timeout: 500 }).catch(() => undefined); await page.waitForTimeout(60); }
  await check('combat');
  for (const name of ['Attaque', 'Sac', 'Pokémon']) {
    await page.locator('.actions.main').getByRole('button', { name }).click();
    await check(`combat-${name}`);
    await page.getByRole('button', { name: 'Retour' }).click();
  }
  await page.getByRole('button', { name: 'Options' }).click();
  await check('combat-options');
  console.log(where, 'OK');
  await page.context().close();
}
await b.close();
console.log('OK');
