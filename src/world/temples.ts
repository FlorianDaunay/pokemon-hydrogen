/**
 * Temples sous-marins dessines par le jeu (voir tools/donjons.ts).
 * Temple de la Cite Engloutie : pierre blanche et nacre, frises de vagues, au-dessus d'une fosse sans fond.
 * Temple des Abysses : basalte noir, signes qui brillent d'un bleu froid, conques et dalles qui flottent.
 */
import type { Tile } from './tiles.ts';

const rnd = (x: number, y: number, k = 0): number => { let n = Math.imul(x + 11, 374761393) ^ Math.imul(y + 7, 668265263) ^ Math.imul(k + 3, 1274126177); n = Math.imul(n ^ (n >>> 13), 1103515245); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const tile = (w: number, h: number, at: Tile['at']): Tile => ({ w, h, at });
const art = (colors: Record<string, number>, rows: string[]): Tile => tile(16, rows.length, (x, y) => { const c = rows[y][x]; return c === '.' || c === undefined ? null : colors[c]; });

// --- Pierre blanche et nacre ---
const PEARL = [0xf4e9f6, 0xdff4f2];
const silverFloor: Tile['at'] = (x, y) => {
  const row = y >> 4, u = x + (row & 1) * 8, a = u % 16, b = y % 16, slab = ((u % 64) >> 4) + row * 5, r = rnd(x, y, 51);
  if (a === 0 || b === 0) return 0x8ea4bf;
  if (a === 15 || b === 15) return 0xa9bbd0;
  // Quelques dalles portent une vague gravee.
  if (slab % 7 === 2 && a > 2 && a < 13 && Math.abs(b - 8 - Math.round(Math.sin((a - 2) / 10 * Math.PI * 2) * 2)) < 0.6) return 0x9fb4cc;
  if (r > 0.975) return PEARL[0];
  if (r > 0.955) return PEARL[1];
  if (a === 1 || b === 1) return 0xe6eef6;
  return slab & 1 ? 0xd3e0ec : 0xcad8e7;
};
/** Appareil de pierre. `top` : rebord et frise de vagues. `fall` : la pierre s'assombrit en plongeant vers la fosse. */
const silverWall = (top: boolean, fall: boolean, dark: number): Tile['at'] => (x, y) => {
  const shade = (c: number) => { const k = (fall ? 1 - y / 40 : 1) * dark; return [16, 8, 0].reduce((n, s) => n | Math.round((c >> s & 255) * k) << s, 0); };
  if (top && y < 3) return shade([0xf0f5fa, 0xc9d6e4, 0x7f97b4][y]);
  if (top && y >= 4 && y < 11) {
    if (y === 4 || y === 10) return shade(0x5d7696);
    const crest = 7.5 + Math.sin(x / 16 * Math.PI * 2) * 2;
    return shade(y > crest ? 0x6fa3c8 : y > crest - 1 ? 0xffffff : 0xdfe9f3);
  }
  const row = y >> 3, u = x + (row & 1) * 8, a = u % 16, b = y % 8;
  if (b === 7 || a === 0) return shade(0x6d84a3);
  if (b === 0 || a === 1) return shade(0xc9d6e4);
  if (fall && y > 26 && rnd(x >> 1, y, 55) > 0.82) return shade(0xe58aa6);
  return shade(rnd(u >> 4, row, 52) > 0.5 ? 0xb4c5d9 : 0xa7b9ce);
};
const silverTop: Tile['at'] = (x, y) => {
  const row = y >> 3, a = (x + (row & 1) * 8) % 16, b = y % 8;
  return b === 7 || a === 0 ? 0x5d7696 : b === 0 ? 0x9fb4cc : rnd(x, y, 56) > 0.93 ? 0x8ea4bf : 0x7f97b4;
};
/** Fosse sans fond : bleu presque noir, quelques lueurs qui remontent. */
const trench: Tile['at'] = (x, y) => {
  const s = Math.PI * 2 / 96, m = Math.sin(x * s * 2 + Math.sin(y * s * 2) * 1.5) + Math.sin(y * s * 3 + Math.cos(x * s) * 2), r = rnd(x, y, 54);
  if (r > 0.997) return 0x9fd8ff;
  if (r > 0.993) return 0x3f6fa8;
  return m > 1.3 ? 0x12305a : m > 0.5 ? 0x0d2448 : m > -0.5 ? 0x091a36 : 0x061228;
};
/** Colonne cannelee, chapiteau et base. */
const column = tile(16, 30, (x, y) => {
  const wide = y < 4 || y > 25, l = wide ? 1 : 3, r = wide ? 14 : 12;
  if (x < l || x > r) return null;
  if (x === l || x === r || y === 0 || y === 29 || y === 3 || y === 26) return 0x4a5f80;
  if (wide) return y === 1 || y === 27 ? 0xf0f5fa : x > 10 ? 0x9fb4cc : 0xd3e0ec;
  if ((x - l) % 3 === 0) return x > 8 ? 0x7f97b4 : 0xa9bbd0;
  return x < 6 ? 0xf0f5fa : x > 9 ? 0xb4c5d9 : rnd(x, y, 57) > 0.94 ? PEARL[0] : 0xdbe6f0;
});
const BASIN = art({ k: 0x4a5f80, s: 0xd3e0ec, S: 0xf0f5fa, d: 0x9fb4cc, w: 0x6fb6e0, W: 0xc8f0ff }, [
  '................', '................', '................', '................', '................',
  '..kkkkkkkkkkkk..', '.kSSSSSSSSSSSSk.', '.kswwwwWWwwwwdk.', '.ksswwwwwwwwddk.', '..kssssssdddk...',
  '...kkssssddkk...', '.....kssdk......', '.....ksSdk......', '....kssssdk.....', '...kkkkkkkkk....', '................',
]);

// --- Basalte et signes bleus ---
const GLOW = [0x1f7f9f, 0x48e0ff, 0xb8f4ff];
const basaltFloor: Tile['at'] = (x, y) => {
  const a = x % 16, b = y % 16, slab = (x >> 4) + (y >> 4) * 4, r = rnd(x, y, 61), d = Math.hypot(a - 7.5, b - 7.5);
  if (a === 0 || b === 0) return 0x0e131e;
  if (a === 15 || b === 15) return 0x161d2c;
  // Un anneau de signes sur une dalle sur seize, a peine allume.
  if (slab === 9 && Math.abs(d - 5) < 0.5 && rnd(Math.round(Math.atan2(b - 7.5, a - 7.5) * 3), 0, 62) > 0.3) return GLOW[0];
  if (r > 0.985) return 0x3a4763;
  return rnd(x >> 2, y >> 2, 63) > 0.7 ? 0x242d42 : slab & 1 ? 0x1e2638 : 0x1b2233;
};
/** Orgues de basalte : prismes verticaux, eclats et fentes qui luisent. */
const basaltWall = (top: boolean, dark: number): Tile['at'] => (x, y) => {
  const shade = (c: number) => [16, 8, 0].reduce((n, s) => n | Math.round((c >> s & 255) * dark) << s, 0);
  if (top && y < 3) return shade([0x4a5878, 0x2b3650, 0x0e131e][y]);
  const a = x % 8, col = x >> 3, crack = Math.floor(rnd(col, 0, 64) * 28) + 2;
  if (y === crack || y === (crack + 13) % 32) return a === 0 ? 0x0e131e : rnd(col, y, 65) > 0.75 ? GLOW[0] : shade(0x0e131e);
  if (a === 0) return shade(0x0b0f18);
  if (a === 1) return shade(0x3a4763);
  if (a === 7) return shade(0x141a27);
  return shade(rnd(x, y >> 1, 66) > 0.9 ? 0x2b3650 : rnd(col, y >> 3, 67) > 0.5 ? 0x222b3f : 0x1e2638);
};
const basaltTop: Tile['at'] = (x, y) => { const r = rnd(x >> 1, y >> 1, 68); return r > 0.85 ? 0x2b3650 : r < 0.2 ? 0x121826 : 0x1b2233; };
const crystal = tile(16, 24, (x, y) => {
  // Trois aiguilles, la plus haute au milieu.
  const spikes: [number, number, number][] = [[8, 1, 3.2], [4, 9, 2.4], [12, 7, 2.4]];
  for (const [cx, tip, half] of spikes) {
    const w = Math.min(half, (y - tip) * 0.5);
    if (y >= tip && y < 22 && Math.abs(x + 0.5 - cx) <= w) {
      const side = x + 0.5 - cx;
      return Math.abs(side) > w - 1 ? 0x1a6a8a : side < -0.5 ? GLOW[2] : side < 0.6 ? GLOW[1] : 0x2aa8d8;
    }
  }
  if (y >= 20 && x > 1 && x < 14) return y === 20 ? 0x3a4763 : 0x1b2233;
  return null;
});
const glyph = tile(16, 16, (x, y) => {
  const d = Math.hypot(x - 7.5, y - 7.5), t = Math.atan2(y - 7.5, x - 7.5);
  if (d > 7.4) return null;
  if (d > 6.4) return GLOW[1];
  if (d > 5.6) return null;
  // Une vague a l'interieur de l'anneau, et quatre traits.
  if (Math.abs(y - 7.5 - Math.sin((x - 2) / 11 * Math.PI * 2) * 1.6) < 0.7 && d < 5) return GLOW[2];
  if (d > 3.6 && Math.abs(Math.sin(t * 2)) < 0.18) return GLOW[0];
  return null;
});
const URN = art({ k: 0x0b0f18, b: 0x2a6a9a, B: 0x48a0d0, d: 0x173a5a, g: 0x48e0ff }, [
  '................', '................', '................', '.....kkkkkk.....', '....kBbbbbdk....', '.....kbbbdk.....',
  '....kBbbbbdk....', '...kBBbgbbbdk...', '...kBbgggbbdk...', '...kBbbgbbbdk...', '...kBbbbbbddk...', '....kBbbbbdk....',
  '.....kbbbdk..k..', '......kkkk..kdk.', '...........kbdk.', '............kk..',
]);
/** Dalle ronde qui flotte a maree haute, couverte d'algues ; noyee, on n'en voit plus que l'ombre. */
const disc = (x: number, y: number): number | null => {
  const d = Math.hypot(x - 7.5, y - 7.5);
  if (d > 7.6) return null;
  if (d > 6.6) return rnd(x, y, 69) > 0.5 ? 0x3f8a5a : 0x2f6a48;
  if (d > 5.8) return 0x4a5878;
  return Math.abs(x - y) < 1 || Math.abs(x + y - 15) < 1 ? 0x5d6c8c : rnd(x, y, 70) > 0.9 ? 0x8a98b8 : 0x6f7e9e;
};
const CONCH = (p: number, P: number) => art({ k: 0x0b0f18, w: 0xf2e6d8, W: 0xc8b49c, p, P, s: 0x3a4763, S: 0x5d6c8c, d: 0x1b2233 }, [
  '................', '.......kk.......', '......kwwk......', '.....kwWwwk.....', '....kwWppwwk....', '...kwWpPPpwwk...', '...kwwpPPpWwk...', '..kwwWppppWwwk..',
  '..kwWwwppwwWwk..', '...kwwWwwWwwk...', '....kkwwwwkk....', '......kkkk......', '....ssssssss....', '...sSSSSSSSSs...', '...ssssssssss...', '....dddddddd....',
]);

export const TEMPLES: Record<string, Tile> = {
  'temple-argent-sol': tile(64, 64, silverFloor), 'temple-argent-falaise': tile(32, 32, silverWall(true, true, 1)), 'temple-argent-paroi': tile(32, 32, silverWall(false, true, 0.55)),
  'temple-argent-roc-sol': tile(32, 32, silverTop), 'temple-argent-roc-falaise': tile(32, 32, silverWall(true, false, 1)), 'temple-argent-roc-paroi': tile(32, 32, silverWall(false, false, 0.92)),
  'temple-argent-b': BASIN, 'colonne-nacre': column, fosse: tile(96, 96, trench),
  'temple-abysses-sol': tile(64, 64, basaltFloor), 'temple-abysses-falaise': tile(32, 32, basaltWall(true, 1)), 'temple-abysses-paroi': tile(32, 32, basaltWall(false, 0.8)),
  'temple-abysses-roc-sol': tile(32, 32, basaltTop), 'temple-abysses-roc-falaise': tile(32, 32, basaltWall(true, 1.15)), 'temple-abysses-roc-paroi': tile(32, 32, basaltWall(false, 1)),
  'temple-abysses-b': URN, 'cristal-abysses': crystal, 'glyphe-abysses': glyph,
  'radeau-temple': tile(16, 16, disc), 'radeau-noye-temple': tile(16, 16, (x, y) => { const c = disc(x, y); return c === null || (x + y) % 2 ? null : 0x10243a; }),
  // Vieilles marches decouvertes par l'eau basse, encore luisantes.
  'sel-temple': tile(16, 16, (x, y) => { const b = y % 5; return b === 4 ? 0x0e131e : b === 0 ? 0x5d6c8c : rnd(x, y, 71) > 0.88 ? 0x3f8a5a : rnd(x, y, 72) > 0.95 ? GLOW[0] : 0x2b3650; }),
  'vanne-haute-temple': CONCH(GLOW[1], GLOW[2]), 'vanne-basse-temple': CONCH(0xc87890, 0xf0b8c8),
};
