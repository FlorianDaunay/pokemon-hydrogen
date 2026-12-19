/**
 * CT au Grand magasin et dans le sac, Maitre des capacites et Ressouvenir.
 * `npx vite --port 5199`, puis `node test/e2e/ct.ts <dossier de captures>`.
 */
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { quiz } from './quiz.ts';
const shots = process.argv[2];
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 1100, height: 760 } })).newPage();
page.on('pageerror', e => console.log('ERREUR', e.message));
await page.goto('http://localhost:5199/#salon=ct-' + Math.random());
await page.getByRole('button', { name: 'Nouvelle partie' }).click();
await page.getByLabel('Ton nom').fill('Flo');
await quiz(page, 'Salamèche');
await page.getByText('Bourg Hydrogène').click();
await page.getByRole('button', { name: /Commencer/ }).click();
await page.locator('nav').waitFor({ timeout: 60_000 });
await page.evaluate(`(() => { const s = window.game.save; s.money = 50000; s.bag.ct24 = 3; s.bag.cs03 = 1; s.party[0].level = 30; })()`);
const shot = (name: string) => shots && page.screenshot({ path: `${shots}/${name}.png` });

// Rayon des CT : une seule de chaque, pas de lot de dix.
await page.evaluate(`void window.game.perform([{ shop: 'ct' }])`);
await page.locator('.shop').waitFor();
const first = page.locator('.shop .line').first();
assert.equal(await page.locator('.shop .line button', { hasText: '×10' }).count(), 0);
await first.getByRole('button', { name: 'Acheter 1' }).click();
assert.equal(await first.getByRole('button', { name: 'Acheter 1' }).isDisabled(), true);
await shot('ct-rayon');
await page.getByRole('button', { name: 'Quitter' }).click();
await page.keyboard.press('Enter');

// Le sac : une poche a part.
await page.getByRole('button', { name: 'Sac', exact: true }).click();
await page.getByRole('button', { name: /CT et CS/ }).click();
const names = await page.locator('.line b').allTextContents();
assert.ok(names.some(n => n.startsWith('CT24')), names.join(' | '));
assert.ok(names.some(n => n.startsWith('CS03')), names.join(' | '));
await page.waitForTimeout(1500);
assert.equal(await page.locator('.line .qty').count(), 0, 'pas de quantité pour les CT, même en double dans un ancien sac');
await shot('ct-sac');
await page.keyboard.press('Escape');

// Maitre des capacites puis Ressouvenir, sur Salameche.
const pick = (label: RegExp) => page.locator('.choice button', { hasText: label }).first().click();
await page.evaluate(`void window.game.perform([{ tutor: true }])`);
await pick(/Salamèche/);
await page.locator('.choice').waitFor();
await shot('ct-maitre');
const offer = await page.locator('.choice button').allTextContents();
assert.ok(offer.some(t => /₽/.test(t)), offer.join(' | '));
await pick(/^Rien$/);
await page.evaluate(`void window.game.perform([{ remind: true }])`);
await pick(/Salamèche/);
await page.locator('.choice').waitFor();
await shot('ct-ressouvenir');
const before = await page.evaluate(`window.game.save.party[0].moves.length`) as number;
await page.locator('.choice button').first().click();
await page.waitForFunction(n => (window as any).game.save.party[0].moves.length > n || !!document.querySelector('.choice'), before);
console.log('CT OK', offer.length - 1, 'attaques au Maître');
await browser.close();
