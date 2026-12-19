/**
 * Refuges des Pokemon rares : Bambouseraie des Brumes, Savane Doree, Ile des Lianes, Mangrove du Couchant, et une Forge agrandie.
 * `node tools/atomia/refuges.ts`, une seule fois (`--essai` pour verifier sans ecrire). Les tables d'apparition sont dans content/encounters.json.
 */
import { hash, noise } from '../noise.ts';
import { Carver, type Pt } from './carve.ts';
import type { Command, Dir } from '../../src/game/types.ts';

const c = new Carver('atomia'), { T, L, B, A, map } = c, key = (x: number, y: number) => `${x},${y}`;
if (map.places!.some(p => p.name === 'Île des Lianes')) { console.error('Ces lieux existent déjà.'); process.exit(1); }
const may = new Set<string>(), say = (...t: string[]): Command[] => t.map(s => ({ say: s }));
const at = (k: string) => k.split(',').map(Number) as Pt;

/** Pose un decor au plus pres de la place voulue. */
function drop(model: string, x: number, y: number, script?: Command[]): void {
  for (let r = 0; r <= 6; r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (Math.max(Math.abs(a), Math.abs(b)) === r) {
    if (c.propAt(x + a, y + b, 1)) continue;
    try { c.put(model, x + a, y + b, script ? { script } : {}); return; } catch { /* un cran plus loin */ }
  }
  console.log(`  pas de place pour ${model} vers ${x},${y}`);
}
interface Person { make: (x: number, y: number) => void; at: Pt }
const foe = (id: string, char: string, x: number, y: number, dir: Dir, range = 3): Person => ({ at: [x, y], make: (a, b) => c.foe(id, char, a, b, dir, range) });
const talk = (id: string, char: string, x: number, y: number, dir: Dir, ...t: string[]): Person => ({ at: [x, y], make: (a, b) => c.talk(id, char, a, b, dir, ...t) });
const loot = (item: string, x: number, y: number, n = 1): Person => ({ at: [x, y], make: (a, b) => c.loot(item, a, b, n) });

interface Wild { name: string; biome: string; seed: number; cells: Set<string>; /** D'ou l'on arrive. */ from: Pt; goal: Pt; tall: number; dense: number; trees: string; people: Person[]; props?: () => void }
/** Sentier d'acces, personnages relies entre eux, puis herbes et arbres partout ailleurs. */
function grow(p: Wild): void {
  const letter = c.area(p.name), way = new Set<string>(), inside = (x: number, y: number) => p.cells.has(key(x, y));
  c.place(p.name, ...p.goal);
  for (const k of p.cells) { const [x, y] = at(k); c.clear(x, y); B[y][x] = p.biome; A[y][x] = letter; may.add(k); }
  p.props?.();
  for (const [x, y] of c.trail(p.from, p.goal, { paint: '.', seed: p.seed, sway: 11, stairs: 5 })) { way.add(key(x, y)); may.add(key(x, y)); }
  for (const who of p.people) {
    const by = c.nearest(...who.at, (x, y) => inside(x, y) && L[y][x] !== undefined, 8)!;
    for (const [x, y] of c.trail(p.goal, by, { paint: '.', seed: p.seed + who.at[0], sway: 7, stairs: 5 })) { way.add(key(x, y)); may.add(key(x, y)); }
    who.make(...by);
  }
  for (const k of p.cells) {
    const [x, y] = at(k), n = noise(x, y, 4, p.seed + 1);
    if (T[y][x] === '.' && !c.propAt(x, y) && n > 1 - p.tall - (way.has(k) ? -0.16 : 0)) T[y][x] = 't'; else if (T[y][x] === '.' && n < 0.12) T[y][x] = 'f';
  }
  for (const k of p.cells) {
    const [x, y] = at(k);
    if (x % 2 || y % 2 || hash(x, y, p.seed + 2) > p.dense) continue;
    const ok = (a: number, b: number) => !way.has(key(a, b)) && inside(a, b);
    if (c.tree(x, y, p.trees[Math.floor(hash(x, y, 9) * p.trees.length)], ok)) for (const a of [0, 1]) for (const b of [0, 1]) if (T[y + b][x + a] === 't') T[y + b][x + a] = '.';
  }
}
const pool = (x: number, y: number, rx: number, ry: number, seed: number) => c.blob(x, y, rx, ry, seed, (a, b) => { if ('.tf'.includes(T[b][a]) && L[b][a] === L[y][x] && !c.propAt(a, b)) T[b][a] = '~'; });
/** Cases plates d'un lieu a terre, au niveau de son centre. */
function ground(cx: number, cy: number, rx: number, ry: number, seed: number): Set<string> {
  const out = new Set<string>();
  c.blob(cx, cy, rx, ry, seed, (x, y) => { if ('.tf'.includes(T[y][x]) && L[y][x] === L[cy][cx] && B[y][x] !== 'C' && !c.npcAt(x, y, 1) && !c.propAt(x, y, 1)) out.add(key(x, y)); });
  for (const k of out) { const [x, y] = at(k); T[y][x] = '.'; }
  return out;
}
const road = (cells: Set<string>, x: number, y: number): Pt => c.nearest(x, y, (a, b) => c.reached(a, b) && T[b][a] === ',' && !cells.has(key(a, b)), 90)!;

// --- Bambouseraie : derriere le mur d'arbres, au-dessus de Covalence. Premiere moitie, a pied ---
{
  const cells = ground(165, 163, 15, 6.5, 401);
  grow({ name: 'Bambouseraie des Brumes', biome: '*', seed: 401, cells, from: road(cells, 165, 163), goal: [166, 162], tall: 0.44, dense: 0.62, trees: 'AAAB', props: () => {
    pool(173, 164, 3, 2, 402);
    drop('temple-ouvert', 163, 158, say('Un petit autel de bois. On y a posé des baies fraîches, ce matin.')); drop('stele', 170, 160, say('« Le bambou plie. La brume passe. Reviens demain : ce ne seront plus les mêmes yeux dans l’herbe. »'));
  }, people: [
    foe('bambous-jin', 'ss140', 158, 163, 'right'), foe('bambous-aiko', 'bl89', 172, 168, 'up'),
    talk('bambous-ermite', 'ss172', 161, 161, 'right', 'Assieds-toi. Non ? Alors écoute.', 'La brume amène les rusés et les timides. La neige en amène d’autres. Au soleil, on voit surtout ceux qui s’entraînent.'),
    loot('blackbelt', 151, 162), loot('quickball', 178, 161, 3),
  ] });
}

// --- Savane : au bout du monde, entre le canyon et les neiges. Deuxieme moitie, a pied ---
{
  const cells = ground(281, 63, 17, 9, 411);
  grow({ name: 'Savane Dorée', biome: '&', seed: 411, cells, from: road(cells, 281, 63), goal: [281, 63], tall: 0.5, dense: 0.1, trees: 'AAAR', props: () => {
    pool(287, 60, 4, 2.4, 412);
    drop('tente-blanche', 274, 58); drop('tronc', 291, 66);
  }, people: [
    foe('savane-naya', 'bl41', 273, 64, 'right'), foe('savane-kofi', 'pl48', 291, 62, 'left'),
    talk('savane-randonneur', 'pl19', 278, 59, 'down', 'Chut ! Les troupeaux boivent.', 'La nuit, les Séviper sortent. Le jour, ce sont les Mangriff. Ils ne se croisent jamais, et c’est mieux comme ça.'),
    loot('softsand', 296, 68), loot('silkscarf', 268, 60), loot('timerball', 284, 70, 3),
  ] });
}

/** Ile nouvelle, en pleine mer. `level` selon la distance au bord ; `null` : la mer reste. */
function isle(cx: number, cy: number, rx: number, ry: number, seed: number, f: (edge: number) => [terrain: string, level: number]): Set<string> {
  const out = new Set<string>();
  c.blob(cx, cy, rx, ry, seed, (x, y, edge) => {
    if (T[y][x] !== '~' || L[y][x] !== '1') throw new Error(`île : ${x},${y} n’est pas en mer`);
    for (const d of [...map.dives!, ...map.currents!]) if (x >= d.x - 2 && y >= d.y - 2 && x < d.x + d.w + 2 && y < d.y + d.h + 2) throw new Error(`île : ${x},${y} touche un courant ou une plongée`);
    const [t, l] = f(edge); T[y][x] = t; L[y][x] = l.toString(36); out.add(key(x, y));
  });
  return out;
}

// --- Ile des Lianes : au-dela du courant du sud-est (4 Badges). Les starters Plante ---
{
  const [cx, cy] = [525, 315], cells = isle(cx, cy, 25, 14, 421, e => e < 0.13 ? ['b', 1] : ['.', e < 0.5 ? 1 : 2]);
  let shore = cx; while (T[cy + 3][shore] !== '~') shore--;
  grow({ name: 'Île des Lianes', biome: '$', seed: 421, cells, from: [shore + 1, cy + 3], goal: [cx + 2, cy - 1], tall: 0.5, dense: 0.58, trees: 'AAB', props: () => {
    pool(534, 313, 3.4, 2.2, 422);
    drop('vieil-arbre', 527, 310, say('Un arbre si vieux que d’autres arbres poussent dessus. Cinq graines différentes sont gravées dans l’écorce.'));
    drop('mur-noye-brise', 515, 317); drop('tronc', 538, 319);
  }, people: [
    foe('lianes-diego', 'pl48', 512, 315, 'right'), foe('lianes-flora', 'ss117', 538, 316, 'left'),
    talk('lianes-botaniste', 'bl79', 523, 316, 'down', 'Tu as traversé le courant pour venir ? Alors tu mérites de savoir.', 'Les Pokémon Plante que la professeure confie aux débutants viennent d’ici. Les vrais. Les sauvages.', 'Chacun a ses habitudes : une saison, une heure, un ciel. Le Pokédex te dira lesquelles, une fois que tu les auras vus.'),
    loot('miracleseed', 541, 310), loot('leafstone', 508, 322), loot('bigroot', 530, 322),
  ] });
}

// --- Mangrove : un plateau noye au large du couchant. On n'y monte que par sa cascade (CS Cascade). Les starters Eau ---
{
  const [cx, cy] = [28, 232], cells = isle(cx, cy, 18, 12, 431, () => ['.', 3]);
  // Lagon du haut, bras d'eau, et la chute vers la mer, au sud.
  pool(cx, cy + 1, 8, 4.4, 432); pool(cx - 9, cy - 3, 4, 2.6, 433); pool(cx + 9, cy - 4, 4, 2.6, 434);
  for (const [a, b] of [[cx - 9, cy - 3], [cx + 9, cy - 4]]) c.along(c.curve([[cx, cy + 1], [a, b]], 1.2, 435), 1.6, (x, y) => { if (cells.has(key(x, y))) T[y][x] = '~'; });
  for (let y = cy + 1; cells.has(key(cx, y)) || cells.has(key(cx - 1, y)) || cells.has(key(cx + 1, y)); y++) for (const x of [cx - 1, cx, cx + 1]) if (cells.has(key(x, y))) T[y][x] = '~';
  const land = (x: number, y: number) => c.nearest(x, y, (a, b) => cells.has(key(a, b)) && cells.has(key(a + 1, b + 1)) && L[b][a] === '3', 8)!;
  const goal = land(cx + 8, cy + 3);
  // Les deux rives se rejoignent a la nage : chaque berge a ses habitants.
  grow({ name: 'Mangrove du Couchant', biome: '%', seed: 431, cells, from: goal, goal, tall: 0.5, dense: 0.34, trees: 'AAAB', people: [
    foe('mangrove-nils', 'pl52', cx + 12, cy + 2, 'left'),
    talk('mangrove-biologiste', 'bl30', cx + 5, cy + 5, 'down', 'Ici, l’eau douce tombe dans la mer, et personne ne remonte la chute par hasard.', 'Voilà pourquoi les petits starters Eau grandissent en paix. Regarde dans l’eau autant que dans l’herbe, et reviens quand il pleut.'),
    loot('mysticwater', cx + 13, cy + 5), loot('damprock', cx + 10, cy),
  ] });
}

// --- Forge du Volcan : l'ile grandit, et l'herbe brulee y pousse. Les starters Feu ---
{
  const [cx, cy] = [479, 85], letter = c.area('Forge du Volcan');
  c.blob(cx, cy, 13, 7.5, 441, (x, y) => { if (T[y][x] === 'l' && A[y][x] === letter) { T[y][x] = '.'; may.add(key(x, y)); } });
  c.blob(cx, cy, 14, 8, 441, (x, y) => { if (T[y][x] === '.' && A[y][x] === letter && !c.propAt(x, y, 1) && !c.npcAt(x, y, 1) && noise(x, y, 3, 442) > 0.44 && Math.hypot(x - 478, y - 85) > 2.5) T[y][x] = 't'; });
  for (const [x, y] of [[468, 84], [488, 82], [486, 90], [472, 90]]) c.tree(x, y, 'R');
}

// Les sentiers laissent toujours une rive ou debarquer ; `save` verifie le reste.
c.save('Les refuges sont en place.', (x, y) => may.has(key(x, y)));
