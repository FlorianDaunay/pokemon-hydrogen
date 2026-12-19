/** Resumes des joueurs, sur le site construit servi sous sa vraie adresse et avec un faux GitHub : message, case, envoi, page admin. `npm run build`, puis `node test/e2e/stats.ts <dossier>`. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { quiz } from './quiz.ts';

const shots = process.argv[2], SITE = 'https://floriandaunay.github.io/pokemon-hydrogen/';
/** Le pack local, avec un faux jeton et un numero de version 5. */
function fakePack(): Buffer {
  const old = fs.readFileSync('packs/hydrogen.pack'), n = old.readUInt32LE(0), index = JSON.parse(old.toString('utf8', 4, 4 + n)), data = old.subarray(4 + n), extra: Buffer[] = [];
  let at = data.length;
  for (const [k, v] of [['data/pack.json', '{"version":5}'], ['data/stats-token.txt', 'faux-jeton']]) { const b = Buffer.from(v); index[k] = [at, b.length]; at += b.length; extra.push(b); }
  const head = Buffer.from(JSON.stringify(index)), size = Buffer.alloc(4);
  size.writeUInt32LE(head.length);
  return Buffer.concat([size, head, data, ...extra]);
}
const browser = await chromium.launch({ channel: 'msedge', args: ['--mute-audio'] });
const context = await browser.newContext({ viewport: { width: 1280, height: 800 } }), files = new Map<string, string>(), TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
await context.route(`${SITE}**`, r => {
  let f = decodeURIComponent(new URL(r.request().url()).pathname.replace('/pokemon-hydrogen/', ''));
  if (!f || f.endsWith('/')) f += 'index.html';
  const p = path.join('dist', f);
  return fs.existsSync(p) ? r.fulfill({ body: fs.readFileSync(p), contentType: TYPES[path.extname(p)] ?? 'application/octet-stream' }) : r.fulfill({ status: 404 });
});
await context.route('https://api.github.com/**', r => {
  const q = r.request(), p = new URL(q.url()).pathname.split('/contents/')[1], json = (status: number, body: unknown) => r.fulfill({ status, json: body, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
  if (q.method() === 'OPTIONS') return json(204, {});
  if (q.headers().authorization !== 'Bearer faux-jeton') return json(401, {});
  if (q.method() === 'DELETE') { files.delete(p); return json(200, {}); }
  if (q.method() === 'PUT') { files.set(p, Buffer.from(q.postDataJSON().content, 'base64').toString('utf8')); return json(201, {}); }
  if (p === 'joueurs') return json(200, [...files.keys()].map(k => ({ name: k.split('/')[1], type: 'file', sha: k + files.get(k)!.length })));
  return files.has(p) ? json(200, { sha: 'x', content: Buffer.from(files.get(p)!).toString('base64') }) : json(404, {});
});
const page = await context.newPage();
page.on('pageerror', e => { console.log('ERREUR', e.message); process.exitCode = 1; });
await page.clock.install();
await page.goto(`${SITE}#salon=stats-${Math.random().toString(36).slice(2)}`);
await page.locator('input[type=file]').first().setInputFiles({ name: 'hydrogen.pack', mimeType: '', buffer: fakePack() });
await page.getByText('Version 5, à jour').waitFor();
await page.getByRole('button', { name: 'Nouvelle partie' }).click();
await page.getByLabel('Ton nom').fill('Zoé');
await quiz(page);
await page.getByRole('button', { name: /Commencer/ }).click();
await page.getByText('Participer au classement des joueurs ?').waitFor({ timeout: 60_000 });
await page.screenshot({ path: `${shots}/s1-message.png` });
await page.clock.fastForward(150_000);
assert.equal(files.size, 0, 'rien ne part avant la réponse');
await page.getByRole('button', { name: 'D’accord' }).click();
await page.getByRole('button', { name: 'Options' }).click();
assert.ok(await page.getByLabel('Participer au classement').isChecked());
await page.screenshot({ path: `${shots}/s2-options.png` });
for (let i = 0; i < 20 && !files.size; i++) { await page.clock.fastForward(61_000); await page.waitForTimeout(300); }
assert.equal(files.size, 1, 'un résumé envoyé');
const [sent] = [...files.values()].map(x => JSON.parse(x));
assert.deepEqual([sent.name, sent.badges, sent.party.length, sent.pack], ['Zoé', 0, 1, 5]);
console.log('message, accord, envoi :', [...files.keys()][0].replace(/[0-9a-f]{8}-[0-9a-f-]+/, '…'));

// La page admin, avec d'autres joueurs inventes, un nom piege et un fichier abime.
const now = Date.now(), H = 3600_000, fake = (id: string, name: string, more: object) => files.set(`joueurs/${id}.json`, JSON.stringify({ ...sent, id, name, ...more }));
fake('a', 'Maxime', { at: now - 26 * H, createdAt: now - 400 * H, playSeconds: 92_000, badges: 8, league: 2, dex: { seen: 410, caught: 221 }, quests: { started: 40, done: 31 }, money: 182_300, look: 'heroine', shinies: 3, legendaries: 6, ace: { species: 'garchomp', level: 73, shiny: false, power: 1900 }, box: 64, place: 'Métropole', pack: 4, party: ['charizard', 'gengar', 'lucario', 'garchomp', 'milotic', 'tyranitar'].map((species, i) => ({ species, level: 68 + i, shiny: i === 1 })), battles: { since: now - 90 * H, won: 412, lost: 17, caught: 188, duelsWon: 9, duelsLost: 4 } });
fake('b', '<img src=x onerror=alert(1)>', { at: now - 3 * H, playSeconds: 14_000, badges: 3, pack: 5 });
for (const [i, [name, badges, species, level]] of ([['Inès', 8, 'lucario', 62], ['Tom', 6, 'gyarados', 49], ['Sacha-le-Grand', 5, 'ampharos', 41], ['Nora', 2, 'luxio', 22]] as const).entries())
  fake(`p${i}`, name, { at: now - (i * 7 + 1) * H, playSeconds: 60_000 - i * 9000, badges, look: i % 2 ? 'hero' : 'heroine', dex: { seen: 200 - i * 30, caught: 120 - i * 25 }, quests: { started: 20, done: 14 - i * 3 }, shinies: i % 2, ace: { species, level, shiny: false, power: level * 20 }, party: [{ species, level, shiny: false }, { species: 'gengar', level: level - 2, shiny: false }], battles: { since: now - 90 * H, won: 150 - i * 30, lost: 9, caught: 70 - i * 10, duelsWon: 2 - i % 3, duelsLost: 1 } });

// Le classement en jeu.
await page.getByRole('button', { name: 'Options' }).click();
await page.clock.fastForward(601_000);
await page.locator('.corner li').nth(3).waitFor();
assert.deepEqual(await page.locator('.corner .rank').allInnerTexts(), ['1', '2', '3', '7'], 'trois premiers et moi');
await page.waitForTimeout(800);
await page.screenshot({ path: `${shots}/s4-coin.png` });
await page.getByRole('button', { name: 'Replier le classement' }).click();
await page.getByText('7ᵉ sur 7').waitFor();
await page.getByTitle('Voir tout le classement').click();
await page.locator('.podium .step').nth(2).waitFor();
await page.waitForTimeout(800);
await page.screenshot({ path: `${shots}/s5-classement.png` });
await page.getByRole('tab', { name: 'Pokédex' }).click();
await page.locator('.step[data-n="1"]').click();
await page.getByText('Son Ace').waitFor();
await page.waitForTimeout(500);
await page.screenshot({ path: `${shots}/s6-fiche.png` });
await page.setViewportSize({ width: 390, height: 800 });
await page.getByRole('button', { name: 'Retour au classement' }).click();
await page.waitForTimeout(500);
await page.screenshot({ path: `${shots}/s7-telephone.png` });
await page.setViewportSize({ width: 1280, height: 800 });
await page.keyboard.press('Escape');
console.log('classement : coin, podium, fiche');
files.set('joueurs/c.json', '{"v":1');
const admin = await context.newPage();
admin.on('pageerror', e => { console.log('ERREUR', e.message); process.exitCode = 1; });
admin.on('dialog', () => { console.log('ERREUR code exécuté'); process.exitCode = 1; });
await admin.goto(`${SITE}admin/`);
assert.equal(await admin.locator('table').count(), 0);
await admin.getByLabel(/Jeton de lecture/).fill('mauvais'); await admin.getByRole('button', { name: 'Ouvrir' }).click();
await admin.getByText('Jeton refusé').waitFor();
await admin.getByLabel(/Jeton de lecture/).fill('faux-jeton'); await admin.getByRole('button', { name: 'Ouvrir' }).click();
await admin.getByRole('button', { name: 'Maxime' }).click();
await admin.getByText('412 gagnés, 17 perdus').waitFor();
await admin.getByText('1 fichier(s) illisible(s)').waitFor();
assert.equal(await admin.locator('td img[src=x]').count(), 0);
await admin.waitForTimeout(500);
await admin.screenshot({ path: `${shots}/s3-admin.png` });
await admin.getByRole('button', { name: /Badges/ }).click();
assert.match(await admin.locator('tbody tr').first().innerText(), /Maxime/);
await admin.reload();
await admin.getByRole('button', { name: 'Maxime' }).waitFor();
await admin.getByRole('button', { name: 'Oublier le jeton' }).click();
await admin.reload();
await admin.getByLabel(/Jeton de lecture/).waitFor();
// Ne plus participer retire la ligne.
await page.getByRole('button', { name: 'Options' }).click();
const mine = files.size;
await page.getByLabel('Participer au classement').uncheck();
for (let i = 0; i < 30 && files.size === mine; i++) await page.waitForTimeout(100);
assert.equal(files.size, mine - 1, 'ligne retirée');
await browser.close();
console.log('Stats : OK');
