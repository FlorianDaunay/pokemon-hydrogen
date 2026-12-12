/** Genere content/maps/atomia.json a partir de plan.ts : `node tools/atomia/generate.ts`. Resultat identique a chaque lancement. */
import fs from 'node:fs';
import { saveMap } from '../save-map.ts';
import { DELTA, DIRS, reachable, validateMap, World, type GameMap, type Npc, type PropKind } from '../../src/world/map.ts';
import { hash, noise, segDist } from '../noise.ts';
import { PEOPLE } from './people.ts';
import { BIOME_SEEDS, COAST, ISLANDS, NODES, PEAKS, POOLS, RIDGE, RIVERS, ROADS, SIZE, SKETCH, type Pt } from './plan.ts';

const { w: W, h: H } = SIZE, N = W * H;
const kinds = JSON.parse(fs.readFileSync('content/props.json', 'utf8')) as Record<string, PropKind>;
const cellOf = ([x, y]: Pt): Pt => [Math.round(x * W / SKETCH.w), Math.round(y * H / SKETCH.h)];
const S = W / SKETCH.w;
const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H;
const errors: string[] = [];

// --- Hasard reproductible ---
let rolls = 0;
const roll = () => hash(rolls++, 17, 99);

const inPolygon = (x: number, y: number, p: Pt[]) => {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++)
    if (p[i][1] > y !== p[j][1] > y && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c;
  return c;
};

// --- 1. Terres, biomes, relief de base ---
const land = new Uint8Array(N), biome = Array<string>(N).fill('g'), field = new Float32Array(N), ridge = new Float32Array(N);
const water = new Int8Array(N).fill(-1), lava = new Uint8Array(N);
const coast = COAST.map(cellOf), ridgeLine = RIDGE.map(cellOf), seeds = BIOME_SEEDS.map(s => ({ ...s, c: cellOf(s.at) }));
const warp = (x: number, y: number, seed: number, scale: number, size: number) => [x + (noise(x, y, scale, seed) - 0.5) * size, y + (noise(x, y, scale, seed + 1) - 0.5) * size] as Pt;
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) ridge[y * W + x] = segDist(...warp(x, y, 3, 18, 8), ridgeLine);
/** Cote de la Dorsale : 1 si la case communique avec la partie 1 sans traverser la chaine. */
const start1 = new Set(NODES.filter(n => n.part === 1).map(n => { const [x, y] = cellOf(n.at); return y * W + x; }));
const reach1 = flood(i => start1.has(i) ? 0 : -1, i => ridge[i] >= 2 && inPolygon(i % W, (i / W) | 0, coast));
const sideOf = (x: number, y: number) => reach1[y * W + x] < 1e6 ? 1 : 2;
const seedSide = new Map(seeds.map(s => [s, sideOf(...s.c)]));
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x;
  const nx = x + (noise(x, y, 14, 1) - 0.5) * 12, ny = y + (noise(x, y, 14, 2) - 0.5) * 12;
  const isle = ISLANDS.find(s => { const [cx, cy] = cellOf(s.at); return Math.hypot((nx - cx) / (s.r[0] * S), (ny - cy) / (s.r[1] * S)) < 1; });
  if (x < 3 || y < 3 || x >= W - 3 || y >= H - 3 || (!isle && !inPolygon(nx, ny, coast))) continue;
  land[i] = 1;
  if (isle) { biome[i] = isle.biome; field[i] = 1; continue; }
  const bx = x + (noise(x, y, 11, 5) - 0.5) * 16, by = y + (noise(x, y, 11, 6) - 0.5) * 16;
  let best = Infinity, sum = 0, total = 0;
  const side = sideOf(x, y);
  for (const s of seeds) {
    if (seedSide.get(s) !== side) continue;
    const d = Math.hypot(bx - s.c[0], by - s.c[1]) / (s.w ?? 1), k = 1 / (d * d * d + 20);
    if (d < best) { best = d; biome[i] = s.biome; }
    sum += s.level * k; total += k;
  }
  field[i] = sum / total + (noise(x, y, 22, 7) - 0.5) * 1.2;
  for (const p of PEAKS) {
    const [cx, cy] = cellOf(p.at), d = Math.hypot(x - cx, y - cy) / (p.r * S);
    if (d >= 1) continue;
    const up = Math.round(p.up * (1 - d) + (noise(x, y, 5, 8) - 0.5));
    if (p.crater && d < 0.22) { lava[i] = 1; field[i] += Math.round(p.up * 0.6); } else field[i] += Math.max(0, up);
  }
}
/** Distance a la mer, pour les plages et pour eviter les falaises au ras de l'eau. */
const sea = flood(i => land[i] ? -1 : 0, () => true);

function flood(start: (i: number) => number, pass: (i: number) => boolean): Int32Array {
  const d = new Int32Array(N).fill(1e6);
  let todo: number[] = [];
  for (let i = 0; i < N; i++) if (start(i) === 0) { d[i] = 0; todo.push(i); }
  for (let step = 1; todo.length; step++) {
    const next: number[] = [];
    for (const i of todo) for (const [dx, dy] of Object.values(DELTA)) {
      const x = i % W + dx, y = ((i / W) | 0) + dy, j = y * W + x;
      if (inside(x, y) && d[j] === 1e6 && pass(j)) { d[j] = step; next.push(j); }
    }
    todo = next;
  }
  return d;
}

// --- 2. Eaux interieures ---
for (const p of POOLS) {
  const [cx, cy] = cellOf(p.at), rx = p.r[0] * S, ry = p.r[1] * S;
  for (let y = Math.floor(cy - ry - 3); y <= cy + ry + 3; y++) for (let x = Math.floor(cx - rx - 3); x <= cx + rx + 3; x++) {
    const wob = 1 + (noise(x, y, 6, 9) - 0.5) * 0.4, d = Math.hypot((x - cx) / rx, (y - cy) / ry), i = y * W + x;
    if (d > wob || !land[i]) continue;
    if (p.hole && Math.hypot((x - cx) / (p.hole[0] * S), (y - cy) / (p.hole[1] * S)) < 1) continue;
    water[i] = p.level; lava[i] = p.lava ? 1 : 0;
  }
}
for (const r of RIVERS) {
  const line = r.path.map(cellOf);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (land[i] && water[i] < 0 && segDist(x + (noise(x, y, 9, 10) - 0.5) * 6, y + (noise(x, y, 9, 11) - 0.5) * 6, line) < r.width / 2) water[i] = r.level;
  }
}

// --- 3. Villes et chemins ---
/** Niveau impose a une case par un chemin ou une ville, sinon -1. */
const fixed = new Int8Array(N).fill(-1), road = new Uint8Array(N), stair = Array<string>(N).fill(''), area = Array<string>(N).fill('.');
const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const areaNames: Record<string, string> = { '.': 'Région d’Atomia' };
let areaCount = 0;
const newArea = (name: string) => { const c = CHARS[areaCount++]; areaNames[c] = name; return c; };
const nodes = new Map(NODES.map(n => [n.id, { ...n, c: cellOf(n.at), area: newArea(n.name) }]));

for (const n of nodes.values()) {
  const [cx, cy] = n.c, [hw, hh] = n.half;
  for (let y = cy - hh - 3; y <= cy + hh + 3; y++) for (let x = cx - hw - 3; x <= cx + hw + 3; x++) {
    // Contour arrondi et irregulier plutot qu'un rectangle.
    const d = Math.hypot(Math.max(0, Math.abs(x - cx) - hw + 5), Math.max(0, Math.abs(y - cy) - hh + 5)), i = y * W + x;
    if (!inside(x, y) || d > 5 + (noise(x, y, 5, 12) - 0.5) * 5 || !land[i]) continue;
    fixed[i] = n.level; area[i] = n.area; water[i] = -1; lava[i] = 0;
  }
}

const brush = (x: number, y: number) => [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]] as Pt[];
const roadSources: { i: number; level: number; open: number; area: string }[] = [];

for (const r of ROADS) {
  const a = nodes.get(r.from)!, b = nodes.get(r.to)!, mark = newArea(r.name);
  const stops = [a.c, ...r.via.map(cellOf), b.c], steps: Pt[] = [[...a.c]];
  // Trace en escalier : des segments droits, orientes vers la prochaine etape.
  for (const [tx, ty] of stops.slice(1)) {
    for (let [x, y] = steps.at(-1)!; x !== tx || y !== ty; [x, y] = steps.at(-1)!) {
      const dx = tx - x, dy = ty - y, horizontal = roll() < Math.abs(dx) / (Math.abs(dx) + Math.abs(dy));
      const left = horizontal ? dx : dy;
      let run = Math.min(Math.abs(left), 7 + Math.floor(roll() * 9));
      if (Math.abs(left) - run < 5) run = Math.abs(left);
      for (let k = 0; k < run; k++) { const [px, py] = steps.at(-1)!; steps.push(horizontal ? [px + Math.sign(dx), py] : [px, py + Math.sign(dy)]); }
    }
  }
  // Marches : uniquement en ligne droite, hors des villes, de l'eau et des postes de garde, reparties le long du chemin.
  const need = Math.abs(b.level - a.level), gate = r.gate && cellOf(r.gate.at);
  const dirAt = (k: number): Pt => [steps[k][0] - steps[k - 1][0], steps[k][1] - steps[k - 1][1]];
  const good: number[] = [];
  for (let k = 4; k < steps.length - 4; k++) {
    const d = dirAt(k).join();
    if ([-3, -2, -1, 1, 2, 3].some(o => dirAt(k + o).join() !== d)) continue;
    if (gate && Math.hypot(steps[k][0] - gate[0], steps[k][1] - gate[1]) < 9) continue;
    if ([-2, -1, 0, 1, 2].some(o => brush(...steps[k + o]).some(([x, y]) => { const i = y * W + x; return !land[i] || water[i] >= 0 || fixed[i] >= 0; }))) continue;
    good.push(k);
  }
  const ramps: number[] = [];
  for (let n = 0; n < need; n++) {
    const ideal = steps.length * (n + 1) / (need + 1);
    const free = good.filter(k => ramps.every(q => Math.abs(q - k) >= 5) && (!n || k > ramps[n - 1])).sort((p, q) => Math.abs(p - ideal) - Math.abs(q - ideal));
    if (!free.length) { errors.push(`${r.name} : pas la place pour ${need} escaliers`); break; }
    ramps.push(free[0]);
  }
  ramps.sort((p, q) => p - q);
  const up = Math.sign(b.level - a.level);
  let level = a.level;
  steps.forEach(([x, y], k) => {
    const isRamp = ramps.includes(k), [dx, dy] = k ? dirAt(k) : [0, 0];
    const front = brush(x, y).filter(([px, py]) => (dx > 0 ? px === x + 1 : dx < 0 ? px === x : dy > 0 ? py === y + 1 : py === y));
    if (isRamp) {
      const low = Math.min(level, level + up), climb: Pt = up > 0 ? [dx, dy] : [-dx, -dy];
      for (const [px, py] of front) {
        const i = py * W + px;
        fixed[i] = low; road[i] = 1; stair[i] = climb[0] > 0 ? '>' : climb[0] < 0 ? '<' : climb[1] > 0 ? 'v' : '^'; area[i] = mark;
      }
      level += up;
      return;
    }
    for (const [px, py] of k ? front : brush(x, y)) {
      const i = py * W + px;
      if (road[i] && fixed[i] !== level && !stair[i]) errors.push(`${r.name} croise un autre chemin à un autre niveau en ${px},${py}`);
      if (stair[i]) { errors.push(`${r.name} traverse un escalier en ${px},${py}`); continue; }
      road[i] = 1;
      if (fixed[i] < 0 || area[i] === mark) { fixed[i] = level; area[i] = mark; roadSources.push({ i, level, open: r.open ?? 7, area: mark }); }
    }
  });
}

// --- 4. Espace ouvert autour des chemins ---
// Progression simultanee depuis tous les chemins : chaque case prend le niveau du plus proche.
const gates = ROADS.filter(r => r.gate).map(r => ({ ...r.gate!, c: cellOf(r.gate!.at), road: r }));
let front = roadSources.map(s => ({ ...s, left: s.open }));
while (front.length) {
  const next: typeof front = [];
  for (const s of front) for (const [dx, dy] of Object.values(DELTA)) {
    const x = s.i % W + dx, y = ((s.i / W) | 0) + dy, i = y * W + x;
    if (!inside(x, y) || fixed[i] >= 0 || !land[i] || water[i] >= 0 || lava[i]) continue;
    const left = s.left - (ridge[i] < 9 ? 4 : 0.55 + noise(x, y, 7, 13) * 0.9);
    if (left <= 0) continue;
    fixed[i] = s.level; area[i] = s.area;
    next.push({ ...s, i, left });
  }
  front = next;
}

// --- 5. Niveaux definitifs ---
const level = new Int8Array(N).fill(1);
for (let i = 0; i < N; i++) {
  if (!land[i]) continue;
  if (water[i] >= 0) { level[i] = water[i]; continue; }
  if (fixed[i] >= 0) { level[i] = fixed[i]; continue; }
  let h = Math.round(field[i]);
  if (ridge[i] < 16) {
    const x = i % W, y = (i / W) | 0;
    h += Math.round(7 * (1 - ridge[i] / 16) ** 0.7 + noise(x, y, 6, 14) * 1.5);
  }
  level[i] = Math.max(1, Math.min(28, lava[i] ? h : sea[i] < 4 ? Math.min(h, 1 + (ridge[i] < 16 ? 6 : 0)) : h));
}
// Le bord du cratere du volcan est plus haut que sa lave ; les rives d'un lac ne sont jamais plus basses que l'eau.
for (let pass = 0; pass < 6; pass++) for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
  const i = y * W + x;
  if (water[i] >= 0 || lava[i] || !land[i] || fixed[i] >= 0) continue;
  for (const [dx, dy] of Object.values(DELTA)) {
    const j = i + dy * W + dx;
    if ((water[j] >= 0 || lava[j]) && land[j]) level[i] = Math.max(level[i], level[j]);
  }
}

// La camera regarde vers le nord, de haut : un relief trop raide au sud d'un chemin cacherait le joueur.
/** Niveau maximal d'une case pour laisser voir les chemins situes au nord. */
const cap = new Float32Array(N).fill(99);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x;
  if (fixed[i] < 0) continue;
  for (let k = 1; k <= 18 && y + k < H; k++) cap[i + k * W] = Math.min(cap[i + k * W], fixed[i] + k * 1.2);
}
for (let i = 0; i < N; i++) if (fixed[i] < 0 && land[i] && water[i] < 0 && !lava[i]) level[i] = Math.max(1, Math.min(level[i], Math.floor(cap[i])));
// A l'inverse, le relief ne plonge pas juste derriere un chemin : on verrait des arbres coupes par le bord du plateau.
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x;
  if (fixed[i] < 0) continue;
  for (let k = 1; k <= 5 && y - k >= 0; k++) {
    const j = i - k * W;
    if (fixed[j] >= 0 || !land[j] || water[j] >= 0 || lava[j]) break;
    level[j] = Math.max(level[j], Math.min(fixed[i], Math.floor(cap[j])));
  }
}
// Roche propre a la Dorsale, pour que la separation se voie de loin.
for (let i = 0; i < N; i++) if (land[i] && water[i] < 0 && (ridge[i] < 7 || (ridge[i] < 10 && fixed[i] < 0))) biome[i] = 'd';

// Lissage : une case isolee prend le niveau de ses voisines (pas de pics ni de trous d'une seule case).
for (let pass = 0; pass < 5; pass++) for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
  const i = y * W + x;
  if (fixed[i] >= 0 || !land[i] || water[i] >= 0 || lava[i]) continue;
  const around = [i - 1, i + 1, i - W, i + W].filter(j => land[j] && water[j] < 0 && !lava[j]).map(j => level[j]);
  const common = around.find(l => around.filter(q => q === l).length >= 3);
  if (common !== undefined) level[i] = common;
}

// --- 6. Terrain ---
const terrain = Array<string>(N).fill('.');
for (let i = 0; i < N; i++) {
  const x = i % W, y = (i / W) | 0;
  if (road[i]) terrain[i] = stair[i] || (!land[i] || water[i] >= 0 ? '=' : ',');
  else if (lava[i]) terrain[i] = 'l';
  else if (!land[i] || water[i] >= 0) terrain[i] = '~';
  else if (sea[i] <= 3 && level[i] === 1 && 'gamk'.includes(biome[i])) terrain[i] = 'b';
  else if (fixed[i] >= 0 && NODES.every(n => area[i] !== nodes.get(n.id)!.area)) {
    if (noise(x, y, 6, 15) > 0.66) terrain[i] = 't';
    else if ('gal'.includes(biome[i]) && noise(x, y, 5, 16) > 0.76) terrain[i] = 'f';
  }
}

// --- 7. Batiments : au plus pres du centre, sans toucher aux chemins, porte au sud degagee ---
const props: GameMap['props'] = [], busy = new Uint8Array(N);
const places: GameMap['places'] = [];
for (const n of nodes.values()) {
  const [cx, cy] = n.c;
  places.push({ name: n.name, x: cx, y: cy, kind: n.gym ? 'gym' : n.kind === 'place' ? 'place' : 'town' });
  for (const model of n.buildings) {
    const k = kinds[model];
    // Un batiment cache ce qui se trouve juste au nord : pas de chemin a cet endroit.
    const hidden = model.startsWith('tower') ? 7 : 4;
    let best: { x: number; y: number; d: number } | null = null;
    for (let y = cy - n.half[1]; y <= cy + n.half[1] - k.h; y++) for (let x = cx - n.half[0]; x <= cx + n.half[0] - k.w; x++) {
      const d = Math.abs(x + k.w / 2 - cx) + Math.abs(y + k.h - cy) * 1.5;
      if (best && d >= best.d) continue;
      let ok = true;
      for (let j = y - 2; ok && j < y + k.h + 2; j++) for (let i = x - 1; ok && i < x + k.w + 1; i++) {
        const c = j * W + i;
        if (!inside(i, j) || fixed[c] !== n.level || area[c] !== n.area || busy[c] || road[c]) ok = false;
      }
      for (let j = y - hidden; ok && j < y; j++) for (let i = x - 1; ok && i < x + k.w + 1; i++) if (inside(i, j) && road[j * W + i]) ok = false;
      if (ok) best = { x, y, d };
    }
    if (!best) { errors.push(`${n.name} : pas de place pour ${model}`); continue; }
    props.push({ model, x: best.x, y: best.y, ...k.interior || k.passage ? { id: n.id } : {} });
    for (let j = best.y - 1; j < best.y + k.h + 1; j++) for (let i = best.x; i < best.x + k.w; i++) busy[j * W + i] = 1;
  }
}

// --- 8. Forets et rochers partout ou l'on ne va pas ---
const cover = Array<string>(N).fill('.');
const DENSITY: Record<string, number> = { d: 0.45, g: 1, a: 1, l: 0.6, m: 0.85, r: 0.45, k: 0.6, c: 0.4, v: 0.4, n: 0.65 };
for (let y = 0; y < H - 1; y += 2) for (let x = 0; x < W - 1; x += 2) {
  const cells = brush(x, y).map(([a, b]) => b * W + a), [i] = cells;
  if (cells.some(c => !land[c] || fixed[c] >= 0 || terrain[c] === '~' || terrain[c] === 'l' || level[c] !== level[i])) continue;
  // Un arbre depasse de 2,6 niveaux : pas d'arbre qui masquerait un chemin en contrebas.
  if (level[i] > 1 && level[i] + 2.6 > cap[i] * 1.08 + 1.4) continue;
  // Pas d'arbre au pied nord d'un relief plus haut : son bord le couperait.
  if ([2, 3, 4].some(o => y + o < H && (level[i + o * W] > level[i] || level[i + o * W + 1] > level[i]))) continue;
  // Lisiere toujours dense : c'est elle qui borde les routes.
  const rim = [-2, -1, 2, 3].some(o => fixed[i + o] >= 0 || (fixed[i + o * W] ?? -1) >= 0);
  if (!rim && hash(x, y, 20) > DENSITY[biome[i]] * (0.75 + noise(x, y, 16, 21) * 0.5)) continue;
  const rocky = 'drcvk'.includes(biome[i]) ? 0.75 : biome[i] === 'l' ? 0.45 : ridge[i] < 14 ? 0.35 : 0.03;
  cover[i] = hash(x, y, 22) < rocky ? 'R' : noise(x, y, 9, 23) > 0.5 ? 'A' : 'B';
}

// --- 9. Postes de garde : deux gardes cote a cote barrent le chemin ---
const npcs: Npc[] = [];
for (const g of gates) {
  // Section du chemin la plus proche du poste ou il est droit et large de deux cases exactement.
  let best: { cells: Pt[]; dir: 'down' | 'left' | 'up' | 'right'; d: number } | null = null;
  const [gx, gy] = g.c, at = (x: number, y: number) => road[y * W + x] && !stair[y * W + x];
  for (let y = gy - 14; y <= gy + 14; y++) for (let x = gx - 14; x <= gx + 14; x++) {
    const d = Math.hypot(x - gx, y - gy);
    if ((best && d >= best.d) || !at(x, y)) continue;
    for (const [ax, ay] of [[1, 0], [0, 1]] as Pt[]) { // axe du barrage
      const straight = [-2, -1, 0, 1, 2].every(k => at(x + ay * k, y + ax * k) && at(x + ax + ay * k, y + ay + ax * k)
        && !at(x - ax + ay * k, y - ay + ax * k) && !at(x + 2 * ax + ay * k, y + 2 * ay + ax * k));
      if (straight) best = { cells: [[x, y], [x + ax, y + ay]], dir: ax ? 'down' : 'left', d };
    }
  }
  if (!best) { errors.push(`${g.name} : chemin trop sinueux`); continue; }
  places.push({ name: g.name, x: best.cells[0][0], y: best.cells[0][1], kind: 'gate' });
  // Muraille de part et d'autre : on ne contourne pas les gardes.
  const [[x0, y0], [x1]] = best.cells, across: Pt = x1 !== x0 ? [1, 0] : [0, 1];
  for (const side of [-1, 1]) for (let k = side < 0 ? -1 : 2; Math.abs(k) < 24; k += side) {
    const x = x0 + across[0] * k, y = y0 + across[1] * k, i = y * W + x;
    if (!inside(x, y) || fixed[i] < 0 || !land[i]) break;
    level[i] = fixed[i] + (across[0] ? 3 : side < 0 ? 3 : 1); terrain[i] = '.';
  }
  best.cells.forEach(([x, y], k) => npcs.push({
    id: `garde-${g.name}-${k}`, char: 'pl32', x, y, dir: best.dir, when: { not: { badges: g.badges } },
    script: [{ say: g.badges === 8 ? 'La Ligue Pokémon n’accepte que les Dresseurs qui ont les 8 Badges d’Atomia.' : `Derrière ce col, les Pokémon sont bien plus forts. Reviens avec ${g.badges} Badges, dans l’ordre que tu veux.` }],
  }));
}

// --- 10. Habitants ---
const doors = new Set(props.flatMap(p => Array.from({ length: kinds[p.model].w }, (_, k) => [1, 2].map(d => (p.y + kinds[p.model].h - 1 + d) * W + p.x + k)).flat()));
for (const { area: zone, near, ...npc } of PEOPLE) {
  const [cx, cy] = cellOf(near);
  let best: { x: number; y: number; d: number } | null = null;
  for (let y = cy - 25; y <= cy + 25; y++) for (let x = cx - 25; x <= cx + 25; x++) {
    const d = Math.hypot(x - cx, y - cy), i = y * W + x;
    if ((best && d >= best.d) || !inside(x, y) || areaNames[area[i]] !== zone || road[i] || doors.has(i)) continue;
    // Tout est libre autour : personne ne bouche un passage.
    if ([-1, 0, 1].every(dy => [-1, 0, 1].every(dx => { const j = i + dy * W + dx; return fixed[j] === fixed[i] && '.,tf'.includes(terrain[j]) && cover[j] === '.' && !busy[j] && level[j] === level[i]; }))) best = { x, y, d };
  }
  if (best) npcs.push({ ...npc, x: best.x, y: best.y }); else errors.push(`${zone} : pas de place pour ${npc.id}`);
}

// --- 11. Points de depart ---
const spawnAt = (id: string): { x: number; y: number } => { const [x, y] = nodes.get(id)!.c; return { x, y }; };
const rows = (f: (i: number) => string) => Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => f(y * W + x)).join(''));
const out: GameMap = {
  id: 'atomia', name: 'Région d’Atomia', width: W, height: H,
  terrain: rows(i => terrain[i]), heights: rows(i => level[i].toString(36)), biomes: rows(i => biome[i]), cover: rows(i => cover[i]), areas: rows(i => area[i]),
  areaNames, places, props, npcs,
  spawns: [
    { id: 'hydrogene', name: 'Bourg Hydrogène', description: 'Départ champêtre, au milieu des prairies.', ...spawnAt('hydrogene'), dir: 'down' },
    { id: 'atome-sud', name: 'Quartier Atome-Sud', description: 'Départ industriel, près du labo.', ...spawnAt('atome-sud'), dir: 'down' },
  ],
};

// Aucun saut ne doit mener dans un creux sans sortie : un buisson ou un caillou bloque alors la reception.
let blocked = 0;
for (let again = true; again;) {
  again = false;
  const w = new World({ ...out, cover: rows(i => cover[i]) }, kinds);
  for (const s of out.spawns) {
    const seen = reachable(w, s.x, s.y), back = reachable(w, s.x, s.y, undefined, true);
    for (let i = W; i < N - W; i++) {
      if (!seen[i] || back[i] || !DIRS.some(d => { const j = i - DELTA[d][0] - DELTA[d][1] * W; return back[j] && seen[j] && w.move(j % W, j / W | 0, d) === 'jump'; })) continue;
      if (cover[i] === '.') { cover[i] = 'b'; blocked++; again = true; }
    }
  }
}
out.cover = rows(i => cover[i]);
console.log(`${blocked} receptions de saut bloquees`);

// --- 12. Controles ---
errors.push(...validateMap(out, kinds));
if (!errors.length) {
  const w = new World(out, kinds), guard = (badges: number) => {
    const closed = new Set(npcs.filter(n => n.id.startsWith('garde-') && badges < (n.when as { not: { badges: number } }).not.badges).map(n => `${n.x},${n.y}`));
    return (x: number, y: number) => closed.has(`${x},${y}`);
  };
  for (const s of out.spawns) for (const badges of [0, 4, 8]) {
    const seen = reachable(w, s.x, s.y, guard(badges));
    for (const n of nodes.values()) {
      const got = !!seen[n.c[1] * W + n.c[0]], want = n.part === 1 || (n.id === 'ligue' ? badges >= 8 : badges >= 4);
      if (got !== want) errors.push(`Depuis ${s.name} avec ${badges} badges : ${n.name} ${got ? 'accessible trop tôt' : 'inaccessible'}`);
    }
    // Chaque col doit suffire a lui seul pour atteindre toute la partie 2.
    if (badges === 4) for (const g of gates.filter(q => q.badges === 4)) {
      const others = npcs.filter(n => n.id.startsWith('garde-') && !n.id.includes(g.name));
      const one = reachable(w, s.x, s.y, (x, y) => others.some(n => n.x === x && n.y === y));
      for (const n of nodes.values()) if (n.part === 2 && n.id !== 'ligue' && !one[n.c[1] * W + n.c[0]]) errors.push(`Par ${g.name} seul : ${n.name} inaccessible`);
    }
    console.log(`${s.name}, ${badges} badges : ${seen.reduce((a, b) => a + b, 0)} cases accessibles`);
  }
}
saveMap(out);
if (errors.length) { console.error(errors.slice(0, 30).join('\n')); process.exitCode = 1; } else console.log('content/maps/atomia.json : tous les contrôles passent');
