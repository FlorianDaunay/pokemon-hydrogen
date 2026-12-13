/**
 * Agrandit la Metropole : rues goudronnees, grands batiments, place et stade. `node tools/atomia/metropole.ts`, une seule fois, sur la carte editee.
 * Le Centre Pokemon, la station des eaux et les routes gardent leur place.
 */
import fs from 'node:fs';
import { noise } from '../noise.ts';
import { reachable, validateMap, World, type GameMap, type PropKind } from '../../src/world/map.ts';

const FILE = 'content/maps/atomia.json', map = JSON.parse(fs.readFileSync(FILE, 'utf8')) as GameMap, kinds = JSON.parse(fs.readFileSync('content/props.json', 'utf8')) as Record<string, PropKind>;
if (map.props.some(p => p.model === 'tour-atomique')) { console.error('La Métropole est déjà agrandie : rien à faire.'); process.exit(1); }
const grid = (rows: string[]) => rows.map(r => [...r]), T = grid(map.terrain), L = grid(map.heights), C = grid(map.cover), B = grid(map.biomes), A = grid(map.areas), W = map.width;
const before = new World(structuredClone(map), kinds), home = map.spawns[0], was = reachable(before, home.x, home.y, undefined, false, { badges: 99, climb: true });

/** Limites de la ville, coins arrondis et bord un peu irregulier. */
const inside = (x: number, y: number) => (x >= 293 && x <= 346 && y >= 152 && y <= 198 && Math.min(x - 293, 346 - x) + Math.min(y - 152, 198 - y) > 3 + noise(x, y, 4, 91) * 3 && !(x < 303 && y > 192)) || (x >= 316 && x <= 331 && y >= 197 && y <= 206);
// Terrain a plat sous la ville, la ou il y avait de petites bosses.
for (let y = 152; y <= 203; y++) for (let x = 293; x <= 346; x++) if (inside(x, y) && L[y][x] !== '2' && ((y >= 154 && x <= 341) || (y < 155 && x < 320)) && !(x > 340 && y < 164)) L[y][x] = '2';
const town = Object.keys(map.areaNames).find(k => map.areaNames[k] === 'Métropole')!;
/** Retire ce qui deborde sur une case, y compris un arbre ancre a cote. */
const clear = (x: number, y: number) => { for (const [dx, dy] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) { const c = C[y + dy][x + dx]; if (c !== '.' && ((!dx && !dy) || !'b#'.includes(c))) C[y + dy][x + dx] = '.'; } };
const city = (x: number, y: number) => inside(x, y) && L[y][x] === '2';
for (let y = 150; y <= 206; y++) for (let x = 290; x <= 348; x++) if (city(x, y)) { B[y][x] = 'C'; A[y][x] = town; clear(x, y); if (T[y][x] !== ',') T[y][x] = '.'; }

const street = (x0: number, y0: number, x1: number, y1: number) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (city(x, y)) T[y][x] = ','; };
street(296, 173, 344, 174); street(292, 184, 344, 185); street(296, 161, 338, 162); street(304, 196, 341, 197);
street(296, 161, 297, 185); street(335, 161, 336, 197);

const west = (p: { x: number; y: number }) => p.x >= 290 && p.x <= 348 && p.y >= 150 && p.y <= 206;
map.props = map.props.filter(p => !west(p) || ['pokecenter', 'station'].includes(p.model));
const put = (model: string, x: number, y: number, id?: string) => map.props.push({ model, x, y, ...id ? { id } : {} });
// Au nord de la rue haute.
put('musee', 297, 153); put('television', 304, 152); put('tour-atomique', 318, 154); put('immeuble-bleu', 330, 156); put('gratte-ciel', 337, 154);
// Boulevard.
put('hotel', 300, 169); put('mart', 317, 170, 'metropole'); put('grand-magasin', 322, 168); put('immeuble-vert', 328, 168); put('immeuble-solaire', 338, 169);
// Rue basse et place.
put('immeuble-beige', 307, 180); put('tower-a', 338, 180); put('fontaine', 323, 177);
// Rue du stade.
put('house-blue-big', 298, 187); put('ecole', 304, 192); put('stade', 319, 187); put('immeuble-brun', 338, 192);
// Parc, au sud du stade.
put('fontaine', 323, 200); put('fleurs-longues', 319, 200); put('fleurs-longues', 328, 200); put('banc', 321, 203); put('banc', 329, 203);
for (const [x, y] of [[313, 159], [313, 171], [316, 171], [313, 182], [316, 182], [334, 171], [334, 182], [298, 171], [334, 194], [313, 194], [316, 194], [337, 182]]) put('lampadaire', x, y);
for (const [x, y] of [[320, 177], [320, 180], [330, 176], [330, 181]]) put('banc', x, y);
put('fleurs-longues', 319, 182); put('fleurs-longues', 326, 182); put('velos', 332, 182); put('velos', 321, 172); put('fleurs', 306, 172); put('fleurs', 307, 172); put('fleurs', 333, 160); put('fleurs', 328, 160);

const at: Record<string, [number, number]> = { reporter: [312, 163], 'metropole-cadre': [317, 163], fleuriste: [322, 183], 'metropole-enfant': [305, 184], 'metropole-idole': [326, 175] };
for (const n of map.npcs) if (at[n.id]) [n.x, n.y] = at[n.id];
const talk = (id: string, char: string, x: number, y: number, dir: 'up' | 'down' | 'left' | 'right', ...say: string[]) => map.npcs.push({ id, char, x, y, dir, script: say.map(t => ({ say: t })) });
talk('metropole-tour', 'pl28', 320, 163, 'up', 'La Tour Atomique ! Trente étages, et personne ne sait ce qui se passe au dernier.', 'La nuit, on voit de la lumière bleue tout en haut.');
talk('metropole-tele', 'bl12', 308, 163, 'up', 'Métropole TV émet dans toute la région. Même dans le désert, paraît-il.');
talk('metropole-magasin', 'pl33', 325, 173, 'down', 'Le grand magasin est toujours en travaux. Pour les Balls et les Potions, la petite Boutique d’à côté suffit.');
talk('metropole-stade', 'bl20', 327, 197, 'up', 'C’est ici que les Champions viennent s’entraîner entre deux défis. Ils ne restent jamais longtemps au même endroit.');
talk('metropole-ecole', 'pl7', 309, 198, 'up', 'À l’école, on apprend que les Arènes d’Atomia changent d’équipe selon tes Badges. C’est pour ça que l’ordre n’a pas d’importance.');
talk('metropole-musee', 'bl40', 301, 163, 'up', 'Le Musée prépare une salle sur les Ruines d’Isotopia. Les pierres sont arrivées, mais elles bourdonnent.');
talk('metropole-hotel', 'bl57', 304, 173, 'down', 'Je loge à l’hôtel. De ma chambre, on voit la Dorsale. Au lever du soleil, elle devient toute rose.');

/** Arbres d'alignement, seulement sur le trottoir libre. */
const used = (x: number, y: number) => map.npcs.some(n => Math.abs(n.x - x) < 2 && Math.abs(n.y - y) < 2) || map.props.some(p => { const k = kinds[p.model]; return x >= p.x && y >= p.y && x < p.x + k.w && y < p.y + k.h + 1; });
const tree = (x: number, y: number) => { if ([0, 1].every(a => [0, 1].every(b => city(x + a, y + b) && T[y + b][x + a] === '.' && C[y + b][x + a] === '.' && !used(x + a, y + b)))) C[y][x] = 'A'; };
for (let x = 299; x <= 342; x += 3) if (Math.abs(x - 314) > 2 && Math.abs(x - 335) > 2) tree(x, 164);
for (const x of [299, 303, 307, 310, 339, 342]) tree(x, 176);
for (const [x, y] of [[317, 176], [331, 178], [317, 179], [304, 187], [308, 187], [311, 187], [317, 203], [330, 198], [317, 199], [342, 187], [339, 187], [312, 199]]) tree(x, y);

Object.assign(map, { terrain: T.map(r => r.join('')), heights: L.map(r => r.join('')), cover: C.map(r => r.join('')), biomes: B.map(r => r.join('')), areas: A.map(r => r.join('')) });
const w = new World(map, kinds), errors = validateMap(map, kinds), now = reachable(w, home.x, home.y, undefined, false, { badges: 99, climb: true });
for (let y = 0; y < map.height; y++) for (let x = 0; x < W; x++) if (was[y * W + x] && !now[y * W + x] && w.open(x, y)) errors.push(`coupé : ${x},${y}`);
for (const n of map.npcs) if (west(n) && (!w.open(n.x, n.y) || map.npcs.some(o => o !== n && o.x === n.x && o.y === n.y))) errors.push(`${n.id} mal placé`);
if (errors.length) { console.error([...new Set(errors)].slice(0, 30).join('\n')); process.exit(1); }
fs.writeFileSync(FILE, JSON.stringify(map, null, 1) + '\n');
console.log('Métropole agrandie.');
