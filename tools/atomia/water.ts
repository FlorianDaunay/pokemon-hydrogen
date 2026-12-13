/**
 * Ajoute a content/maps/atomia.json les rivieres a cascades, l'ilot du Lac Central, les courants marins et les eaux profondes.
 * Ne touche ni aux chemins, ni aux villes, ni aux personnages : utilisable sur une carte editee, une seule fois. `node tools/atomia/water.ts`
 */
import fs from 'node:fs';
import { DELTA, reachable, validateMap, World, type GameMap, type PropKind } from '../../src/world/map.ts';
import { noise } from '../noise.ts';
import { CURRENTS, DIVES, ISLES, ISLET, STREAMS, type Pt } from './waters.ts';

const FILE = 'content/maps/atomia.json', map = JSON.parse(fs.readFileSync(FILE, 'utf8')) as GameMap, kinds = JSON.parse(fs.readFileSync('content/props.json', 'utf8')) as Record<string, PropKind>;
if (map.currents) { console.error('Les rivières sont déjà là : rien à faire.'); process.exit(1); }
const W = map.width, H = map.height, N = W * H, grid = (rows: string[]) => rows.map(r => [...r]), T = grid(map.terrain), L = grid(map.heights), C = grid(map.cover);
const lv = (x: number, y: number) => parseInt(L[y][x], 36), old = new World(structuredClone(map), kinds), errors: string[] = [];
const before = reachable(old, map.spawns[0].x, map.spawns[0].y);
const FAR = 1e6;

/** Cases intouchables : villes, escaliers, batiments, personnages et leurs abords. */
const taken = new Uint8Array(N), towns = new Set(map.places.filter(p => p.kind === 'town' || p.kind === 'gym').map(p => p.name));
const keep = (x0: number, y0: number, x1: number, y1: number) => { for (let y = Math.max(0, y0); y <= Math.min(H - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x++) taken[y * W + x] = 1; };
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (old.stairs(x, y)) keep(x - 3, y - 3, x + 3, y + 3); if (towns.has(old.area(x, y)) || T[y][x] === 'l') taken[y * W + x] = 1; }
for (const p of map.props) { const k = kinds[p.model]; keep(p.x - 3, p.y - 3, p.x + k.w + 2, p.y + k.h + 4); }
for (const n of map.npcs) keep(n.x - 4, n.y - 4, n.x + 4, n.y + 4);

/** Chemin le moins cher entre deux points : evite les routes, et prefere descendre. */
function route([ax, ay]: Pt, [bx, by]: Pt): Pt[] | null {
  const cost = new Float32Array(N).fill(FAR), from = new Int32Array(N).fill(-1), buckets: number[][] = [[ay * W + ax]];
  cost[ay * W + ax] = 0;
  for (let d = 0; d < buckets.length; d++) for (const i of buckets[d] ?? []) {
    const x = i % W, y = (i / W) | 0;
    if (cost[i] < d) continue;
    if (x === bx && y === by) { const out: Pt[] = []; for (let k = i; k >= 0; k = from[k]) out.push([k % W, (k / W) | 0]); return out.reverse(); }
    for (const [dx, dy] of Object.values(DELTA)) {
      const nx = x + dx, ny = y + dy, j = ny * W + nx;
      if (nx < 3 || ny < 3 || nx >= W - 3 || ny >= H - 3) continue;
      const near: Pt[] = [[nx, ny], [nx + 1, ny], [nx, ny + 1], [nx - 1, ny], [nx, ny - 1]];
      if (near.some(([p, q]) => taken[q * W + p])) continue;
      const t = T[ny][nx], c = Math.round(d + (t === '~' ? 1 : t === ',' || t === '=' ? 9 : 3) + Math.max(0, lv(nx, ny) - lv(x, y)) * 6);
      if (c < cost[j]) { cost[j] = c; from[j] = i; (buckets[c] ??= []).push(j); }
    }
  }
  return null;
}
/** Retire les arbres et rochers qui debordent sur une case. */
const clear = (x: number, y: number) => { for (const [dx, dy] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) { const c = C[y + dy]?.[x + dx]; if (c && c !== '.' && ((!dx && !dy) || !'b#'.includes(c))) C[y + dy][x + dx] = '.'; } };

/** Case d'eau la plus proche. */
const snap = ([ax, ay]: Pt): Pt => { let best: Pt = [ax, ay], far = 99; for (let y = ay - 25; y <= ay + 25; y++) for (let x = ax - 25; x <= ax + 25; x++) { const d = Math.hypot(x - ax, y - ay); if (d < far && T[y]?.[x] === '~' && [-1, 0, 1].every(k => T[y + k]?.[x] === '~' && T[y][x + k] === '~')) { far = d; best = [x, y]; } } return best; };

let falls = 0;
for (const { name, path } of STREAMS) {
  const s = { name, path: path.map((p, i) => i && i < path.length - 1 ? p : snap(p)) };
  const line: Pt[] = [];
  for (let k = 1; k < s.path.length; k++) { const part = route(s.path[k - 1], s.path[k]); if (!part) { errors.push(`${s.name} : aucun passage vers ${s.path[k]}`); break; } line.push(...part.slice(line.length ? 1 : 0)); }
  if (T[s.path[0][1]][s.path[0][0]] !== '~' || T[s.path.at(-1)![1]][s.path.at(-1)![0]] !== '~') errors.push(`${s.name} : départ ou arrivée hors de l'eau`);
  // L'eau ne remonte jamais, et reste au ras ou en dessous de ses rives.
  let level = lv(...s.path[0]), drop = 0;
  const end = lv(...s.path.at(-1)!), done = new Map<number, number>();
  line.forEach(([x, y], k) => {
    const rest = line.slice(k, k + 3), banks = rest.flatMap(([px, py]) => [-2, -1, 0, 1, 2].flatMap(dy => [-2, -1, 0, 1, 2].map(dx => lv(px + dx, py + dy))));
    const low = Math.max(end, Math.min(level, ...banks));
    if (low < level && drop <= 0) { console.log(`${s.name} : chute de ${level - low} en ${x},${y}`); level = low; drop = 3; falls++; }
    drop--;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!done.has((y + dy) * W + x + dx)) done.set((y + dy) * W + x + dx, level);
  });
  for (const [i, l] of done) {
    const x = i % W, y = (i / W) | 0, t = T[y][x];
    if (t === '~' || taken[i]) continue;
    clear(x, y);
    if (t === ',' || t === '=') { T[y][x] = '='; continue; }
    T[y][x] = '~'; L[y][x] = l.toString(36);
  }
}

for (const { at: [cx, cy], r: [rx, ry] } of ISLES) {
  for (let y = cy - ry; y <= cy + ry; y++) for (let x = cx - rx; x <= cx + rx; x++) {
    if (Math.hypot((x - cx) / rx, (y - cy) / ry) > 1 || T[y][x] === '~') continue;
    clear(x, y);
    if (T[y][x] === '.' && noise(x, y, 4, 71) > 0.52 && Math.hypot(x - cx, y - cy) > 3) T[y][x] = 't';
  }
  for (let x = cx; T[cy][x] !== '~' || T[cy][x + 1] !== '~'; x++) for (const dy of [-1, 0, 1]) if (T[cy + dy][x] !== '~') clear(x, cy + dy);
}
const [ix, iy] = ISLET;
for (let y = iy - 3; y <= iy + 3; y++) for (let x = ix - 4; x <= ix + 4; x++) if (Math.hypot((x - ix) / 4.2, (y - iy) / 3.2) <= 1) {
  if (T[y][x] !== '~' || lv(x, y) !== 2) errors.push(`îlot hors du lac en ${x},${y}`);
  T[y][x] = Math.hypot((x - ix) / 3, (y - iy) / 2) <= 1 ? '.' : 'b';
}
map.terrain = T.map(r => r.join('')); map.heights = L.map(r => r.join('')); map.cover = C.map(r => r.join(''));
map.currents = CURRENTS; map.dives = DIVES;

/** Berge en escalier la ou un courant enfermerait un nageur sans Cascade. Renvoie le nombre de cases encore sans retour. */
const STAIR = { up: '^', down: 'v', left: '<', right: '>' } as const;
function exits(): number {
  for (let pass = 0; pass < 12; pass++) {
    const w = new World(map, kinds), s = map.spawns[0], go = reachable(w, s.x, s.y, undefined, false, { badges: 8 }), back = reachable(w, s.x, s.y, undefined, true, { badges: 8 });
    const stuck = [...go.keys()].filter(i => go[i] && !back[i]);
    if (!stuck.length) return 0;
    // Petite cuvette au bord d'une riviere : on la remonte au niveau de ses voisines.
    const pits = stuck.filter(i => w.open(i % W, (i / W) | 0));
    if (pits.length && pits.length === stuck.length && pits.length < 60) {
      for (const i of pits) { const x = i % W, y = (i / W) | 0, high = Math.max(...Object.values(DELTA).map(([dx, dy]) => lv(x + dx, y + dy))); L[y][x] = Math.max(lv(x, y), ...pits.map(j => lv(j % W, (j / W) | 0) + 1).slice(0, 1), high).toString(36); }
      map.heights = L.map(r => r.join(''));
      console.log(`cuvette comblée en ${pits[0] % W},${(pits[0] / W) | 0} (${pits.length} cases)`);
      continue;
    }
    const done = stuck.some(i => {
      const x = i % W, y = (i / W) | 0, l = lv(x, y);
      if (!w.wet(x, y)) return false;
      return (['up', 'down', 'left', 'right'] as const).some(dir => {
        const [dx, dy] = DELTA[dir], side: Pt = dy ? [1, 0] : [0, 1];
        for (let rise = 1; rise <= 3; rise++) {
          const cells = Array.from({ length: rise + 1 }, (_, k): Pt[] => [[x + dx * (k + 1), y + dy * (k + 1)], [x + dx * (k + 1) + side[0], y + dy * (k + 1) + side[1]]]);
          const steps = cells.slice(0, rise).flat(), top = cells[rise];
          if (!w.wet(x + side[0], y + side[1]) || lv(x + side[0], y + side[1]) !== l || steps.some(([a, b]) => taken[b * W + a] || !'.tfb'.includes(T[b][a])) || top.some(([a, b]) => !back[b * W + a] || lv(a, b) !== l + rise || !w.open(a, b) || w.stairs(a, b))) continue;
          steps.forEach(([a, b], k) => { clear(a, b); T[b][a] = STAIR[dir]; L[b][a] = (l + (k >> 1)).toString(36); });
          console.log(`sortie en ${x},${y} vers ${dir}, ${rise} marche(s)`);
          return true;
        }
        return false;
      });
    });
    map.terrain = T.map(r => r.join('')); map.heights = L.map(r => r.join('')); map.cover = C.map(r => r.join(''));
    if (!done) { for (const i of stuck.slice(0, 1)) { const x = i % W, y = (i / W) | 0; for (let b = y - 10; b < y + 11; b++) console.log(String(b).padStart(3), map.terrain[b].slice(x - 14, x + 15), map.heights[b].slice(x - 14, x + 15), map.cover[b].slice(x - 14, x + 15)); } return stuck.length; }
  }
  return 1;
}
if (exits()) errors.push('un courant enferme le joueur');

const w = new World(map, kinds), s0 = map.spawns[0], after = reachable(w, s0.x, s0.y);
for (const d of DIVES) for (let y = d.y; y < d.y + d.h; y++) for (let x = d.x; x < d.x + d.w; x++) if (!w.wet(x, y)) errors.push(`eaux profondes ${d.id} hors de l'eau en ${x},${y}`);
let lost = 0; const where: string[] = [];
before.forEach((v, i) => { const x = i % W, y = (i / W) | 0; if (v && !after[i] && w.open(x, y)) { lost++; if (where.length < 8) where.push(`${x},${y}`); } });
console.log(`${falls} cascades ; ${lost} cases perdues à pied ${where.join(' ')}`);
errors.push(...validateMap(map, kinds));
for (const badges of [0, 4, 8]) {
  const guards = new Set(map.npcs.filter(n => n.when && 'not' in n.when && 'badges' in n.when.not && badges < n.when.not.badges).map(n => `${n.x},${n.y}`)), busy = (x: number, y: number) => guards.has(`${x},${y}`);
  for (const climb of [false, true]) {
    const go = reachable(w, s0.x, s0.y, busy, false, { badges, climb }), back = reachable(w, s0.x, s0.y, busy, true, { badges, climb });
    const traps = [...go.keys()].filter(i => go[i] && !back[i]);
    if (traps.length) errors.push(`surf, ${badges} badges${climb ? ', Cascade' : ''} : ${traps.length} cases sans retour, dont ${traps.slice(0, 5).map(i => `${i % W},${(i / W) | 0}`).join(' ')}`);
    console.log(badges, climb, go.reduce((a, b) => a + b, 0));
  }
}
if (errors.length) { console.error(errors.join('\n')); process.exitCode = 1; }
if (!errors.length || process.argv.includes('--force')) fs.writeFileSync(FILE, JSON.stringify(map, null, 1) + '\n');
