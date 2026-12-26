/**
 * Menu d'un duel : un sous-menu ouvert reste ouvert quand l'autre joueur choisit, les PV de l'equipe suivent le combat,
 * et l'abandon demande confirmation, y compris pendant l'attente. `npx vite --port 5199`, puis `node test/e2e/duel-menu.ts <dossier>`.
 */
import assert from 'node:assert/strict';
import { chromium, type Page } from 'playwright-core';
import { quiz } from './quiz.ts';
const shots = process.argv[2], salon = `#salon=duelmenu-${Math.random().toString(36).slice(2)}`;
const browser = await chromium.launch({ channel: 'msedge', args: ['--mute-audio'] });
async function join(name: string, starter: string): Promise<Page> {
  const page = await (await browser.newContext({ viewport: { width: 1100, height: 760 } })).newPage();
  page.on('pageerror', e => { console.log(`[${name}] ERREUR`, e.message); process.exitCode = 1; });
  page.on('dialog', d => { console.log(`[${name}] boîte du navigateur : ${d.message()}`); process.exitCode = 1; void d.dismiss(); });
  await page.goto(`${process.env.BASE ?? 'http://localhost:5199'}/${salon}`);
  await page.getByRole('button', { name: 'Nouvelle partie' }).click();
  await page.getByLabel('Ton nom').fill(name);
  await quiz(page, starter);
  await page.getByRole('button', { name: /Commencer/ }).click();
  await page.locator('nav').waitFor({ timeout: 60_000 });
  // Deux Pokemon chacun, pour voir les PV de celui qui sort.
  await page.evaluate(`import('/src/game/mons.ts').then(m => { const g = window.game; g.save.party.push(m.createMon({ species: 'snorlax', level: 30 }, { id: g.save.playerId, name: g.save.name })); })`);
  return page;
}
const a = await join('Alpha', 'Bulbizarre'), b = await join('Beta', 'Carapuce');
for (const p of [a, b]) await p.waitForFunction(() => (window as any).game.remotes.size === 1, undefined, { timeout: 60_000 });
await a.getByRole('button', { name: /Joueurs/ }).click();
await a.locator('aside').getByRole('button', { name: 'Duel niveau 50' }).click();
await b.getByRole('button', { name: 'Accepter le duel' }).click();
for (const p of [a, b]) await p.locator('.actions.main').waitFor({ timeout: 60_000 });

// Alpha ouvre ses attaques ; Beta joue d'abord. Le menu d'Alpha ne doit pas revenir en arriere.
await a.getByRole('button', { name: 'Attaque' }).click();
await b.getByRole('button', { name: 'Attaque' }).click();
await b.locator('.actions.moves button.move').first().click();
await b.locator('.actions.wait').waitFor();
await a.waitForTimeout(2500);
assert.ok(await a.locator('.actions.moves').isVisible(), 'le menu des attaques d’Alpha est resté ouvert');
await a.locator('.actions.moves button.move').first().click();

// Tour suivant : Alpha change de Pokemon, les PV du sortant sont ceux du combat.
await a.locator('.actions.main').waitFor({ timeout: 60_000 });
const hurt = await a.evaluate(() => { const s = (window as any).game.battle; return s.view.hp < s.view.maxHp; });
await a.getByRole('button', { name: 'Pokémon' }).click();
await a.locator('.actions.party .pickmon:not(:disabled)').first().click();
await b.locator('.actions.main').waitFor({ timeout: 60_000 });
await b.getByRole('button', { name: 'Attaque' }).click();
await b.locator('.actions.moves button.move').first().click();
await a.locator('.actions.main').waitFor({ timeout: 60_000 });
await a.getByRole('button', { name: 'Pokémon' }).click();
const shown = await a.locator('.actions.party .pickmon .num').first().innerText(), real = await a.evaluate(() => { const s = (window as any).game.battle; const m = s.team[0], l = s.live(m); return l.hp > 0 ? `${l.hp}/` : 'K.O.'; });
assert.ok(shown.startsWith(real), `PV affichés ${shown}, attendus ${real}`);
if (hurt) assert.ok(!(await a.evaluate(() => { const s = (window as any).game.battle; return s.live(s.team[0]).hp === s.team[0].hp; })), 'le premier Pokémon a bien perdu des PV');
await a.screenshot({ path: `${shots}/duel-pv.png` });
await a.getByRole('button', { name: 'Retour' }).click();

// Abandon pendant l'attente : bouton a sa place, confirmation dans le jeu.
await a.getByRole('button', { name: 'Attaque' }).click();
await a.locator('.actions.moves button.move').first().click();
await a.locator('.actions.wait').waitFor();
await a.getByRole('button', { name: 'Abandonner le duel' }).click();
await a.locator('.actions.forfeit').waitFor();
await a.screenshot({ path: `${shots}/duel-abandon.png` });
await a.getByRole('button', { name: 'Non, je continue' }).click();
await a.locator('.actions.wait').waitFor();
await a.getByRole('button', { name: 'Abandonner le duel' }).click();
await a.getByRole('button', { name: 'Oui, j’abandonne' }).click();
await b.locator('.say').getByText('abandonne').waitFor({ timeout: 30_000 });
await browser.close();
console.log('OK : menu du duel, PV, abandon confirmé');
