/**
 * Genere content/maps/fonds.json, les fonds marins : `node tools/atomia/fonds.ts`, apres water.ts.
 * Meme echelle que le souterrain : la case (x, y) est sous la case (2x, 2y) de la surface. Ajoute aussi les deux remontees a souterrain.json.
 */
import fs from 'node:fs';
import { saveMap } from '../save-map.ts';
import { reachable, validateMap, World, type Dive, type GameMap, type Npc, type PropKind } from '../../src/world/map.ts';
import { hash, noise, segDist } from '../noise.ts';
import { DIVES, type Pt } from './waters.ts';

const W = 320, H = 176, N = W * H, UNDER = 'content/maps/souterrain.json';
const kinds = JSON.parse(fs.readFileSync('content/props.json', 'utf8')) as Record<string, PropKind>, under = JSON.parse(fs.readFileSync(UNDER, 'utf8')) as GameMap;

/** Eaux profondes du souterrain : au milieu de l'etang de Sub-Atoma et du grand bassin des egouts. */
const POOLS: Dive[] = [['sub-atoma', 'Sub-Atoma'], ['egouts', 'Égouts de la Métropole']].map(([id, name]) => {
  const w = new World(under, kinds), fits: Pt[] = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (w.area(x, y) === name && [0, 1, 2].every(dx => [0, 1].every(dy => w.wet(x + dx, y + dy)))) fits.push([x, y]);
  if (!fits.length) throw new Error(`${name} : pas de bassin assez grand`);
  const mx = fits.reduce((n, p) => n + p[0], 0) / fits.length, my = fits.reduce((n, p) => n + p[1], 0) / fits.length;
  const [x, y] = fits.sort((a, b) => Math.hypot(a[0] - mx, a[1] - my) - Math.hypot(b[0] - mx, b[1] - my))[0];
  return { id, x, y, w: 3, h: 2 };
});
const spots: Dive[] = [...DIVES.map(d => ({ id: d.id, x: d.x / 2 | 0, y: d.y / 2 | 0, w: d.w / 2 | 0, h: d.h / 2 | 0 })), ...POOLS];
const at = (id: string): Pt => { const d = spots.find(s => s.id === id)!; return [d.x + 1, d.y + 1]; };

const ROOMS: { name: string; at: Pt; r: Pt }[] = [
  { name: 'Fosse des Marais', at: at('marais'), r: [13, 16] }, { name: 'Récif des Îles', at: at('iles'), r: [20, 13] }, { name: 'Fonds d’Alluvial', at: at('baie'), r: [20, 8] },
  { name: 'Fond du Lac Central', at: at('lac'), r: [13, 8] }, { name: 'Abysses du Nord', at: at('nord'), r: [24, 13] }, { name: 'Dorsale engloutie', at: [190, 18], r: [17, 9] }, { name: 'Fumeurs de l’Est', at: at('est'), r: [17, 12] },
  { name: 'Grotte du Cratère', at: at('cratere'), r: [11, 8] }, { name: 'Siphon de Sub-Atoma', at: at('sub-atoma'), r: [9, 6] }, { name: 'Siphon des Égouts', at: at('egouts'), r: [8, 5] },
];
const TUNNELS: { name: string; path: Pt[]; r: number }[] = [
  { name: 'Fosse des Marais', path: [at('marais'), [30, 126], at('iles')], r: 4 }, { name: 'Récif des Îles', path: [at('iles'), [92, 160], at('baie')], r: 4.5 },
  { name: 'Rivière engloutie', path: [at('baie'), [138, 140], [146, 118], at('egouts')], r: 2.4 }, { name: 'Rivière engloutie', path: [at('egouts'), [138, 84], at('lac')], r: 2.4 },
  { name: 'Grand Siphon', path: [at('egouts'), [162, 84], at('sub-atoma')], r: 2.2 }, { name: 'Courant de l’Ouest', path: [at('marais'), [24, 66], [40, 38], at('nord')], r: 3.5 },
  { name: 'Dorsale engloutie', path: [at('nord'), [140, 20], [190, 18], [240, 26], at('est')], r: 4 }, { name: 'Grand Siphon', path: [at('sub-atoma'), [190, 86], at('cratere')], r: 2.4 },
  { name: 'Faille de l’Atome', path: [at('sub-atoma'), [206, 46], [190, 18]], r: 2.4 },
];
/** Barrages a 4 badges : memes deux moities que la surface et le souterrain. */
const currents = [{ x: 8, y: 62, w: 34, h: 6, badges: 4 }, { x: 160, y: 74, w: 5, h: 22, badges: 4 }];

const open = new Uint8Array(N), area = Array<string>(N).fill('.'), areaNames: Record<string, string> = { '.': 'Fonds marins' };
const mark = (name: string) => { const c = Object.keys(areaNames).find(k => areaNames[k] === name) ?? 'ABCDEFGHIJKLMNOPQRST'[Object.keys(areaNames).length - 1]; areaNames[c] = name; return c; };
const each = (f: (x: number, y: number, i: number) => void) => { for (let y = 3; y < H - 3; y++) for (let x = 3; x < W - 3; x++) f(x, y, y * W + x); };
const dig = (i: number, a: string) => { if (!open[i]) { open[i] = 1; area[i] = a; } };
for (const r of ROOMS) { const a = mark(r.name); each((x, y, i) => { if (Math.hypot((x - r.at[0]) / r.r[0], (y - r.at[1]) / r.r[1]) < 0.8 + noise(x, y, 5, 61) * 0.4) dig(i, a); }); }
for (const t of TUNNELS) { const a = mark(t.name); each((x, y, i) => { if (segDist(x + (noise(x, y, 9, 62) - 0.5) * 7, y + (noise(x, y, 9, 63) - 0.5) * 7, t.path) < t.r + noise(x, y, 7, 64) * 1.8) dig(i, a); }); }

const level = new Uint8Array(N).fill(2), cover = Array<string>(N).fill('.'), terrain = Array<string>(N).fill('.');
each((x, y, i) => {
  if (open[i]) { level[i] = 1; return; }
  const north = [1, 2, 3].some(k => y - k >= 0 && open[i - k * W]), south = [1, 2].some(k => y + k < H && open[i + k * W]);
  if (south && !north) level[i] = 3;
});
for (let i = 0; i < N; i++) if (!open[i]) cover[i] = '#';

const npcs: Npc[] = [
  { id: 'plongeuse-recif', char: 'plongeuse', x: at('iles')[0] + 8, y: at('iles')[1] + 3, dir: 'left', script: [{ say: 'Les tunnels du fond relient la baie, le Lac Central et même les égouts de la Métropole !' }, { say: 'Cherche les taches de lumière au sol : c’est là qu’on peut remonter.' }] },
  { id: 'plongeur-siphon', char: 'plongeur', x: at('egouts')[0] + 5, y: at('egouts')[1] + 2, dir: 'left', script: [{ if: { badges: 4 }, then: [{ say: 'Le Grand Siphon débouche sous Sub-Atoma. Le courant ne te fera plus rien, avec tous ces Badges.' }], else: [{ say: 'Plus à l’est, le Grand Siphon mène à Sub-Atoma, mais son courant est terrible. Reviens avec 4 Badges.' }] }] },
];
const near = (x: number, y: number) => spots.some(d => x >= d.x - 2 && y >= d.y - 2 && x <= d.x + d.w + 1 && y <= d.y + d.h + 1) || npcs.some(n => Math.abs(n.x - x) < 3 && Math.abs(n.y - y) < 3);
each((x, y, i) => { if (open[i] && !near(x, y) && noise(x, y, 6, 65) > 0.56) terrain[i] = 't'; });
const rows = (f: (i: number) => string) => Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => f(y * W + x)).join(''));
const spawn = at('baie');
const build = (): GameMap => ({
  id: 'fonds', name: 'Fonds marins', width: W, height: H, arena: 'fonds', sea: true, terrain: rows(i => terrain[i]), heights: rows(i => String(level[i])), biomes: rows(i => open[i] ? 'p' : 'q'), cover: rows(i => cover[i]), areas: rows(i => area[i]), areaNames,
  places: ROOMS.map(r => ({ name: r.name, x: Math.round(r.at[0]), y: Math.round(r.at[1]), kind: 'place' })), props: [], npcs, currents, dives: spots, spawns: [{ id: 'baie', name: 'Fonds d’Alluvial', description: '', x: spawn[0], y: spawn[1], dir: 'down' }],
});
const reach = (badges: number) => reachable(new World(build(), kinds), ...spawn, undefined, false, { badges }), count = (a: Uint8Array) => a.reduce((n, v) => n + v, 0);
/** Deux cases libres tout autour : un corail cache ce qui est derriere lui, il ne doit jamais resserrer un passage. */
const roomy = (x: number, y: number) => { for (let b = -2; b <= 3; b++) for (let a = -2; a <= 3; a++) if (!open[(y + b) * W + x + a] || cover[(y + b) * W + x + a] !== '.') return false; return true; };
// Coraux et rochers : seulement au large, et retires s'ils coupent un passage.
let before = reach(99);
for (let y = 4; y < H - 5; y += 2) for (let x = 4; x < W - 5; x += 2) {
  const c = [y * W + x, y * W + x + 1, (y + 1) * W + x, (y + 1) * W + x + 1], h = hash(x, y, 66);
  if (!roomy(x, y) || near(x, y) || near(x + 1, y + 1) || h > 0.3) continue;
  cover[c[0]] = h < 0.15 ? 'R' : h < 0.2 ? 'b' : 'A';
  if (cover[c[0]] !== 'b') for (const i of c) terrain[i] = '.';
  const now = reach(99);
  if (before.some((v, i) => v && !now[i] && !c.includes(i))) cover[c[0]] = '.'; else before = now;
}
const map = build(), errors = validateMap(map, kinds), all = reach(99), few = reach(0);
const PART1 = ['marais', 'iles', 'baie', 'lac', 'egouts'];
for (const d of spots) for (let y = d.y; y < d.y + d.h; y++) for (let x = d.x; x < d.x + d.w; x++) {
  if (!all[y * W + x]) errors.push(`${d.id} inaccessible en ${x},${y}`);
  if (!!few[y * W + x] !== PART1.includes(d.id)) errors.push(`${d.id} : barrage à 4 badges mal placé`);
}
console.log(`${count(all)} cases, dont ${count(few)} sans badge ; remontées : ${spots.map(s => `${s.id} ${s.x},${s.y}`).join(', ')}`);
if (errors.length) { console.error([...new Set(errors)].join('\n')); process.exitCode = 1; }
saveMap(map);
under.dives = POOLS;
fs.writeFileSync(UNDER, JSON.stringify(under, null, 1) + '\n');
