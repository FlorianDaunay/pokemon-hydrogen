/** Editeur dans Edge : equipes, apparitions, carte. Les fichiers de content/ sont remis en etat a la fin. Meme usage que two-players.ts. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium } from 'playwright-core';
import { quiz } from './quiz.ts';

const shots = process.argv[2], BASE = process.env.BASE ?? 'http://localhost:5173';
const files = ['trainers.json', 'encounters.json', 'maps/atomia.json'].map(f => `content/${f}`), before = files.map(f => fs.readFileSync(f, 'utf8'));
const read = (i: number) => JSON.parse(fs.readFileSync(files[i], 'utf8'));
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await (await browser.newContext({ viewport: { width: 1500, height: 900 } })).newPage();
  page.setDefaultTimeout(30_000);
  page.on('pageerror', e => { console.log('ERREUR', e.message); process.exitCode = 1; });
  page.on('console', m => { if (m.type() === 'error' && !m.text().includes('404')) { console.log('ERREUR', m.text()); process.exitCode = 1; } });
  page.on('dialog', d => void d.accept());
  const shot = (n: string) => page.screenshot({ path: `${shots}/ed-${n}.png` });
  const keep = async () => { await page.getByRole('button', { name: 'Enregistrer' }).click(); await page.getByText(/Enregistré à/).waitFor(); };
  const tab = (name: string) => page.locator('header .tabs').getByRole('button', { name }).click();

  // 1. Equipes : un dresseur a trois paliers, retrouve identique apres rechargement.
  await page.goto(`${BASE}/editeur.html#equipes`);
  await page.getByRole('button', { name: /Gamin Tom/ }).click();
  await shot('1-equipes');
  await page.getByRole('button', { name: 'Nouveau dresseur' }).click();
  await page.getByLabel('Nom', { exact: true }).fill('Essai');
  await page.getByLabel('Identifiant').fill('Essai é 1');
  await page.getByLabel('Identifiant').blur();
  await page.getByRole('button', { name: 'Dupliquer ce palier' }).first().click();
  await page.getByRole('button', { name: 'Dupliquer ce palier' }).last().click();
  const card = page.locator('.moncard').last();
  await card.getByLabel('Espèce').fill('carchacrok');
  await card.getByLabel('Niveau').fill('45');
  await card.getByLabel('Niveau').blur();
  await card.getByLabel('Attaque 1').fill('Séisme');
  await card.getByLabel('Attaque 2').fill('Surf');
  assert.equal(await card.getByLabel('Attaque 1').getAttribute('data-odd'), 'false');
  assert.equal(await card.getByLabel('Attaque 2').getAttribute('data-odd'), 'false');
  await card.getByLabel('Attaque 3').fill('Aéroblast');
  assert.equal(await card.getByLabel('Attaque 3').getAttribute('data-odd'), 'true', 'attaque impossible signalée');
  await card.getByLabel('Objet tenu').fill('Restes');
  await card.getByText('Chromatique').click();
  await card.getByText('IV et EV').click();
  await card.getByLabel('EV Vit').fill('252');
  await card.getByLabel('EV Vit').blur();
  await card.scrollIntoViewIfNeeded();
  await shot('2-dresseur');
  await keep();
  const t = read(0).find((x: any) => x.id === 'essai-e-1');
  assert.deepEqual(t.tiers.map((k: any) => k.badges), [0, 1, 2]);
  assert.deepEqual(t.tiers[2].team, [{ species: 'garchomp', level: 45, moves: ['earthquake', 'surf', 'aeroblast'], item: 'leftovers', shiny: true, evs: { spe: 252 } }]);
  assert.deepEqual(read(0).slice(0, -1), JSON.parse(before[0]), 'les autres dresseurs ne changent pas');
  await page.reload();
  await page.getByRole('button', { name: /Gamin Essai/ }).click();
  assert.equal(await page.locator('.moncard').last().getByLabel('Espèce').inputValue(), 'Carchacrok');

  // 2. Apparitions : la Route 1 recoit ses propres taux, les autres lieux ne bougent pas.
  await tab('Apparitions');
  await page.getByRole('button', { name: /^Route 1 ?biome/ }).click();
  await shot('3-lieu');
  await page.getByRole('button', { name: 'Donner ses propres taux' }).click();
  await page.getByLabel('Taux', { exact: true }).first().fill('80');
  await page.getByLabel('Taux', { exact: true }).first().blur();
  await page.getByRole('button', { name: 'Ajouter une espèce' }).click();
  await page.getByLabel('Espèce').last().fill('Pikachu');
  await page.getByLabel('Moment').last().selectOption('nuit');
  assert.match(await page.locator('.odds tr').last().innerText(), /absent/);
  await page.getByLabel('Chances affichées pour').selectOption('nuit');
  assert.match(await page.locator('.odds tr').last().innerText(), /%/);
  await shot('4-apparitions');
  await keep();
  const e = read(1), old = JSON.parse(before[1]);
  assert.deepEqual(e.biomes, old.biomes);
  assert.equal(e.places['Route 1'].mons[0].rate, 80);
  assert.deepEqual(e.places['Route 1'].mons.at(-1), { species: 'pikachu', rate: 10, time: 'nuit' });
  await page.getByRole('button', { name: 'Revenir aux taux du biome' }).click();
  await keep();
  assert.equal(fs.readFileSync(files[1], 'utf8'), before[1], 'mise en page conservée');

  // 3. Carte.
  await tab('Carte');
  const map = page.getByLabel('Carte', { exact: true }).and(page.locator('canvas'));
  await map.waitFor();
  await page.waitForTimeout(4000);
  await shot('5-carte');
  const r = (await map.boundingBox())!, at = (cx: number, cy: number): [number, number] => [r.x + (cx - 300 + 0.5) * 20, r.y + (cy - 234 + 0.5) * 20];
  const was = JSON.parse(before[2]), row = (m: any, l: string, y: number, x0: number, x1: number) => m[l][y].slice(x0, x1);
  const spot: [number, number] = [was.spawns[0].x, was.spawns[0].y];
  assert.deepEqual(spot, [320, 249]);
  // Un trait d'eau, un arbre, une colline, puis on annule la colline.
  await page.getByRole('button', { name: 'Eau', exact: true }).click();
  await page.mouse.move(...at(306, 255)); await page.mouse.down(); await page.mouse.move(...at(311, 255)); await page.mouse.up();
  await page.locator('nav').getByRole('button', { name: 'Obstacles' }).click();
  await page.getByRole('button', { name: 'Arbre', exact: true }).click();
  await page.mouse.click(...at(307, 259));
  await page.locator('nav').getByRole('button', { name: 'Hauteur' }).click();
  await page.locator('nav').getByRole('button', { name: 'Rectangle' }).click();
  await page.mouse.move(...at(308, 262)); await page.mouse.down(); await page.mouse.move(...at(311, 264)); await page.mouse.up();
  await shot('6-dessin');
  await page.getByRole('button', { name: 'Annuler' }).click();
  // Copie d'une zone.
  await page.locator('nav').getByRole('button', { name: 'Sélection' }).click();
  await page.mouse.move(...at(306, 255)); await page.mouse.down(); await page.mouse.move(...at(311, 255)); await page.mouse.up();
  await page.keyboard.press('Control+c');
  await page.mouse.click(...at(306, 258));
  await page.keyboard.press('Escape');
  // Un personnage, deplace puis dote d'une replique.
  await page.locator('nav').getByRole('button', { name: 'Objets' }).click();
  await page.locator('nav').getByRole('button', { name: 'Personnage' }).click();
  await page.mouse.click(...at(314, 256));
  await page.mouse.move(...at(314, 256)); await page.mouse.down(); await page.mouse.move(...at(315, 257)); await page.mouse.up();
  await page.getByLabel('Répliques').fill('Salut !\n\nBelle journée.');
  await page.getByLabel('Répliques').blur();
  await page.waitForTimeout(1500);
  await shot('7-personnage');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await page.locator('.errors').waitFor();
  await shot('8-controle');
  const m = read(2);
  assert.equal(m.edited, true);
  assert.equal(row(m, 'terrain', 255, 306, 312), '~~~~~~');
  assert.equal(row(m, 'terrain', 258, 306, 312), '~~~~~~');
  assert.deepEqual(m.heights, was.heights, 'colline annulée');
  assert.deepEqual(m.npcs.at(-1), { id: 'habitant-1', char: 'pl2', x: 315, y: 257, dir: 'down', script: [{ say: 'Salut !' }, { say: 'Belle journée.' }] });
  assert.deepEqual(m.npcs.slice(0, -1), was.npcs);
  // Vue d'ensemble.
  await page.mouse.move(...at(320, 250));
  for (let i = 0; i < 12; i++) await page.mouse.wheel(0, 100);
  await page.waitForTimeout(800);
  await shot('9-region');

  // 4. « Jouer ici », puis rechargement du jeu au meme endroit quand l'editeur enregistre.
  const game = await page.context().newPage(), pos = () => game.evaluate(() => { const p = (window as any).game.save.pos; return [p.map, p.x, p.y]; });
  game.setDefaultTimeout(60_000);
  await game.goto(`${BASE}/#salon=editeur-${Math.random().toString(36).slice(2)}`);
  await game.getByRole('button', { name: 'Nouvelle partie' }).click();
  await game.getByLabel('Ton nom').fill('Test');
  await quiz(game);
  await game.getByRole('button', { name: /Commencer/ }).click();
  await game.locator('nav').waitFor();
  await game.goto(`${BASE}/?ici=atomia,309,256`);
  await game.locator('nav').waitFor();
  assert.deepEqual(await pos(), ['atomia', 309, 256]);
  await game.evaluate(() => { (window as any).avant = true; });
  await page.getByLabel('Identifiant').fill('voisin');
  await page.getByLabel('Identifiant').blur();
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await game.waitForFunction(() => !(window as any).avant && (window as any).game?.world.map.npcs.some((n: any) => n.id === 'voisin'));
  await game.locator('nav').waitFor();
  assert.deepEqual(await pos(), ['atomia', 309, 256]);
  assert.ok(await page.getByRole('button', { name: 'Annuler' }).isEnabled(), 'l’éditeur garde son historique');

  // 5. Partie : creee dans l'editeur, importee dans le jeu.
  await tab('Partie');
  await page.getByLabel('Nom du joueur').fill('Léa');
  await page.getByRole('button', { name: 'Platine, fille en été' }).click();
  await page.getByLabel('Argent').fill('12345');
  const sheet = page.locator('.moncard');
  await sheet.getByLabel('Espèce').fill('Carchacrok');
  await sheet.getByLabel('Niveau').fill('10');
  await sheet.getByLabel('Niveau').blur();
  assert.equal(await sheet.getByLabel('Niveau').inputValue(), '48', 'jamais sous le niveau d’évolution');
  await sheet.getByLabel('Attaque 1').fill('Séisme');
  await sheet.getByLabel('EV Attaque').fill('252');
  await sheet.getByLabel('EV Vitesse').fill('255');
  await sheet.getByLabel('EV PV').fill('100');
  await sheet.getByLabel('EV PV').blur();
  assert.equal(await sheet.getByLabel('EV PV').inputValue(), '3', 'total de 510 EV');
  await page.getByLabel('Lieu de départ').selectOption('centre@valence');
  assert.match(await page.locator('.problems').innerText(), /col encore fermé/);
  await page.locator('.badges').first().getByText('Gorges Anciennes').click();
  for (const b of ['Marais Salins', 'Plateau Cristallin', 'Port Alluvial']) await page.locator('.badges').first().getByText(b).click();
  assert.ok(!(await page.locator('.problems').allInnerTexts()).some(t => t.includes('col encore fermé')), 'quatre Badges ouvrent le col');
  await page.getByLabel('Ajouter un objet').fill('Master Ball');
  await page.getByLabel('Réaction en chaîne').selectOption({ label: 'Terminée' });
  await page.locator('.saves').evaluate(e => e.scrollTo(0, 0));
  await shot('10-partie');
  await page.getByRole('heading', { name: 'Quêtes' }).scrollIntoViewIfNeeded();
  await shot('11-partie-bas');
  const got = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Télécharger la partie' }).click();
  const path = await (await got).path();
  await game.goto(`${BASE}/#salon=editeur2-${Math.random().toString(36).slice(2)}`);
  await game.reload();
  game.on('dialog', d => void d.accept());
  const chooser = game.waitForEvent('filechooser');
  await game.getByRole('button', { name: 'Importer une sauvegarde' }).click();
  await (await chooser).setFiles(path);
  await game.locator('nav').waitFor();
  const save = await game.evaluate(() => JSON.parse(JSON.stringify((window as any).game.save)));
  assert.deepEqual([save.name, save.look, save.money, save.pos.map, save.home.map, save.badges.length, save.bag.masterball, save.quests.reaction], ['Léa', 'heroine', 12345, 'centre@valence', 'centre@valence', 4, 1, 3]);
  assert.deepEqual([save.party[0].species, save.party[0].moves[0].id, save.party[0].evs.spe], ['garchomp', 'earthquake', 255]);
  await game.waitForTimeout(1500);
  await game.screenshot({ path: `${shots}/ed-12-importee.png` });
  // Et retour : la partie du jeu s'ouvre dans l'editeur.
  const again = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Ouvrir une sauvegarde' }).click();
  await (await again).setFiles(path);
  await page.waitForTimeout(300);
  assert.equal(await page.getByLabel('Argent').inputValue(), '12345');
  console.log('OK');
} finally {
  await browser.close();
  files.forEach((f, i) => fs.writeFileSync(f, before[i]));
}
