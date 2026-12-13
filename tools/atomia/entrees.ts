/**
 * Pose les entrees du reseau souterrain : en surface, une bouche de grotte creusee dans un massif rocheux (ou la station des eaux, en ville),
 * avec un chemin qui y mene ; en dessous, une sortie eclairee dans la paroi nord. Remplace les anciens trous.
 * Utilisable sur une carte editee : ne touche ni aux batiments, ni aux personnages, ni aux chemins. `node tools/atomia/entrees.ts`, apres souterrain.ts.
 */
import fs from 'node:fs';
import { hash, noise } from '../noise.ts';
import { DELTA, reachable, validateMap, World, type GameMap, type PropKind } from '../../src/world/map.ts';

type Pt = [number, number];
/** Passage, ancien emplacement en surface, modele. Le souterrain est a l'echelle 1/2. */
const SITES: { id: string; at: Pt; model: 'grotte' | 'aqueduc' | 'station'; wide?: number }[] = [
  { id: 'hydrogene', at: [323, 253], model: 'grotte' }, { id: 'metropole', at: [305, 176], model: 'station' }, { id: 'lac', at: [270, 180], model: 'aqueduc' },
  { id: 'valence', at: [418, 153], model: 'grotte' }, { id: 'metallique', at: [314, 94], model: 'grotte' }, { id: 'aurore', at: [176, 108], model: 'grotte' }, { id: 'cratere', at: [428, 199], model: 'grotte', wide: 9 },
];
/** Decors poses a la main par Florian. */
const KEEP: [number, number, number, number][] = [[318, 250, 334, 260]];
/** Profondeur d'un massif. L'entree est au milieu de la rangee du bas. */
const RH = 9;
/** Hauteur de chaque case d'un massif : contour irregulier, de 2 niveaux au bord a 5 au sommet. Paroi droite autour de l'entree. */
function massif(seed: number, RW: number): number[][] {
  const DOOR = RW >> 1;
  const lean = hash(seed, 1, 41) < 0.5 ? -1 : 1;
  const inside = (i: number, j: number) => {
    if (i < 0 || j < 0 || i >= RW || j >= RH) return false;
    if (Math.abs(i - DOOR) <= 1 && j >= 3) return true;
    // La facade recule par paliers irreguliers de part et d'autre de l'entree.
    if (RH - 1 - j < Math.floor((Math.abs(i - DOOR) - 1.2) * (0.35 + hash(i < DOOR ? 0 : 1, seed, 47) * 0.5) + hash(i >> 1, seed, 48) * 0.9)) return false;
    const a = (i - DOOR + lean * (RH - 1 - j) * 0.2) / (DOOR + 0.6), b = (j - 4.6) / 4.6;
    return Math.abs(a) ** 2.6 + Math.abs(b) ** 2.6 < 0.72 + noise(i + seed * 31, j, 3, 42) * 0.55;
  };
  const deep = (i: number, j: number, r: number) => { for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (!inside(i + a, j + b)) return false; return true; };
  return Array.from({ length: RH }, (_, j) => Array.from({ length: RW }, (_, i) => !inside(i, j) ? 0 : deep(i, j, 2) && j < RH - 3 ? 5 : deep(i, j, 1) && j < RH - 2 ? 4 : 2));
}

const kinds = JSON.parse(fs.readFileSync('content/props.json', 'utf8')) as Record<string, PropKind>;
const load = (id: string) => JSON.parse(fs.readFileSync(`content/maps/${id}.json`, 'utf8')) as GameMap;
const map = load('atomia'), under = load('souterrain'), errors: string[] = [];
if (map.props.some(p => p.model === 'grotte')) { console.error('Les entrées sont déjà là : rien à faire.'); process.exit(1); }
for (const m of [map, under]) m.props = m.props.filter(p => p.model !== 'trou');

const W = map.width, grid = (rows: string[]) => rows.map(r => [...r]), T = grid(map.terrain), L = grid(map.heights), C = grid(map.cover);
const before = new World(structuredClone(map), kinds), home = map.spawns[0], was = reachable(before, home.x, home.y);
const filled = new Set<number>();
/** Retire ce qui deborde sur une case, y compris un arbre ancre a cote. */
const clear = (x: number, y: number) => { for (const [dx, dy] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) { const c = C[y + dy][x + dx]; if (c !== '.' && ((!dx && !dy) || !'b#'.includes(c))) C[y + dy][x + dx] = '.'; } };
const kept = (x: number, y: number) => KEEP.some(([a, b, c, d]) => x >= a && y >= b && x <= c && y <= d);
const near = (x: number, y: number, r: number) => map.npcs.some(n => Math.abs(n.x - x) <= r && Math.abs(n.y - y) <= r) || map.props.some(p => { const k = kinds[p.model]; return x >= p.x - r && y >= p.y - r && x < p.x + k.w + r && y < p.y + k.h + r; });

/** Chemin de l'entree jusqu'a la route la plus proche, a plat, large de trois cases. */
function road(x: number, y: number, level: number, free: (x: number, y: number) => boolean): Pt[] | null {
  const from = new Map<number, number>([[y * W + x, -1]]), todo = [y * W + x];
  for (const i of todo) {
    const cx = i % W, cy = (i / W) | 0;
    if (T[cy][cx] === ',') { const out: Pt[] = []; for (let k = i; k >= 0; k = from.get(k)!) out.push([k % W, (k / W) | 0]); return out; }
    for (const [dx, dy] of Object.values(DELTA)) {
      const nx = cx + dx, ny = cy + dy, n = ny * W + nx;
      if (from.has(n) || Math.abs(nx - x) > 18 || Math.abs(ny - y) > 18) continue;
      if ([-1, 0, 1].some(a => [-1, 0, 1].some(b => (ny + b > y || b >= 0) && (!free(nx + a, ny + b) || before.level(nx + a, ny + b) !== level || before.stairs(nx + a, ny + b) || before.wet(nx + a, ny + b) || near(nx + a, ny + b, 0))))) continue;
      from.set(n, i); todo.push(n);
    }
  }
  return null;
}

for (const [n, s] of SITES.entries()) {
  const RW = s.wide ?? 13, DOOR = RW >> 1, shape = massif(n + 1, RW);
  const rock = s.model !== 'station', w = rock ? RW : kinds.station.w, h = rock ? RH : kinds.station.h, door = rock ? DOOR : kinds.station.entry![0];
  let best: { x: number; y: number; path: Pt[]; score: number } | null = null;
  for (let y = s.at[1] - 24; y <= s.at[1] + 24; y++) for (let x = s.at[0] - 26; x <= s.at[0] + 18; x++) {
    const level = before.level(x, y);
    let ok = true;
    for (let j = -1; j < h + 3 && ok; j++) for (let i = -1; i <= w && ok; i++) {
      const X = x + i, Y = y + j;
      // Un massif peut s'adosser a une falaise existante. Les coins vides autour du massif restent comme ils sont.
      if (rock && j < h && ![-1, 0, 1].some(a => [-1, 0, 1].some(b => shape[j + a]?.[i + b]))) continue;
      ok = before.inside(X, Y) && (before.level(X, Y) === level || (rock && j < h - 2 && before.level(X, Y) > level)) && !before.stairs(X, Y) && !before.wet(X, Y) && !kept(X, Y) && !near(X, Y, j < h ? 1 : 0) && !filled.has(Y * W + X) && (j > h - 1 || !',='.includes(T[Y][X]));
    }
    if (!ok || !was[(y + h) * W + x + door]) continue;
    const path = road(x + door, y + h, level, (a, b) => !(a >= x - 1 && a <= x + w && b >= y - 1 && b < y + h) && !kept(a, b));
    if (!path) continue;
    // Pres de l'ancien lieu, pres d'une route, et le moins d'arbres abattus possible sur le chemin.
    const score = Math.hypot(x + door - s.at[0], y + h - s.at[1]) + path.length * 1.2 + path.filter(([a, b]) => !before.open(a, b)).length * 2;
    if (!best || score < best.score) best = { x, y, path, score };
  }
  if (!best) { errors.push(`${s.id} : aucun emplacement`); continue; }
  const { x, y, path } = best, level = before.level(x, y);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const up = rock ? shape[j][i] : 0;
    if (rock && !up) continue;
    clear(x + i, y + j);
    filled.add((y + j) * W + x + i);
    T[y + j][x + i] = '.';
    L[y + j][x + i] = Math.max(before.level(x + i, y + j), level + up).toString(36);
    if (rock) C[y + j][x + i] = '#';
  }
  if (rock) {
    // Boise au sommet, partout ou deux cases sur deux sont au meme niveau ; ailleurs, quelques buissons.
    for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) {
      const four = [[0, 0], [1, 0], [0, 1], [1, 1]];
      if (!shape[j][i] || four.some(([a, b]) => L[y + j + b][x + i + a] !== L[y + j][x + i] || C[y + j + b][x + i + a] !== '#') || (j > h - 4 && i >= DOOR - 1 && i <= DOOR) || hash(x + i, y + j, 43) > 0.7) continue;
      for (const [a, b] of four) C[y + j + b][x + i + a] = '!';
      C[y + j][x + i] = hash(x + i, y + j, 44) < 0.6 ? 'A' : hash(x + i, y + j, 45) < 0.5 ? 'B' : 'R';
    }
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      if (C[y + j][x + i] === '#' && hash(x + i, y + j, 49) < 0.4) C[y + j][x + i] = 'b';
      if (C[y + j][x + i] === '!') C[y + j][x + i] = '#';
    }
    // Quelques cailloux au pied de la paroi, jamais devant l'entree.
    for (const i of [DOOR - 4, DOOR - 3, DOOR + 3]) if (hash(x + i, y, 46) < 0.7 && T[y + h][x + i] !== ',') { clear(x + i, y + h); C[y + h][x + i] = 'b'; }
  }
  for (const [a, b] of path) for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) if (b + j >= y + h) { clear(a + i, b + j); if (T[b + j][a + i] !== '=') T[b + j][a + i] = ','; }
  map.props.push({ model: s.model, x: rock ? x + door : x, y: rock ? y + h - 1 : y, id: s.id });
  console.log(`${s.id} : ${s.model} en ${x + door},${y + h - 1}, chemin de ${path.length} cases`);
}
// Un recoin isole derriere un massif recoit un buisson.
const sealed = () => { Object.assign(map, { terrain: T.map(r => r.join('')), heights: L.map(r => r.join('')), cover: C.map(r => r.join('')) }); const w = new World(map, kinds), now = reachable(w, home.x, home.y); return [...was.keys()].filter(i => was[i] && !now[i] && w.open(i % W, (i / W) | 0)); };
for (const i of sealed()) if ([-1, 0, 1].some(a => [-1, 0, 1].some(b => filled.has(i + a * W + b)))) { C[(i / W) | 0][i % W] = 'b'; console.log(`recoin bouché en ${i % W},${(i / W) | 0}`); }
map.terrain = T.map(r => r.join('')); map.heights = L.map(r => r.join('')); map.cover = C.map(r => r.join(''));

// Dessous : la sortie est dans la paroi nord de la salle, entre deux pans de mur.
const w2 = new World(structuredClone(under), kinds);
for (const s of SITES) {
  const [cx, cy] = [Math.floor(s.at[0] / 2), Math.floor((s.at[1] + 1) / 2)];
  let best: [number, number, number] | null = null;
  for (let y = cy - 6; y <= cy + 4; y++) for (let x = cx - 8; x <= cx + 8; x++) {
    const wall = (X: number) => !w2.open(X, y) && w2.level(X, y) >= w2.level(X, y + 1) + 2 && w2.open(X, y + 1) && !under.npcs.some(n => n.x === X && n.y === y + 1);
    if (!wall(x) || w2.dive(x, y + 1)) continue;
    const d = Math.hypot(x - cx, y - cy + 3) + (wall(x - 1) ? 0 : 4) + (wall(x + 1) ? 0 : 4);
    if (!best || d < best[2]) best = [x, y, d];
  }
  if (!best) { errors.push(`${s.id} : aucune paroi dessous`); continue; }
  under.props.push({ model: 'grotte', x: best[0], y: best[1], id: s.id });
  console.log(`${s.id} : sortie en ${best[0]},${best[1]} (salle en ${cx},${cy})`);
}

errors.push(...validateMap(map, kinds), ...validateMap(under, kinds));
const after = new World(map, kinds), now = reachable(after, home.x, home.y), back = reachable(after, home.x, home.y, undefined, true);
let lost = 0;
for (let i = 0; i < was.length; i++) if (was[i] && !now[i] && after.open(i % W, (i / W) | 0)) lost++;
if (lost) errors.push(`${lost} cases devenues inaccessibles`);
for (const p of map.props) if (kinds[p.model].passage) { const i = (p.y + kinds[p.model].h) * W + p.x + kinds[p.model].entry![0]; if (!now[i] || !back[i]) errors.push(`${p.id} : entrée inaccessible`); }
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
for (const m of [map, under]) fs.writeFileSync(`content/maps/${m.id}.json`, JSON.stringify(m, null, 1) + '\n');
console.log('Écrit, tous les contrôles passent.');
