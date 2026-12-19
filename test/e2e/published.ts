/** Site construit (`npx vite build && npx vite preview --port 5198`) : import du pack, partie, export puis import de la sauvegarde. */
import fs from 'node:fs';
import { chromium } from 'playwright-core';
import { quiz } from './quiz.ts';

const tmp = process.argv[2];
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext()).newPage();
page.on('pageerror', e => { console.log('ERREUR', e.message); process.exitCode = 1; });
page.on('console', m => { if (m.text().includes('Pas de musique')) { console.log('ERREUR', m.text()); process.exitCode = 1; } });
// Ecoute la sortie audio : le site publie n'expose pas la musique.
await page.addInitScript(() => {
  const connect = AudioNode.prototype.connect as (n: AudioNode) => AudioNode;
  (AudioNode.prototype as any).connect = function (this: AudioNode, to: AudioNode) { if (to === this.context.destination) { const a = this.context.createAnalyser(); connect.call(this, a); (window as any).ear = a; } return connect.call(this, to); };
});
page.on('dialog', d => void d.accept());
const url = `http://localhost:5198/#salon=pub-${Math.random().toString(36).slice(2)}`;
await page.goto(url);
await page.getByText('Première visite').waitFor();
const files = page.locator('input[type=file]');
await files.setInputFiles({ name: 'x.pack', mimeType: '', buffer: Buffer.from('nimporte quoi') });
await page.getByText("n'est pas un pack").waitFor();
// Version 1 : refusee. Version 3 (avant les cris) : jouable, le menu dit ce qui manque et permet d'en changer.
const old = fs.readFileSync('packs/hydrogen.pack'), head = 4 + old.readUInt32LE(0);
const index = JSON.parse(old.toString('utf8', 4, head)), [at, size] = index['data/pack.json'] ?? [0, 0], now = new RegExp(`^Version ${size ? JSON.parse(old.toString('utf8', head + at, head + at + size)).version : 4}`);
const rename = (a: string, b: string) => { const c = Buffer.from(old); c.write(old.toString('utf8', 4, head).replaceAll(a, b), 4); return { name: 'ancien.pack', mimeType: '', buffer: c }; };
await files.setInputFiles(rename('"sol/sylve', '"sol/xxxxx'));
await page.getByText('Ce pack est en version 1').waitFor();
await files.setInputFiles(rename('"son/cri', '"son/xxx'));
await page.getByText('il te manque les cris').waitFor();
await page.screenshot({ path: `${tmp}/ancien-pack.png` });
await page.locator('input[accept=".pack"]').setInputFiles('packs/hydrogen.pack');
await page.getByText(now).waitFor();
await page.reload();
await page.getByText(now).waitFor();
await page.getByRole('button', { name: 'Nouvelle partie' }).click();
await page.getByLabel('Ton nom').fill('Pote');
await quiz(page);
await page.getByRole('button', { name: /Commencer/ }).click();
await page.locator('nav').waitFor({ timeout: 60_000 });
await page.waitForFunction(() => { const a = (window as any).ear; if (!a) return false; const b = new Float32Array(2048); a.getFloatTimeDomainData(b); return b.some(v => Math.abs(v) > 0.005); }, undefined, { timeout: 20_000 });
await page.getByRole('button', { name: 'Sauvegarde' }).click();
const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Exporter/ }).click()]);
await dl.saveAs(`${tmp}/export.json`);
await page.reload();
const save = page.locator('input[accept*=json]');
await save.setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"version":1}') });
await page.getByText('Sauvegarde abîmée').waitFor();
await page.getByRole('button', { name: /Continuer/ }).waitFor();
await save.setInputFiles(`${tmp}/export.json`);
await page.locator('nav').waitFor({ timeout: 60_000 });
// Deuxieme onglet du meme navigateur : refuse tant que le premier est ouvert.
const second = await page.context().newPage();
await second.goto(url);
await second.getByText('déjà ouvert').waitFor();
await browser.close();
console.log('OK');
