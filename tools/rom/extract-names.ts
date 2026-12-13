/** Extrait les noms francais officiels depuis Pokemon Blanche vers packs/data/names-fr.json. */
import fs from 'node:fs';
import { openRoms } from './nds.ts';
import { readGen5Messages } from './text.ts';

// Indices des banques de messages dans a/0/0/2 (Blanche FR), trouves en cherchant des chaines connues.
const MSG_SPECIES = 70; // noms des especes, index = numero national
const MSG_MOVES = 203; // noms des attaques
const MSG_MOVE_DESCRIPTIONS = 202; // descriptions des attaques (meme ordre)
const MSG_ITEMS = 54; // noms des objets
const MSG_ITEM_DESCRIPTIONS = 53; // descriptions des objets (meme ordre)
const MSG_ABILITIES = 182; // noms des talents
const MSG_ABILITY_DESCRIPTIONS = 183; // descriptions des talents (meme ordre)
const MSG_NATURES = 24; // noms des natures
const MSG_TYPES = 199; // noms des types

const white = openRoms('roms').get('white');
if (!white) throw new Error('ROM Pokemon Blanche introuvable dans roms/');
const banks = white.narc('a/0/0/2');
const load = (i: number): string[] => readGen5Messages(banks[i]);

const texts = (i: number): string[] => load(i).map((s, n) => (n === 0 ? '' : s.replace(/([a-zà-ÿ])-\n([a-zà-ÿ])/g, '$1$2').replace(/\s*\n\s*/g, ' ').trim()));

const out = {
  species: load(MSG_SPECIES).slice(0, 650).map((s, i) => (i === 0 ? '' : s)),
  moves: load(MSG_MOVES).map((s, i) => (i === 0 ? '' : s)),
  items: load(MSG_ITEMS).map((s, i) => (i === 0 ? '' : s)),
  abilities: load(MSG_ABILITIES).map((s, i) => (i === 0 ? '' : s)),
  natures: load(MSG_NATURES),
  types: load(MSG_TYPES),
  moveDescriptions: texts(MSG_MOVE_DESCRIPTIONS),
  itemDescriptions: texts(MSG_ITEM_DESCRIPTIONS),
  abilityDescriptions: texts(MSG_ABILITY_DESCRIPTIONS),
};

fs.mkdirSync('packs/data', { recursive: true });
fs.writeFileSync('packs/data/names-fr.json', JSON.stringify(out, null, 1));
for (const [k, v] of Object.entries(out)) console.log(k, v.length);
