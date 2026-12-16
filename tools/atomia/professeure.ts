/**
 * La professeure du Quartier Atome-Sud recoit un nom, Hélia (l'helium, qui suit l'hydrogene), et une allure,
 * a la place de la silhouette « template ». `node tools/atomia/professeure.ts`, une seule fois.
 * Chercheuse de terrain un peu distraite : blouse ouverte, lunettes, chignon qui tient a peine.
 */
import fs from 'node:fs';

const ID = 'helia', NAME = 'Hélia';
const LOOK = { body: 'femme', size: 'normal', eyes: 'doux', mark: 'rousseur', hair: 'sauvage', back: 'chignon', hair1: '#a8672f', hair2: '#d9a441', skin: '#ffd6b5', iris: '#3a66b0',
  top: 'blouse', top1: '#f2efe6', top2: '#3f9fb5', bottom: 'jupe', bottom1: '#2b3a67', shoes: 'souliers', shoes1: '#7b5336', badge: 'atome', badge1: '#2f8f9d', face: 'lunettes', face1: '#7b5336', neck: 'foulard', neck1: '#f0b429' };

const fail = (t: string): never => { console.error(t); process.exit(1); };

const CHARS = 'content/characters.json', chars = JSON.parse(fs.readFileSync(CHARS, 'utf8')) as Record<string, unknown>;
if (ID in chars) fail(`Le personnage ${ID} existe déjà : le script a déjà tourné ?`);

// Carte : remplacement exact, pour garder la mise en forme.
const MAP = 'content/maps/atomia.json', text = fs.readFileSync(MAP, 'utf8'), from = `"id": "professeure",\n   "char": "template",`;
const n = text.split(from).length - 1;
if (n !== 1) fail(`${MAP} : ${n} occurrence(s) de la professeure au lieu d'une.`);

chars[ID] = { name: NAME, look: LOOK };
fs.writeFileSync(CHARS, JSON.stringify(chars, null, 1) + '\n');
fs.writeFileSync(MAP, text.replace(from, `"id": "professeure",\n   "char": "${ID}",`));
console.log(`${NAME} est en place.`);
