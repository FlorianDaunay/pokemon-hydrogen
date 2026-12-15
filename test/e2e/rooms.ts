/** Photographie les interieurs : node test/e2e/rooms.ts <dossier> [debut du nom du batiment] [telephone]. Meme usage que two-players.ts. */
import { chromium } from 'playwright-core';
import { quiz } from './quiz.ts';

const [shots, only = '', phone] = process.argv.slice(2);
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 } })).newPage();
page.setDefaultTimeout(30_000);
page.on('pageerror', e => { console.log('ERREUR', e.message); process.exitCode = 1; });
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('404')) { console.log('ERREUR', m.text()); process.exitCode = 1; } });
await page.goto(`${process.env.BASE ?? 'http://localhost:5173'}/#salon=pieces-${Math.random().toString(36).slice(2)}`);
await page.getByRole('button', { name: 'Nouvelle partie' }).click();
await page.getByLabel('Ton nom').fill('Solo');
await quiz(page);
await page.getByRole('button', { name: /Commencer/ }).click();
await page.locator('nav').waitFor({ timeout: 60_000 });
const ids = await page.evaluate(`(async () => { const { MAPS } = await import('/src/game/places.ts'); return Object.values(MAPS).filter(m => m.house && m.id.startsWith(${JSON.stringify(only)})).map(m => m.id); })()`) as string[];
for (const id of ids) {
  await page.evaluate(`(async () => { const { MAPS } = await import('/src/game/places.ts'), s = MAPS[${JSON.stringify(id)}].spawns[0]; await window.game.travel({ map: ${JSON.stringify(id)}, x: s.x, y: s.y, dir: 'up' }); })()`);
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${shots}/r-${id.replace('/', '_')}${phone ? '-tel' : ''}.png` });
}
await browser.close();
console.log(`${ids.length} pièces`);
