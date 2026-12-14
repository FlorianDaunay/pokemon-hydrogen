/** Decors dresses, dessines par le jeu : sous-bois, ruines et port. Meme forme que les dalles de tiles.ts. */
import type { Tile } from './tiles.ts';

const rnd = (x: number, y: number, k = 0): number => { let n = Math.imul(x + 11, 374761393) ^ Math.imul(y + 7, 668265263) ^ Math.imul(k + 3, 1274126177); n = Math.imul(n ^ (n >>> 13), 1103515245); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const tile = (w: number, h: number, at: Tile['at']): Tile => ({ w, h, at });
const pick = (list: number[], t: number): number => list[Math.max(0, Math.min(list.length - 1, Math.floor(t * list.length)))];
const INK = 0x1b2a2c;

/** Forme pleine cernee d'un trait sombre : `body` rend une couleur, ou null dehors. */
const inked = (w: number, h: number, body: Tile['at'], ink = INK): Tile => tile(w, h, (x, y) => {
  const c = body(x, y);
  if (c !== null) return c;
  for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) if (x + dx >= 0 && y + dy >= 0 && x + dx < w && y + dy < h && body(x + dx, y + dy) !== null) return ink;
  return null;
});

/** Champignon geant : chapeau a pois et pied clair. */
const mushroom = (w: number, h: number, cap: number[], dot: number, stem: number[]): Tile => inked(w, h, (x, y) => {
  const cx = (w - 1) / 2, top = h * 0.6, u = (x - cx) / (w / 2 - 1), v = (y - top) / (top - 1);
  if (y <= top && u * u + v * v < 1) {
    const spot = [[-0.45, -0.35, 0.2], [0.3, -0.6, 0.17], [0.55, -0.15, 0.15], [-0.05, -0.15, 0.13]].some(([a, b, r]) => Math.hypot(u - a, (v - b) * 1.2) < r);
    return spot ? dot : y > top - 2 ? cap[0] : pick(cap, 0.5 - u * 0.3 - v * 0.45);
  }
  const half = w * 0.15 + Math.max(0, y - h * 0.8) * 0.3;
  return y > top && y < h - 1 && Math.abs(x - cx) < half ? y < top + 3 ? stem[0] : pick(stem, 0.6 - (x - cx) / half * 0.45) : null;
});

/** Vieil arbre : un tronc a racines et une couronne en grosses touffes. */
const PUFFS = [[48, 26, 24], [24, 38, 19], [72, 38, 19], [36, 50, 18], [60, 50, 18], [14, 52, 11], [82, 52, 11], [48, 44, 20]];
const elder = inked(96, 108, (x, y) => {
  let best = -1, lit = 0;
  PUFFS.forEach(([a, b, r], i) => { const d = Math.hypot(x - a, (y - b) * 1.12) + Math.sin(Math.atan2(y - b, x - a) * 9 + i) * 1.2; if (d < r) { best = i; lit = 0.62 - (x - a) / r * 0.2 - (y - b) / r * 0.42 + (rnd(x >> 1, y >> 1, 3) - 0.5) * 0.34; } });
  if (best >= 0) return pick([0x143a30, 0x1d5238, 0x2c6c42, 0x418a4c, 0x66a858], lit);
  const half = 11 + Math.max(0, y - 86) * 0.9 + Math.max(0, 70 - y) * 0.2, bark = Math.sin(x * 1.1 + Math.sin(y / 5) * 1.4) * 0.22 + 0.45 - (x - 48) / half * 0.25;
  if (y < 60 || y > 106 || Math.abs(x - 48) > half || (y > 98 && Math.sin(x * 0.55) > 0.5)) return null;
  // Un creux sombre, ou l'on devine deux lueurs.
  const hole = Math.hypot((x - 48) / 5, (y - 82) / 7);
  if (hole < 1) return y === 82 && (x === 46 || x === 50) ? 0xd8ff9a : 0x161614;
  return hole < 1.25 ? 0x3a2a20 : y > 90 && rnd(x >> 1, y >> 1, 5) > 0.6 ? 0x4e7a3c : pick([0x3c2a20, 0x58402c, 0x77583a, 0x94724a], bark);
});

/** Pierre gravee, mangee par la mousse. */
const GLYPH = ['..a..', '.a.a.', 'a.a.a', '.a.a.', '..a..', '.....', 'aaaaa', '..a..', '.a.a.'];
const stele = (glow: number | null, moss: number): Tile => inked(16, 28, (x, y) => {
  if (x < 2 || x > 13 || y < 1 || y > 26 || (y < 4 && (x < 2 + (4 - y) * 2 || x > 13 - (4 - y) * 2))) return null;
  const g = GLYPH[y - 8]?.[x - 5] === 'a';
  if (g) return glow ?? 0x4a5560;
  return (y > 19 || y < 6) && rnd(x, y, 8) > 0.45 ? moss : x < 4 ? 0xb9c0c4 : x > 11 ? 0x6d7a84 : rnd(x >> 1, y >> 1, 9) > 0.75 ? 0x87939b : 0x99a4aa;
});

const stump = inked(32, 22, (x, y) => {
  const e = Math.hypot((x - 15.5) / 13, (y - 7) / 5.5);
  if (e < 1) return e > 0.82 ? 0x6d4c30 : Math.floor(e * 5) % 2 ? 0xd9b27c : 0xc0925c;
  const half = 12.5 + Math.max(0, y - 15) * 0.5;
  return y >= 7 && y < 21 && Math.abs(x - 15.5) < half && !(y > 18 && Math.sin(x) > 0.4) ? y > 13 && rnd(x >> 1, y >> 1, 4) > 0.65 ? 0x5a8c46 : pick([0x4a3422, 0x654731, 0x7f5c3c], 0.5 - (x - 15.5) / 40 + Math.sin(x * 1.3) * 0.25) : null;
});
const log = inked(48, 18, (x, y) => {
  const e = Math.hypot((x - 42) / 4, (y - 9) / 7);
  if (e < 1) return e > 0.75 ? 0x6d4c30 : Math.floor(e * 4) % 2 ? 0xd9b27c : 0xc0925c;
  if (x < 2 || x > 42 || y < 2 || y > 15) return null;
  return y < 7 && rnd(x >> 1, y >> 1, 6) > 0.42 ? pick([0x4f8040, 0x6ba452], rnd(x, y, 7)) : pick([0x80603e, 0x66492f, 0x4c3524], (y - 2) / 14 + Math.sin(x / 3 + y) * 0.08);
});
/** Touffe : des feuilles courbes qui partent du pied. */
const fern = (dark: number, mid: number, light: number): Tile => tile(16, 14, (x, y) => {
  for (const [k, reach, rise] of [[-1, 7.5, 7], [1, 7.5, 7], [-1, 4.5, 12], [1, 4.5, 12]]) {
    const t = (x - 7.5) * k / reach;
    if (t < 0 || t > 1) continue;
    const top = 13 - Math.sin(t * 2.3) * rise, d = y - top;
    if (d >= 0 && d < 2.4 - t) return d < 0.8 ? light : (x + y) % 2 ? mid : dark;
  }
  return null;
});
/** Barque vide, vue de trois quarts. */
const rowboat = inked(48, 24, (x, y) => {
  const u = (x - 23.5) / 22, rim = 5 + u * u * -3, half = Math.sqrt(Math.max(0, 1 - u * u));
  if (half === 0) return null;
  const top = rim + 1, low = rim + 7 * half + 4, hull = low + 6 * half;
  if (y < top || y > hull) return null;
  if (y < low) return y < top + 2 || y > low - 2 || Math.abs(u) > 0.88 ? 0xe2b878 : (x - 12) % 12 < 4 ? 0xb98650 : 0x6a4a30;
  return y < low + 2 ? 0xd05a48 : pick([0xf0ead8, 0xc9c4b8, 0x8f95a0], (y - low) / 8);
});
const buoy = inked(16, 20, (x, y) => {
  const d = Math.hypot(x - 7.5, (y - 13) * 1.1);
  if (d < 6) return y === 12 || y === 13 ? 0xf6f2ea : x < 6 ? 0xf2685a : x > 10 ? 0xa42e38 : 0xd84a48;
  return y > 1 && y < 8 && Math.abs(x - 7.5) < 1.6 ? y < 4 ? 0xffe27a : 0x8f9aa8 : null;
});
/** Arche et murs de l'ancienne Isotopia, sous la mer. */
const wall = (broken: boolean): Tile => inked(32, 30, (x, y) => {
  const top = broken ? 8 + Math.round(Math.sin(x / 4.3) * 5 + rnd(x >> 2, 0, 12) * 4) : 2;
  if (y < top || x < 1 || x > 30 || y > 28) return null;
  const row = (y - 2) >> 3, a = (x + row * 7) % 14;
  return (y - 2) % 8 === 7 || a === 13 ? 0x3c5a70 : y < top + 2 ? 0xc4d8d4 : y > 20 && rnd(x >> 1, y >> 1, 14) > 0.6 ? 0x3f8a78 : a < 2 ? 0x9fbcc4 : rnd(x >> 1, y >> 1, 13) > 0.8 ? 0x6c8e9e : 0x7fa2b0;
}, 0x16304a);
const urn = inked(16, 20, (x, y) => {
  const half = y < 3 ? 4 : y < 5 ? 2.6 : 6.4 - Math.abs(y - 10) * (y > 10 ? 0.35 : 0.5), u = x - 7.5;
  return y < 1 || y > 18 || Math.abs(u) > half ? null : y === 9 || y === 13 ? 0xf0dc9a : y === 11 ? ((x & 1) ? 0x2c6f8a : 0xf0dc9a) : u < -2 ? 0xd99a68 : u > 3 ? 0x8a4a38 : 0xb86c4a;
}, 0x16304a);

export const NATURE: Record<string, Tile> = {
  'champignon-rouge': mushroom(32, 34, [0x8a2430, 0xc43c3c, 0xe8604c, 0xff9470], 0xfff2dc, [0xb9a78c, 0xd8c8a8, 0xf2e6cc]),
  'champignon-bleu': mushroom(32, 34, [0x223a8a, 0x2f6cc4, 0x48b0e8, 0x9cf0ff], 0xe8ffff, [0x7f94c0, 0xa9c4e4, 0xdaf2ff]),
  'champignons': mushroom(16, 15, [0x7a3a20, 0xb0643a, 0xd68e54, 0xf0bc82], 0xffe8c0, [0xb9a78c, 0xd8c8a8, 0xf2e6cc]),
  'champignons-bleus': mushroom(16, 15, [0x223a8a, 0x2f6cc4, 0x48b0e8, 0x9cf0ff], 0xe8ffff, [0x7f94c0, 0xa9c4e4, 0xdaf2ff]),
  'vieil-arbre': elder, 'stele': stele(null, 0x5d8c4a), 'stele-lueur': stele(0x8ffff0, 0x5d8c4a), 'stele-noyee': stele(0xa8f4ff, 0x3f8a78),
  'souche': stump, 'tronc': log, 'fougere': fern(0x1d5238, 0x2f7a44, 0x66b058), 'fougere-lueur': fern(0x1d4a6a, 0x2aa08a, 0x9affd0),
  'barque': rowboat, 'bouee': buoy, 'mur-noye': wall(false), 'mur-noye-brise': wall(true), 'amphore': urn,
};
