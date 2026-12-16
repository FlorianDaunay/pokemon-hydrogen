/**
 * Les huit champions recoivent un nom (un element de la famille de leur badge) et une allure,
 * a la place de la silhouette « template » et du nom « ??? ». `node tools/atomia/champions.ts`, une seule fois.
 * Les repliques donnaient deja le genre de quatre d'entre eux (« enferme », « dilue », « deracine », « fissure »).
 */
import fs from 'node:fs';

interface Champ { id: string; name: string; look: Record<string, string> }

const CHAMPS: Champ[] = [
  // Metalloide (germanium). Vol et Roche : aviateur de crete, toujours dehors.
  { id: 'cristallin', name: 'Germain', look: { body: 'homme', size: 'normal', eyes: 'vif', mark: 'rousseur', hair: 'meche', back: 'court', hair1: '#4a3528', hair2: '#7a4a2a', skin: '#f2bd94', iris: '#5a3a24',
    top: 'blouson', top1: '#7b5336', top2: '#c9b28a', bottom1: '#4a4f5c', shoes: 'bottes', shoes1: '#2c2f38', gloves: 'gants', gloves1: '#7b5336', hat: 'lunettes', hat1: '#c9b28a', hat2: '#3f9fb5', neck: 'echarpe', neck1: '#a83232' } },
  // Halogene (astate). Poison et Eau : chercheur qui preleve l'eau des marais.
  { id: 'salins', name: 'Astor', look: { body: 'homme', size: 'grand', eyes: 'dur', hair: 'plaque', back: 'court', hair1: '#2b2730', hair2: '#3f9fb5', skin: '#f2bd94', iris: '#3f9fb5',
    top: 'blouse', top1: '#f2efe6', top2: '#6f4a9c', bottom1: '#2b3a67', shoes: 'bottes', shoes1: '#2f8f9d', gloves: 'longs', gloves1: '#6f4a9c', face: 'lunettes', face1: '#2c2f38' } },
  // Metaux pauvres (etain). Sol et Plante : jardinier jovial.
  { id: 'alluvial', name: 'Étienne', look: { body: 'costaud', size: 'normal', eyes: 'doux', mark: 'joues', beard: 'courte', hair: 'court', back: 'court', hair1: '#9a9aa6', hair2: '#e8e4da', skin: '#b0744a', iris: '#2f6f4f',
    top: 'chemise', top1: '#6b9a3a', top2: '#f2efe6', bottom: 'large', bottom1: '#7b5336', shoes: 'bottes', shoes1: '#4a4f5c', gloves: 'gants', gloves1: '#c9b28a', hat: 'paille', hat1: '#c9b28a', hat2: '#6b9a3a', neck: 'foulard', neck1: '#e2622b' } },
  // Lanthanide (cerium). Spectre et Tenebres : dame du manoir, lueurs dans le noir.
  { id: 'gorges', name: 'Cérine', look: { body: 'femme', size: 'grand', eyes: 'doux', hair: 'raie', back: 'tres', hair1: '#e8e4da', hair2: '#7c4fa8', skin: '#ffe3cc', iris: '#7c4fa8',
    top: 'robe', top1: '#2c2f38', top2: '#6f4a9c', bottom: 'longue', bottom1: '#2c2f38', shoes: 'souliers', shoes1: '#2c2f38', gloves: 'longs', gloves1: '#6f4a9c', cape: 'longue', cape1: '#6f4a9c', neck: 'collier', neck1: '#f0b429' } },
  // Alcalino-terreux (magnesium). Normal et Combat : colosse qui fonce tout droit.
  { id: 'calcaires', name: 'Magnus', look: { body: 'costaud', size: 'grand', eyes: 'dur', mark: 'balafre', beard: 'bouc', hair: 'heriss', back: 'court', hair1: '#2b2730', hair2: '#2b2730', skin: '#8a5636', iris: '#2b2730',
    top: 'debardeur', top1: '#f2efe6', top2: '#a83232', bottom: 'large', bottom1: '#2c2f38', shoes: 'baskets', shoes1: '#a83232', gloves: 'gants', gloves1: '#a83232', hat: 'bandeau', hat1: '#a83232', hat2: '#f2efe6' } },
  // Alcalin (natrium, le sodium). Feu et Electrik : ingenieure de la centrale, cheveux dresses.
  { id: 'alcalins', name: 'Natalia', look: { body: 'femme', size: 'normal', eyes: 'vif', mark: 'suie', hair: 'sauvage', back: 'queue', hair1: '#e0672f', hair2: '#f0b429', skin: '#ffd6b5', iris: '#b8862b',
    top: 'combi', top1: '#f0b429', top2: '#2c2f38', bottom1: '#2c2f38', shoes: 'bottes', shoes1: '#2c2f38', gloves: 'gants', gloves1: '#2c2f38', badge: 'eclair', badge1: '#e2622b', hat: 'lunettes', hat1: '#2c2f38', hat2: '#e2622b' } },
  // Metal de transition (titane). Acier et Psy : elegante et calme, attire tout a elle.
  { id: 'metallique', name: 'Titania', look: { body: 'femme', size: 'grand', eyes: 'normal', hair: 'balayee', back: 'carre', hair1: '#2b2730', hair2: '#7c4fa8', skin: '#f2bd94', iris: '#7c4fa8',
    top: 'costume', top1: '#8b909c', top2: '#6f4a9c', bottom1: '#4a4f5c', shoes: 'souliers', shoes1: '#2c2f38', gloves: 'gants', gloves1: '#f2efe6', shoulders: 'epaulettes', badge1: '#d06a94', face: 'lunettes', face1: '#8b909c' } },
  // Gaz noble (xenon). Glace et Dragon : distante, rien ne la fait reagir.
  { id: 'aurore', name: 'Xénia', look: { body: 'femme', size: 'grand', eyes: 'normal', hair: 'balayee', back: 'chignon', hair1: '#3f9fb5', hair2: '#e8e4da', skin: '#ffe3cc', iris: '#3f9fb5',
    top: 'manteau', top1: '#f2efe6', top2: '#2f8f9d', bottom1: '#2b3a67', shoes: 'bottes', shoes1: '#f2efe6', gloves: 'gants', gloves1: '#2f8f9d', shoulders: 'fourrure', badge1: '#f2efe6', cape: 'courte', cape1: '#2f8f9d' } },
];

const charId = (c: Champ) => c.name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const fail = (t: string): never => { console.error(t); process.exit(1); };

// Personnages : le fichier est reecrit comme le fait l'editeur.
const CHARS = 'content/characters.json', chars = JSON.parse(fs.readFileSync(CHARS, 'utf8')) as Record<string, unknown>;
for (const c of CHAMPS) if (charId(c) in chars) fail(`Le personnage ${charId(c)} existe déjà : le script a déjà tourné ?`);

// Dresseurs et cartes : remplacement exact, pour garder la mise en forme.
const once = (text: string, from: string, to: string, where: string): string => {
  const n = text.split(from).length - 1;
  if (n !== 1) fail(`${where} : ${n} occurrence(s) de ${JSON.stringify(from)} au lieu d'une.`);
  return text.replace(from, to);
};
let trainers = fs.readFileSync('content/trainers.json', 'utf8');
const maps = new Map<string, string>();
for (const c of CHAMPS) {
  trainers = once(trainers, `"id": "${c.id}",\n  "name": "???",\n  "class": "Champion",\n  "char": "template",`, `"id": "${c.id}",\n  "name": "${c.name}",\n  "class": "Champion",\n  "char": "${charId(c)}",`, 'trainers.json');
  const file = `content/maps/arene-${c.id}.json`, text = fs.readFileSync(file, 'utf8');
  maps.set(file, once(text, `"id": "champion",\n   "char": "template",`, `"id": "champion",\n   "char": "${charId(c)}",`, file));
}

for (const c of CHAMPS) chars[charId(c)] = { name: c.name, look: c.look };
fs.writeFileSync(CHARS, JSON.stringify(chars, null, 1) + '\n');
fs.writeFileSync('content/trainers.json', trainers);
for (const [f, t] of maps) fs.writeFileSync(f, t);
console.log(`Champions : ${CHAMPS.map(c => `${c.name} (${c.id})`).join(', ')}.`);
