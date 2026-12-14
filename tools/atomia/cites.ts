/** Places, jardins et decors propres a chaque ville, vrai port a Port Alluvial, nageurs dans l'eau, donneurs de velo, de Vol et de tenue. `node tools/atomia/cites.ts`, une seule fois, apres horsroute.ts. */
import { noise } from '../noise.ts';
import { Carver, type Pt } from './carve.ts';
import type { Command, Dir } from '../../src/game/types.ts';

const c = new Carver('atomia'), { T, L, C, A, B, map } = c, key = (x: number, y: number) => `${x},${y}`, may = new Set<string>();
if (map.props.some(p => p.model === 'phare')) { console.error('Les villes sont déjà aménagées.'); process.exit(1); }
const say = (...t: string[]): Command[] => t.map(s => ({ say: s }));
const move = (id: string, x: number, y: number, dir?: Dir) => { const n = map.npcs.find(o => o.id === id)!; c.clear(x, y); Object.assign(n, { x, y }, dir ? { dir } : {}); };
const beacons = (await import('../../content/zones.json', { with: { type: 'json' } })).default as { x: number; y: number }[];
/** Ni sur une route, ni contre une porte, ni sur une veilleuse. */
const calm = (x: number, y: number, w: number, h: number): boolean => {
  for (let b = y - 1; b <= y + h; b++) for (let a = x - 1; a <= x + w; a++) {
    const inner = a >= x && b >= y && a < x + w && b < y + h;
    if (inner && (T[b][a] === ',' || L[b][a] !== L[y][x])) return false;
    if (c.propAt(a, b) || c.npcAt(a, b) || '^v<>='.includes(T[b][a]) || beacons.some(z => Math.abs(z.x - a) < 2 && Math.abs(z.y - b) < 2)) return false;
  }
  return !map.props.some(p => { const k = c.kinds[p.model]; return (k.entry || k.interior) && x + w > p.x && x < p.x + k.w && y + h > p.y + k.h && y < p.y + k.h + 3; });
};
function drop(model: string, x: number, y: number, script?: Command[], far = 5): boolean {
  const k = c.kinds[model];
  for (let r = 0; r <= far; r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (Math.max(Math.abs(a), Math.abs(b)) === r && (k.afloat || calm(x + a, y + b, k.w, k.h))) try { c.put(model, x + a, y + b, script ? { script } : {}); return true; } catch { /* plus loin */ }
  console.log(`  pas de place pour ${model} vers ${x},${y}`);
  return false;
}
/** Place pavee, son monument, ses bancs, ses lampadaires et ses massifs, reliee a la rue la plus proche. */
function square(x: number, y: number, rx: number, ry: number, centre: string, script?: Command[]): void {
  const k = c.kinds[centre], lv = L[y][x], cells: Pt[] = [];
  const road = c.nearest(x, y, (a, b) => T[b][a] === ',' && T[b + 1][a + 1] === ',' && c.reached(a, b), 30)!;
  c.blob(x, y, rx, ry, x, (a, b) => { if ('.tf'.includes(T[b][a]) && L[b][a] === lv && !c.propAt(a, b) && !c.npcAt(a, b) && !beacons.some(z => z.x === a && z.y === b)) cells.push([a, b]); });
  for (const [a, b] of cells) { c.clear(a, b); T[b][a] = ','; }
  try { c.put(centre, x - Math.floor(k.w / 2), y - Math.floor(k.h / 2), script ? { script } : {}); } catch (e) { console.log(`  ${(e as Error).message}`); }
  const by = c.nearest(x, y + Math.ceil(k.h / 2) + 1, (a, b) => T[b][a] === ',' && cells.some(([p, q]) => p === a && q === b), 8);
  // Une rue qui traverse deja la place suffit a la relier.
  const inside = ((road[0] - x) / (rx + 1)) ** 2 + ((road[1] - y) / (ry + 1)) ** 2 <= 1;
  if (by && !inside) c.trail(road, by, { seed: x, sway: 2 });
  for (const [a, b] of [[-rx, -ry], [rx, -ry], [-rx, ry], [rx, ry]]) drop('lampadaire', Math.round(x + a), Math.round(y + b), undefined, 3);
}
/** Massifs, bancs et arbres en rangs, la ou il y a la place. */
const garden = (x: number, y: number, list: string[]) => list.forEach((m, i) => drop(m, x + (i % 4) * 4 - 6, y + Math.floor(i / 4) * 4, undefined, 4));
const alley = (x0: number, y0: number, x1: number, y1: number, kind: string, step = 3) => { const n = Math.max(1, Math.floor(Math.hypot(x1 - x0, y1 - y0) / step)); for (let i = 0; i <= n; i++) { const x = Math.round(x0 + (x1 - x0) * i / n), y = Math.round(y0 + (y1 - y0) * i / n); if (calm(x, y, 2, 2)) c.tree(x, y, kind); } };
const FLOWERS = ['fleurs-longues', 'banc', 'fleurs', 'fleurs-longues'];

// --- Les villes ---
square(306, 256, 4.5, 3.5, 'petite-fontaine', say('L’eau vient droit de la Dorsale. Bourg Hydrogène lui doit son nom : on disait ici qu’elle « portait la lumière ».'));
garden(309, 262, [...FLOWERS, 'fleurs']); alley(298, 250, 310, 250, 'B'); drop('velos', 309, 258);
square(375, 285, 6, 4.5, 'globe', say('Un globe d’Atomia. La Dorsale y est en relief. Il manque une île, au sud-ouest.'));
garden(375, 290, [...FLOWERS]); drop('radar', 388, 268); drop('balise', 365, 284); alley(366, 289, 386, 289, 'B', 4);
square(205, 276, 4.5, 3.6, 'cristal-bleu', say('Le premier cristal du plateau. Les habitants le saluent en passant.'));
for (const [m, x, y] of [['cristal-violet', 197, 285], ['cristal-rose', 184, 290], ['gemme', 208, 284], ['cristal-jaune', 173, 283], ['banc', 209, 276], ['fleurs', 201, 280], ['lampadaire', 186, 272], ['lampadaire', 190, 280]] as const) drop(m, x, y);
square(177, 187, 5.5, 4, 'statue-chat', say('Deux félins de pierre se font face. « Partager, c’est rester liés. » Les Dresseurs viennent échanger ici.'));
for (const [m, x, y] of [['statue-chatte', 181, 186], ['tente-rouge', 203, 184], ['tente-bleue', 207, 182], ['tronc', 204, 189], ['souche', 200, 186], ['banc', 172, 186], ['fleurs-longues', 176, 192], ['motos', 188, 189]] as const) drop(m, x, y);
square(112, 186, 5, 3.6, 'statue-gardien', say('Le gardien du marais. Sa mousse est plus vieille que la ville.'));
for (const [m, x, y] of [['tente-blanche', 94, 184], ['barils', 98, 186], ['tronc', 120, 186], ['champignon-rouge', 118, 183], ['champignon-rouge', 92, 170], ['caisses', 103, 168], ['banc', 108, 190], ['lampadaire', 99, 181]] as const) drop(m, x, y);
square(408, 283, 4.6, 3, 'roche-gravee', say('Des noms, par centaines. Chaque Dresseur qui a traversé les Gorges y a laissé le sien.'));
for (const [m, x, y] of [['colonne', 402, 272], ['colonne-brisee', 404, 278], ['fresque', 415, 288], ['arche', 425, 265], ['tente-blanche', 430, 283], ['caisses', 427, 287], ['lampadaire', 417, 275]] as const) drop(m, x, y);
square(436, 146, 5.5, 4, 'statue-eolienne', say('La girouette tourne même sans vent. On dit qu’elle indique les Pokémon Vol.'));
garden(436, 152, [...FLOWERS, 'fleurs', 'fleurs-longues']); alley(398, 160, 412, 160, 'B'); for (const [m, x, y] of [['petite-fontaine', 403, 163], ['banc', 400, 163], ['velos', 420, 158], ['fleurs-longues', 396, 152], ['lampadaire', 412, 158]] as const) drop(m, x, y);
square(519, 183, 5.5, 4.5, 'obelisque', say('« Blanche est la pierre, blanche est la route. » L’obélisque montre la direction de la Ligue.'));
garden(519, 188, [...FLOWERS]); alley(502, 177, 518, 177, 'A', 4); for (const [m, x, y] of [['statue-dragon', 498, 182], ['lampadaire', 524, 175], ['banc', 513, 186]] as const) drop(m, x, y);
square(448, 110, 6, 4, 'piscine', say('Un bassin d’eau chaude. Ça sent un peu l’œuf, mais on en ressort tout neuf.'));
for (const [m, x, y] of [['piscine-ronde', 455, 110], ['piscine-ronde', 441, 115], ['banc', 452, 113], ['barils', 458, 104], ['fleurs', 446, 114], ['lampadaire', 436, 103], ['tente-blanche', 427, 107]] as const) drop(m, x, y);
square(306, 97, 5, 3.6, 'excavatrice', say('La première excavatrice des Monts Métalliques. Elle démarre encore, les jours de fête.'));
for (const [m, x, y] of [['foreuse', 313, 100], ['ferraille', 298, 94], ['barils', 300, 99], ['caisses', 325, 93], ['baril', 323, 97], ['conteneur-jaune', 330, 94], ['ferraille', 335, 88], ['lampadaire', 317, 93]] as const) drop(m, x, y);
square(176, 118, 5.5, 3.6, 'glace-sculptee', say('Chaque hiver, on ajoute un étage à la sculpture. Comme elle ne fond jamais, elle devient haute.'));
for (const [m, x, y] of [['statue-gardien', 168, 116], ['statue-gardien', 184, 117], ['cristal-bleu', 190, 113], ['tente-rouge', 163, 113], ['banc', 171, 112], ['lampadaire', 187, 108]] as const) drop(m, x, y);
alley(164, 121, 190, 121, 'B', 4);
// Isotopia : les restes d'une grande ville.
for (const [m, x, y] of [['arche', 484, 215], ['colonne', 472, 218], ['colonne-brisee', 470, 224], ['colonne', 488, 223], ['colonne-brisee', 492, 218], ['fresque', 473, 228], ['statue-gardien', 486, 228]] as const) drop(m, x, y);
for (const [m, x, y] of [['statue-dragon', 580, 187], ['statue-dragon', 590, 187], ['lampadaire', 576, 195], ['lampadaire', 593, 195]] as const) drop(m, x, y);
drop('globe', 309, 188, say('« Métropole, au centre du monde. » Enfin, au centre d’Atomia.'));

// --- Port Alluvial : un bassin, deux jetees, une plage et un phare ---
{
  const town = c.area('Port Alluvial');
  for (const [id, x, y] of [['garcon', 284, 301], ['pecheur-port', 263, 301], ['navigatrice', 294, 302], ['alluvial-mousse', 283, 320]] as const) move(id, x, y);
  for (let y = 299; y <= 330; y++) for (let x = 250; x <= 312; x++) {
    // Le phare avance un peu dans la mer.
    const point = Math.hypot(x - 306.5, y - 308.5) < 6.2;
    if (T[y][x] === '~' && !point) continue;
    const w = noise(x, 0, 7, 11) * 3, basin = !point && x >= 266 + noise(y, 1, 4, 12) * 2 && x <= 301 + noise(y, 2, 5, 13) * 2 && y >= 305, beach = !basin && y >= 304 && x >= 253 && x <= 268, quay = y >= 302 && y <= 304 && x >= 262 && x <= 306;
    if (!basin && !beach && !quay && !point && !(x >= 300 && y >= 303 && y <= 316)) continue;
    c.clear(x, y); may.add(key(x, y)); L[y][x] = '1'; if (B[y][x] !== 'g') B[y][x] = 'g'; A[y][x] = town;
    T[y][x] = quay ? ',' : basin ? '~' : beach ? y > 316 + w ? '~' : y > 305 + w ? 'b' : '.' : '.';
  }
  // Jetees sur pilotis.
  for (const [x0, y1] of [[273, 319], [289, 316]]) for (let y = 305; y <= y1; y++) for (const x of [x0, x0 + 1]) T[y][x] = '=';
  for (let x = 275; x <= 279; x++) for (const y of [318, 319]) T[y][x] = '=';
  for (let y = 298; y <= 302; y++) for (const x of [280, 281]) { c.clear(x, y); T[y][x] = ','; }
  c.put('yacht', 277, 306, { script: say('Le Neutrino. Son capitaine attend un dernier passager, depuis trois ans.') }); c.put('bateau-travail', 292, 307, { script: say('Un bateau de chantier. Il a creusé le bassin en une seule nuit, dit-on.') });
  for (const [x, y] of [[270, 308], [270, 312], [286, 310]]) c.put('barque', x, y);
  for (const [x, y] of [[268, 322], [284, 323], [299, 321]]) c.put('bouee', x, y);
  c.put('phare', 303, 305, { script: say('Le phare de Port Alluvial. La nuit, il éclaire jusqu’aux îles du sud-ouest.') });
  for (const [m, x, y] of [['grue', 294, 297], ['conteneur-jaune', 290, 298], ['conteneur-turquoise', 304, 300], ['conteneur-bleu', 287, 297], ['caisses', 267, 300], ['barils', 270, 299], ['caisse-bleue', 301, 302], ['baril', 276, 301], ['tente-bleue', 256, 307], ['tente-rouge', 261, 307], ['lampadaire', 277, 300], ['lampadaire', 262, 303], ['banc', 265, 298]] as const) drop(m, x, y, undefined, 4);
  c.talk('port-matelot', 'pl54', 274, 316, 'down', 'De la jetée, on peut partir en Surf droit vers le large. Les îles sont au sud-ouest.', 'Pas de Surf ? La navigatrice, sur le quai, a ce qu’il te faut.');
  c.talk('port-gardienne', 'pl48', 306, 313, 'down', 'Je garde le phare. Quand la brume tombe, les Pokémon Spectre viennent danser dans la lumière.');
  c.talk('port-plage', 'pl46', 259, 311, 'down', 'Enfin une plage ! Avant, il fallait traverser tout le bois pour voir la mer.');
  c.loot('diveball', 278, 319, 3); c.loot('mysticwater', 254, 313);
}

// --- Nageurs ---
const deep = (x: number, y: number): Pt => { let best: Pt = [0, 0], d = Infinity; for (let b = y - 22; b <= y + 22; b++) for (let a = x - 22; a <= x + 22; a++) if (c.inside(a, b) && (a - x) ** 2 + (b - y) ** 2 < d && [-2, 0, 2].every(p => [-2, 0, 2].every(q => T[b + q]?.[a + p] === '~' && !c.propAt(a + p, b + q))) && !c.npcAt(a, b, 2)) { d = (a - x) ** 2 + (b - y) ** 2; best = [a, b]; } return best; };
for (const [id, char, x, y, dir, range] of [['nageur-corentin', 'pl44', 262, 333, 'right', 4], ['nageuse-azur', 'pl45', 296, 334, 'left', 4], ['nageur-marius', 'ss138', 254, 160, 'down', 0], ['nageuse-lena', 'ss139', 273, 165, 'left', 4], ['nageur-iwan', 'pl44', 378, 206, 'right', 4], ['nageuse-ondine', 'pl45', 404, 218, 'up', 0], ['nageur-titouan', 'ss138', 72, 268, 'down', 4], ['nageuse-nerine', 'ss139', 122, 318, 'up', 4], ['nageur-ulysse', 'pl44', 548, 236, 'left', 4], ['nageuse-maree', 'pl45', 470, 312, 'right', 0], ['nageur-nils', 'ss138', 70, 120, 'down', 4]] as const) { const [a, b] = deep(x, y); c.foe(id, char, a, b, dir, range); }

// --- Donneurs ---
const stand = (x: number, y: number): Pt => c.nearest(x, y, (a, b) => !c.npcAt(a, b, 1) && T[b][a] !== ',', 8)!;
const giver = (id: string, char: string, x: number, y: number, item: string, badges: number, early: string[], offer: string[], after: string[]) => { const [a, b] = stand(x, y); c.npc({ id, char, x: a, y: b, dir: 'down', script: [{ if: { item }, then: say(...after), else: [{ if: { badges }, then: [...say(...offer), { give: item }], else: say(...early) }] }] }); };
giver('metropole-cycles', 'bl43', 331, 184, 'bicyclette', 1, ['Je répare des vélos. J’en aurais bien un pour toi, mais les routes sont rudes : reviens avec un Badge.'], ['Un Badge ! Alors tu vas voir du pays. Tiens, ce vélo n’attend que toi.'], ['Touche B pour monter en selle, ou depuis le sac. Attention aux sauvages dans les hautes herbes !']);
giver('metropole-pilote', 'pl12', 327, 203, 'cs02', 2, ['Je livre le courrier à dos de Pokémon. Le ciel d’Atomia est capricieux : il faut deux Badges pour y voler.'], ['Deux Badges ? Tu as ce qu’il faut pour voler. Prends cette capsule.', 'Ouvre ta carte et choisis une ville ou une veilleuse déjà visitée. Un Pokémon t’y emmène.'], ['Plus tu rallumes de veilleuses, plus tu as d’endroits où te poser.']);
giver('alkali-fondeur', 'pl38', 457, 100, 'ignifuge', 4, ['La lave du volcan est magnifique. Je te prêterais bien une tenue, mais avec moins de quatre Badges, ce serait de la folie.'], ['Quatre Badges, et tu viens pour la lave, pas vrai ? Cette tenue protège un Dresseur et sa monture.', 'Avec Surf, tu peux traverser le lac de la Forge, au nord-est. Je n’ai jamais osé.'], ['Un Pokémon Feu fait la meilleure des montures là-dessus. Sinon, un Camérupt t’attend toujours au bord.']);
// Le lac de lave se rejoint depuis la ville.
const shore = c.nearest(458, 92, (x, y) => [[-1, 0], [2, 0], [0, -1], [0, 2]].some(([a, b]) => T[y + b][x + a] === 'l') && L[y][x] === L[85][470], 30);
if (shore) c.trail(c.nearest(450, 104, (x, y) => T[y][x] === ',', 30)!, shore, { seed: 5, sway: 6 });
void C;
c.save('Les villes ont une âme, et le port une mer.', (x, y) => may.has(key(x, y)));
