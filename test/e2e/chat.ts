/**
 * Chat du salon et exploits annonces : Alpha ecrit avec la touche T, Beta lit ; Alpha gagne un badge, Beta en est averti sans savoir lequel.
 * `npx vite --port 5199`, puis `node test/e2e/chat.ts <dossier de captures>`. Passe par les vrais relais publics.
 */
import assert from 'node:assert/strict';
import { chromium, type Page } from 'playwright-core';
import { quiz } from './quiz.ts';
const shots = process.argv[2], salon = `#salon=chat-${Math.random().toString(36).slice(2)}`;
const browser = await chromium.launch({ channel: 'msedge', args: ['--mute-audio'] });
async function join(name: string, starter: string): Promise<Page> {
  const page = await (await browser.newContext({ viewport: { width: 1100, height: 760 } })).newPage();
  page.on('pageerror', e => { console.log(`[${name}] ERREUR`, e.message); process.exitCode = 1; });
  await page.goto(`${process.env.BASE ?? 'http://localhost:5199'}/${salon}`);
  await page.getByRole('button', { name: 'Nouvelle partie' }).click();
  await page.getByLabel('Ton nom').fill(name);
  await quiz(page, starter);
  await page.getByRole('button', { name: /Commencer/ }).click();
  await page.locator('nav').waitFor({ timeout: 60_000 });
  return page;
}
const a = await join('Alpha', 'Bulbizarre'), b = await join('Beta', 'Carapuce');
for (const p of [a, b]) await p.waitForFunction(() => (window as any).game.remotes.size === 1, undefined, { timeout: 60_000 });

// Alpha ouvre le chat au clavier : marcher ne tape rien, taper ne fait pas marcher.
await a.locator('canvas').click();
await a.keyboard.press('KeyT');
await a.getByLabel('Message').waitFor();
const at = await a.evaluate(() => ({ ...(window as any).game.save.pos }));
await a.keyboard.type('salut Beta, on se fait un duel ?');
await a.keyboard.press('Enter');
await b.locator('.chat .lines').getByText('on se fait un duel').waitFor({ timeout: 20_000 });
assert.deepEqual(await a.evaluate(() => ({ ...(window as any).game.save.pos })), at);
await b.screenshot({ path: `${shots}/chat-lu.png` });

// Un badge gagne : annonce chez Beta, sans le nom de l'arene.
await a.evaluate(() => { const g = (window as any).game; g.save.badges.push('vol'); g.progressed(); });
const feat = b.locator('.chat .lines li[data-feat=true]');
await feat.waitFor({ timeout: 20_000 });
assert.equal(await feat.innerText(), 'Alpha a gagné son 1er badge !');
await b.screenshot({ path: `${shots}/chat-exploit.png` });

// Beta ouvre l'historique avec la bulle.
await b.getByRole('button', { name: 'Ouvrir le chat' }).click();
await b.getByLabel('Message').fill('bravo !');
await b.getByRole('button', { name: 'Envoyer' }).click();
await a.locator('.chat .lines').getByText('bravo !').waitFor({ timeout: 20_000 });
await a.keyboard.press('KeyT');
await a.screenshot({ path: `${shots}/chat-historique.png` });
await a.keyboard.press('Escape');

// Beta en plein combat : le chat et les annonces passent devant l'ecran de combat.
await b.evaluate(() => (window as any).game.meetWild());
await b.locator('.battle').waitFor();
await a.evaluate(() => { const g = (window as any).game; g.save.badges.push('roche'); g.progressed(); g.sendChat('tu combats quoi ?'); });
const top = async (text: string) => { const line = b.locator('.chat .lines li', { hasText: text }); await line.waitFor({ timeout: 20_000 }); const r = (await line.boundingBox())!; return b.evaluate(([x, y, t]) => !!document.elementFromPoint(x as number, y as number)?.closest('.chat')?.textContent?.includes(t as string), [r.x + r.width / 2, r.y + r.height / 2, text]); };
assert.ok(await top('2e badge'), 'annonce visible en combat');
assert.ok(await top('tu combats quoi'), 'message visible en combat');
await b.keyboard.press('KeyT');
await b.getByLabel('Message').fill('un Étourmi');
await b.keyboard.press('Enter');
await a.locator('.chat .lines').getByText('un Étourmi').waitFor({ timeout: 20_000 });
await b.screenshot({ path: `${shots}/chat-combat.png` });
await browser.close();
console.log('OK : chat et exploit annoncé, aussi en combat');
