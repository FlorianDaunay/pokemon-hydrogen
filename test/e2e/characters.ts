/** Onglet Personnages de l'editeur dans Edge. content/characters.json est remis en etat a la fin. Meme usage que editor.ts. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium } from 'playwright-core';

const shots = process.argv[2], BASE = process.env.BASE ?? 'http://localhost:5173', file = 'content/characters.json';
const before = fs.readFileSync(file, 'utf8'), read = () => JSON.parse(fs.readFileSync(file, 'utf8'));
const browser = await chromium.launch({ channel: 'msedge' });
try {
  const page = await (await browser.newContext({ viewport: { width: 1500, height: 900 } })).newPage();
  page.setDefaultTimeout(30_000);
  page.on('pageerror', e => { console.log('ERREUR', e.message); process.exitCode = 1; });
  page.on('console', m => { if (m.type() === 'error' && !m.text().includes('404')) { console.log('ERREUR', m.text()); process.exitCode = 1; } });
  page.on('dialog', d => void d.accept());
  const shot = (n: string) => page.screenshot({ path: `${shots}/pe-${n}.png` });
  const button = (name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });
  const keep = async () => { await button('Enregistrer').click(); await page.getByText(/Enregistré à/).waitFor(); };

  await page.goto(`${BASE}/editeur.html#personnages`);
  await button(/^Irida/).click();
  await shot('1-corps');
  // Utilisee par un dresseur : ne se supprime pas.
  await button('Supprimer').click();
  await page.getByRole('alert').filter({ hasText: 'trainers.json' }).waitFor();
  for (const [i, g] of ['Cheveux', 'Vêtements', 'Accessoires'].entries()) { await button(g).click(); await shot(`${i + 2}-${g}`); }

  // Creation, choix, verrou, tirage, annulation.
  await button('Nouveau personnage').click();
  await page.getByLabel('Nom', { exact: true }).fill('Essai');
  await page.getByLabel('Identifiant').fill('Essai é');
  await page.getByLabel('Identifiant').blur();
  await button(/^Essai ?essai-e$/).waitFor();
  await button('Cheveux').click();
  await page.getByRole('region', { name: 'Coupe', exact: true }).getByRole('button', { name: 'Crête' }).click();
  await page.getByLabel('Garder : Coupe', { exact: true }).check();
  await button('Mélanger au hasard').click();
  await button('Mélanger au hasard').click();
  await button('Annuler').click();
  await button('Rétablir').click();
  await shot('5-nouveau');
  await keep();
  const all = read(), old = JSON.parse(before);
  assert.equal(all['essai-e'].name, 'Essai');
  assert.equal(all['essai-e'].look.hair, 'crete', 'le choix gardé survit au tirage');
  delete all['essai-e'];
  assert.deepEqual(all, old, 'les autres personnages ne changent pas');

  // Visible dans l'onglet Equipes, puis supprime.
  await button('Équipes').click();
  await button('Changer l’apparence').click();
  await button('essai-e').waitFor();
  await button('Personnages').click();
  await button(/^Essai ?essai-e$/).click();
  await button('Supprimer').click();
  await button(/^Essai ?essai-e$/).waitFor({ state: 'detached' });
  await keep();
  assert.deepEqual(read(), old);
  console.log('OK personnages');
} finally {
  await browser.close();
  fs.writeFileSync(file, before);
}
