/** Lieux a decouvrir loin des routes : biomes rares, ruines, caches. `node tools/atomia/horsroute.ts`, une seule fois, apres sylve.ts. */
import { hash, noise } from '../noise.ts';
import { Carver, type Pt } from './carve.ts';
import type { Command, Dir } from '../../src/game/types.ts';

const c = new Carver('atomia'), { T, L, C, B, A, map } = c, key = (x: number, y: number) => `${x},${y}`;
if (map.places!.some(p => p.name === 'Cerisaie Oubliée')) { console.error('Ces lieux existent déjà.'); process.exit(1); }
const may = new Set<string>(), say = (...t: string[]): Command[] => t.map(s => ({ say: s }));

/** Pose un decor au plus pres de la place voulue. */
function drop(model: string, x: number, y: number, script?: Command[]): void {
  for (let r = 0; r <= 6; r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (Math.max(Math.abs(a), Math.abs(b)) === r) {
    const k = c.kinds[model];
    // Un decor plein garde une case libre autour de lui.
    if (!k.flat && Array.from({ length: k.w + 2 }, (_, i) => i - 1).some(i => Array.from({ length: k.h + 2 }, (_, j) => j - 1).some(j => c.propAt(x + a + i, y + b + j) && !k.afloat))) continue;
    try { c.put(model, x + a, y + b, script ? { script } : {}); return; } catch { /* un cran plus loin */ }
  }
  console.log(`  pas de place pour ${model} vers ${x},${y}`);
}
const stand = (x: number, y: number): Pt => c.nearest(x, y, (a, b) => !c.npcAt(a, b, 1), 8)!;
const foe = (id: string, char: string, x: number, y: number, dir: Dir, range = 0) => { const [a, b] = stand(x, y); c.foe(id, char, a, b, dir, range); };
const talk = (id: string, char: string, x: number, y: number, dir: Dir, ...t: string[]) => { const [a, b] = stand(x, y); c.talk(id, char, a, b, dir, ...t); };
const loot = (item: string, x: number, y: number, n = 1) => { const [a, b] = stand(x, y); c.loot(item, a, b, n); };

interface Place { name: string; at: Pt; r: Pt; seed: number; biome?: string; tall?: number; trees?: string; dense?: number; open?: (x: number, y: number) => boolean; build?: () => void }
/** Cases d'un lieu, pour semer ensuite entre les traces. */
function zone(p: Place): Set<string> {
  const letter = c.area(p.name), [cx, cy] = p.at, cells = new Set<string>(), way = new Set<string>();
  c.place(p.name, cx, cy);
  c.blob(cx, cy, p.r[0], p.r[1], p.seed, (x, y) => { if ('.tfb'.includes(T[y][x]) && B[y][x] !== 'C' && !c.npcAt(x, y, 1) && !c.propAt(x, y, 1)) cells.add(key(x, y)); });
  for (const k of cells) { const [x, y] = k.split(',').map(Number); c.clear(x, y); if (p.biome) B[y][x] = p.biome; A[y][x] = letter; if (T[y][x] !== 'b') T[y][x] = '.'; may.add(k); }
  const people = map.npcs.length;
  p.build?.();
  // Le sentier part de la route la plus proche, hors du lieu.
  const goal = c.nearest(cx, cy, (x, y) => cells.has(key(x, y)), 12)!, road = c.nearest(cx, cy, (x, y) => c.reached(x, y) && T[y][x] === ',' && !cells.has(key(x, y)), 90)!;
  for (const [x, y] of c.trail(road, goal, { seed: p.seed, sway: 9 })) { way.add(key(x, y)); if (cells.has(key(x, y)) || hash(x, y, p.seed) < 0.16) T[y][x] = '^v<>'.includes(T[y][x]) ? T[y][x] : '.'; }
  // Chacun reste a portee de pas.
  for (const n of map.npcs.slice(people)) {
    const by = c.nearest(n.x, n.y, (x, y) => c.free(x, y) && Math.min(...[0, 1].flatMap(a => [0, 1].map(b => Math.abs(x + a - n.x) + Math.abs(y + b - n.y)))) === 1, 3);
    try { for (const [x, y] of c.trail(goal, by!, { paint: '.', seed: p.seed, sway: 3, stairs: 6 })) { way.add(key(x, y)); may.add(key(x, y)); } } catch {
      // Coince sur une corniche : il se rapproche.
      const at = c.nearest(goal[0] + Math.sign(n.x - goal[0]) * 5, goal[1], (x, y) => L[y][x] === L[goal[1]][goal[0]] && !c.npcAt(x, y, 1) && Math.abs(x - goal[0]) + Math.abs(y - goal[1]) > 2, 8)!;
      console.log(`  ${n.id} déplacé en ${at}`); [n.x, n.y] = at; way.add(key(...at));
    }
  }
  for (const k of cells) {
    const [x, y] = k.split(',').map(Number), n = noise(x, y, 4, p.seed + 1);
    if (T[y][x] === '.' && !way.has(k) && !c.propAt(x, y) && n > 1 - (p.tall ?? 0.35)) T[y][x] = 't'; else if (T[y][x] === '.' && n < 0.14) T[y][x] = 'f';
  }
  for (const k of cells) {
    const [x, y] = k.split(',').map(Number), h = hash(x, y, p.seed + 2);
    if (x % 2 || y % 2 || h > (p.dense ?? 0.12) + Math.max(0, Math.hypot((x - cx) / p.r[0], (y - cy) / p.r[1]) - 0.6) * 0.8) continue;
    const kinds = p.trees ?? 'AB', ok = (a: number, b: number) => !way.has(key(a, b)) && cells.has(key(a, b)) && !'^v<>'.includes(T[b][a]);
    if ([0, 1].every(a => [0, 1].every(b => ok(x + a, y + b)))) { const was = [0, 1].flatMap(a => [0, 1].map(b => T[y + b][x + a])); if (c.tree(x, y, kinds[Math.floor(hash(x, y, 9) * kinds.length)]) && was.includes('t')) for (const a of [0, 1]) for (const b of [0, 1]) if (T[y + b][x + a] === 't') T[y + b][x + a] = '.'; }
  }
  return cells;
}
const strew = (cells: Set<string>, seed: number, list: [string, number][]) => { for (const k of cells) { const [x, y] = k.split(',').map(Number); if (!'.f'.includes(T[y][x]) || c.covered(x, y)) continue; let h = hash(x, y, seed); for (const [m, p] of list) if ((h -= p) < 0) { c.maybe(m, x, y); break; } } };
const pool = (x: number, y: number, rx: number, ry: number, seed: number, what = '~') => c.blob(x, y, rx, ry, seed, (a, b) => { if ('.tf'.includes(T[b][a]) && L[b][a] === L[y][x] && !c.propAt(a, b)) T[b][a] = what; });

// --- Biomes rares ---
zone({ name: 'Cerisaie Oubliée', at: [345, 291], r: [13, 7], seed: 101, biome: 'W', tall: 0.36, dense: 0.2, build: () => {
  pool(340, 291, 3.5, 2.2, 102);
  drop('petite-fontaine', 347, 289); drop('banc', 350, 289); drop('banc', 345, 288);
  drop('stele', 352, 293, say('« Plantés le jour où les deux villes ont fait la paix. »'));
  foe('cerisaie-hana', 'bl89', 350, 293, 'left', 3); foe('cerisaie-jun', 'ss140', 338, 287, 'down');
  talk('cerisaie-peintre', 'bl133', 344, 293, 'left', 'Les pétales tombent toute l’année ici. Même en hiver. Personne ne sait pourquoi.', 'Les Pokémon roses viennent s’y cacher. Regarde bien dans les herbes.');
  loot('sunstone', 336, 294); loot('healball', 353, 287, 5);
} });
const glow = zone({ name: 'Bois Irradié', at: [447, 188], r: [13, 10], seed: 111, biome: 'Z', tall: 0.4, dense: 0.34, build: () => {
  pool(452, 191, 3, 2.4, 112);
  for (const [m, x, y] of [['cristal-bleu', 443, 184], ['cristal-violet', 453, 183], ['champignon-bleu', 440, 190], ['champignon-bleu', 455, 188], ['champignon-bleu', 448, 194], ['barils', 446, 181], ['balise', 450, 186]] as const) drop(m, x, y);
  drop('stele-lueur', 445, 189, say('Les signes brillent plus fort quand on approche la main. « Nous avons allumé un soleil sous la terre. Pardonnez-nous. »'));
  talk('irradie-scientifique', 'bl79', 442, 187, 'right', 'N’aie pas peur : le rayonnement est devenu inoffensif. Les arbres, eux, n’ont jamais cessé de briller.', 'Les Pokémon d’ici sont attirés par la lumière. Certains ne vivent nulle part ailleurs.');
  foe('irradie-tesla', 'bl30', 452, 194, 'left', 3); foe('irradie-luce', 'ss83', 438, 184, 'right');
  loot('thunderstone', 456, 185); loot('duskstone', 437, 193); loot('duskball', 449, 180, 3);
} });
strew(glow, 113, [['fougere-lueur', 0.12], ['champignons-bleus', 0.05]]);
zone({ name: 'Salar Rose', at: [374, 113], r: [15, 8], seed: 121, biome: 'I', tall: 0.28, dense: 0.06, trees: 'RA', build: () => {
  pool(369, 112, 4, 2.4, 122); pool(380, 115, 3, 2, 123);
  for (const [m, x, y] of [['cristal-rose', 375, 109], ['cristal-rose', 364, 116], ['cristal-jaune', 384, 110], ['excavatrice', 378, 111], ['caisses', 382, 112]] as const) drop(m, x, y);
  talk('salar-saunier', 'pl38', 376, 113, 'down', 'Du sel à perte de vue ! C’était une mer, avant. On y trouve encore des coquillages.', 'Quand il pleut, le ciel se reflète par terre. On marche sur les nuages.');
  foe('salar-ruben', 'pl19', 366, 109, 'down', 3); foe('salar-dune', 'ss212', 385, 115, 'left');
  loot('shinystone', 361, 112); loot('ultraball', 387, 113, 2);
} });

// --- Ruines ---
zone({ name: 'Ruines du Canyon', at: [398, 71], r: [13, 7], seed: 131, tall: 0.3, dense: 0.08, trees: 'RRA', build: () => {
  drop('arche', 396, 67, say('Une arche fendue en deux. Au sommet, une lettre gravée sans cesse : A.'));
  for (const [m, x, y] of [['colonne', 390, 69], ['colonne-brisee', 404, 70], ['colonne-brisee', 393, 74], ['colonne', 406, 66], ['statue-gardien', 402, 73]] as const) drop(m, x, y);
  drop('fresque', 398, 73, say('Un squelette, pris dans la pierre. Les anciens l’avaient entouré d’étoiles.')); drop('fresque-oiseau', 392, 71, say('Un oiseau à dents. Au-dessous : « Il volait avant qu’on sache compter les jours. »'));
  foe('canyon-cassien', 'pl48', 401, 70, 'left', 4); foe('canyon-petra', 'ss171', 390, 73, 'right');
  talk('canyon-chercheur', 'pl28', 396, 71, 'up', 'Ce n’est pas Isotopia : c’est plus vieux. La première ville, avant l’atome.', 'Elle a été abandonnée d’un coup. Les bols étaient encore sur les tables.');
  loot('moonstone', 406, 73); loot('revive', 388, 67, 2);
} });
const frost = zone({ name: 'Sanctuaire Gelé', at: [133, 92], r: [12, 7], seed: 141, tall: 0.3, dense: 0.16, build: () => {
  drop('glace-sculptee', 130, 88, say('Un cristal de glace, plus haut que toi. Quelque chose semble dormir à l’intérieur. Ou alors, c’est ton reflet.'));
  for (const [m, x, y] of [['colonne', 126, 90], ['colonne', 138, 90], ['statue-gardien', 128, 94], ['statue-gardien', 136, 94]] as const) drop(m, x, y);
  drop('stele', 133, 95, say('« Trois géants dorment sous Atomia. Celui-ci rêve de neige. »'));
  foe('gel-sacha', 'pl31', 139, 93, 'left', 3); foe('gel-boreal', 'pl30', 125, 93, 'right');
  talk('gel-moine', 'ss172', 133, 93, 'up', 'Je garde ce lieu depuis quarante hivers. Il n’y a jamais eu de printemps, ici.');
  loot('nevermeltice', 141, 90); loot('maxpotion', 124, 88);
} });
void frost;
zone({ name: 'Dédale Calcaire', at: [521, 139], r: [13, 9], seed: 151, tall: 0.3, dense: 0.62, trees: 'R', build: () => {
  drop('obelisque', 519, 136, say('Un obélisque de calcaire blanc. « Celui qui se perd ici a tout son temps. »'));
  foe('dedale-ariane', 'bl36', 523, 141, 'left', 3); foe('dedale-theseo', 'ss116', 512, 140, 'right');
  loot('hardstone', 530, 137); loot('protein', 512, 133); loot('quickball', 527, 145, 3);
} });
const jewel = zone({ name: 'Géode à Ciel Ouvert', at: [186, 296], r: [12, 8], seed: 161, tall: 0.3, dense: 0.14, trees: 'R', build: () => {
  for (const [m, x, y] of [['cristal-bleu', 182, 292], ['cristal-violet', 190, 293], ['cristal-rose', 180, 298], ['cristal-jaune', 192, 299], ['cristal-bleu', 187, 301], ['cristal-violet', 186, 290], ['gemme', 185, 297]] as const) drop(m, x, y, say('Le cristal chante une note très grave quand on pose la main dessus.'));
  talk('geode-mineuse', 'bl100', 184, 295, 'down', 'Le plateau entier repose sur des cristaux. Ici, la terre s’est ouverte et on les voit pousser.', 'Un millimètre par siècle. Ne sois pas trop impatient avec eux.');
  foe('geode-onyx', 'bl69', 189, 297, 'left', 3); foe('geode-prisme', 'pl12', 179, 294, 'right');
  loot('everstone', 194, 296); loot('starpiece', 178, 301);
} });
void jewel;
const bog = zone({ name: 'Tourbière Engloutie', at: [106, 224], r: [11, 9], seed: 171, tall: 0.42, dense: 0.24, build: () => {
  pool(102, 221, 3.4, 2.4, 172); pool(110, 227, 3, 2.2, 173);
  for (const [m, x, y] of [['tronc', 104, 226], ['colonne-brisee', 108, 220], ['mur-noye-brise', 112, 222], ['mur-noye', 100, 225], ['souche', 99, 219]] as const) drop(m, x, y);
  drop('stele', 106, 222, say('La pierre penche. « Cent huit voix. Ne les réveille pas toutes. »'));
  foe('tourbe-morgan', 'ss83', 109, 224, 'left', 3); foe('tourbe-loutre', 'pl52', 100, 222, 'right');
  talk('tourbe-vieux', 'ss128', 106, 226, 'down', 'Un village est là-dessous. Les soirs de brume, on entend encore la cloche.');
  loot('spelltag', 114, 219); loot('waterstone', 97, 227);
} });
strew(bog, 174, [['champignons', 0.04], ['fougere', 0.05]]);

// --- La crique, tout au sud des gorges ---
zone({ name: 'Crique des Contrebandiers', at: [437, 298], r: [10, 6], seed: 181, tall: 0.2, dense: 0.08, trees: 'R', build: () => {
  c.blob(438, 301, 10, 4.5, 182, (x, y) => { if (T[y][x] === '.') T[y][x] = 'b'; });
  for (const [m, x, y] of [['caisses', 433, 297], ['barils', 436, 296], ['tente-blanche', 440, 295], ['caisse-bleue', 431, 299]] as const) drop(m, x, y);
  foe('crique-barbarin', 'pl54', 437, 299, 'up', 3); foe('crique-mireille', 'pl46', 443, 299, 'left');
  loot('pearl', 430, 301, 2); loot('bignugget', 444, 296);
} });

// --- La Forge : un lac de lave au coeur du volcan, et une ile au milieu ---
{
  const name = 'Forge du Volcan', letter = c.area(name), [cx, cy] = [479, 85] as Pt, level = L[95][480];
  c.place(name, cx, cy);
  c.blob(cx, cy, 23, 14, 191, (x, y, edge) => {
    if (!'.tfl'.includes(T[y][x]) || c.propAt(x, y, 1) || c.npcAt(x, y, 1)) return;
    const isle = Math.hypot((x - cx) / 6, (y - cy + 1) / 4) + (noise(x, y, 3, 192) - 0.5) * 0.4 < 1;
    c.clear(x, y); A[y][x] = letter; may.add(key(x, y));
    // Le fond du cratere est plat : la lave y tient.
    L[y][x] = level; T[y][x] = isle || edge < 0.16 ? '.' : 'l'; C[y][x] = '.';
  });
  drop('roche-gravee', cx - 1, cy - 3, say('La roche est brûlante. « Le troisième géant rêve de feu. Sa forge n’a pas refroidi. »'));
  drop('stele', cx + 3, cy + 1, say('« Seul celui que la lave porte peut entendre son marteau. »'));
  c.loot('firestone', cx - 4, cy); c.loot('heatrock', cx + 4, cy - 1); c.loot('rarecandy', cx, cy + 2, 2);
  foe('forge-vulcain', 'bl88', cx + 1, cy - 1, 'down', 3);
}

// --- Petites clairieres et caches, un peu partout ---
const FIND = ['greatball', 'hyperpotion', 'fullheal', 'revive', 'maxrepel', 'nugget', 'ether', 'stardust', 'pearl', 'ultraball', 'superpotion', 'ppup', 'calcium', 'iron', 'carbos', 'hpup', 'zinc', 'protein', 'bigmushroom', 'heartscale'];
const DECO: Record<string, string[]> = { g: ['souche', 'tronc', 'fougere', 'champignon-rouge'], a: ['souche', 'tronc', 'champignon-rouge', 'champignons'], l: ['stele', 'colonne-brisee', 'souche'], m: ['tronc', 'champignons', 'souche'], r: ['colonne-brisee', 'stele', 'roche-gravee'], k: ['cristal-violet', 'cristal-bleu', 'gemme'], c: ['colonne-brisee', 'stele', 'tronc'], v: ['roche-gravee', 'cristal-jaune'], n: ['souche', 'cristal-bleu', 'tronc'], d: ['stele', 'roche-gravee'] };
const spots: Pt[] = map.places!.map(p => [p.x, p.y]);
let made = 0;
for (let k = 0; k < 4000 && made < 46; k++) {
  const x = 70 + Math.floor(hash(k, 1, 201) * 480), y = 66 + Math.floor(hash(k, 2, 202) * 250);
  if (map.areaNames[A[y][x]] !== map.name || !DECO[B[y][x]] || !c.free(x, y) || !c.covered(x, y) || spots.some(([a, b]) => Math.hypot(a - x, b - y) < 17)) continue;
  const road = c.nearest(x, y, (a, b) => c.reached(a, b), 24);
  if (!road || Math.hypot(road[0] - x, road[1] - y) < 2) continue;
  const cells: Pt[] = [], lv = L[y][x];
  c.blob(x, y, 4.6, 3.4, 300 + k, (a, b) => { if ('.tf'.includes(T[b][a]) && L[b][a] === lv && !c.propAt(a, b) && !c.npcAt(a, b, 1)) cells.push([a, b]); });
  if (cells.length < 26) continue;
  try { c.trail(road, [x, y], { paint: '.', seed: 300 + k, sway: 8, stairs: 8 }); } catch { continue; }
  for (const [a, b] of cells) { c.clear(a, b); if (T[b][a] === '.' && noise(a, b, 3, k) > 0.56) T[b][a] = 't'; }
  const deco = DECO[B[y][x]], it = FIND[made % FIND.length];
  drop(deco[made % deco.length], x + 2, y - 2);
  if (made % 5 !== 4) { const at = c.nearest(x - 1, y, (a, b) => !c.npcAt(a, b, 1), 4); if (at) c.loot(it, ...at); }
  spots.push([x, y]); made++;
}
console.log(`${made} clairières`);
c.save('Les environs valent le détour.', (x, y) => may.has(key(x, y)));
