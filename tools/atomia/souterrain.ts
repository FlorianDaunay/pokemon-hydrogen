/**
 * Genere content/maps/souterrain.json : `node tools/atomia/souterrain.ts`, apres generate.ts.
 * Meme plan que la region, a l'echelle 1/2 : la case (x, y) est sous la case (2x, 2y) de la surface.
 */
import fs from 'node:fs';
import { saveMap } from '../save-map.ts';
import { DIRS, DELTA, reachable, validateMap, World, type GameMap, type Npc, type PropKind } from '../../src/world/map.ts';
import { hash, noise, segDist } from '../noise.ts';
import { NODES, SIZE, SKETCH, type Pt } from './plan.ts';

const W = SIZE.w / 2, H = SIZE.h / 2, N = W * H, K = W / SKETCH.w;
const cell = ([x, y]: Pt): Pt => [Math.round(x * K), Math.round(y * K)];
const kinds = JSON.parse(fs.readFileSync('content/props.json', 'utf8')) as Record<string, PropKind>;
const at = (id: string): Pt => NODES.find(n => n.id === id)!.at;

/** Sorties vers la surface, sous les lieux du meme nom, et salles. Positions en pixels du croquis. */
const HUB: Pt = [750, 297], GATE: Pt = [800, 462];
const HOLES = ['aurore', 'metallique', 'cratere', 'valence', 'hydrogene', 'metropole', 'lac'];
const ROOMS: { name: string; at: Pt; r: [number, number]; biome: string }[] = [
  { name: 'Sub-Atoma', at: HUB, r: [17, 11], biome: 'k' },
  { name: 'Antichambre du QG', at: GATE, r: [9, 6], biome: 'u' },
  { name: 'Égouts de la Métropole', at: [622, 372], r: [9, 6], biome: 'e' },
];
const TUNNELS: { name: string; path: Pt[]; biome: string }[] = [
  { name: 'Galerie d’Aurore', path: [at('aurore'), [470, 243], [600, 262], HUB], biome: 'u' },
  { name: 'Galerie des Métaux', path: [at('metallique'), [655, 230], [610, 262]], biome: 'u' },
  { name: 'Galerie du Cratère', path: [HUB, [765, 360], [795, 420], GATE, [850, 455], at('cratere')], biome: 'u' },
  { name: 'Tunnel d’infiltration', path: [at('hydrogene'), [672, 480], [735, 470], GATE], biome: 'u' },
  { name: 'Accès de Valence', path: [at('valence'), [835, 385], [800, 425]], biome: 'u' },
  { name: 'Égouts de la Métropole', path: [at('metropole'), [622, 372], at('lac')], biome: 'e' },
];

const open = new Uint8Array(N), biome = Array<string>(N).fill('w'), area = Array<string>(N).fill('.'), water = new Uint8Array(N);
const areaNames: Record<string, string> = { '.': 'Réseau souterrain' }, errors: string[] = [];
const mark = (name: string) => { const c = Object.keys(areaNames).find(k => areaNames[k] === name) ?? 'ABCDEFGHIJKLMNOP'[Object.keys(areaNames).length - 1]; areaNames[c] = name; return c; };
const dig = (i: number, b: string, a: string) => { if (!open[i]) { open[i] = 1; biome[i] = b; area[i] = a; } };
const each = (f: (x: number, y: number, i: number) => void) => { for (let y = 3; y < H - 3; y++) for (let x = 3; x < W - 3; x++) f(x, y, y * W + x); };

for (const r of ROOMS) {
  const [cx, cy] = cell(r.at), a = mark(r.name);
  each((x, y, i) => { if (Math.hypot((x - cx) / r.r[0], (y - cy) / r.r[1]) < 0.85 + noise(x, y, 4, 31) * 0.3) dig(i, r.biome, a); });
}
for (const t of TUNNELS) {
  const line = t.path.map(cell), a = mark(t.name);
  each((x, y, i) => {
    const d = segDist(x + (noise(x, y, 9, 32) - 0.5) * 7, y + (noise(x, y, 9, 33) - 0.5) * 7, line);
    if (d < 1.7 + noise(x, y, 7, 34) * 1.8) dig(i, t.biome, a);
  });
}
// Les entrees elles-memes sont posees par entrees.ts.
const props: GameMap['props'] = [], places: GameMap['places'] = [];
for (const id of HOLES) {
  const [x, y] = cell(at(id)), n = NODES.find(q => q.id === id)!;
  const b = ['metropole', 'lac'].includes(id) ? 'e' : 'u';
  for (let j = y - 2; j <= y + 3; j++) for (let i = x - 3; i <= x + 4; i++) dig(j * W + i, b, area[y * W + x]);
  places.push({ name: `Vers ${n.name}`, x, y, kind: 'gate' });
}
for (const r of ROOMS.filter(q => q.biome !== 'e')) places.push({ name: r.name, x: cell(r.at)[0], y: cell(r.at)[1], kind: 'place' });

// Barrage du tunnel d'infiltration : couloir droit de deux cases, au nord de l'entree de Bourg Hydrogene.
const [hx, hy] = cell(at('hydrogene')), infiltration = mark('Tunnel d’infiltration');
for (let y = hy - 10; y < hy - 2; y++) for (let x = hx - 12; x <= hx + 12; x++) { const i = y * W + x; open[i] = x === hx || x === hx + 1 ? 1 : 0; biome[i] = open[i] ? 'u' : 'w'; area[i] = open[i] ? infiltration : '.'; }

// Etang au coeur de Sub-Atoma, et rigole des egouts.
const [sx, sy] = cell(HUB);
each((x, y, i) => {
  if (Math.hypot((x - sx) / 5, (y - sy + 3) / 2.4) < 1) water[i] = 1;
  if (biome[i] === 'e' && [-2, -1, 0, 1, 2].every(d => biome[i + d * W] === 'e' && biome[i + d] === 'e') && hash(x >> 2, y >> 2, 36) < 0.5) water[i] = 1;
});

const level = new Uint8Array(N).fill(2);
each((x, y, i) => {
  if (open[i]) { level[i] = 1; return; }
  // Paroi haute au nord des galeries ; basse au sud, pour ne jamais cacher le joueur.
  const north = [1, 2, 3].some(k => y - k >= 0 && open[i - k * W]), south = [1, 2].some(k => y + k < H && open[i + k * W]);
  if (south && !north) level[i] = 3;
});
const cover = Array<string>(N).fill('.');
for (let i = 0; i < N; i++) if (!open[i]) cover[i] = '#';

const npcs: Npc[] = [
  ...[0, 1].map((k): Npc => ({ id: `garde-infiltration-${k}`, char: 'pl38', x: hx + k, y: hy - 6, dir: 'down', when: { not: { badges: 4 } }, script: [{ say: 'Ce tunnel passe sous la Dorsale. Trop dangereux : reviens avec 4 Badges.' }] })),
  { id: 'sbire', char: 'template', x: cell(GATE)[0], y: cell(GATE)[1], dir: 'down', script: [{ say: 'Accès réservé à la Team Atomic. Tu n’as rien vu, compris ?' }] },
  { id: 'mineur', char: 'pl38', x: sx - 8, y: sy + 3, dir: 'right', script: [{ say: 'Bienvenue à Sub-Atoma ! Ses galeries relient Aurore, les Monts Métalliques, Valence et le Cratère.' }] },
  { id: 'chercheuse', char: 'pl28', x: sx + 7, y: sy + 2, dir: 'left', script: [{ say: 'Ces cristaux vibrent depuis que la Team Atomic creuse à côté. Ça ne me dit rien qui vaille.' }] },
];
const holes = new Set(HOLES.map(id => cell(at(id))).flatMap(([x, y]) => [-2, -1, 0, 1, 2].flatMap(k => [-3, -2, -1, 0, 1, 2, 3, 4].map(d => (y + k) * W + x + d))));
const post = new Set(npcs.flatMap(n => [-1, 0, 1].flatMap(a => [-1, 0, 1].map(b => (n.y + a) * W + n.x + b))));

const rows = (f: (i: number) => string) => Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => f(y * W + x)).join(''));
const build = (): GameMap => ({
  id: 'souterrain', name: 'Réseau souterrain', width: W, height: H, arena: 'souterrain', wild: 0.04,
  terrain: rows(i => water[i] ? '~' : '.'), heights: rows(i => String(level[i])), biomes: rows(i => biome[i]), cover: rows(i => cover[i]), areas: rows(i => area[i]), areaNames, places, props, npcs,
  spawns: [{ id: 'sub-atoma', name: 'Sub-Atoma', description: '', x: sx, y: sy + 4, dir: 'down' }, { id: 'egouts', name: 'Égouts', description: '', x: cell(at('metropole'))[0], y: cell(at('metropole'))[1], dir: 'down' }, { id: 'infiltration', name: 'Infiltration', description: '', x: hx, y: hy, dir: 'down' }],
});
const reachAll = () => { const w = new World(build(), kinds), busy = (x: number, y: number) => npcs.some(n => n.x === x && n.y === y && !n.when); return reachable(w, sx, sy + 4, busy); };
/** Deux cases libres tout autour : un rocher ne resserre jamais une galerie. */
const roomy = (x: number, y: number) => { for (let b = -2; b <= 3; b++) for (let a = -2; a <= 3; a++) if (!open[(y + b) * W + x + a]) return false; return true; };
// Cristaux et eboulis : au large, et retires s'ils coupent une galerie.
let before = reachAll();
for (let y = 4; y < H - 5; y += 2) for (let x = 4; x < W - 5; x += 2) {
  const c = [y * W + x, y * W + x + 1, (y + 1) * W + x, (y + 1) * W + x + 1];
  if (!roomy(x, y) || c.some(i => water[i] || holes.has(i) || post.has(i) || i === (sy + 4) * W + sx) || hash(x, y, 35) > (biome[c[0]] === 'k' ? 0.22 : 0.08) || (y <= hy && y >= hy - 11 && Math.abs(x - hx) < 5)) continue;
  cover[c[0]] = 'R';
  const now = reachAll();
  if (before.some((v, i) => v && !now[i] && !c.includes(i))) cover[c[0]] = '.'; else before = now;
}

const map = build();
errors.push(...validateMap(map, kinds));
if (!errors.length) {
  const w = new World(map, kinds), free = reachAll(), shut = (x: number, y: number) => npcs.some(n => n.x === x && n.y === y);
  const under = (id: string) => { const [x, y] = cell(at(id)); return y * W + x; };
  for (const id of ['aurore', 'metallique', 'cratere', 'valence', 'hydrogene']) if (!free[under(id)]) errors.push(`${id} coupé de Sub-Atoma`);
  const start = reachable(w, hx, hy, shut), sewer = reachable(w, ...cell(at('metropole')), shut);
  for (const id of HOLES) {
    if (start[under(id)] && id !== 'hydrogene') errors.push(`${id} accessible sans badge depuis Bourg Hydrogène`);
    if (!!sewer[under(id)] !== ['metropole', 'lac'].includes(id)) errors.push(`égouts : ${id}`);
  }
  if (!DIRS.every(d => w.inside(sx + DELTA[d][0], sy))) errors.push('Sub-Atoma hors de la map');
}
saveMap(map);
if (errors.length) { console.error(errors.join('\n')); process.exitCode = 1; } else console.log(`content/maps/souterrain.json : ${open.reduce((a, b) => a + b, 0)} cases creusées, tous les contrôles passent`);
