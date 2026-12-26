/** Geometrie du terrain : sols, bords automatiques, eau, falaises, escaliers, arbres. Une case = 16 unites. */
import type { Dir } from '../game/types.ts';
import type { Deck, PropKind, World } from './map.ts';
import { TILES } from './tiles.ts';

export const CELL = 16;
export const WATER_DROP = 6;
/** Profondeur du ciel sous les ilots d'une arene. */
const VOID_DROP = CELL * 4;
/** Decalage vertical entre deux couches de sol superposees. */
const LAYER = 0.12;

/** Triangles accumules par texture. */
export class Builder {
  readonly parts = new Map<string, { pos: number[]; uv: number[] }>();
  /** Sols fondus par-dessus le premier : opacite a chaque sommet, et ordre de dessin. */
  readonly fades = new Map<string, { pos: number[]; uv: number[]; alpha: number[]; order: number }>();
  /** Quatre coins dans l'ordre : haut gauche, bas gauche, bas droite, haut droite. UV en texels, origine en haut. */
  quad(tex: string, p: number[][], uv: number[][]): void {
    let part = this.parts.get(tex);
    if (!part) this.parts.set(tex, part = { pos: [], uv: [] });
    for (const i of [0, 1, 2, 0, 2, 3]) { part.pos.push(...p[i]); part.uv.push(...uv[i]); }
  }
  fade(tex: string, order: number, p: number[][], uv: number[][], alpha: number[]): void {
    let part = this.fades.get(tex);
    if (!part) this.fades.set(tex, part = { pos: [], uv: [], alpha: [], order });
    for (const i of [0, 1, 2, 0, 2, 3]) { part.pos.push(...p[i]); part.uv.push(...uv[i]); part.alpha.push(alpha[i]); }
  }
}

/** Distance, en cases, sur laquelle deux biomes se melangent. */
const BLEND = 3;
type Blend = Map<string, { part: number; rank: number }>;

/** Part de chaque sol au coin (x, y) d'une case, pour un niveau donne : une falaise reste nette. */
function blend(w: World, x: number, y: number, level: number): Blend {
  const out: Blend = new Map();
  let sum = 0;
  for (let b = y - BLEND; b < y + BLEND; b++) for (let a = x - BLEND; a < x + BLEND; a++) {
    const far = Math.hypot(a + 0.5 - x, b + 0.5 - y);
    if (far >= BLEND || !w.inside(a, b) || w.level(a, b) !== level) continue;
    // Un peu de hasard, toujours le meme pour une case : la limite ondule au lieu de suivre la grille.
    const h = Math.imul(a * 374761393 + b * 668265263, 1274126177) >>> 0, part = (BLEND - far) * (0.5 + (h % 1000) / 1000), skin = w.skin(a, b);
    const had = out.get(skin);
    if (had) had.part += part; else out.set(skin, { part, rank: w.biomeRank(a, b) });
    sum += part;
  }
  for (const v of out.values()) v.part /= sum;
  return out;
}

/** Apparence des herbes ou d'un arbre : pres d'une limite, quelques-uns prennent deja celle du biome voisin. */
function stray(w: World, x: number, y: number): string {
  const own = w.skin(x, y), level = w.level(x, y);
  if (w.map.exits || ![-2, 2].some(d => (w.level(x + d, y) === level && w.skin(x + d, y) !== own) || (w.level(x, y + d) === level && w.skin(x, y + d) !== own))) return own;
  let left = (Math.imul(x * 73856093 ^ y * 19349663, 83492791) >>> 0) % 1000 / 1000;
  for (const [skin, { part }] of blend(w, x, y, level)) if ((left -= part) < 0) return skin === 'ville' ? own : skin;
  return own;
}

/** Sol d'une case pres d'une limite de biomes : le premier opaque, les suivants fondus par-dessus. Faux s'il n'y a rien a melanger. */
function gradient(b: Builder, w: World, x: number, y: number, Y: number): boolean {
  const own = w.skin(x, y), level = w.level(x, y);
  let mixed = false;
  for (let d = y - BLEND; d <= y + BLEND && !mixed; d++) for (let c = x - BLEND; c <= x + BLEND; c++) if (w.inside(c, d) && w.skin(c, d) !== own && w.level(c, d) === level) { mixed = true; break; }
  if (!mixed) return false;
  const corners = [[0, 0], [0, 1], [1, 1], [1, 0]].map(([a, c]) => blend(w, x + a, y + c, level));
  const skins = new Map(corners.flatMap(c => [...c].map(([k, v]) => [k, v.rank] as const)));
  const under = [0, 0, 0, 0];
  [...skins].sort((p, q) => p[1] - q[1] || (p[0] < q[0] ? -1 : 1)).forEach(([skin, rank], i) => {
    const alpha = corners.map((c, k) => { const part = c.get(skin)?.part ?? 0; under[k] += part; return under[k] ? part / under[k] : 1; });
    if (!i) return flat(b, `${skin}-sol`, x, Y, y);
    const X = x * CELL, Z = y * CELL, h = Y + LAYER;
    b.fade(`${skin}-sol`, rank, [[X, h, Z], [X, h, Z + CELL], [X + CELL, h, Z + CELL], [X + CELL, h, Z]], [[X, Z], [X, Z + CELL], [X + CELL, Z + CELL], [X + CELL, Z]], alpha);
  });
  return true;
}

export function buildTerrain(w: World, x0: number, y0: number, x1: number, y1: number): Builder {
  const b = new Builder();
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    cell(b, w, x, y);
    ornament(b, w, x, y);
    const d = w.deck(x, y);
    if (d) deck(b, w, d, x, y);
    const c = w.map.cover[y][x];
    if (c !== '.' && c !== '#') { const skin = stray(w, x, y); cover(b, `${skin}-${c}`, x, y, w.level(x, y), shapeOf(skin, c)); }
  }
  return b;
}

/** Dalle posee au sol ou a la surface de l'eau, ou objet dresse. */
function ornament(b: Builder, w: World, x: number, y: number): void {
  const d = w.decor.get(y * w.map.width + x);
  if (!d) return;
  if (d.up) { const { h } = TILES[d.tile]; cover(b, d.tile, x, y, w.level(x, y), [[0, 16, 1, 15, h * 0.8, 15 - h * 0.7, 0, 16, h, 0]]); }
  else flat(b, d.tile, x, w.level(x, y) * CELL - (w.terrain(x, y) === 'water' ? w.drop : 0) + LAYER * 4, y);
}

/** Decor dessine, dresse face a la camera et centre sur son emprise. */
export function standing(b: Builder, w: World, x: number, y: number, k: PropKind): void {
  const t = TILES[k.tile!], mid = k.w * CELL / 2, foot = k.h * CELL - 1, sunk = k.afloat ? w.drop / CELL : 0;
  cover(b, k.tile!, x, y, w.level(x, y) - sunk, [[mid - t.w / 2, mid + t.w / 2, 1, foot, t.h * 0.8, foot - t.h * 0.7, 0, t.w, t.h, 0]]);
}

/** Decor dessine, pose a plat sur sa case. */
export function lying(b: Builder, w: World, x: number, y: number, k: PropKind): void { flat(b, k.tile!, x, w.level(x, y) * CELL + 0.3, y); }

/** Eau et vide propres a une arene. */
const WATERS: Record<string, string> = { 'arene-maree': 'toxique' }, VOIDS: Record<string, string> = { 'arene-reflets': 'abime', 'arene-aimants': 'ether', 'arene-glaciale': 'aurore', 'temple-argent': 'fosse' };

/** Pont suspendu : planches qui pendent un peu, cordes et poteaux de chaque cote. */
function deck(b: Builder, w: World, d: Deck, x: number, y: number): void {
  const X = x * CELL, Z = y * CELL, long = d.w > d.h, h0 = w.span(d, x, y, 0) * CELL, h1 = w.span(d, x, y, 1) * CELL, rope = 13;
  const first = long ? x === d.x : y === d.y, last = long ? x === d.x + d.w - 1 : y === d.y + d.h - 1;
  if (long) b.quad('tablier', [[X, h0, Z], [X, h0, Z + CELL], [X + CELL, h1, Z + CELL], [X + CELL, h1, Z]], [[0, 0], [16, 0], [16, 16], [0, 16]]);
  else b.quad('tablier', [[X, h0, Z], [X, h1, Z + CELL], [X + CELL, h1, Z + CELL], [X + CELL, h0, Z]], [[0, 0], [0, 16], [16, 16], [16, 0]]);
  const side = (a: number[], c: number[]) => b.quad('corde', [[a[0], h0 + rope, a[1]], [a[0], h0 - 3, a[1]], [c[0], h1 - 3, c[1]], [c[0], h1 + rope, c[1]]], [[0, 0], [0, 16], [16, 16], [16, 0]]);
  const post = (px: number, pz: number, h: number) => b.quad('poteau', [[px - 3, h + 18, pz + 0.4], [px - 3, h - 6, pz + 0.4], [px + 3, h - 6, pz + 0.4], [px + 3, h + 18, pz + 0.4]], [[0, 0], [0, 24], [6, 24], [6, 0]]);
  const edges = long ? [[y === d.y, 0], [y === d.y + d.h - 1, CELL]] as const : [[x === d.x, 0], [x === d.x + d.w - 1, CELL]] as const;
  for (const [on, o] of edges) if (on) {
    if (long) side([X, Z + o], [X + CELL, Z + o]); else side([X + o, Z], [X + o, Z + CELL]);
    if (first) post(long ? X : X + o, long ? Z + o : Z, h0);
    if (last) post(long ? X + CELL : X + o, long ? Z + o : Z + CELL, h1);
  }
}

/** Bouche de grotte : une arche de deux cases de large posee contre la paroi, l'ouverture centree sur la case. */
export function mouth(b: Builder, w: World, x: number, y: number, texture?: string): void {
  const X = (x - 0.5) * CELL, Y = w.level(x, y + 1) * CELL, Z = (y + 1) * CELL + 0.5, tall = 30;
  const tex = texture && texture in TILES ? texture : w.outdoors ? texture ?? `${w.skin(x, y)}-grotte` : `${w.skin(x, y + 1)}-sortie`;
  b.quad(tex, [[X, Y + tall, Z], [X, Y, Z], [X + CELL * 2, Y, Z], [X + CELL * 2, Y + tall, Z]], [[0, 0], [0, TILES[tex]?.h ?? 28], [64, TILES[tex]?.h ?? 28], [64, 0]]);
}

/** Ciel, eau ou terre autour d'une arene : une seule grande nappe qui deborde de la map. */
export function sky(w: World): Builder {
  const hot = !!w.map.exits && w.terrain(0, 0) === 'lava', wet = hot || (!!w.map.exits && w.terrain(0, 0) === 'water'), name = w.biome(0, 0);
  const b = new Builder(), far = 40 * CELL, Y = w.level(0, 0) * CELL - (wet ? w.drop + 0.5 : VOID_DROP), x = w.map.width * CELL + far, z = w.map.height * CELL + far;
  if (wet || w.map.terrain[0][0] === 'o') b.quad(hot ? 'lave' : wet ? WATERS[name] ?? 'eau' : VOIDS[name] ?? 'ciel', [[-far, Y, -far], [-far, Y, z], [x, Y, z], [x, Y, -far]], [[-far, -far], [-far, z], [x, z], [x, -far]]);
  // Terre autour d'une salle creusee : quatre bandes a la hauteur des parois.
  if (w.map.exits && /^(arene|temple)-/.test(name) && name.endsWith('-roc')) {
    const W = w.map.width * CELL, H = w.map.height * CELL, top = (x0: number, z0: number, x1: number, z1: number) => { const h = w.level(0, w.map.height - 1) * CELL; b.quad(`${name}-sol`, [[x0, h, z0], [x0, h, z1], [x1, h, z1], [x1, h, z0]], [[x0, z0], [x0, z1], [x1, z1], [x1, z0]]); };
    top(-far, -far, x, 0); top(-far, H, x, z); top(-far, 0, 0, H); top(W, 0, x, H);
  }
  return b;
}

/** Piece d'une maison : sols, et mur partout ou le plan en met un au nord d'un sol. */
export function chamber(w: World): Builder {
  const b = new Builder(), { floor, floor2, wall, rows } = w.map.house!, at = (x: number, y: number) => rows[y]?.[x] ?? ' ', ground = (x: number, y: number) => '.,'.includes(at(x, y));
  for (let y = 0; y < rows.length; y++) for (let x = 0; x < rows[y].length; x++) {
    const X = x * CELL, Z = y * CELL, c = at(x, y);
    if ((c === '=' || c === 'A' || c === 'P') && at(x, y + 1) !== '=') {
      // Une cloison entre deux pieces est plus basse que le mur du fond.
      const z = Z + CELL, between = ground(x, y - 1), top = between ? 20 : 34;
      // Les portes de l'ascenseur tiennent sur deux cases.
      // Le portail, sur trois cases.
      const u = c === 'A' ? at(x - 1, y) === 'A' ? CELL : 0 : c === 'P' ? (at(x - 1, y) === 'P' ? at(x - 2, y) === 'P' ? 2 : 1 : 0) * CELL : X;
      b.quad(c === 'A' ? 'mur-ascenseur' : c === 'P' ? 'mur-portail' : `mur-${wall}`, [[X, top, z], [X, 0, z], [X + CELL, 0, z], [X + CELL, top, z]], [[u, 34 - top], [u, 34], [u + CELL, 34], [u + CELL, 34 - top]]);
      b.quad('mur-bord', [[X, top, Z + (between ? 0 : 12)], [X, top, z], [X + CELL, top, z], [X + CELL, top, Z + (between ? 0 : 12)]], [[0, 0], [0, 8], [8, 8], [8, 0]]);
    }
    ornament(b, w, x, y);
    if (!ground(x, y)) continue;
    flat(b, `piece-${c === ',' ? floor2 : floor}`, x, 0, y);
    // Lisere sombre le long des murs lateraux et du bas.
    for (const [dx, a, e] of [[-1, 0, 1.5], [1, CELL - 1.5, CELL]]) if (!ground(x + dx, y)) b.quad('mur-bord', [[X + a, 0.2, Z], [X + a, 0.2, Z + CELL], [X + e, 0.2, Z + CELL], [X + e, 0.2, Z]], [[0, 0], [0, 8], [8, 8], [8, 0]]);
    if (!ground(x, y + 1)) b.quad('mur-bord', [[X, 0.2, Z + CELL - 1.5], [X, 0.2, Z + CELL], [X + CELL, 0.2, Z + CELL], [X + CELL, 0.2, Z + CELL - 1.5]], [[0, 0], [0, 8], [8, 8], [8, 0]]);
  }
  return b;
}

type Same = (dx: number, dy: number) => boolean;

function cell(b: Builder, w: World, x: number, y: number): void {
  const t = w.terrain(x, y)!, level = w.level(x, y), stairs = w.stairs(x, y), biome = w.skin(x, y);
  const Y = level * CELL;
  if (stairs) {
    ramp(b, w, x, y, Y, stairs, biome);
    // La roche sous la volee, quand le terrain plonge a cote.
    return walls(b, w, x, y, Y, () => [`${biome}-paroi`, `${biome}-paroi`], true);
  }
  // Les couches ne debordent pas d'un niveau a l'autre : le bord d'une falaise reste net.
  const near = (dx: number, dy: number) => w.inside(x + dx, y + dy) && w.level(x + dx, y + dy) === level;
  const like = (kinds: string[]): Same => (dx, dy) => !near(dx, dy) || kinds.includes(w.terrain(x + dx, y + dy)!) || (w.stairs(x + dx, y + dy) !== null && kinds.includes('path'));

  if (t === 'void') return;
  const sea = WATERS[biome] ?? 'eau';
  if (t === 'water' || t === 'lava') {
    const top = Y - w.drop;
    if (t === 'lava') flat(b, 'lave', x, top, y);
    else tile(b, sea, `${sea}-bord`, x, top, y, (dx, dy) => {
      const n = w.terrain(x + dx, y + dy);
      return n === null || n === 'water' || n === 'bridge';
    });
    if (t === 'water' && w.dive(x, y)) tile(b, 'eau-profonde', 'eau-profonde-bord', x, top + LAYER, y, (dx, dy) => !!w.dive(x + dx, y + dy));
    // Chute d'eau quand le niveau baisse.
    walls(b, w, x, y, top, () => [t === 'lava' ? 'lave' : 'cascade', t === 'lava' ? 'lave' : 'cascade'], false);
    // Bassin perche au-dessus d'un autre terrain : la roche qui le porte, sinon on voit le fond a travers.
    walls(b, w, x, y, top, () => [`${biome}-falaise`, `${biome}-paroi`], (nx, ny) => w.terrain(nx, ny) !== t && w.terrain(nx, ny) !== 'void');
    return;
  }
  if (t === 'bridge') {
    const levels = AROUND.filter(([dx, dy]) => w.terrain(x + dx, y + dy) === 'water').map(([dx, dy]) => w.level(x + dx, y + dy));
    if (levels.length) flat(b, sea, x, Math.min(...levels) * CELL - w.drop, y);
    else flat(b, `${biome}-sol`, x, Y, y);
    // Un radeau d'arene a son propre dessin.
    if (!w.over.has(y * w.map.width + x)) flat(b, 'pont', x, Y + LAYER, y);
    if (!levels.length) walls(b, w, x, y, Y, () => [`${biome}-falaise`, `${biome}-paroi`], true);
    return;
  }
  // Sol, avec debordement arrondi sur le biome voisin de moindre priorite.
  const rank = w.biomeRank(x, y);
  const lower = AROUND.find(([dx, dy]) => near(dx, dy) && w.biomeRank(x + dx, y + dy) < rank);
  if (!w.map.exits && gradient(b, w, x, y, Y)) { /* fondu */ }
  else if (lower) {
    flat(b, `${w.skin(x + lower[0], y + lower[1])}-sol`, x, Y, y);
    tile(b, `${biome}-sol`, `${biome}-bord`, x, Y + LAYER, y, (dx, dy) => !near(dx, dy) || w.biomeRank(x + dx, y + dy) >= rank);
  } else flat(b, `${biome}-sol`, x, Y, y);

  if (t === 'path') tile(b, biome === 'ville' ? 'rue' : 'chemin', biome === 'ville' ? 'rue-bord' : 'chemin-bord', x, Y + LAYER * 2, y, like(['path', 'bridge']));
  else if (t === 'beach') tile(b, 'sable', 'sable-bord', x, Y + LAYER * 2, y, like(['beach', 'water', 'bridge']));
  else if (w.map.sea && w.dive(x, y)) tile(b, 'clarte', 'clarte-bord', x, Y + LAYER * 2, y, (dx, dy) => !!w.dive(x + dx, y + dy));
  else if (t === 'tall') flat(b, `${stray(w, x, y)}-herbes`, x, Y + LAYER * 2, y);
  else if (t === 'flower' && biome !== 'neige') flat(b, 'fleurs', x, Y + LAYER * 2, y);

  walls(b, w, x, y, Y, drop => drop === 1 && w.level(x, y) === 1 ? [`${biome}-berge`, `${biome}-berge`] : [`${biome}-falaise`, `${biome}-paroi`], true);
}

const AROUND = [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]];

function flat(b: Builder, tex: string, x: number, Y: number, y: number): void {
  const X = x * CELL, Z = y * CELL, u = X, v = Z;
  b.quad(tex, [[X, Y, Z], [X, Y, Z + CELL], [X + CELL, Y, Z + CELL], [X + CELL, Y, Z]], [[u, v], [u, v + CELL], [u + CELL, v + CELL], [u + CELL, v]]);
}

/** Couche a bords automatiques. */
function tile(b: Builder, base: string, edge: string, x: number, Y: number, y: number, same: Same): void {
  if (AROUND.every(([dx, dy]) => same(dx, dy))) return flat(b, base, x, Y, y);
  for (const sy of [0, 1]) for (const sx of [0, 1]) {
    const dx = sx ? 1 : -1, dy = sy ? 1 : -1;
    corner(b, base, edge, x * CELL, Y, y * CELL, sx, sy, same(dx, 0), same(0, dy), same(dx, dy));
  }
}

/**
 * Un quart de case, selon que les voisins horizontal, vertical et diagonal sont du meme type.
 * Planche de bords 32x32 de Platine : coin en (0,0), coin interieur en (16,0), bord droit en bas (0..32,16).
 */
function corner(b: Builder, base: string, edge: string, X: number, Y: number, Z: number, sx: number, sy: number, h: boolean, v: boolean, d: boolean): void {
  const x = X + sx * 8, z = Z + sy * 8;
  const p = [[x, Y, z], [x, Y, z + 8], [x + 8, Y, z + 8], [x + 8, Y, z]];
  const local = [[0, 0], [0, 8], [8, 8], [8, 0]].map(([a, c]) => [sx * 8 + a, sy * 8 + c]);
  const fromX = (a: number) => sx ? 16 - a : a, fromZ = (c: number) => sy ? 16 - c : c;
  if (!h && !v) b.quad(edge, p, local.map(([a, c]) => [fromX(a), fromZ(c)]));
  else if (!v) b.quad(edge, p, local.map(([a, c]) => [a, 32 - fromZ(c)]));
  else if (!h) b.quad(edge, p, local.map(([a, c]) => [c, 32 - fromX(a)]));
  else if (!d) b.quad(edge, p, local.map(([a, c]) => [16 + fromX(a), fromZ(c)]));
  else b.quad(base, p, local.map(([a, c]) => [X + a, Z + c]));
}

/** Hauteur d'un bord de case, vue de l'exterieur, pour savoir jusqu'ou descend la paroi voisine. */
function surface(w: World, x: number, y: number): number | null {
  const t = w.terrain(x, y);
  if (t === null) return null;
  const drop = t === 'water' || t === 'lava' ? w.drop : t === 'void' ? VOID_DROP : 0;
  return w.level(x, y) * CELL - drop;
}

/** Parois visibles : sud, est et ouest. La camera ne voit jamais les faces nord. `names` : haut de paroi, puis suite. */
/** `solid` : `false` pour une cascade (seulement vers la meme eau en contrebas), ou le filtre des voisins sous lesquels poser la paroi. */
function walls(b: Builder, w: World, x: number, y: number, top: number, names: (levels: number) => [string, string], solid: boolean | ((nx: number, ny: number) => boolean)): void {
  const X = x * CELL, Z = y * CELL;
  const wall = (nx: number, ny: number, a: number[], c: number[], along: number) => {
    const low = surface(w, nx, ny);
    if (low === null || low >= top || (!solid && w.terrain(nx, ny) !== w.terrain(x, y)) || (typeof solid === 'function' && !solid(nx, ny))) return;
    const u = along * 16, [first, rest] = names(top - low < CELL ? 1 : 2);
    // Une planche de 32 texels couvre deux niveaux.
    for (let hi = top, n = 0; hi > low; n++) {
      const lo = Math.max(low, hi - CELL * 2), tall = first.endsWith('berge') ? 16 : 32;
      b.quad(n ? rest : first, [[a[0], hi, a[1]], [a[0], lo, a[1]], [c[0], lo, c[1]], [c[0], hi, c[1]]], [[u, 0], [u, tall], [u + 16, tall], [u + 16, 0]]);
      hi = lo;
    }
  };
  // Faces nord et laterales peu ou pas visibles : un lisere de roche marque le bord, sinon les deux sols semblent se toucher.
  const rim = (nx: number, ny: number, x0: number, z0: number, x1: number, z1: number) => {
    const next = surface(w, nx, ny);
    if (solid !== true || next === null || next >= top) return;
    const Y = top + LAYER * 3, u = (x + y) * 16, side = nx !== x;
    b.quad(`${w.skin(x, y)}-paroi`, [[x0, Y, z0], [x0, Y, z1], [x1, Y, z1], [x1, Y, z0]],
      side ? [[u, 5], [u + 16, 5], [u + 16, 10], [u, 10]] : [[u, 10], [u, 5], [u + 16, 5], [u + 16, 10]]);
  };
  rim(x, y - 1, X, Z, X + CELL, Z + 3);
  rim(x - 1, y, X, Z, X + 3, Z + CELL);
  rim(x + 1, y, X + CELL - 3, Z, X + CELL, Z + CELL);
  wall(x, y + 1, [X, Z + CELL], [X + CELL, Z + CELL], x);
  wall(x - 1, y, [X, Z], [X, Z + CELL], y);
  wall(x + 1, y, [X + CELL, Z + CELL], [X + CELL, Z], y);
}

/**
 * `newstep` fait 2 cases de large : une bordure de chaque cote de la volee. Une volee plus large prend le milieu de la texture
 * entre ses deux bords ; une volee d'une case, la texture entiere.
 */
function ramp(b: Builder, w: World, x: number, y: number, Y: number, dir: Dir, biome: string): void {
  const X = x * CELL, Z = y * CELL, hi = Y + CELL, vertical = dir === 'up' || dir === 'down';
  const twin = (k: number) => { const a = x + (vertical ? k : 0), c = y + (vertical ? 0 : k); return w.stairs(a, c) === dir && w.level(a, c) === w.level(x, y); };
  const before = twin(-1), after = twin(1), [u0, u1] = before ? after ? [8, 24] : [16, 32] : after ? [0, 16] : [0, 32];
  const h = { up: [hi, Y, Y, hi], down: [Y, hi, hi, Y], left: [hi, hi, Y, Y], right: [Y, Y, hi, hi] }[dir];
  const p = [[X, h[0], Z], [X, h[1], Z + CELL], [X + CELL, h[2], Z + CELL], [X + CELL, h[3], Z]];
  const uv = vertical ? [[u0, 0], [u0, 16], [u1, 16], [u1, 0]] : [[u0, 0], [u1, 0], [u1, 16], [u0, 16]];
  b.quad('escalier', p, uv);
  // Joues laterales, pour ne pas voir sous la volee.
  const side = (q: number[][]) => b.quad(`${biome}-paroi`, q, [[0, 0], [0, 32], [16, 32], [16, 0]]);
  if (vertical) { side([p[0], [X, Y, Z], [X, Y, Z + CELL], p[1]]); side([p[3], [X + CELL, Y, Z], [X + CELL, Y, Z + CELL], p[2]]); }
  else side([p[1], [X, Y, Z + CELL], [X + CELL, Y, Z + CELL], p[2]]);
}

/** Arbre de Platine (2x2 cases) : quatre couches inclinees, relevees sur les maps d'origine. [x, x, y et z proches, y et z loin, uv] */
export const TREE = [
  [0, 32, 1, 31, 1, 1, 34, 64, 28, 0],
  [-4, 36, 7, 26, 27, -2, 22, 64, 64, 28],
  [-1, 32, 18, 23, 36, -1, 0, 34, 30, 0],
  [5, 27, 30, 18, 42, 0, 0, 22, 64, 42],
];
/** Vieux arbres de la foret : memes couches, plus hautes et plus larges, toujours posees sur leurs deux cases. */
const TALL = TREE.map(([xa, xb, yn, zn, yf, zf, ...uv], i) => [16 + (xa - 16) * 1.25, 16 + (xb - 16) * 1.25, yn * (i ? 1.45 : 1), 31 + (zn - 31) * 1.45, yf * 1.45, 31 + (zf - 31) * 1.45, ...uv]);
export const ROCK = [[0, 32, 1, 30, 26, 8, 0, 32, 32, 0]];
export const BUSH = [[0, 16, 1, 15, 13, 4, 0, 16, 16, 0]];
/** Arbre de flore.ts : une seule planche de 48 x 64, dressee et un peu penchee en arriere. */
const PLANT = [[-8, 40, 1, 30, 52, -8, 0, 48, 64, 0]];
/** Forme d'un obstacle. */
export const shapeOf = (skin: string, c: string): number[][] => c === 'R' ? ROCK : c === 'b' ? BUSH : `${skin}-${c}` in TILES ? PLANT : skin === 'sylve' || skin === 'jungle' ? TALL : TREE;

function cover(b: Builder, tex: string, x: number, y: number, level: number, layers: number[][]): void {
  const X = x * CELL, Y = level * CELL, Z = y * CELL;
  for (const [xa, xb, yn, zn, yf, zf, ua, ub, vn, vf] of layers)
    b.quad(tex, [[X + xa, Y + yf, Z + zf], [X + xa, Y + yn, Z + zn], [X + xb, Y + yn, Z + zn], [X + xb, Y + yf, Z + zf]], [[ua, vf], [ua, vn], [ub, vn], [ub, vf]]);
}
