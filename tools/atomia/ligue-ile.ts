/**
 * L'ile de la Ligue devient une forteresse de falaises : plus aucun rivage ou accoster en surfant.
 * Le Pont des Champions devient un pont suspendu au niveau des falaises : on passe dessous en surfant, sans pouvoir y monter.
 * Seul chemin vers la Ligue : la Route Victoire, par le Sanctuaire des Gardiens au sommet.
 * `node tools/atomia/ligue-ile.ts [--essai]`, une seule fois.
 */
import { Carver } from './carve.ts';
import { reachable, World } from '../../src/world/map.ts';

const c = new Carver('atomia'), { T, L } = c, W = c.map.width, key = (x: number, y: number) => y * W + x;
const DOOR = 585, BRIDGE = { x: DOOR - 1, w: 3 };
if (c.map.decks!.some(d => d.x === BRIDGE.x && d.level === 2 && d.y > 205)) { console.error('L’île de la Ligue est déjà fortifiée.'); process.exit(1); }

// --- L'ile : toutes les cases de terre reliees a l'esplanade, sans passer l'eau ni le pont ---
const island = new Set<number>();
for (const todo = [[DOOR, 192]]; todo.length;) {
  const [x, y] = todo.pop()!;
  if (island.has(key(x, y)) || !c.inside(x, y) || '~='.includes(T[y][x])) continue;
  island.add(key(x, y));
  todo.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
}
if (island.size > 3000) { console.error(`L’île touche la terre ferme (${island.size} cases) : rien n’est écrit.`); process.exit(1); }

// --- Le Pont des Champions : rangees de `=` sous l'ile ---
const rows: number[] = [];
for (let y = 200; y < 240; y++) if (T[y][DOOR] === '=') rows.push(y);
const top = rows[0], end = rows.at(-1)! + 1;
/** Pied du pont, au bas de l'escalier du massif : cases de plage et premiere marche. */
const foot = new Set<number>();
for (let y = end; y < end + 6; y++) for (let x = DOOR - 3; x <= DOOR + 3; x++) if (T[y][x] !== '~' && c.level(x, y) === 1) foot.add(key(x, y));
for (let x = DOOR - 3; x <= DOOR + 3; x++) if (T[top - 1][x] === 'b' || T[end - 1][x] === 'b') foot.add(key(x, T[top - 1][x] === 'b' ? top - 1 : end - 1));

let raised = 0;
for (const k of [...island, ...foot]) {
  const x = k % W, y = Math.floor(k / W);
  if (c.level(x, y) !== 1) continue;
  L[y][x] = '2';
  if (T[y][x] === 'b') T[y][x] = '.';
  // L'escalier qui menait de la plage au massif n'a plus de marche a franchir.
  if ('^v<>'.includes(T[y][x])) T[y][x] = ',';
  raised++;
}
for (const y of rows) for (let x = BRIDGE.x; x < BRIDGE.x + BRIDGE.w; x++) { T[y][x] = '~'; L[y][x] = '1'; }
c.map.decks!.push({ x: BRIDGE.x, y: top, w: BRIDGE.w, h: end - top, level: 2 });

// --- Verification : avec tous les talents d'eau et sans le sommet, la Ligue reste hors d'atteinte ---
{
  const flat = (g: string[][]) => g.map(r => r.join(''));
  const m = { ...c.map, terrain: flat(T), heights: flat(L), cover: flat(c.C) }, w = new World(m, c.kinds), swim = { badges: 99, climb: true, suit: true };
  const summit = (x: number, y: number) => Math.abs(x - DOOR) <= 11 && y >= 242 && y <= 256;
  const goal = key(DOOR, 192), via: string[] = [];
  for (const s of m.spawns) if (reachable(w, s.x, s.y, summit, false, swim)[goal]) via.push(s.id);
  // Une plongee qui remonterait sur l'ile.
  for (const d of m.dives ?? []) if (Math.abs(d.x - DOOR) < 40 && d.y > 160 && d.y < 230) via.push(`plongée ${d.x},${d.y}`);
  if (via.length) { console.error(`La Ligue s’atteint encore sans passer par le sommet : ${via.join(', ')}`); process.exit(1); }
  if (!reachable(w, m.spawns[0].x, m.spawns[0].y, undefined, false, swim)[goal]) { console.error('La Ligue est devenue inaccessible.'); process.exit(1); }
}

console.log(`Île : ${island.size} cases, ${raised} cases relevées en falaise. Pont des Champions suspendu sur ${end - top} cases.`);
// Le cap au nord, derriere le batiment, ne s'atteignait qu'en accostant : il devient un decor.
c.save('Île de la Ligue fortifiée.', (x, y) => island.has(key(x, y)));
