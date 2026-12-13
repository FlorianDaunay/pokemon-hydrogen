/**
 * Habille les fonds marins et le souterrain : un biome par zone, et des salles a theme dans les galeries.
 * `node tools/atomia/habillage.ts`, apres fonds.ts. Peut etre relance : il repeint, et ne creuse que ce qui manque.
 */
import fs from 'node:fs';
import { BIOMES, reachable, validateMap, World, type GameMap, type PropKind } from '../../src/world/map.ts';
import { hash, noise } from '../noise.ts';

const kinds = JSON.parse(fs.readFileSync('content/props.json', 'utf8')) as Record<string, PropKind>;
const letter = (name: string) => { const k = Object.keys(BIOMES).find(b => BIOMES[b] === name); if (!k) throw new Error(`biome ${name}`); return k; };

const ZONES: Record<string, Record<string, string>> = {
  fonds: {
    'Récif des Îles': 'recif', 'Fonds d’Alluvial': 'recif', 'Fosse des Marais': 'vase', 'Courant de l’Ouest': 'varech', 'Abysses du Nord': 'glaces', 'Dorsale engloutie': 'abysses', 'Faille de l’Atome': 'abysses',
    'Fumeurs de l’Est': 'fumeurs', 'Grotte du Cratère': 'fumeurs', 'Siphon de Sub-Atoma': 'geode', 'Grand Siphon': 'geode', 'Siphon des Égouts': 'vase', 'Fond du Lac Central': 'varech', 'Rivière engloutie': 'fonds',
  },
  souterrain: {
    'Sub-Atoma': 'cristal', 'Antichambre du QG': 'bunker', 'Égouts de la Métropole': 'egouts', 'Galerie d’Aurore': 'glaciere', 'Grotte de Givre': 'glaciere', 'Galerie des Métaux': 'mine', 'Mine abandonnée': 'mine',
    'Galerie du Cratère': 'magma', 'Chambre de Magma': 'magma', 'Accès de Valence': 'racines', 'Jardin des Racines': 'racines', 'Tunnel d’infiltration': 'souterrain',
  },
};
/** Salles creusees le long des galeries. `pool` : mare ou lac de lave au milieu. */
const HALLS: { name: string; at: [number, number]; r: [number, number]; pool?: { t: '~' | 'l'; at: [number, number]; r: [number, number] } }[] = [
  { name: 'Grotte de Givre', at: [114, 53], r: [14, 9], pool: { t: '~', at: [114, 50], r: [5, 2.4] } },
  { name: 'Mine abandonnée', at: [139, 49], r: [14, 8] },
  { name: 'Chambre de Magma', at: [206, 118], r: [14, 9], pool: { t: 'l', at: [208, 119], r: [5.5, 3] } },
  { name: 'Jardin des Racines', at: [210, 90], r: [12, 6] },
];

for (const id of ['fonds', 'souterrain']) {
  const file = `content/maps/${id}.json`, map = JSON.parse(fs.readFileSync(file, 'utf8')) as GameMap, W = map.width, H = map.height, zones = ZONES[id];
  const grid = (rows: string[]) => rows.map(r => [...r]), terrain = grid(map.terrain), heights = grid(map.heights), cover = grid(map.cover), areas = grid(map.areas), biomes = grid(map.biomes);
  const open = (x: number, y: number) => cover[y]?.[x] !== undefined && cover[y][x] !== '#';
  const nearProp = (x: number, y: number, d: number) => map.props.some(p => Math.abs(p.x - x) <= d && Math.abs(p.y - y) <= d);

  if (id === 'souterrain') for (const h of HALLS) {
    if (Object.values(map.areaNames).includes(h.name)) continue;
    const a = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].find(c => !map.areaNames[c])!, fresh: [number, number][] = [];
    map.areaNames[a] = h.name;
    for (let y = 3; y < H - 3; y++) for (let x = 3; x < W - 3; x++) {
      const d = Math.hypot((x - h.at[0]) / h.r[0], (y - h.at[1]) / h.r[1]);
      if (open(x, y) || d > 0.82 + noise(x, y, 4, 81) * 0.3 || nearProp(x, y, 4)) continue;
      cover[y][x] = '.'; terrain[y][x] = '.'; heights[y][x] = '1'; areas[y][x] = a; fresh.push([x, y]);
    }
    // Memes parois que souterrain.ts : hautes au nord des salles, basses au sud pour ne pas cacher le joueur.
    for (const [x, y] of fresh) for (let b = -3; b <= 3; b++) for (let c = -1; c <= 1; c++) {
      const X = x + c, Y = y + b;
      if (open(X, Y) || nearProp(X, Y, 3)) continue;
      const north = [1, 2, 3].some(k => open(X, Y - k)), south = [1, 2].some(k => open(X, Y + k));
      heights[Y][X] = south && !north ? '3' : '2';
    }
    if (h.pool) for (const [x, y] of fresh) if (Math.hypot((x - h.pool.at[0]) / h.pool.r[0], (y - h.pool.at[1]) / h.pool.r[1]) < 1) terrain[y][x] = h.pool.t;
    const free = (x: number, y: number) => { for (let b = -2; b <= 3; b++) for (let c = -2; c <= 3; c++) if (!open(x + c, y + b) || cover[y + b][x + c] !== '.' || terrain[y + b][x + c] !== '.') return false; return true; };
    for (const [x, y] of fresh) if (!(x % 2) && !(y % 2) && free(x, y) && hash(x, y, 82) < 0.5) cover[y][x] = h.name === 'Jardin des Racines' ? 'AB'[+(hash(x, y, 83) < 0.5)] : 'R';
    map.places.push({ name: h.name, x: h.at[0], y: h.at[1], kind: 'place' });
  }

  // Zone la plus proche pour chaque case : la roche et les entrees suivent leur galerie.
  const zone = Array<string>(W * H).fill(''), queue: number[] = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (open(x, y)) {
    // Frontiere ondulee entre deux zones.
    const X = Math.round(x + (noise(x, y, 5, 84) - 0.5) * 8), Y = Math.round(y + (noise(x, y, 5, 85) - 0.5) * 8), far = open(X, Y) ? zones[map.areaNames[areas[Y][X]]] : undefined, own = zones[map.areaNames[areas[y][x]]];
    if (own) { zone[y * W + x] = far && own !== 'egouts' && far !== 'egouts' ? far : own; queue.push(y * W + x); }
  }
  for (let n = 0; n < queue.length; n++) for (const d of [1, -1, W, -W]) { const j = queue[n] + d; if (j >= 0 && j < W * H && Math.abs(j % W - queue[n] % W) < 2 && !zone[j]) { zone[j] = zone[queue[n]]; queue.push(j); } }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const z = zone[y * W + x];
    biomes[y][x] = letter(open(x, y) ? z : `${z}-roc`);
    if (id !== 'fonds' || !open(x, y)) continue;
    if (cover[y][x] === 'A' && hash(x, y, 86) < 0.5) cover[y][x] = 'B';
    // Fumeurs : des failles de lave a la place de la moitie des rochers, sur les memes cases.
    if (z === 'fumeurs' && cover[y][x] === 'R' && hash(x, y, 87) < 0.6) { cover[y][x] = '.'; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) terrain[y + b][x + a] = 'l'; }
  }
  const join = (g: string[][]) => g.map(r => r.join(''));
  // Chaque zone a son decor de combat.
  delete map.arena;
  Object.assign(map, { terrain: join(terrain), heights: join(heights), biomes: join(biomes), cover: join(cover), areas: join(areas) });
  const w = new World(map, kinds), s = map.spawns[0], got = reachable(w, s.x, s.y, undefined, false, { badges: 99 }), errors = validateMap(map, kinds);
  for (const h of id === 'souterrain' ? HALLS : []) if (!got[(h.at[1] + (h.pool ? 5 : 0)) * W + h.at[0] - (h.pool ? 3 : 0)]) errors.push(`${h.name} fermée`);
  if (errors.length) { console.error([...new Set(errors)].slice(0, 20).join('\n')); process.exit(1); }
  fs.writeFileSync(file, JSON.stringify(map, null, 1) + '\n');
  console.log(`${file} : ${got.reduce((n, v) => n + v, 0)} cases`);
}
