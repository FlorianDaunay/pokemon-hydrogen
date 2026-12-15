/**
 * Route Victoire : un massif de pierre grise eleve dans la mer, au sud de l'ile de la Ligue.
 * On y monte depuis le pre de la Porte de la Ligue par un pont suspendu, on fait le tour des terrasses jusqu'au Sanctuaire des Gardiens,
 * au sommet, puis on redescend vers le Pont des Champions, droit sur la porte de la Ligue. L'ancien pont est retire.
 * Huit Topdresseurs a theme gardent le chemin. Devant la Ligue : une allee centree, statues et lampadaires symetriques.
 * `node tools/atomia/victoire.ts [--essai]`, une seule fois, sur la carte editee ; puis `node tools/atomia/allees.ts`.
 */
import { Carver, type Pt } from './carve.ts';
import { hash, noise } from '../noise.ts';
import type { Dir } from '../../src/game/types.ts';
import { reachable, World } from '../../src/world/map.ts';

const c = new Carver('atomia'), { T, L, C, B, A } = c, W = c.map.width;
if (c.map.npcs.some(n => n.id.startsWith('victoire-veilleur'))) { console.error('La Route Victoire est déjà construite.'); process.exit(1); }
const ROUTE = c.area('Route Victoire'), lv = (x: number, y: number) => parseInt(L[y][x], 36), key = (x: number, y: number) => y * W + x;
const DOOR = 585;

// --- L'ancien pont et le chemin qui y menait sur l'ile ---
for (let y = 188; y < 196; y++) for (let x = 550; x < 575; x++) if (T[y][x] === '=') { T[y][x] = '~'; L[y][x] = '1'; }
for (let y = 184; y < 200; y++) for (let x = 560; x < 600; x++) if (T[y][x] === ',' && A[y][x] === c.area('Ligue Pokémon') && (x < DOOR - 1 || x > DOOR + 1)) T[y][x] = '.';

// --- Le massif ---
/** Distance au sommet (0) jusqu'au rivage (1), irreguliere. */
const MC: Pt = [DOOR, 249], RX = 40, RY = 27, LOBE: Pt = [556, 232];
const dMain = (x: number, y: number) => Math.hypot((x + 0.5 - MC[0]) / RX, (y + 0.5 - MC[1]) / RY) + (noise(x, y, 6, 41) - 0.5) * 0.22;
const dLobe = (x: number, y: number) => Math.hypot((x + 0.5 - LOBE[0]) / 9, (y + 0.5 - LOBE[1]) / 7) + (noise(x, y, 4, 42) - 0.5) * 0.2;
/** Pas de terre a moins de trois cases d'une cote existante. */
const was = (x: number, y: number) => T[y]?.[x] !== undefined && T[y][x] !== '~';
const shore = new Set<number>();
for (let y = 205; y < 280; y++) for (let x = 535; x < 640; x++) if (was(x, y)) for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) shore.add(key(x + a, y + b));
/** Plateau du sommet, ou se dresse le sanctuaire. */
const S = 256, N = 242, summit = (x: number, y: number) => Math.abs(x - DOOR) <= 11 && y >= N && y <= S;
for (const n of c.map.npcs) if (n.y > 200) for (let b = -4; b <= 4; b++) for (let a = -4; a <= 4; a++) shore.add(key(n.x + a, n.y + b));
const mass = new Set<number>();
for (let y = 218; y < 282; y++) for (let x = 540; x < 636; x++) {
  const dm = dMain(x, y), dl = dLobe(x, y);
  if (Math.min(dm, dl) >= 1 || shore.has(key(x, y)) || T[y][x] !== '~') continue;
  const level = Math.min(dm, dl) > 0.92 ? 1 : dl < dm ? 2 : summit(x, y) ? 6 : 2 + Math.min(3, Math.floor((0.92 - dm) / 0.6 * 4));
  T[y][x] = level === 1 ? 'b' : '.'; L[y][x] = level.toString(36); B[y][x] = 'd'; A[y][x] = ROUTE; C[y][x] = '.';
  mass.add(key(x, y));
}
const inMass = (x: number, y: number) => mass.has(key(x, y));

// --- Pont suspendu depuis le pre de la Porte ---
for (let y = 197; y < 201; y++) for (let x = 548; x < 553; x++) if (T[y][x] === '~' || T[y][x] === 'b') { T[y][x] = '.'; L[y][x] = '2'; B[y][x] = B[200][545]; A[y][x] = ROUTE; }
let land = 201;
while (![549, 550, 551].every(x => inMass(x, land) && lv(x, land) === 2)) land++;
c.map.decks!.push({ x: 549, y: 201, w: 3, h: land - 201, level: 2 });
for (let y = 201; y < land; y++) for (let x = 549; x < 552; x++) A[y][x] = ROUTE;

// --- Pont des Champions, droit sur la porte ---
let end = 212;
while (T[end][DOOR] !== '~') end++;
let foot = end;
while (!inMass(DOOR, foot)) foot++;
for (let y = end; y < foot; y++) for (let x = DOOR - 1; x <= DOOR + 1; x++) { T[y][x] = '='; L[y][x] = '1'; A[y][x] = ROUTE; C[y][x] = '.'; }

if (process.env.RELIEF) { for (let y = 218; y < 282; y++) console.log(y, [...Array(100)].map((_, i) => { const x = 538 + i; return T[y][x] === '~' ? ' ' : T[y][x] === '=' ? '=' : L[y][x]; }).join('')); process.exit(0); }
// --- Le chemin ---
const block = (x: number, y: number, ok: (x: number, y: number) => boolean = () => true): Pt => {
  /** Au milieu d'une terrasse, loin des bords : les escaliers ne s'y collent pas. */
  const flat = (a: number, b: number) => { for (let j = b - 1; j < b + 3; j++) for (let i = a - 1; i < a + 3; i++) if (!inMass(i, j) || L[j][i] !== L[b][a]) return false; return true; };
  const p = c.nearest(x, y, (a, b) => lv(a, b) >= 2 && flat(a, b) && ok(a, b), 10);
  if (!p) throw new Error(`Pas de place en ${x},${y}`);
  return p;
};
// En spirale : le tour du massif par le bas, la remontee par l'est, le retour par le sud plus haut, puis le sommet.
const STOPS: Pt[] = [
  [550, land], block(558, 250), block(575, 268), block(598, 270), block(616, 262), block(622, 246),
  block(612, 236), block(606, 250), block(596, 260), block(574, 259), [DOOR - 1, S - 1],
];
const route: Pt[] = [], avoid = (x: number, y: number) => !inMass(x, y) || Math.abs(x - DOOR) < 7 && y < N;
for (let i = 0; i + 1 < STOPS.length; i++) route.push(...c.trail(STOPS[i], STOPS[i + 1], { seed: 70 + i, sway: 4, stairs: 8, avoid }));
// Le sanctuaire se traverse en ligne droite, puis un escalier monumental descend tout droit vers le Pont des Champions.
const pave = (x: number, y: number, t: string, l: number) => { T[y][x] = t; L[y][x] = l.toString(36); C[y][x] = '.'; };
for (let y = S; y >= N; y--) for (let x = DOOR - 1; x <= DOOR + 1; x++) { pave(x, y, ',', 6); route.push([x, y]); }
/** Niveau de chaque rangee de l'escalier, du sommet au pont : quatre rangees par palier. */
const steps: number[] = [];
for (let y = N - 1; y >= foot; y--) steps[y] = Math.max(1, 5 - Math.floor((N - 1 - y) / 4));
for (let y = N - 1; y >= foot; y--) for (let x = DOOR - 3; x <= DOOR + 3; x++) {
  const l = steps[y], stair = (steps[y + 1] ?? 6) > l;
  pave(x, y, Math.abs(x - DOOR) > 1 ? (l === 1 ? 'b' : '.') : stair ? 'v' : ',', l);
  if (Math.abs(x - DOOR) <= 1) route.push([x, y]);
}
const onRoute = new Set(route.map(([x, y]) => key(x, y)));

// --- Le Sanctuaire des Gardiens, au sommet : tout est symetrique autour de l'allee ---
const mirror = (model: string, dx: number, y: number) => { const w = c.kinds[model].w; c.put(model, DOOR + dx, y); c.put(model, DOOR - dx - w + 1, y); };
for (const y of [S - 3, S - 7, S - 11]) mirror('colonne', 3, y);
for (const y of [S - 5, S - 9]) mirror('statue-gardien', 6, y);
for (const y of [S - 3, N + 2]) mirror('balise', 9, y);
mirror('statue-dragon', 3, N);

// --- Decor le long du chemin ---
const DIRS: [Dir, number, number][] = [['up', 0, -1], ['down', 0, 1], ['left', -1, 0], ['right', 1, 0]];
const near = (x: number, y: number, r: number) => { for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (onRoute.has(key(x + a, y + b))) return true; return false; };
const free = (x: number, y: number) => inMass(x, y) && T[y][x] !== ',' && T[y][x] !== 'b' && !'^v<>'.includes(T[y][x]) && !c.propAt(x, y) && !c.npcAt(x, y, 1) && !c.covered(x, y);
const sanctuary = summit;
/** Couloir laisse libre autour du chemin ; le reste du massif est ferme de rochers et d'arbres. */
const corridor = new Set<number>();
const open = (x: number, y: number, r = 0) => { for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) corridor.add(key(x + a, y + b)); };
for (const [x, y] of route) open(x, y, 2);
const line = (x0: number, y0: number, x1: number, y1: number) => { for (let i = 0, n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); i <= n; i++) open(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n)); };

// Ruines et cristaux, par paires de part et d'autre du chemin.
const side = (i: number): { at: Pt; perp: Pt } => {
  const a = route[Math.max(0, i - 4)], b = route[Math.min(route.length - 1, i + 4)], dx = Math.sign(b[0] - a[0]), dy = Math.sign(b[1] - a[1]);
  return { at: route[i], perp: Math.abs(dx) >= Math.abs(dy) ? [0, 1] : [1, 0] };
};
let ruins = 0;
for (const [f, model] of [[0.04, 'arche'], [0.1, 'colonne-brisee'], [0.2, 'roche-gravee'], [0.33, 'cristal-violet'], [0.42, 'cristal-bleu'], [0.5, 'colonne-brisee'], [0.58, 'cristal-rose'], [0.9, 'colonne-brisee']] as const) {
  const { at, perp } = side(Math.floor(f * route.length)), k = c.kinds[model];
  for (const s of [1, -1]) for (let d = 3; d < 5; d++) {
    const x = at[0] + perp[0] * s * (s > 0 ? d : d + k.w - 1), y = at[1] + perp[1] * s * (s > 0 ? d : d + k.h - 1);
    let fits = true;
    for (let j = y; j < y + k.h; j++) for (let i = x; i < x + k.w; i++) if (!free(i, j) || near(i, j, 1) || sanctuary(i, j) || L[j][i] !== L[y][x]) fits = false;
    if (fits && c.maybe(model, x, y)) { ruins++; break; }
  }
}

// --- Topdresseurs ---
let placed = 0;
const guard = (id: string, char: string, f: number, range = 4) => {
  for (let j = 0; j < 80; j++) {
    const i = Math.floor(f * route.length) + (j % 2 ? j : -j), p = route[i];
    if (!p || !near(p[0], p[1], 0) || T[p[1]][p[0]] !== ',') continue;
    for (const [dir, dx, dy] of DIRS) for (let d = 2; d < 4; d++) {
      const x = p[0] - dx * d, y = p[1] - dy * d;
      if (!free(x, y) || lv(x, y) !== lv(p[0], p[1]) || near(x, y, 0) || sanctuary(x, y)) continue;
      let clear = true;
      for (let s = 1; s < d; s++) { const a = x + dx * s, b = y + dy * s; if (lv(a, b) !== lv(x, y) || c.propAt(a, b) || c.covered(a, b) || '^v<>'.includes(T[b][a])) clear = false; }
      if (!clear) continue;
      T[y][x] = '.'; c.foe(id, char, x, y, dir, range); line(x, y, p[0], p[1]); placed++; return;
    }
  }
  throw new Error(`${id} : pas de place`);
};
guard('victoire-pluie', 'ss212', 0.06);
guard('victoire-soleil', 'bl35', 0.17);
guard('victoire-sable', 'bl36', 0.28);
guard('victoire-grele', 'ss116', 0.39);
guard('victoire-vitesse', 'ss212', 0.5);
guard('victoire-distorsion', 'bl35', 0.61);
guard('victoire-fees', 'bl36', 0.86);
c.foe('victoire-veilleur', 'ss137', DOOR + 2, S - 7, 'left', 3);
placed++;
// Roxane garde le Pont des Champions.
const rox = c.map.npcs.find(n => n.id === 'victoire-roxane')!;
Object.assign(rox, { x: DOOR + 2, y: foot + 2, dir: 'left' as Dir });

// Objets, dans un recoin a l'ecart.
const stash = (item: string, f: number) => {
  for (let j = 0; j < 80; j++) {
    const p = route[Math.floor(f * route.length) + j];
    for (const [, dx, dy] of DIRS) {
      const x = p[0] + dx * 4, y = p[1] + dy * 4;
      let ok = free(x, y) && !near(x, y, 2) && !sanctuary(x, y);
      for (let s = 1; s < 4 && ok; s++) { const a = p[0] + dx * s, b = p[1] + dy * s; if (L[b][a] !== L[p[1]][p[0]] || !inMass(a, b) || c.propAt(a, b) || '^v<>'.includes(T[b][a])) ok = false; }
      if (ok && L[y][x] === L[p[1]][p[0]]) { T[y][x] = '.'; c.loot(item, x, y); line(x, y, p[0], p[1]); return; }
    }
  }
  throw new Error(`${item} : pas de recoin`);
};
stash('maxrevive', 0.12); stash('rarecandy', 0.35); stash('fullrestore', 0.55); stash('maxelixir', 0.8);

// --- Le massif se referme autour du couloir : rochers et arbres, falaises directement dans la mer ---
let rocks = 0, grass = 0;
for (const k of mass) {
  const x = k % W, y = Math.floor(k / W);
  if (corridor.has(k) || sanctuary(x, y) || c.propAt(x, y) || c.npcAt(x, y)) continue;
  if (lv(x, y) === 1) { if (T[y][x] === 'b') T[y][x] = '~'; continue; }
  if (c.covered(x, y)) continue;
  const r = hash(x, y, 78);
  if (c.tree(x, y, r < 0.55 ? 'R' : r < 0.8 ? 'A' : 'B', (a, b) => !corridor.has(key(a, b)) && inMass(a, b) && lv(a, b) > 1 && !sanctuary(a, b))) rocks++;
  else { C[y][x] = 'b'; rocks++; }
}
for (const k of corridor) {
  const x = k % W, y = Math.floor(k / W);
  if (!inMass(x, y) || T[y][x] !== '.' || near(x, y, 0) || sanctuary(x, y) || c.npcAt(x, y, 1) || c.propAt(x, y)) continue;
  if (noise(x, y, 4, 77) > 0.55) { T[y][x] = 't'; grass++; }
}

// --- On ne coupe pas : sans traverser le sanctuaire, le Pont des Champions reste hors d'atteinte ---
{
  const flat = (g: string[][]) => g.map(r => r.join(''));
  const m = { ...c.map, terrain: flat(T), heights: flat(L), cover: flat(C) }, w = new World(m, c.kinds);
  const seen = reachable(w, 550, land, summit);
  if (seen[key(DOOR, foot)] && process.env.DUMP) for (let y = 218; y < 280; y++) console.log(y, [...Array(96)].map((_, i) => { const x = 540 + i, k = key(x, y); return T[y][x] === '~' ? ' ' : c.covered(x, y) || c.propAt(x, y) ? '#' : seen[k] ? (T[y][x] === ',' ? ',' : '^v<>'.includes(T[y][x]) ? T[y][x] : L[y][x]) : '-'; }).join(''));
  if (seen[key(DOOR, foot)]) { console.error('Raccourci : le Pont des Champions s’atteint sans passer par le sommet.'); process.exit(1); }
  if (!reachable(w, 550, land)[key(DOOR, foot)]) { console.error('Le Pont des Champions est inaccessible.'); process.exit(1); }
}

// --- Devant la Ligue : allee centree, statues et lampadaires symetriques ---
const at = (model: string, x: number, y: number) => c.map.props.find(p => p.model === model && p.x === x && p.y === y)!;
at('statue-dragon', 579, 188).x = DOOR - 6;
Object.assign(at('statue-dragon', 590, 187), { x: DOOR + 4, y: 188 });
at('lampadaire', 593, 195).x = DOOR + 9;
at('lampadaire', 576, 195).x = DOOR - 9;
const tourist = c.map.npcs.find(n => n.id === 'ligue-touriste')!;
Object.assign(tourist, { x: DOOR + 3, y: 193, dir: 'left' as Dir });
for (let y = 187; y < end; y++) for (let x = DOOR - 3; x <= DOOR + 3; x++) {
  c.clear(x, y);
  if (Math.abs(x - DOOR) <= 1) T[y][x] = ',';
}
for (let y = 186; y < 195; y++) for (let x = DOOR - 11; x <= DOOR + 11; x++) { if ('tf'.includes(T[y][x])) T[y][x] = '.'; C[y][x] = '.'; }
for (let y = 199; y < end - 1; y += 4) for (const x of [DOOR - 3, DOOR + 3]) if ('.b'.includes(T[y][x]) && !c.npcAt(x, y)) c.map.props.push({ model: 'lampadaire', x, y });
c.put('longue-vue', 563, 191);

console.log(`Massif : ${mass.size} cases, pont suspendu de ${land - 201} cases, Pont des Champions de ${foot - end} cases, chemin de ${route.length} cases.`);
console.log(`${placed} Topdresseurs, ${rocks} rochers, arbres et buissons, ${grass} cases d'herbes hautes, ${ruins} ruines et cristaux.`);
c.save('Route Victoire.', (x, y) => inMass(x, y) || y >= 184 && y < 216 && x >= 548 && x < 600);
