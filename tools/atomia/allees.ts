/**
 * Chemins de largeur impaire : une porte fait une case, son chemin en fait trois (ou une), centre sur elle.
 * 1. Devant chaque porte, l'allee etroite qui y mene est redessinee sur trois cases centrees (une seule s'il n'y a pas la place),
 *    jusqu'a la route ou la place qu'elle rejoint. Les doubles portes gardent une allee paire, centree elle aussi.
 * 2. Partout ailleurs, les sentiers de deux cases gagnent une troisieme case, du cote qui continue celui de la rangee precedente.
 * Ne touche ni aux batiments, ni aux personnages, ni aux arbres. `node tools/atomia/allees.ts [--essai]`
 */
import { Carver } from './carve.ts';
import { reachable, World } from '../../src/world/map.ts';

const c = new Carver('atomia'), { T, L } = c, W = c.map.width, H = c.map.height;
/** Cases d'allee deja dessinees : la seconde passe n'y touche plus. */
const kept = new Set<number>();
/** Abords d'une porte : rien n'y est pave en dehors de l'allee. */
const guard = new Set<number>();
for (const p of c.map.props) { const k = c.kinds[p.model]; if (!k.entry || k.passage) continue; const y0 = p.y + k.h; for (let y = y0; y < y0 + 2; y++) for (let x = p.x + k.entry[0] - 3; x <= p.x + k.entry.at(-1)! + 3; x++) guard.add(y * W + x); }
const soft = (x: number, y: number) => c.inside(x, y) && '.tf'.includes(T[y][x]) && !c.propAt(x, y) && !c.covered(x, y);
const pave = (x: number, y: number, lv: string) => (T[y][x] === ',' || soft(x, y)) && L[y][x] === lv;

let doors = 0, rows = 0;
for (const p of c.map.props) {
  const k = c.kinds[p.model];
  if (!k.entry || k.passage) continue;
  const d0 = p.x + k.entry[0], d1 = p.x + k.entry.at(-1)!, y0 = p.y + k.h, lv = L[y0]?.[d0];
  if (!lv || T[y0][d0] !== ',' && T[y0 + 1]?.[d0] !== ',') continue;
  let touched = false;
  for (let y = y0; y < y0 + 8 && y < H; y++) {
    // Rangee de chemin qui touche les colonnes de la porte.
    let a = -1, b = -1;
    for (let x = d0 - 1; x <= d1 + 1; x++) if (T[y][x] === ',') { a = x; break; }
    if (a < 0) { if (y === y0) continue; break; }
    while (T[y][a - 1] === ',') a--;
    b = a; while (T[y][b + 1] === ',') b++;
    const wide = b - a + 1 > d1 - d0 + 4;
    // L'allee la plus large possible, centree : trois cases (quatre pour une double porte), sinon celles de la porte.
    const want = [1, 0].map(s => [d0 - s, d1 + s] as const).find(([u, v]) => { for (let x = u; x <= v; x++) if (!pave(x, y, lv)) return false; return true; });
    if (!want) break;
    const [u, v] = want;
    if (!wide) for (let x = a; x <= b; x++) if (x < u || x > v) { T[y][x] = '.'; }
    for (let x = u; x <= v; x++) { T[y][x] = ','; kept.add(y * W + x); }
    touched = true; rows++;
    if (wide) break;
  }
  if (touched) doors++;
}

// Escaliers de deux marches de large : une troisieme, du cote ou le chemin continue.
const STEP: Record<string, [number, number]> = { '^': [0, -1], v: [0, 1], '<': [-1, 0], '>': [1, 0] };
const walkable = (x: number, y: number) => c.inside(x, y) && '.,tf'.includes(T[y][x]) && !c.propAt(x, y) && !c.covered(x, y) && !c.npcAt(x, y);
const lvl = (x: number, y: number) => parseInt(L[y][x], 36);
let steps = 0;
const grid = () => { const flat = (g: string[][]) => g.map(r => r.join('')), m = { ...c.map, terrain: flat(T), heights: flat(L) }; return { m, w: new World(m, c.kinds) }; };
const before = (() => { const { m, w } = grid(); return m.spawns.map(sp => reachable(w, sp.x, sp.y)); })();
/** Marches ajoutees, avec ce qu'elles remplacent : on les retire si elles creent un saut sans retour. */
const undo: { x: number; y: number; t: string; l: string; around: [number, number, string][] }[] = [];
for (let y = 1; y < H - 2; y++) for (let x = 1; x < W - 2; x++) {
  const d = T[y][x], s = STEP[d];
  if (!s) continue;
  const [dx, dy] = s, px = dy ? 1 : 0, py = dx ? 1 : 0, low = lvl(x, y);
  if (T[y - py][x - px] === d || T[y + py][x + px] !== d || T[y + 2 * py]?.[x + 2 * px] === d || lvl(x + px, y + py) !== low) continue;
  const options = ([[x - px, y - py], [x + 2 * px, y + 2 * py]] as [number, number][]).filter(([a, b]) => {
    if (guard.has(b * W + a) || !walkable(a, b) || (lvl(a, b) !== low && lvl(a, b) !== low + 1)) return false;
    return walkable(a + dx, b + dy) && lvl(a + dx, b + dy) === low + 1 && walkable(a - dx, b - dy) && lvl(a - dx, b - dy) === low;
  });
  const pick = options.find(([a, b]) => T[b + dy][a + dx] === ',' || T[b - dy][a - dx] === ',') ?? options[0];
  if (!pick) continue;
  const [a, b] = pick, around: [number, number, string][] = [];
  undo.push({ x: a, y: b, t: T[b][a], l: L[b][a], around });
  T[b][a] = d; L[b][a] = low.toString(36); steps++;
  for (const [u, v] of [[a + dx, b + dy], [a - dx, b - dy]]) if ('.tf'.includes(T[v][u])) { around.push([u, v, T[v][u]]); T[v][u] = ','; }
}
for (let round = 0; round < 8 && undo.length; round++) {
  const { m, w } = grid(), traps: number[] = [];
  m.spawns.forEach((sp, j) => {
    const go = reachable(w, sp.x, sp.y), back = reachable(w, sp.x, sp.y, undefined, true);
    go.forEach((v, i) => { if (v && !back[i]) traps.push(i); });
    before[j].forEach((v, i) => { if (v && !go[i] && w.open(i % W, Math.floor(i / W))) traps.push(i); });
  });
  if (!traps.length) break;
  for (let i = undo.length - 1; i >= 0; i--) {
    const u = undo[i];
    if (!traps.some(k => Math.abs(k % W - u.x) < 8 && Math.abs(Math.floor(k / W) - u.y) < 8)) continue;
    T[u.y][u.x] = u.t; L[u.y][u.x] = u.l; for (const [a, b, t] of u.around) T[b][a] = t;
    undo.splice(i, 1); steps--;
  }
}

// Sentiers de deux cases.
let added = 0;
const widen = (cells: [number, number][], before: [number, number], after: [number, number], prev: (x: number, y: number) => boolean) => {
  if (cells.some(([x, y]) => kept.has(y * W + x))) return;
  const lv = L[cells[0][1]][cells[0][0]];
  if (L[cells[1][1]][cells[1][0]] !== lv) return;
  const options = [before, after].filter(([x, y]) => !guard.has(y * W + x) && soft(x, y) && L[y][x] === lv && !c.npcAt(x, y));
  const pick = options.find(([x, y]) => prev(x, y)) ?? options[0];
  if (!pick) return;
  T[pick[1]][pick[0]] = ','; added++;
};
for (let y = 0; y < H; y++) for (let x = 0; x < W - 1; x++) {
  if (T[y][x] !== ',' || T[y][x + 1] !== ',' || T[y][x - 1] === ',' || T[y][x + 2] === ',') continue;
  widen([[x, y], [x + 1, y]], [x - 1, y], [x + 2, y], (a, b) => T[b - 1]?.[a] === ',');
}
for (let x = 0; x < W; x++) for (let y = 0; y < H - 1; y++) {
  if (T[y][x] !== ',' || T[y + 1][x] !== ',' || T[y - 1]?.[x] === ',' || T[y + 2]?.[x] === ',') continue;
  widen([[x, y], [x, y + 1]], [x, y - 1], [x, y + 2], (a, b) => T[b]?.[a - 1] === ',');
}
console.log(`${doors} allées recentrées (${rows} rangées), ${steps} escaliers élargis, ${added} cases ajoutées aux sentiers de deux cases.`);
c.save('Chemins impairs.');
