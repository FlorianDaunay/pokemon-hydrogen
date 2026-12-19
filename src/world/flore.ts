/** Arbres et herbes des biomes sauvages, dessines par le jeu : palmiers, paletuviers, acacias et bambous. Planches de 48 x 64, pied en bas au milieu. */
import type { Tile } from './tiles.ts';

const rnd = (x: number, y: number, k = 0): number => { let n = Math.imul(x + 11, 374761393) ^ Math.imul(y + 7, 668265263) ^ Math.imul(k + 3, 1274126177); n = Math.imul(n ^ (n >>> 13), 1103515245); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const W = 48, H = 64, EDGE = 0x1c2a20;

type Put = (x: number, y: number, color: number) => void;
/** Dessine une fois pour toutes sur une grille, puis cerne la silhouette d'un trait sombre. */
function plant(draw: (put: Put) => void, edge = EDGE): Tile {
  let grid: (number | null)[] | null = null;
  const make = (): (number | null)[] => {
    const g: (number | null)[] = Array(W * H).fill(null);
    draw((x, y, c) => { x = Math.round(x); y = Math.round(y); if (x > 0 && y > 0 && x < W - 1 && y < H - 1) g[y * W + x] = c; });
    return g.map((c, i) => c ?? ([i - 1, i + 1, i - W, i + W].some(n => typeof g[n] === 'number') ? edge : null));
  };
  return { w: W, h: H, at: (x, y) => (grid ??= make())[y * W + x] };
}
const shade = (list: number[], t: number): number => list[Math.max(0, Math.min(list.length - 1, Math.floor(t * list.length)))];
/** Touffe ovale, claire en haut a gauche. */
function tuft(put: Put, cx: number, cy: number, rx: number, ry: number, colors: number[], k: number): void {
  for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) {
    const d = (x / rx) ** 2 + (y / ry) ** 2;
    if (d > 1 - rnd(x + cx, y + cy, k) * 0.16) continue;
    put(cx + x, cy + y, shade(colors, 0.62 - y / ry * 0.42 - x / rx * 0.16 + (rnd(x + cx >> 1, y + cy >> 1, k + 1) - 0.5) * 0.5));
  }
}

const PALM = [0x0f5238, 0x1a7444, 0x2f9a4c, 0x62c257, 0xa2e06a], TRUNK = [0x6b4a2e, 0x8f6840, 0xb48a58];
const palm = plant(put => {
  // Stipe legerement courbe, annele.
  for (let y = 22; y < 62; y++) { const mid = 24 + Math.sin((y - 22) / 40 * Math.PI) * 3, w = y > 56 ? 4 : 2.6; for (let x = -w; x <= w; x++) put(mid + x, y, y % 5 === 0 ? TRUNK[0] : shade(TRUNK, 0.75 - x / w * 0.5)); }
  // Palmes retombantes, celles de derriere d'abord.
  for (const [reach, rise, fall] of [[-13, 14, 4], [13, 14, 4], [-21, 8, 14], [21, 8, 14], [-17, 2, 22], [17, 2, 22], [-7, 4, 24], [8, 4, 24]]) for (let s = 0; s <= 1; s += 0.02) {
    const x = 24 + reach * s, y = 21 - Math.sin(s * Math.PI * 0.8) * rise + s * s * fall, long = 5.5 * Math.sin(Math.min(1, s * 1.15 + 0.12) * Math.PI) + 1;
    for (let l = 0; l < long; l++) put(x - Math.sign(reach) * l * 0.3, y + l, l === 0 ? PALM[4] : (Math.round(s * 50) + l) % 4 === 0 ? PALM[1] : shade(PALM, 0.85 - l / long * 0.6));
  }
  for (const [x, y] of [[21, 24], [26, 25], [24, 27]]) tuft(put, x, y, 2, 2, [0x5a3a20, 0x8a5c30, 0xc08a4c], 3);
});

const LEAF = [0x2a4a2c, 0x3f6a34, 0x5d8c40, 0x86ac52, 0xb2cc72], ROOT = [0x4c3a30, 0x6e5644, 0x97806a];
const mangrove = plant(put => {
  // Racines en echasses.
  for (const foot of [-17, -11, -5, 5, 11, 17]) for (let s = 0; s <= 1; s += 0.02) { const x = 24 + foot * Math.sin(s * Math.PI / 2), y = 38 + s * s * 24; put(x, y, ROOT[2]); put(x + 1, y, ROOT[0]); if (Math.abs(foot) < 12) put(x - 1, y, ROOT[1]); }
  for (let y = 24; y < 46; y++) for (let x = -3; x <= 3; x++) put(24 + x, y, shade(ROOT, 0.8 - (x + 3) / 8));
  tuft(put, 12, 24, 11, 8, LEAF, 5); tuft(put, 36, 24, 11, 8, LEAF, 6); tuft(put, 24, 15, 15, 12, LEAF, 7); tuft(put, 24, 29, 10, 5, LEAF.slice(0, 4), 8);
});

const CROWN = [0x5c6a24, 0x7c8a2c, 0x9ea83a, 0xc4c652, 0xe2dc78], BARK = [0x5a3c28, 0x7e583a, 0xa47a52];
const acacia = plant(put => {
  for (let y = 24; y < 62; y++) { const t = (y - 24) / 38; for (const side of [-1, 1]) for (let x = -1.6; x <= 1.6; x++) put(24 + side * (1 - t) ** 1.5 * 12 + x, y, shade(BARK, 0.8 - (x + 1.6) / 4)); }
  for (let y = 44; y < 62; y++) for (let x = -3; x <= 3; x++) put(24 + x, y, shade(BARK, 0.85 - (x + 3) / 7));
  // Couronne plate, en deux etages.
  tuft(put, 12, 25, 11, 4, CROWN, 11); tuft(put, 36, 23, 11, 4, CROWN, 12); tuft(put, 24, 16, 20, 6, CROWN, 13);
}, 0x33301c);

const CANE = [0x4a7a2a, 0x6ea038, 0x98c44c, 0xcbe47c], BLADE = [0x2f6a34, 0x4a8c3a, 0x78b848, 0xb0dc6a];
const bamboo = plant(put => {
  for (const [x0, top, lean, k] of [[12, 14, -2, 0], [36, 12, 2, 1], [19, 5, -1, 2], [30, 8, 1, 3], [24, 2, 0, 4]]) {
    for (let y = top; y < 62; y++) { const x = x0 + lean * (1 - (y - top) / (62 - top)) * 2, knot = (y + k * 3) % 9; for (let a = 0; a < 4; a++) put(x + a, y, knot === 0 ? CANE[0] : knot === 1 ? CANE[3] : CANE[[2, 3, 1, 0][a]]); }
    // Feuilles fines, par bouquets, aux noeuds du haut.
    for (let n = 0; n < 7; n++) { const y = top + 1 + n * 5, side = (n + k) % 2 ? 1 : -1; for (let f = 0; f < 3; f++) for (let s = 0; s < 8; s++) { const x = x0 + 2 + side * (s + 1), v = y + (f - 1) * s * 0.55 + s * s * 0.05; put(x, v, shade(BLADE, 0.9 - f * 0.25 - s * 0.04)); if (s > 1 && s < 6) put(x, v + 1, BLADE[f ? 0 : 1]); } }
  }
});

export const FLORA: Record<string, Tile> = { 'jungle-A': palm, 'mangrove-A': mangrove, 'savane-A': acacia, 'bambous-A': bamboo };
