/** Manette simulee et touches changees. `node test/e2e/pad.ts <dossier>` (BASE = adresse du jeu). */
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { quiz } from './quiz.ts';

const shots = process.argv[2], b = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--mute-audio'] });
const page = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
page.on('pageerror', e => { console.error('ERREUR', e.message); process.exitCode = 1; });
const shot = (n: string) => shots ? page.screenshot({ path: `${shots}/pad-${n}.png` }) : undefined;
const run = <T>(f: (g: any) => T): Promise<T> => page.evaluate(`(${f.toString()})(window.game)`) as Promise<T>;

// Une fausse manette Xbox, branchee des le depart.
await page.addInitScript(() => {
  const pad = { id: 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) };
  (window as any).pad = pad;
  Object.defineProperty(navigator, 'getGamepads', { value: () => [pad] });
});
const button = async (n: number, ms = 120) => {
  await page.evaluate(`window.pad.buttons[${n}].pressed = true`);
  await page.waitForTimeout(ms);
  await page.evaluate(`window.pad.buttons[${n}].pressed = false`);
  await page.waitForTimeout(150);
};
const focused = () => page.evaluate(() => document.activeElement?.textContent ?? '');

await page.goto(`${process.env.BASE ?? 'http://localhost:5173'}/#salon=pad-${Date.now()}`);
await page.getByRole('button', { name: 'Nouvelle partie' }).waitFor();
await page.evaluate(() => { const e = new Event('gamepadconnected'); (e as any).gamepad = (window as any).pad; dispatchEvent(e); });
await page.getByText('Manette Xbox détectée').waitFor({ timeout: 2000 });
await shot('detectee');

// Ecran titre : A choisit le premier bouton, la croix descend.
await button(0);
assert.match(await focused(), /Nouvelle partie/);
await button(13);
assert.match(await focused(), /Importer/);
await button(12);
assert.match(await focused(), /Nouvelle partie/);
await button(0);
await page.getByLabel('Ton nom').waitFor();
await page.getByLabel('Ton nom').fill('Manette');
await quiz(page);
await page.getByRole('button', { name: /Commencer/ }).click();
await page.locator('nav').waitFor({ timeout: 60_000 });
await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
await page.waitForTimeout(1500);

// Marcher a la croix, puis au stick.
const at = () => run(g => [g.save.pos.x, g.save.pos.y]);
const start = await at();
await run(g => g.travel({ map: 'atomia', x: g.save.pos.x, y: g.save.pos.y, dir: 'down' }));
await page.waitForTimeout(1500);
const from = await at();
await button(13, 700);
await page.waitForTimeout(500);
const after = await at();
assert.ok(after[1] !== from[1] || after[0] !== from[0], `la croix n'a pas fait marcher (${from} -> ${after})`);
void start;

// Start ouvre le menu, B le ferme.
await button(9);
await page.locator('aside.window').waitFor({ timeout: 2000 });
await shot('menu');
await button(1);
await page.locator('aside.window').waitFor({ state: 'detached', timeout: 2000 });

// Options : la touche L marche aussi vers le bas.
await page.locator('.nav-options').click();
const row = page.locator('.controls tr', { hasText: 'Bas' });
await row.getByRole('button', { name: 'Ajouter une touche' }).click();
await page.keyboard.press('KeyL');
await row.getByText('L', { exact: true }).waitFor({ timeout: 2000 });
await shot('options');
assert.ok(await page.evaluate(() => localStorage.getItem('hydrogen.commandes')?.includes('KeyL')));
await page.locator('.shut').click();
await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
const before = await at();
await page.keyboard.down('KeyL'); await page.waitForTimeout(700); await page.keyboard.up('KeyL');
await page.waitForTimeout(500);
const moved = await at();
assert.ok(moved[0] !== before[0] || moved[1] !== before[1], `L n'a pas fait marcher (${before} -> ${moved})`);

// Reglages gardes apres rechargement, puis remis a l'origine.
await page.reload();
await page.getByRole('button', { name: /Continuer/ }).click();
await page.locator('nav').waitFor({ timeout: 60_000 });
await page.locator('.nav-options').click();
await page.locator('.controls tr', { hasText: 'Bas' }).getByText('L', { exact: true }).waitFor({ timeout: 2000 });
await page.getByRole('button', { name: 'Rétablir les touches d’origine' }).click();
assert.equal(await page.locator('.controls tr', { hasText: 'Bas' }).getByText('L', { exact: true }).count(), 0);

console.log('Manette et touches : OK');
await b.close();
