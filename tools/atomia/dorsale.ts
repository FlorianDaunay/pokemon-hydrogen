/**
 * Rend la Dorsale praticable : un sentier de crete d'un bout a l'autre, des petites zones, et un pont suspendu au-dessus de chaque poste de garde.
 * On y monte sans badge depuis l'ouest et le sud ; les descentes vers le nord et l'est sont gardees comme les postes (4 badges).
 * `node tools/atomia/dorsale.ts`, une seule fois, sur la carte editee, apres metropole.ts.
 */
import fs from 'node:fs';
import type { Dir } from '../../src/game/types.ts';
import { hash, noise, segDist } from '../noise.ts';
import { DELTA, reachable, validateMap, World, type Deck, type GameMap, type Npc, type PropKind } from '../../src/world/map.ts';

const FILE = 'content/maps/atomia.json', map = JSON.parse(fs.readFileSync(FILE, 'utf8')) as GameMap, kinds = JSON.parse(fs.readFileSync('content/props.json', 'utf8')) as Record<string, PropKind>;
if (map.decks) { console.error('La Dorsale est déjà aménagée : rien à faire.'); process.exit(1); }
const W = map.width, H = map.height, grid = (rows: string[]) => rows.map(r => [...r]), T = grid(map.terrain), C = grid(map.cover), B = grid(map.biomes), A = grid(map.areas), L = map.heights.map(r => [...r].map(c => parseInt(c, 36)));
const before = new World(structuredClone(map), kinds), home = map.spawns[0], errors: string[] = [];
const guards = new Set(map.npcs.filter(n => n.id.startsWith('garde-')).map(n => `${n.x},${n.y}`)), shut = (x: number, y: number) => guards.has(`${x},${y}`);
const part1 = reachable(before, home.x, home.y, shut), all = reachable(before, home.x, home.y);

type Pt = [number, number];
/** Ligne de crete, d'ouest en est puis au sud. Cote du nord et de l'est : une paroi. Cote du sud et de l'ouest : le vide, et la vue. */
const LINE: Pt[] = [[100, 140], [150, 138], [206, 136], [250, 136], [282, 133], [297, 137], [306, 139], [322, 139], [338, 138], [350, 144], [362, 153], [364, 163], [364, 190], [364, 200], [359, 212], [366, 224], [376, 235], [392, 241], [420, 247], [442, 252], [458, 259], [472, 260], [472, 280]];
const DECKS: Deck[] = [{ x: 307, y: 139, w: 11, h: 2, level: 9 }, { x: 364, y: 166, w: 2, h: 9, level: 11 }, { x: 458, y: 259, w: 12, h: 2, level: 10 }];
/** Niveau du sentier, et escaliers qui relient les paliers sur toute sa largeur. */
const STEPS: { x?: number; y?: number; low: number; dir: Dir }[] = [{ x: 288, low: 11, dir: 'left' }, { x: 292, low: 10, dir: 'left' }, { x: 296, low: 9, dir: 'left' }, { x: 323, low: 9, dir: 'right' }, { x: 327, low: 10, dir: 'right' }, { y: 181, low: 11, dir: 'down' }, { x: 446, low: 11, dir: 'left' }, { x: 450, low: 10, dir: 'left' }];
const height = (x: number, y: number): number => y < 150 && x < 345 ? (x < 288 ? 12 : x < 292 ? 11 : x < 296 ? 10 : x < 324 ? 9 : x < 328 ? 10 : 11) : y <= 181 ? 11 : x < 446 ? 12 : x < 450 ? 11 : 10;
const stair = (x: number, y: number) => STEPS.find(s => s.x !== undefined ? s.x === x && y < 270 && (x < 345 ? y < 150 : y > 230) : s.y === y && x > 350 && x < 385);
const ZONES: { name: string; at: Pt; r: Pt; biome?: string }[] = [
  { name: 'Pointe du Couchant', at: [104, 140], r: [9, 5] }, { name: 'Alpage des Crêtes', at: [158, 138], r: [15, 6], biome: 'g' }, { name: 'Lac du Sommet', at: [209, 136], r: [16, 7] },
  { name: 'Cime d’Atomia', at: [258, 134], r: [12, 6], biome: 'n' }, { name: 'Observatoire de la Dorsale', at: [337, 139], r: [9, 7] }, { name: 'Nid des Rapaces', at: [364, 198], r: [7, 9] },
  { name: 'Ruines du Guetteur', at: [404, 244], r: [15, 7] }, { name: 'Cap des Embruns', at: [472, 279], r: [6, 6] },
];

const trail = new Uint8Array(W * H), zone: (string | undefined)[] = [], near = (x: number, y: number, r: number) => DECKS.some(d => x >= d.x - r && y >= d.y - r && x < d.x + d.w + r && y < d.y + d.h + r);
const fixed = (x: number, y: number) => !!part1[y * W + x] || !!all[y * W + x];
/** Retire ce qui deborde sur une case, y compris un arbre ancre a cote. */
const clear = (x: number, y: number) => { for (const [dx, dy] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) { const c = C[y + dy][x + dx]; if (c !== '.' && ((!dx && !dy) || !'b#'.includes(c))) C[y + dy][x + dx] = '.'; } };
for (let y = 110; y < 295; y++) for (let x = 84; x < 485; x++) {
  const i = y * W + x, z = ZONES.find(q => Math.hypot((x - q.at[0]) / q.r[0], (y - q.at[1]) / q.r[1]) < 0.84 + noise(x, y, 4, 101) * 0.3);
  if (!z && segDist(x, y, LINE) > 2.1 + noise(x, y, 6, 102) * 1.6) continue;
  // Le vide sous un pont, un peu plus large que le pont.
  if (DECKS.some(d => d.w > d.h ? x >= d.x && x < d.x + d.w && Math.abs(y - d.y) < 14 : y >= d.y && y < d.y + d.h && Math.abs(x - d.x) < 14) || fixed(x, y)) continue;
  trail[i] = 1; zone[i] = z?.name;
}
for (const d of DECKS) for (const [x0, y0] of d.w > d.h ? [[d.x - 2, d.y - 1], [d.x + d.w, d.y - 1]] : [[d.x - 1, d.y - 2], [d.x - 1, d.y + d.h]]) for (let y = y0; y < y0 + (d.w > d.h ? 4 : 2); y++) for (let x = x0; x < x0 + (d.w > d.h ? 2 : 4); x++) trail[y * W + x] = 1;

const letters = [...'mnopqrstuvwxyz0123456789'].filter(c => !map.areaNames[c]), areaOf = (name: string) => { const k = Object.keys(map.areaNames).find(c => map.areaNames[c] === name) ?? letters.shift()!; map.areaNames[k] = name; return k; };
const cells: Pt[] = [];
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (trail[y * W + x]) cells.push([x, y]);
for (const [x, y] of cells) {
  const s = stair(x, y), name = zone[y * W + x];
  clear(x, y);
  L[y][x] = s ? s.low : height(x, y);
  T[y][x] = s ? { up: '^', down: 'v', left: '<', right: '>' }[s.dir] : '.';
  A[y][x] = areaOf(name ?? 'Sentier des Crêtes');
  B[y][x] = ZONES.find(z => z.name === name)?.biome ?? 'd';
}

/** Escaliers taille dans la roche, de la plaine au sentier : deux cases de large, encaisses entre deux parois. */
interface Lane { at: Pt; dir: Dir; from?: number; guard?: string }
const npcs: Npc[] = [], laneCells = new Set<number>(), walk = new Set<number>(), lanes: Lane[] = [
  { at: [303, 150], dir: 'up' }, { at: [188, 157], dir: 'up' }, { at: [351, 163], dir: 'right' }, { at: [404, 262], dir: 'up' },
  { at: [219, 118], dir: 'down', guard: 'aurore' }, { at: [379, 163], dir: 'left', guard: 'valence' },
];
for (const lane of lanes) {
  const [dx, dy] = DELTA[lane.dir], [sx, sy] = [Math.abs(dy), Math.abs(dx)], line: Pt[] = [];
  for (let [x, y] = lane.at; line.length < 40 && !(trail[y * W + x] && trail[(y + sy) * W + x + sx]); x += dx, y += dy) line.push([x, y]);
  const [ex, ey] = [line.at(-1)![0] + dx, line.at(-1)![1] + dy], top = height(ex, ey), base = L[lane.at[1]][lane.at[0]], rise = top - base, flat = 1, room = line.length - flat - 1;
  if (rise > room) { errors.push(`escalier ${lane.at} : ${rise} marches pour ${room} cases`); continue; }
  let level = base;
  line.forEach(([x, y], n) => {
    const k = n - flat, step = k >= 0 && Math.floor((k + 1) * rise / room) > Math.floor(k * rise / room) && level < top;
    for (const a of [0, 1]) {
      const X = x + sx * a, Y = y + sy * a;
      clear(X, Y); L[Y][X] = level; T[Y][X] = step ? { up: '^', down: 'v', left: '<', right: '>' }[lane.dir] : n < flat ? T[Y][X] : ','; laneCells.add(Y * W + X); walk.add(Y * W + X);
      if (n >= flat) { A[Y][X] = areaOf('Sentier des Crêtes'); B[Y][X] = 'd'; }
    }
    if (n >= flat) for (const a of [-1, 2]) {
      const X = x + sx * a, Y = y + sy * a;
      if (trail[Y * W + X] || T[Y][X] === ',') continue;
      clear(X, Y);
      // Au sud d'un escalier de cote, une paroi le cacherait : le vide a la place.
      if (sy && a === 2) { L[Y][X] = Math.max(base, Math.min(L[Y][X], level - 2)); if (level - L[Y][X] < 2) C[Y][X] = 'b'; }
      else L[Y][X] = Math.max(L[Y][X], level + 2); if ('t f'.includes(T[Y][X])) T[Y][X] = '.'; B[Y][X] = 'd'; laneCells.add(Y * W + X);
    }
    if (step) level++;
  });
  if (level !== top) errors.push(`escalier ${lane.at} : arrive au niveau ${level} au lieu de ${top}`);
  if (lane.guard) for (const a of [0, 1]) npcs.push({ id: `garde-crete-${lane.guard}-${a}`, char: 'pl38', x: line[2][0] + sx * a, y: line[2][1] + sy * a, dir: 'down', when: { not: { badges: 4 } }, script: [{ say: 'Cette descente est trop raide pour un débutant. Reviens avec 4 Badges, comme au poste d’en bas.' }] });
}
for (const n of npcs) n.dir = n.id.includes('aurore') ? 'down' : 'left';

// Parois au nord et a l'est, vide au sud et a l'ouest : on ne quitte le sentier que par les escaliers et les ponts.
const left = (x: number, y: number): boolean => {
  let best = Infinity, side = 0;
  for (let i = 0; i + 1 < LINE.length; i++) { const d = segDist(x, y, [LINE[i], LINE[i + 1]]); if (d < best) { best = d; const [a, b] = [LINE[i], LINE[i + 1]]; side = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]); } }
  return side < 0;
};
const free = (x: number, y: number) => trail[y * W + x] || laneCells.has(y * W + x) || all[y * W + x] || T[y][x] === '~';
for (let y = 105; y < 298; y++) for (let x = 80; x < 490; x++) {
  if (free(x, y)) continue;
  let d = 9, h = 0;
  for (let b = -5; b <= 5; b++) for (let a = -5; a <= 5; a++) if (trail[(y + b) * W + x + a]) { const k = Math.max(Math.abs(a), Math.abs(b)); if (k < d) { d = k; h = L[y + b][x + a]; } else if (k === d) h = Math.max(h, L[y + b][x + a]); }
  if (d > 5) continue;
  if (near(x, y, 1)) { clear(x, y); L[y][x] = Math.min(L[y][x], h - 4 - (hash(x, y, 103) < 0.4 ? 1 : 0)); }
  else if (left(x, y)) { if (d <= 2) { clear(x, y); L[y][x] = Math.max(L[y][x], h + 1 + d); } }
  else { if (d <= 1) clear(x, y); L[y][x] = Math.min(L[y][x], h - 1 - d); }
}
// Canyon sous les ponts.
for (const d of DECKS) for (let y = d.y - 1; y <= d.y + d.h; y++) for (let x = d.x - 1; x <= d.x + d.w; x++) if (!free(x, y)) { clear(x, y); L[y][x] = Math.min(L[y][x], d.level - 4); }

// Aux endroits ou le bord reste franchissable (pres des escaliers), un caillou ferme le passage.
for (const [x, y] of [...cells, ...[...walk].map(i => [i % W, (i / W) | 0] as Pt)]) for (const [dx, dy] of Object.values(DELTA)) {
  const X = x + dx, Y = y + dy;
  const i = Y * W + X;
  if (!trail[i] && !walk.has(i) && !all[i] && T[Y][X] !== '~' && C[Y][X] === '.' && [0, 1].includes(L[y][x] - L[Y][X]) && !near(X, Y, 0)) C[Y][X] = 'b';
}

// --- Habillage ---
const put = (model: string, x: number, y: number) => { const k = kinds[model]; for (let b = 0; b < k.h; b++) for (let a = 0; a < k.w; a++) if (!trail[(y + b) * W + x + a] || C[y + b][x + a] !== '.' || T[y + b][x + a] !== '.') errors.push(`${model} ne tient pas en ${x},${y}`); map.props.push({ model, x, y }); };
const isTrail = (x: number, y: number) => !!trail[y * W + x] && T[y][x] === '.' && C[y][x] === '.';
// Lac du Sommet.
for (const [x, y] of cells) if (Math.hypot((x - 209) / 9, (y - 135) / 3.2) < 0.85 + noise(x, y, 3, 104) * 0.3) T[y][x] = '~';
put('observatoire', 334, 134); put('banc', 332, 141); put('longue-vue', 342, 142);
put('longue-vue', 99, 141); put('banc', 102, 138);
put('colonne', 394, 240); put('colonne-brisee', 399, 239); put('colonne', 409, 240); put('colonne-brisee', 414, 242); put('colonne', 402, 246); put('colonne-brisee', 395, 246);
put('banc', 470, 281); put('longue-vue', 473, 283);

const talk = (id: string, char: string, x: number, y: number, dir: Dir, ...script: Npc['script'] & object) => npcs.push({ id, char, x, y, dir, script });
const gift = (id: string, item: string, first: string, after: string) => [{ if: { flag: `cadeau.${id}` }, then: [{ say: after }], else: [{ say: first }, { give: item }, { set: `cadeau.${id}` }] }] as Npc['script'] & object;
talk('crete-couchant', 'pl20', 106, 139, 'left', ...gift('crete-couchant', 'duskball', 'Tu as marché jusqu’ici ? Le bout de la Dorsale se mérite. Tiens, pour les soirs de chasse.', 'Au couchant, on voit les Marais Salins fumer.'));
talk('crete-lac', 'bl43', 219, 139, 'left', { say: 'Un lac, à cette hauteur ! La pluie le remplit, et des Pokémon y tombent avec elle. Enfin, c’est ce qu’on dit.' });
talk('crete-cime', 'bl41', 258, 133, 'down', ...gift('crete-cime', 'rarecandy', 'La Cime d’Atomia ! Plus haut, il n’y a que les nuages. Garde ça, tu l’as bien mérité.', 'Par temps clair, on voit la Métropole, l’Aurore et le Cratère en tournant sur soi-même.'));
talk('crete-astronome', 'pl28', 339, 140, 'down', { say: 'L’observatoire suit les étoiles... et, depuis peu, une lueur bleue au-dessus du Cratère de l’Atome.' }, { say: 'De cette terrasse, on voit toute la Métropole.' });
talk('crete-ruines', 'pl33', 405, 244, 'down', { say: 'Des guetteurs vivaient ici. Leurs colonnes regardent toutes vers le Cratère, comme s’ils attendaient quelque chose.' });
talk('crete-cap', 'bl14', 474, 279, 'left', { say: 'Trois ponts suspendus, toute la Dorsale à pied ! Mes jambes ne me parlent plus, mais quelle vue.' });
for (const [id, x, y, dir, turns] of [['crete-bruno', 168, 137, 'left', ['left', 'down']], ['crete-salome', 364, 204, 'up', ['up', 'left', 'right']], ['crete-igor', 432, 249, 'left', ['left', 'up']]] as [string, number, number, Dir, Dir[]][]) npcs.push({ id, char: (JSON.parse(fs.readFileSync('content/trainers.json', 'utf8')) as { id: string; char: string }[]).find(t => t.id === id)!.char, x, y, dir, trainer: id, sight: { range: 3, turns } });
map.npcs.push(...npcs);
const busy = new Set(npcs.flatMap(n => [-1, 0, 1].flatMap(a => [-1, 0, 1].map(b => (n.y + a) * W + n.x + b)))), propNear = (x: number, y: number) => map.props.some(p => { const k = kinds[p.model]; return x >= p.x - 1 && y >= p.y - 1 && x <= p.x + k.w && y <= p.y + k.h + 1; });

const GRASS: Record<string, number> = { 'Alpage des Crêtes': 0.46, 'Lac du Sommet': 0.56, 'Cime d’Atomia': 0.5, 'Nid des Rapaces': 0.44, 'Ruines du Guetteur': 0.5, 'Cap des Embruns': 0.55 };
for (const [x, y] of cells) {
  const name = zone[y * W + x], g = name ? GRASS[name] : 0.7;
  if (!isTrail(x, y) || busy.has(y * W + x) || propNear(x, y) || near(x, y, 3)) continue;
  const v = noise(x, y, 5, 105);
  if (g && v > g) T[y][x] = 't'; else if (name === 'Alpage des Crêtes' && v < 0.22) T[y][x] = 'f';
}
for (const [x, y] of cells) {
  if (x % 2 || y % 2 || hash(x, y, 106) > 0.2 || near(x, y, 4)) continue;
  // Deux cases libres tout autour : un rocher ne resserre jamais le sentier.
  let ok = true;
  for (let b = -2; b <= 3 && ok; b++) for (let a = -2; a <= 3 && ok; a++) ok = !!trail[(y + b) * W + x + a] && C[y + b][x + a] === '.' && '.tf'.includes(T[y + b][x + a]) && !busy.has((y + b) * W + x + a) && !propNear(x + a, y + b);
  if (!ok) continue;
  C[y][x] = zone[y * W + x] === 'Alpage des Crêtes' ? 'A' : 'R';
  for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) T[y + b][x + a] = '.';
}
for (const z of ZONES) map.places.push({ name: z.name, x: z.at[0], y: z.at[1], kind: 'place' });
map.decks = DECKS;

// --- Controles ---
Object.assign(map, { terrain: T.map(r => r.join('')), heights: L.map(r => r.map(v => Math.max(0, v).toString(36)).join('')), cover: C.map(r => r.join('')), biomes: B.map(r => r.join('')), areas: A.map(r => r.join('')) });
const w = new World(map, kinds), shut2 = new Set(map.npcs.filter(n => n.id.startsWith('garde-')).map(n => `${n.x},${n.y}`)), few = reachable(w, home.x, home.y, (x, y) => shut2.has(`${x},${y}`)), now = reachable(w, home.x, home.y);
errors.push(...validateMap(map, kinds));
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x;
  if (all[i] && !now[i] && w.open(x, y) && !laneCells.has(i) && !(y === 161 && x >= 352 && x <= 356)) errors.push(`coupé : ${x},${y}`);
  if (few[i] && all[i] && !part1[i] && !w.deck(x, y) && !walk.has(i)) errors.push(`accessible sans badge : ${x},${y}`);
  if (trail[i] && w.open(x, y) && !few[i] && !(y < 134 && x > 330 && x < 345)) errors.push(`sentier coupé en ${x},${y}`);
}
if (errors.length) console.error([...new Set(errors)].slice(0, 40).join('\n'), new Set(errors).size);
if (errors.length && !process.argv.includes('--quand-meme')) process.exit(1);
fs.writeFileSync(process.argv.includes('--quand-meme') ? 'packs/copies/essai.json' : FILE, JSON.stringify(map, null, 1) + '\n');
console.log(`Dorsale : ${cells.length} cases de crête, ${DECKS.length} ponts.`);
