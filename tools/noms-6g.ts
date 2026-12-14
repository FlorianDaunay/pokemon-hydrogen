/**
 * Noms et textes francais absents de Blanche : attaques, talents et Mega-Gemmes de la 6e generation, vers content/noms-6g.json.
 * `node tools/noms-6g.ts <dossier>` : le dossier contient les tables CSV de PokeAPI (move_names, move_flavor_text, ability_names, ability_flavor_text, items, item_names).
 */
import fs from 'node:fs';
import path from 'node:path';
import { Dex } from '@pkmn/sim';

const dir = process.argv[2], dex = Dex.forGen(6), FR = '5';
function csv(name: string): string[][] {
  const s = fs.readFileSync(path.join(dir, `${name}.csv`), 'utf8'), rows: string[][] = [];
  let row: string[] = [], cell = '', quoted = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) { if (c === '"' && s[i + 1] === '"') { cell += c; i++; } else if (c === '"') quoted = false; else cell += c; }
    else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  return rows;
}
const names = (t: string) => new Map(csv(t).filter(r => r[1] === FR).map(r => [r[0], r[2]]));
/** Texte de Rubis Omega et Saphir Alpha (groupe 16). */
const texts = (t: string) => new Map(csv(t).filter(r => r[2] === FR && r[1] === '16').map(r => [r[0], r[3].replace(/\s+/g, ' ').trim()]));
const range = (from: number, to: number, n: Map<string, string>, d: Map<string, string>) => Object.fromEntries(Array.from({ length: to - from + 1 }, (_, i) => String(from + i)).map(k => {
  if (!n.get(k)) throw new Error(`Nom absent : ${k}`);
  return [k, [n.get(k), d.get(k) ?? '']];
}));
const moves = range(560, 621, names('move_names'), texts('move_flavor_text')), abilities = range(165, 191, names('ability_names'), texts('ability_flavor_text'));

const ids = new Map(csv('items').map(r => [r[1].replace(/-/g, ''), r[0]])), itemNames = names('item_names');
const stones = dex.items.all().filter(i => i.megaStone && i.num > 0 && i.isNonstandard !== 'Future' && i.id !== 'diancite').sort((a, b) => a.num - b.num);
const gems = stones.map(i => {
  const [base, form] = Object.entries(i.megaStone!)[0], name = itemNames.get(ids.get(i.id) ?? '');
  if (!name) throw new Error(`Gemme sans nom : ${i.id}`);
  return { id: i.id, num: i.num, name, base: dex.species.get(base).id, form: dex.species.get(form).id };
});
fs.writeFileSync('content/noms-6g.json', `{\n "moves": ${JSON.stringify(moves).replace(/\],/g, '],\n  ')},\n "abilities": ${JSON.stringify(abilities).replace(/\],/g, '],\n  ')}\n}\n`);

// Les gemmes s'ajoutent a la fin de content/items.json, sans toucher au reste.
const fr = JSON.parse(fs.readFileSync('packs/data/names-fr.json', 'utf8')).species as string[], file = 'content/items.json', old = fs.readFileSync(file, 'utf8');
const have = JSON.parse(old) as Record<string, unknown>;
const lines = gems.filter(g => !(g.id in have)).map(g => `  "${g.id}": ${JSON.stringify({ num: g.num, price: 10000, held: true, mega: g.form, name: g.name, desc: `Une Méga-Gemme. Tenue par ${fr[dex.species.get(g.base).num]}, elle réagit au Méga-Bracelet pendant un combat.` })}`);
if (!('megaring' in have)) lines.push(`  "megaring": ${JSON.stringify({ num: 696, price: 0, key: true, name: 'Méga-Bracelet', desc: 'Un bracelet serti d’un éclat du Cratère. Il fait réagir les Méga-Gemmes : une Méga-Évolution par combat.' })}`);
if (lines.length) fs.writeFileSync(file, `${old.trimEnd().replace(/\s*\}$/, '')},\n${lines.join(',\n')}\n}\n`);
console.log(`${Object.keys(moves).length} attaques, ${Object.keys(abilities).length} talents, ${gems.length} gemmes`);
