/**
 * Dessins originaux des arenes, traces point par point : ils ne viennent d'aucun jeu, donc pas du pack a importer.
 * Memes noms que les textures `sol/` du pack. Sans navigateur, pour pouvoir etre controles par les tests.
 */
import { FLORA } from './flore.ts';
import { NATURE } from './nature.ts';
import { SEABED } from './seabed.ts';
import { TEMPLES } from './temples.ts';

export interface Tile { w: number; h: number; /** Couleur 0xrrggbb, ou null : transparent. */ at: (x: number, y: number) => number | null }

/** Hasard fixe, de 0 a 1. */
const rnd = (x: number, y: number, k = 0): number => { let n = Math.imul(x + 11, 374761393) ^ Math.imul(y + 7, 668265263) ^ Math.imul(k + 3, 1274126177); n = Math.imul(n ^ (n >>> 13), 1103515245); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const tile = (w: number, h: number, at: Tile['at']): Tile => ({ w, h, at });
/** Dessin en lettres, une couleur par lettre. `.` : transparent, ou la couleur du fond. */
const art = (colors: Record<string, number>, rows: string[], back?: Tile['at']): Tile => tile(16, rows.length, (x, y) => { const c = rows[y][x]; return c === '.' || c === undefined ? back?.(x, y) ?? null : colors[c]; });
/** Planche de bords 32x32 (voir corner dans terrain.ts) : distance au bord, negative dehors. */
const rim = (x: number, y: number): number => y >= 16 ? 31 - y : x >= 16 ? Math.max(x - 16, y) : Math.min(x, y) + (x + y < 3 ? -1 : 0);
const pick = (list: number[], t: number): number => list[Math.max(0, Math.min(list.length - 1, Math.floor(t * list.length)))];

// --- Poison et Eau : station de pompage rongee par le sel ---
const toxic: Tile['at'] = (x, y) => {
  const wave = Math.round(Math.sin((x + y * 0) / 32 * Math.PI * 2 + Math.floor(y / 8) * 2.1) * 1.4), r = ((y + wave) % 8 + 8) % 8, skip = rnd(x >> 2, Math.floor(y / 8), 1);
  if (r === 2 && skip > 0.45) return 0xb48be0;
  if (r === 3 && skip > 0.3) return 0x8d5fc6;
  return r > 5 ? 0x6b3fa6 : 0x7549b0;
};
const deckTile: Tile['at'] = (x, y) => {
  const a = x % 16, b = y % 16, salt = rnd(x, y, 2);
  if (a === 0 || b === 0) return 0x8db3ad;
  if (a === 15 || b === 15) return 0xa5c8c0;
  if ((a === 3 || a === 12) && (b === 3 || b === 12)) return 0x7fa39d;
  return salt > 0.965 ? 0xffffff : salt > 0.93 ? 0xdff2ea : a === 1 || b === 1 ? 0xd9ede4 : (x >> 4) + (y >> 4) & 1 ? 0xc3ddd4 : 0xcbe4db;
};
const pier = (top: boolean): Tile['at'] => (x, y) => {
  if (top && y < 3) return [0xe9f7f0, 0xb9d6cd, 0x6f9590][y];
  const a = x % 16, pipe = a > 4 && a < 11;
  if (pipe) return y % 16 === 8 || y % 16 === 9 ? 0x2f4a50 : pick([0x8fb0b0, 0x6f9296, 0x567980, 0x46656d], (a - 5) / 6);
  return y > 24 ? pick([0x5a3a86, 0x4a3072], rnd(x >> 1, y)) : rnd(x, y, 3) > 0.9 ? 0x54767b : 0x3d5a60;
};

// --- Sol et Plante : serre creusee dans la terre ---
const brick: Tile['at'] = (x, y) => {
  const row = y >> 2 >> 1, a = (x + (row & 1 ? 8 : 0)) % 16, b = y % 8;
  if (b === 7 || a === 15) return 0x9c6340;
  if (b === 0 || a === 0) return 0xe0a577;
  return rnd(x, y, 4) > 0.9 ? 0xb9794f : rnd((x + (row & 1 ? 8 : 0)) >> 4, row, 5) > 0.5 ? 0xcf9163 : 0xc88758;
};
const soil: Tile['at'] = (x, y) => { const r = rnd(x, y, 6); return r > 0.97 ? 0x8a6a4a : r > 0.9 ? 0x4a3020 : r < 0.05 ? 0x5d7a34 : rnd(x >> 1, y >> 1, 7) > 0.8 ? 0x5c3e2a : 0x553826; };
const strata = (top: boolean): Tile['at'] => (x, y) => {
  if (top) {
    // Herbe qui retombe, plus ou moins longue.
    const hang = 4 + Math.floor(rnd(x % 32, 0, 8) * 4) - (x % 3 ? 0 : 2);
    if (y <= hang) return y === 0 ? 0xa6dc6a : y === hang ? 0x3f7a30 : pick([0x83c850, 0x62a83e], rnd(x, y, 9));
  }
  const line = y + Math.round(Math.sin(x / 32 * Math.PI * 4) * 1.5), band = Math.floor(line / 7), root = Math.abs(x % 32 - 9 - Math.round(Math.sin(y / 4) * 2));
  if (root === 0 && y > 4 && y < 26) return 0xb08a5c;
  if (rnd(x >> 1, y >> 1, 10) > 0.965) return 0xc7b299;
  if (line % 7 === 0) return 0x6b4429;
  return [0x93603a, 0xa87146, 0x855433, 0x9d6940, 0x7a4b2d][((band % 5) + 5) % 5];
};
const loam: Tile['at'] = (x, y) => {
  if (x === 0 || y === 0) return 0x3d2819;
  const r = y % 5, shoot = rnd(x >> 2, y / 5 | 0, 11) > 0.55 && x % 4 === 1;
  if (shoot && r === 1) return 0x8fd65a;
  if (shoot && r === 2) return 0x5d9c3a;
  return r === 0 ? 0x472e1d : r === 3 ? 0x7d5638 : 0x654229;
};
const meadow: Tile['at'] = (x, y) => { const r = rnd(x, y, 12); return r > 0.85 ? 0x8ddc62 : r < 0.15 ? 0x49a044 : 0x66be50; };
const FLOWER = ['................', '...a........b...', '..aca......bcb..', '...a........b...', '...g........g...', '................', '.......b........', '......bcb.......', '.......b........', '.......g........', '..b.............', '.bcb.......a....', '..b.......aca...', '..g........a....', '...........g....', '................'];
const sand: Tile['at'] = (x, y) => { const r = (y + Math.round(Math.sin(x / 16 * Math.PI * 2) * 2) + 16) % 5; return rnd(x, y, 13) > 0.95 ? 0xfff0c4 : r === 0 ? 0xc79a56 : r === 1 ? 0xf2d595 : 0xe2bd76; };

// --- Spectre et Tenebres : manoir suspendu au-dessus du vide ---
const slab: Tile['at'] = (x, y) => {
  const a = x % 16, b = y % 16, odd = (x >> 4) + (y >> 4) & 1;
  if (a === 0 || b === 0) return odd ? 0x8d84ac : 0x766d95;
  if (a === 15 || b === 15) return 0x3a3352;
  if (Math.abs(a - 8) + Math.abs(b - 8) === 4) return odd ? 0x857ca4 : 0x544c70;
  return rnd(x, y, 14) > 0.94 ? (odd ? 0x645b82 : 0x4d4568) : odd ? 0x71688f : 0x5b5278;
};
const facade = (top: boolean): Tile['at'] => (x, y) => {
  if (top && y < 4) return [0xa79fc4, 0x7f769f, 0x5c5379, 0x2e2844][y];
  const a = x % 16, b = y % 16;
  // Fenetres en ogive, parfois eclairees.
  if (a > 4 && a < 11 && b > 4 && b < 14 && !(b === 5 && (a < 7 || a > 8))) return a === 7 || b === 9 ? 0x2a2340 : rnd(x >> 4, 0, 15) > 0.5 ? 0xf2c66a : 0x352d52;
  return a === 0 || a === 15 ? 0x3f3759 : rnd(x >> 1, y, 16) > 0.85 ? 0x53497a : 0x494068;
};
const abyss: Tile['at'] = (x, y) => {
  const s = Math.PI * 2 / 96, mist = Math.sin(x * s * 2 + Math.sin(y * s) * 2) + Math.sin(y * s * 3 + Math.cos(x * s) * 1.5), star = rnd(x, y, 17);
  return star > 0.9975 ? 0xd9c8ff : star > 0.995 ? 0x7d68b8 : mist > 1.35 ? 0x35255c : mist > 0.7 ? 0x281c48 : mist > -0.4 ? 0x1d1537 : 0x161029;
};
/** Dalle ronde gravee d'un croissant ou d'un soleil noir. */
const seal = (moon: boolean, lit: boolean): Tile => tile(16, 16, (x, y) => {
  const d = Math.hypot(x - 7.5, y - 7.5), ink = moon ? (lit ? 0xfff6c8 : 0xd8c98a) : lit ? 0xf0a8ff : 0xa873d6, back = moon ? (lit ? 0x8f7a34 : 0x4a4258) : lit ? 0x7a2f96 : 0x3a2a56;
  if (d > 7.6) return null;
  if (d > 6.4) return ink;
  const sign = moon ? d < 4.6 && Math.hypot(x - 9.6, y - 6.2) > 3.9 : Math.abs(d - 3.2) < 0.9 || d < 1.2;
  return sign ? ink : back;
});

const PAD = { g: 0x4fa552, G: 0x7cd06c, d: 0x2f7a44, l: 0xa9ea8c };
const lily: Tile['at'] = (x, y) => { const dx = x - 7.5, dy = y - 7.5, d = Math.hypot(dx, dy); if (d > 7.9 || (dx > 1 && Math.abs(dy - dx * 0.2) < dx * 0.28)) return null; return d > 6.8 ? PAD.d : d > 5.8 ? PAD.l : Math.abs(Math.sin(Math.atan2(dy, dx) * 4)) < 0.16 ? PAD.G : PAD.g; };
const VALVE = ['......rrrr......', '....rrRRRRrr....', '...rR..rr..Rr...', '..rR...rr...Rr..', '..r....rr....r..', '.rR....ww....Rr.', '.rrrrrwWWwrrrrr.', '.rR....ww....Rr.', '..r....rr....r..', '..rR...rr...Rr..', '...rR..rr..Rr...', '....rrRRRRrr....', '......rrrr......', '......kPpk......', '......kPpk......', '.....kkkkkk.....', '.....kPPppk.....', '....kkkkkkkk....'];
const CANDLE = { f: 0xfff2a8, F: 0xffa640, w: 0xf4ecd8, W: 0xcbbfa6, k: 0x2b2540, m: 0x8a7fae, M: 0x5f5584 };
const IRON = { k: 0x241d3a, m: 0x8f86b4, M: 0x5c5282, b: 0xb7f0ff, B: 0x6cb4ff };

// --- Normal et Combat : dojo ---
const tatami: Tile['at'] = (x, y) => {
  const long = y < 16, a = long ? x : x % 16, w = long ? 32 : 16, b = y % 16;
  if (b < 1 || b > 14 || (!long && (a < 1 || a > 14)) || (long && (a === 0 || a === w - 1))) return 0x3f5a44;
  return (long ? b : a) % 2 ? (rnd(x, y, 21) > 0.8 ? 0xc3bd78 : 0xd2cc8a) : rnd(x, y, 21) > 0.85 ? 0xb9b46e : 0xcac480;
};
const roofTile: Tile['at'] = (x, y) => { const a = (x + (y >> 3 & 1) * 4) % 8, b = y % 8; return b === 7 ? 0x2c1c17 : a === 0 ? 0x36231c : b === 0 ? 0x654335 : a < 3 ? 0x573a2d : 0x4a2f24; };
const panel = (top: boolean): Tile['at'] => (x, y) => {
  if (top && y < 5) return [0xb9794a, 0x9b5f38, 0x7d4a2c, 0x7d4a2c, 0x3b2218][y];
  const a = x % 16, b = y % 16;
  return a < 2 ? 0x7d4a2c : a === 2 || a === 15 ? 0x5a3420 : b === 6 || b === 7 ? 0x8b5633 : a === 8 || b === 14 ? 0xb99c74 : rnd(x, y, 22) > 0.94 ? 0xe2d6bb : 0xf1e8d0;
};
// --- Feu et Electrik : centrale au-dessus de la lave ---
const plating: Tile['at'] = (x, y) => {
  const a = x % 16, b = y % 16, warm = rnd(x, y, 23);
  if (a === 0 || b === 0) return 0x7d7483;
  if (a === 15 || b === 15) return 0x2f2a36;
  if ((a === 2 || a === 13) && (b === 2 || b === 13)) return 0xc98a4a;
  if ((a + b) % 6 === 0 && a > 4 && a < 12 && b > 4 && b < 12) return 0x655d6c;
  return warm > 0.93 ? 0x5d5160 : (x >> 4) + (y >> 4) & 1 ? 0x504957 : 0x4a4351;
};
const boiler = (top: boolean): Tile['at'] => (x, y) => {
  if (top && y < 4) return [0xe0a060, 0xb8763c, 0x8a5028, 0x2a2029][y];
  const b = y % 16;
  if (b > 5 && b < 12) return b === 6 ? 0xf0b878 : b === 11 ? 0x6b3a20 : x % 16 === 7 || x % 16 === 8 ? 0x7d4726 : pick([0xd08c50, 0xb8743c, 0x9a5c30], (b - 7) / 4);
  return y > 26 ? pick([0xc2481c, 0x8c3018], rnd(x, y, 24)) : rnd(x >> 1, y, 25) > 0.85 ? 0x4a4250 : 0x3a3340;
};
// --- Acier et Psy : rails suspendus dans l'ether ---
const steel: Tile['at'] = (x, y) => {
  const a = x % 16, b = y % 16;
  if (a === 0 || b === 0) return 0xe4ecf6;
  if (a === 15 || b === 15) return 0x6d7a92;
  if ((a === 3 || a === 12) && (b === 3 || b === 12)) return 0x7f8da6;
  return (a - b + 32) % 16 < 2 ? 0xc6d2e2 : rnd(x >> 2, y, 26) > 0.8 ? 0xa4b2c8 : 0xafbccf;
};
const hull = (top: boolean): Tile['at'] => (x, y) => top && y < 3 ? [0xf2f7ff, 0xb9c6da, 0x55627c][y] : x % 16 === 0 ? 0x4a566f : y % 16 === 9 ? 0xc77be0 : y % 16 === 10 ? 0x8a4ab0 : rnd(x, y >> 1, 27) > 0.85 ? 0x76849d : 0x68768f;
const ether: Tile['at'] = (x, y) => {
  const s = Math.PI * 2 / 96, r = Math.sin(Math.sin(x * s) * 4 + Math.sin(y * s) * 4 + Math.sin((x + y) * s) * 2);
  return rnd(x, y, 28) > 0.997 ? 0xffd8ff : r > 0.9 ? 0x6a4396 : r > 0.55 ? 0x47307a : r > -0.5 ? 0x33265f : 0x2a1f4e;
};
const POLES = { rouge: [0xff9a80, 0xe2503c, 0x8e2430], bleu: [0x9ad4ff, 0x3f86e0, 0x24408e] } as const;
/** Rail et ses fleches : elles ne disent pas le sens, qui depend du joueur ; les filets de lumiere le montrent. */
const rail = (pole: keyof typeof POLES, flat: boolean): Tile => tile(16, 16, (x, y) => { const [a, b] = flat ? [x, y] : [y, x], [hi, mid, low] = POLES[pole]; return b === 3 || b === 12 ? hi : b === 4 || b === 13 ? low : a % 8 < 2 && b > 4 && b < 12 ? mid : null; });
const MAGNET = ['................', '..wwww....wwww..', '..wWWw....wWWw..', '..kkkk....kkkk..', '..hmmk....hmmk..', '..hmmk....hmmk..', '..hmmk....hmmk..', '..hmmk....hmmk..', '..hmmmk..hmmmk..', '..hmmmmhhmmmmk..', '...hmmmmmmmmk...', '....hmmmmmmk....', '.....kkkkkk.....', '................', '................', '................'];
const magnet = (pole: keyof typeof POLES): Tile => { const [h, m, k] = POLES[pole]; return art({ h, m, k, w: 0xffffff, W: 0xd5dde8 }, MAGNET); };
// --- Glace et Dragon ---
const snow: Tile['at'] = (x, y) => { const r = rnd(x, y, 29), d = Math.sin((x + y * 2) / 32 * Math.PI * 2); return r > 0.96 ? 0xffffff : r < 0.05 ? 0xc4dcf0 : d > 0.7 ? 0xe0eef9 : 0xeef6fd; };
const icy: Tile['at'] = (x, y) => {
  const a = x % 16, b = y % 16;
  if (a === 0 || b === 0) return 0xa6dcf4;
  const g = (a + b) % 16;
  return g === 5 || g === 6 ? 0xe6faff : g === 8 ? 0xcdf0fc : rnd(x >> 1, y >> 1, 30) > 0.93 ? 0x9ad2f0 : (x >> 4) + (y >> 4) & 1 ? 0x86c8ea : 0x8fcfee;
};
const glacier = (top: boolean): Tile['at'] => (x, y) => {
  if (top && y < 5 + Math.floor(rnd(x >> 1, 0, 31) * 5)) return y < 4 ? 0xf4faff : 0xcfe6f7;
  const v = (x * 3 + y) % 32;
  return v < 2 ? 0xd6f2ff : v < 5 ? 0x8cc4ea : v > 27 ? 0x3c74b4 : rnd(x >> 2, y >> 3, 32) > 0.6 ? 0x5f9fd6 : 0x528fca;
};
const aurora: Tile['at'] = (x, y) => {
  const s = Math.PI * 2 / 96, band = y - 30 - Math.sin(x * s) * 12 - Math.sin(x * s * 3) * 4, two = y - 72 - Math.cos(x * s) * 9 - Math.sin(x * s * 2) * 5;
  if (band > 0 && band < 18) return pick([0x7dffc8, 0x4fd6ae, 0x379a9c, 0x2a6a88, 0x1f4a70], band / 18);
  if (two > 0 && two < 13) return pick([0xc79aff, 0x8f6ad6, 0x5a4aa0, 0x32397c], two / 13);
  return rnd(x, y, 33) > 0.994 ? 0xffffff : 0x122446;
};
const STONE = { k: 0x1f2c4c, s: 0x7d93b8, S: 0xb4c6e0, d: 0x556a92, e: 0xff7a3c, f: 0xffd25a, h: 0xe8f1fb };
const HEAD = ['........h..h....', '.......kSkkSk...', '......kSSSSsk...', '....kkSSSSSsdk..', '..kkSSeeSSssdkh.', '.kSSSSkeSSssdSk.', 'fkSSSSSSSsssdsk.', 'ekkkkkSSsssddhk.', 'f.h.hkSssssdsk..', '.kkkkkssssddSkh.', '..kSSssssddssk..', '...kkkksssdssdk.', '.....kSSssdddsk.', '....kSSsssdsssdk', '...kkkkkkkkkkkkk', '...kddddddddddk.', '...kkkkkkkkkkkk.'];
const FRONT = ['...h........h...', '..kSk......kSk..', '..kSSk.kk.kSSk..', '..kSSSkSSkSSsk..', '..kSSSSSSSSssk..', '..kSeeSSSSeesk..', '..kSkeSSSSeksk..', '...kSSSSSSssk...', '...kSkSSSSksk...', '...kkffffffkk...', '....kfeeeefk....', '....kkfeefkk....', '...kSSkffkssk...', '..kSSSskksssdk..', '..kkkkkkkkkkkk..', '..kddddddddddk..', '..kkkkkkkkkkkk..'];
const BACK = FRONT.map((r, y) => y > 4 && y < 12 ? ['..kSSSsddsSSsk..', '..kSSssddssSsk..', '...kSssddsssk...', '...kSssddsssk...', '...kSssddsssk...', '....kssddssk....', '....kssddssk....'][y - 5] : y === 12 ? '...kSSsddsssk...' : r);

// --- Maisons et immeubles ---
const tone = (c: number, k: number): number => [16, 8, 0].reduce((n, s) => n | Math.max(0, Math.min(255, Math.round((c >> s & 255) * k))) << s, 0);
const planks = (c: number): Tile => tile(32, 32, (x, y) => { const row = y >> 3, a = (x + row * 13) % 32, v = rnd(row, (x + row * 13) >> 5, 40); return y % 8 === 7 ? tone(c, 0.78) : a === 0 ? tone(c, 0.8) : y % 8 === 0 ? tone(c, 1.08) : rnd(x >> 2, y, 41) > 0.86 ? tone(c, 0.93) : tone(c, 0.97 + v * 0.06); });
const tiles = (c: number, d: number): Tile => tile(32, 32, (x, y) => { const a = x % 16, b = y % 16, e = (x >> 4) + (y >> 4) & 1 ? c : d; return !a || !b ? tone(e, 1.07) : a === 15 || b === 15 ? tone(e, 0.82) : e; });
const carpet = (c: number): Tile => tile(32, 32, (x, y) => (x + y) % 8 === 0 && (x - y + 32) % 8 === 0 ? tone(c, 1.18) : rnd(x, y, 42) > 0.8 ? tone(c, 0.94) : (x ^ y) & 1 ? c : tone(c, 1.03));
const slabs = (c: number): Tile => tile(32, 32, (x, y) => { const row = y >> 4, a = (x + row * 8) % 16, b = y % 16, v = rnd((x + row * 8) >> 4 & 1, row, 43); return !a || !b ? tone(c, 0.72) : a === 1 || b === 1 ? tone(c, 1.1) : rnd(x, y, 44) > 0.9 ? tone(c, 0.9) : tone(c, 0.95 + v * 0.1); });
/** Mur de 34 de haut : moulure, papier ou revetement, plinthe. */
const papered = (c: number, base: number, at: (x: number, y: number) => number | null = () => null): Tile => tile(32, 34, (x, y) => y < 3 ? tone(base, [1.25, 1.05, 0.75][y]) : y > 28 ? tone(base, y === 29 ? 1.3 : y === 33 ? 0.7 : 1) : y === 28 ? tone(c, 0.82) : at(x, y) ?? c);
const striped = (c: number, base: number) => papered(c, base, (x, y) => x % 8 < 2 ? tone(c, 0.94) : x % 8 === 5 && y % 8 === 4 ? tone(c, 1.07) : null);

// --- Ligue Pokemon : marbre, or et lumiere, une ambiance par gardien ---
const GOLD = [0x6e4612, 0xa8741e, 0xd4a640, 0xf2c94c, 0xfff0a0];
const gold = (t: number): number => pick(GOLD, t);
/** Dalles a joints dores, losange incruste au centre de chaque case. */
const inlaid = (c: number, line: number, vein: number): Tile => tile(32, 32, (x, y) => {
  const a = x % 16, b = y % 16;
  if (!a || !b) return !a && !b ? tone(line, 1.3) : line;
  if (Math.abs(a - 8) + Math.abs(b - 8) === 6) return tone(line, 0.92);
  if (Math.abs(a - 8) + Math.abs(b - 8) < 2) return tone(line, 1.15);
  const v = Math.abs(Math.sin(x * 0.31 + y * 0.83 + Math.sin(y * 0.27 + x * 0.05) * 2.4));
  return v < 0.05 ? vein : v < 0.11 ? tone(c, 0.96) : rnd(x, y, 60) > 0.93 ? tone(c, 1.03) : c;
});
/** Tapis de velours a motif dore. */
const velvet = (c: number, motif: number): Tile => tile(32, 32, (x, y) => {
  const a = x % 8, b = y % 8;
  if (Math.abs(a - 4) + Math.abs(b - 4) === 2) return motif;
  if (a === 4 && b === 4) return tone(motif, 1.2);
  return (x + y) & 1 ? c : tone(c, rnd(x, y, 61) > 0.85 ? 0.9 : 1.05);
});
/** Mur noble : pilastre dore toutes les deux cases, frise, panneau en creux. */
const hall = (c: number, trim: number, inner: (x: number, y: number) => number | null = () => null): Tile => tile(32, 34, (x, y) => {
  if (y < 2) return tone(trim, y ? 1 : 1.3);
  if (y === 2 || y === 31) return tone(trim, 0.6);
  if (y > 31) return tone(trim, 0.85);
  const p = x % 32;
  if (p < 3) return p === 1 ? tone(trim, 1.25) : tone(trim, 0.85);
  if (y < 6) return (x + (y & 1) * 2) % 4 < 2 ? trim : tone(trim, 0.7);
  if (y === 6) return tone(trim, 0.6);
  if ((p === 6 || p === 29) && y > 9 && y < 28 || (y === 10 || y === 27) && p > 5 && p < 30) return tone(trim, 0.95);
  return inner(x, y) ?? (rnd(x, y, 62) > 0.92 ? tone(c, 0.96) : c);
});
const LIGUE: Record<string, Tile> = {
  'piece-marbre-royal': inlaid(0xf1ece4, 0xc9a24a, 0xcfc6c0),
  'piece-tapis-royal': velvet(0x8e1a2a, 0xd4a640),
  'piece-basalte': tile(32, 32, (x, y) => { const d = Math.hypot(x % 32 - 15.5, y % 32 - 15.5); return Math.abs(d - 12) < 0.6 || Math.abs(d - 6.5) < 0.5 ? 0x8c6a3c : !(x % 16) || !(y % 16) ? 0x1a171c : rnd(x, y, 63) > 0.9 ? 0x3a3438 : 0x2e2a2e; }),
  'piece-tapis-bronze': velvet(0x5a3a1e, 0xc08a40),
  'piece-circuit': tile(32, 32, (x, y) => { const a = x % 32, b = y % 32; if ((b === 6 && a < 22) || (a === 21 && b > 6 && b < 26) || (b === 25 && a > 21) || (a === 9 && b > 14)) return 0x3fe0ff; if (Math.hypot(a - 21, b - 6) < 2.2 || Math.hypot(a - 9, b - 14) < 2.2) return 0xb8f6ff; return !(x % 16) || !(y % 16) ? 0x1e2a4c : 0x121a32; }),
  'piece-tapis-cyan': velvet(0x154a86, 0x6fe8ff),
  'piece-crypte': tile(32, 32, (x, y) => { const a = x % 16, b = y % 16, rune = rnd(x >> 4, y >> 4, 64) > 0.55; if (!a || !b) return 0x16121c; if (rune && ((Math.abs(Math.hypot(a - 8, b - 8) - 4) < 0.6 && (a + b) % 3) || (a === 8 && b > 4 && b < 12))) return 0x6dff9a; return rnd(x, y, 65) > 0.9 ? 0x3a3046 : 0x2c2436; }),
  'piece-tapis-poison': velvet(0x3c1f56, 0x6dff9a),
  'piece-dalle-temple': inlaid(0x7a2c22, 0xd4a640, 0x5e1e18),
  'piece-tapis-or': velvet(0xb07a1e, 0xfff0a0),
  'piece-ciel': tile(32, 32, (x, y) => { const r = rnd(x, y, 66); return r > 0.985 ? 0xffffff : r > 0.97 ? 0xa8b8ff : r > 0.955 ? 0x4a5aa8 : (x + y) % 32 === 0 ? 0x1c2a5c : 0x0e1638; }),
  'piece-tapis-aurore': velvet(0xd8dcef, 0x8fa8ff),
  'mur-palais': hall(0xf2ead8, 0xd4a640),
  'mur-obsidienne': hall(0x2a2430, 0x9a7440, (x, y) => y === 18 ? 0x5a4630 : null),
  'mur-circuit': hall(0x18223e, 0x3fa8d0, (x, y) => (y === 18 && x % 32 > 6 && x % 32 < 29) || (x % 32 === 18 && y > 10 && y < 27) ? 0x3fe0ff : null),
  'mur-crypte': hall(0x2e2638, 0x6a5a7a, (x, y) => { const d = Math.hypot(x % 32 - 17.5, y - 17); return d < 2 ? 0xd8ffe0 : d < 4 ? 0x6dff9a : d < 7 && (x + y) % 2 ? 0x2f5a44 : null; }),
  'mur-temple': hall(0x8a1a1a, 0xd4a640, (x, y) => (x % 32 > 8 && x % 32 < 27 && y > 12 && y < 25 && (x + y) % 6 === 0) ? 0xd4a640 : null),
  'mur-vitrail': hall(0xece6f6, 0xb8c4e8, (x, y) => {
    const a = x % 32 - 17.5, top = y - 14;
    if (y < 9 || y > 26 || Math.abs(a) > 8 || (top < 0 && Math.hypot(a, top) > 8)) return null;
    if (Math.abs(a) > 7 || y === 26 || (top < 0 && Math.hypot(a, top) > 7)) return 0x2a2a44;
    const cell = Math.floor((a + 8) / 4) * 7 + Math.floor(y / 4), lead = (Math.round(a + 8) % 4 === 0) || y % 4 === 0;
    return lead ? 0x2a2a44 : [0x3f6fd8, 0xd83f5f, 0xf2c94c, 0x3fbf7f, 0x9f5fd8, 0x6fd8f2][Math.floor(rnd(cell, 1, 67) * 6)];
  }),
  /** Grand portail dans le mur du fond, sur trois cases : arche doree, lumiere au-dela. */
  'mur-portail': tile(48, 34, (x, y) => {
    const a = x - 23.5, top = y - 15, d = top < 0 ? Math.hypot(a, top) : Math.abs(a);
    if (d < 9) { const k = 1 - d / 9; return k > 0.7 ? 0xffffff : k > 0.45 ? 0xfff6d0 : k > 0.25 ? 0xffe8a0 : 0xf2c94c; }
    if (d < 10) return 0x6e4612;
    if (d < 13) return gold(0.35 + (13 - d) / 6 - (y > 28 ? 0.2 : 0));
    if (d < 14) return 0x6e4612;
    if (x < 3 || x > 44) return x === 1 || x === 46 ? 0xfff0a0 : 0xa8741e;
    if (y < 3) return gold(0.6);
    if (y > 30) return 0x8a6a3c;
    return Math.abs(a) < 2 && y < 4 ? 0xfff0a0 : rnd(x, y, 68) > 0.92 ? 0xe4dccc : 0xf2ead8;
  }),
  /** Escalier d'honneur qui redescend a l'etage du dessous, vu d'en haut. */
  retour: tile(16, 16, (x, y) => x < 2 || x > 13 ? (x === 0 || x === 15 ? 0x6e4612 : 0xd4a640) : y % 4 === 0 ? tone(0xf2ead8, 1 - y * 0.03) : tone(0x8e1a2a, 1 - y * 0.035)),
  // Decors debout, dessines.
  brasero: art({ f: 0xfff2a8, F: 0xffa640, r: 0xe0502a, g: 0xf2c94c, G: 0xa8741e, k: 0x3a2a14 }, ['.......f........', '......fFf.......', '.....fFrFf..f...', '...f.FrrrF.fF...', '..fFFrrrrrFFFf..', '..FrrrrrrrrrrF..', '.kgggggggggggggk', '..kGGGGGGGGGGGk.', '...kGGgggggGGk..', '....kkGGGGGkk...', '......kGGk......', '......kGgk......', '.....kG..gk.....', '....kG....gk....', '...kG......gk...', '..kG........gk..', '.kkk........kkk.']),
  'flamme-verte': art({ f: 0xe8fff0, F: 0x6dff9a, r: 0x2fbf6a, g: 0x8a7fae, G: 0x4a4060, k: 0x1c1626 }, ['.......f........', '......fFf.......', '.....fFrFf..f...', '...f.FrrrF.fF...', '..fFFrrrrrFFFf..', '..FrrrrrrrrrrF..', '.kgggggggggggggk', '..kGGGGGGGGGGGk.', '...kGGgggggGGk..', '....kkGGGGGkk...', '......kGGk......', '......kGgk......', '.....kG..gk.....', '....kG....gk....', '...kG......gk...', '..kG........gk..', '.kkk........kkk.']),
  pilier: tile(16, 44, (x, y) => {
    if (y < 6) return x < 1 || x > 14 ? null : y === 0 || y === 5 ? 0x6e4612 : gold(0.4 + ((x + y) % 4) * 0.15);
    if (y > 38) return x < 1 || x > 14 ? null : y === 39 || y === 43 ? 0x6e4612 : gold(0.5);
    if (x < 3 || x > 12) return null;
    return x === 3 || x === 12 ? 0xa89c8c : x % 3 === 0 ? 0xd4ccc0 : x % 3 === 1 ? 0xfaf6ee : 0xeae4da;
  }),
  monolithe: tile(16, 40, (x, y) => {
    const rock = Math.hypot((x - 7.5) / 6, (y - 4.5) / 4.5);
    if (y < 10) return rock < 1 ? (rock > 0.8 ? 0x3a3034 : rnd(x, y, 69) > 0.7 ? 0x8a7a6c : 0x6a5c52) : null;
    if (y < 14) return (x === 3 || x === 12) && y === 12 ? 0xf2c94c : null;
    if (x < 3 || x > 12) return null;
    return y === 20 || y === 32 ? 0x9a7440 : x === 3 || x === 12 ? 0x141016 : rnd(x, y, 70) > 0.9 ? 0x3a3440 : 0x262230;
  }),
  bobine: tile(16, 40, (x, y) => {
    const s = Math.hypot(x - 7.5, y - 5);
    if (y < 11) return s < 4.5 ? (s < 2 ? 0xffffff : 0xc8d4e8) : (s < 7 && (x * 3 + y * 5) % 7 === 0) ? 0x7fe8ff : null;
    if (y < 31) return x < 4 || x > 11 ? ((x + y * 2) % 9 === 0 && y < 20 ? 0x7fe8ff : null) : y % 3 === 0 ? 0x6a3a1a : 0xc87a3a;
    return x < 2 || x > 13 ? null : y === 31 || y === 39 ? 0x0e1426 : 0x2a3654;
  }),
  lanterne: art({ r: 0xd8302a, R: 0x8a1a1a, g: 0xf2c94c, G: 0xa8741e, y: 0xfff2a8, k: 0x2a1410 }, ['......gg........', '.....gGGg.......', '....kkkkkk......', '...rrrrrrrr.....', '..rRryyyyRrr....', '..rRyyyyyyRr....', '..rRyyyyyyRr....', '..rRryyyyRrr....', '...rrrrrrrr.....', '....kkkkkk......', '......kk........', '......kG........', '......kG........', '......kG........', '......kG........', '......kG........', '......kG........', '......kG........', '......kG........', '....kkGGkk......', '...kGGGGGGk.....'].map(r => ('..' + r).slice(0, 16))),
  'cristal-ciel': art({ w: 0xffffff, b: 0xd8e8ff, B: 0x8fa8ff, d: 0x4a5aa8, g: 0xd4a640, k: 0x2a2a44 }, ['.......w........', '.......wb.......', '......wbbB......', '......wbbB......', '.....wbbbBB.....', '.....wbbbBB..w..', '..b..wbbbBB.wbB.', '.wbB.wbbbBB.wbB.', '.wbB.wbbbBBdwbB.', '.wbBdwbbbBBdwbBd', '.wbBdwbbbBBdwbBd', '.wbBdwbbbBBdwbBd', '.kgggggggggggggk', '..kggggggggggk..', '...kkkkkkkkkk...']),
};

export const TILES: Record<string, Tile> = {
  ...NATURE, ...FLORA,
  ...LIGUE,
  ...SEABED, ...TEMPLES,
  'piece-parquet': planks(0xd8a868), 'piece-parquet-sombre': planks(0x9a6a48), 'piece-parquet-clair': planks(0xe6cfa2), 'piece-carrelage': tiles(0xe9eef0, 0xd3dee6), 'piece-damier': tiles(0xf0ead8, 0x9fb4a8), 'piece-marbre': tiles(0xeeeaf2, 0xe0dae8),
  'piece-moquette-rouge': carpet(0xb44e4e), 'piece-moquette-bleue': carpet(0x5877b0), 'piece-moquette-verte': carpet(0x5f9070), 'piece-moquette-grise': carpet(0x8f93a2), 'piece-pierre': slabs(0xb0a898), 'piece-metal': tile(32, 32, steel), 'piece-beton': slabs(0x9a9ca4), 'piece-tatami': tile(32, 32, tatami),
  'mur-creme': striped(0xf3e6c6, 0xa8764a), 'mur-bleu': striped(0xbcd4ea, 0x6a7fa8), 'mur-vert': striped(0xc6dfc0, 0x6f8f62), 'mur-rose': striped(0xf2cfd2, 0xb07882), 'mur-blanc': papered(0xe8eef2, 0x8fa4b6, (x, y) => x % 16 === 0 ? 0xcfdae2 : y === 16 ? 0x9fc4dc : null),
  'mur-bois': papered(0xc08a56, 0x7d4f2e, (x, y) => x % 8 === 0 ? 0x94643a : x % 8 === 1 ? 0xd09a64 : rnd(x >> 1, y, 45) > 0.9 ? 0xb07c4a : null), 'mur-pierre': papered(0xa8a49c, 0x6c6860, (x, y) => { const row = y >> 3, a = (x + (row & 1) * 8) % 16; return y % 8 === 7 || a === 15 ? 0x847f76 : y % 8 === 0 || !a ? 0xbdb9b0 : null; }),
  'mur-brique': papered(0xb8705a, 0x6a3f34, (x, y) => { const row = y >> 2, a = (x + (row & 1) * 4) % 8; return y % 4 === 3 || a === 7 ? 0x8e5243 : y % 4 === 0 ? 0xc98470 : null; }), 'mur-nuit': papered(0x2c3764, 0x1a2144, (x, y) => rnd(x, y, 46) > 0.985 ? 0xffffff : rnd(x, y, 47) > 0.97 ? 0x5b6cb0 : null),
  'mur-acier': papered(0x9aa6b8, 0x4a566a, (x, y) => x % 16 === 0 ? 0x6f7c90 : x % 16 === 1 ? 0xc3cddb : (x % 16 === 4 || x % 16 === 12) && (y === 6 || y === 25) ? 0x6f7c90 : y === 15 ? 0x7fe0d0 : null), 
  'mur-ascenseur': tile(32, 34, (x, y) => {
    const a = Math.min(x, 31 - x);
    if (y < 3) return 0x2e3440;
    if (y < 8) return a > 11 && y > 3 && y < 7 ? (y === 5 && a > 12 ? 0xffc34d : 0x3a2f1c) : 0x5a6478;
    if (a < 4) return x === 29 && (y === 19 || y === 22) ? 0xffc34d : a === 3 ? 0x3c4456 : 0x6d7890;
    if (y === 33) return 0x3c4456;
    return a === 15 ? 0x4a5468 : a === 14 ? 0xdfe6ee : a === 4 ? 0x8c98aa : (x + y) % 11 === 0 ? 0xd2dbe6 : y % 13 === 12 ? 0xa4b0c0 : 0xb9c4d2;
  }),
  'mur-bord': tile(8, 8, () => 0x2e2733),
  'arene-dojo-sol': tile(32, 32, tatami), 'arene-dojo-falaise': tile(32, 32, panel(true)), 'arene-dojo-paroi': tile(32, 32, panel(false)),
  'arene-dojo-roc-sol': tile(32, 32, roofTile), 'arene-dojo-roc-falaise': tile(32, 32, panel(true)), 'arene-dojo-roc-paroi': tile(32, 32, panel(false)),
  // Mannequin d'entrainement.
  'arene-dojo-b': art({ k: 0x3b2218, w: 0xb9794a, W: 0xe0a870, d: 0x7d4a2c, r: 0xd0403c }, ['......kkkk......', '.....kWWwwk.....', '.....kWWwwk.....', '......kwdk......', '..kkkkkWwkkkkk..', '..kWWWWWwwwwdk..', '..kkkkkWwkkkkk..', '.....kWWwwk.....', '.....krrrrk.....', '.....kWWwwk.....', '..kkkkWWwwkkkk..', '..kWWWWWwwwwdk..', '..kkkkkWwkkkkk..', '......kWdk......', '.....kkkkkk.....', '....kkkkkkkk....']),
  cloison: tile(16, 20, (x, y) => y < 2 || y > 17 ? 0x7d4a2c : x < 2 || x > 13 ? 0x9b5f38 : x === 7 || x === 8 || y === 7 || y === 12 ? 0xb9794a : rnd(x, y, 34) > 0.92 ? 0xe6dcc2 : 0xfbf4e0),
  'mur-briques': tile(16, 20, (x, y) => { const r = y / 5 | 0, a = (x + (r & 1 ? 4 : 0)) % 8; return y === 0 ? 0xf0a08a : y % 5 === 4 || a === 7 ? 0x6b2a24 : a === 0 || y % 5 === 0 ? 0xd9705a : rnd(x, y, 35) > 0.85 ? 0xa8463a : 0xbd5444; }),
  'eclats-bois': art({ w: 0xfbf4e0, b: 0x9b5f38, d: 0x7d4a2c }, ['................', '..bb............', '...bb....ww.....', '.........www..b.', '.ww...........bb', '.www....bb......', '.........bbb....', '................', '...dd...........', '..dd.....ww.....', '........www...d.', '.............dd.', '..ww........dd..', '..w....bb.......', '........bb......', '................']),
  empreinte: art({ f: 0x8f3a34 }, ['................', '...ff...........', '..ffff..........', '..ffff..........', '..fff...........', '...ff.....ff....', '...fff...ffff...', '...fff...ffff...', '....f.....fff...', '..........ff....', '.........fff....', '.........fff....', '..........f.....', '................', '................', '................']),

  'arene-centrale-sol': tile(32, 32, plating), 'arene-centrale-falaise': tile(32, 32, boiler(true)), 'arene-centrale-paroi': tile(32, 32, boiler(false)),
  'arene-centrale-roc-sol': tile(16, 16, (x, y) => y % 8 === 0 ? 0x5a4a50 : y % 8 === 7 ? 0x241e28 : x % 16 === 0 ? 0x2c2530 : 0x3a3340), 'arene-centrale-roc-falaise': tile(32, 32, boiler(true)), 'arene-centrale-roc-paroi': tile(32, 32, boiler(false)),
  // Cuve sous pression.
  'arene-centrale-b': art({ k: 0x231c28, c: 0xc98048, C: 0xf0b878, d: 0x8a5028, g: 0xf4f0e0, r: 0xe04030 }, ['.....kkkkkk.....', '...kkCCccddkk...', '..kCCCccccdddk..', '..kkkkkkkkkkkk..', '..kCCcccccdddk..', '..kCcggggccddk..', '..kCgggrggcddk..', '..kCggrgggcddk..', '..kCcggggccddk..', '..kCCcccccdddk..', '..kkkkkkkkkkkk..', '..kCCcccccdddk..', '..kCCcccccdddk..', '...kkCCccddkk...', '....kkkkkkkk....', '................']),
  'bobine-a': coil(true), 'bobine-b': coil(false),
  generateur: art({ k: 0x231c28, y: 0xffd23c, Y: 0xfff3a0, m: 0x7a7286, M: 0xa8a0b4, b: 0x7fe8ff }, ['......bbbb......', '.....bbYYbb.....', '......bbbb......', '.....kMMmmk.....', '.....kkkkkk.....', '.....kMMmmk.....', '..kkkkkkkkkkkk..', '..kMMMMmmmmmmk..', '..kMMMkyykmmmk..', '..kMMkyYkmmmmk..', '..kMkyYYYykmmk..', '..kMMkkYykmmmk..', '..kMMMkykmmmmk..', '..kMMMMkmmmmmk..', '..kkkkkkkkkkkk..', '..kyykkyykkyyk..', '..kkkkkkkkkkkk..']),
  foyer: hearth(false), 'foyer-allume': hearth(true),
  'arc-h': tile(16, 16, (x, y) => bolt(x, y)), 'arc-v': tile(16, 16, (x, y) => bolt(y, x)), 'arc-x': tile(16, 16, (x, y) => bolt(x, y) ?? bolt(y, x)),

  'arene-aimants-sol': tile(32, 32, steel), 'arene-aimants-falaise': tile(32, 32, hull(true)), 'arene-aimants-paroi': tile(32, 32, hull(false)),
  'arene-aimants-b': art({ k: 0x2a3350, p: 0xc77be0, P: 0xf0c0ff, d: 0x8a4ab0, m: 0x8f9db6, M: 0xd5e0ee }, ['.......kk.......', '......kPpk......', '.....kPPppk.....', '.....kPPpdk.....', '....kPPPpddk....', '....kPPppddk....', '....kPPppddk....', '.....kPpddk.....', '.....kPpddk.....', '......kpdk......', '.......kk.......', '....kkkkkkkk....', '...kMMMMmmmmk...', '...kMMMmmmmmk...', '....kkkkkkkk....', '................']),
  ether: tile(96, 96, ether),
  'rail-rouge-h': rail('rouge', true), 'rail-rouge-v': rail('rouge', false), 'rail-bleu-h': rail('bleu', true), 'rail-bleu-v': rail('bleu', false),
  'aimant-rouge': magnet('rouge'), 'aimant-bleu': magnet('bleu'),
  portail: tile(16, 16, (x, y) => { const dx = x - 7.5, dy = y - 7.5, d = Math.hypot(dx, dy); if (d > 7.6) return null; const s = Math.sin(Math.atan2(dy, dx) * 2 + d * 1.1); return d > 6.4 ? 0xfff0ff : dx < 0 ? (s > 0.2 ? 0xff8a7a : 0xb04a8a) : s > 0.2 ? 0x8ac4ff : 0x6a4ac0; }),

  'arene-glaciale-sol': tile(32, 32, snow), 'arene-glaciale-falaise': tile(32, 32, glacier(true)), 'arene-glaciale-paroi': tile(32, 32, glacier(false)),
  'arene-glaciale-roc-sol': tile(32, 32, (x, y) => { const r = rnd(x, y, 36); return r > 0.95 ? 0xffffff : r < 0.08 ? 0xa9cbe8 : 0xcfe3f4; }), 'arene-glaciale-roc-falaise': tile(32, 32, glacier(true)), 'arene-glaciale-roc-paroi': tile(32, 32, glacier(false)),
  // Bouquet de cristaux.
  'arene-glaciale-b': art({ k: 0x2c5a96, i: 0x7cc4ee, I: 0xd4f4ff, d: 0x4a8cc8 }, ['.......k........', '......kIk.......', '......kIik...k..', '..k...kIik..kIk.', '.kIk.kIIidk.kIk.', '.kIikkIIidkkIik.', '.kIiikIIidkIidk.', '..kIikIIidkIidk.', '..kIidIIidIidk..', '...kIiIIidIidk..', '...kIiIIiiidk...', '....kIIIiidk....', '...kIIiiiiddk...', '..kkkkkkkkkkkk..', '................', '................']),
  aurore: tile(96, 96, aurora), glace: tile(32, 32, icy),
  // Glace fondue : la roche mouillee accroche.
  fonte: tile(16, 16, (x, y) => { const d = Math.min(Math.hypot(x - 5, y - 5), Math.hypot(x - 11, y - 11) + 0.6); return x === 0 || y === 0 ? 0x5b6f8e : d < 2.2 ? 0xa4e0f8 : d < 3.2 ? 0x6fb0d8 : rnd(x >> 1, y >> 1, 37) > 0.6 ? 0x6b7f9e : 0x7688a6; }),
  'dragon-left': art(STONE, HEAD), 'dragon-right': art(STONE, HEAD.map(r => [...r].reverse().join(''))), 'dragon-down': art(STONE, FRONT), 'dragon-up': art(STONE, BACK),

  'arene-maree-sol': tile(32, 32, deckTile), 'arene-maree-falaise': tile(32, 32, pier(true)), 'arene-maree-paroi': tile(32, 32, pier(false)),
  // Fut de produits chimiques.
  'arene-maree-b': art({ k: 0x2a2440, y: 0xf0c23c, Y: 0xc08f24, h: 0xffe68a, p: 0x7a3fb0, P: 0xb07ae0 }, ['................', '....kkkkkkkk....', '...khhhyyyyYk...', '...kkhhyyYYkk...', '...khkkkkkkYk...', '...khhyyyyYYk...', '...khypPpyYYk...', '...khyPppyYYk...', '...khypppyYYk...', '...kkhyyyYYkk...', '...khkkkkkkYk...', '...khhyyyyYYk...', '...khhyyyyYYk...', '...kkhyyyYYkk...', '....kkkkkkkk....', '................']),
  toxique: tile(32, 32, toxic),
  'toxique-bord': tile(32, 32, (x, y) => { const d = rim(x, y); return d < 0 ? null : d < 1 ? 0xe6d4ff : d < 2 ? 0xb48be0 : d < 4 ? 0x5a3390 : toxic(x, y); }),
  vase: tile(16, 16, (x, y) => { const b = Math.min(Math.hypot(x - 4, y - 5), Math.hypot(x - 11, y - 11)); return b < 1.2 ? 0xf0d0ff : b < 2.6 ? 0xa657c8 : b < 3.4 ? 0x55306e : rnd(x >> 1, y >> 1, 18) > 0.6 ? 0x7b4b8c : 0x6a3f7c; }),
  sel: tile(16, 16, (x, y) => { const r = rnd(x >> 1, y >> 1, 19); return rnd(x, y, 20) > 0.93 ? 0xffffff : (x + y * 2) % 11 === 0 ? 0xd9c3dc : r > 0.7 ? 0xfaf0f4 : r < 0.2 ? 0xe4d2e4 : 0xf0e2ec; }),
  // Nenuphar geant, a flot puis noye : on ne voit plus que son ombre.
  radeau: tile(16, 16, (x, y) => lily(x, y)), 'radeau-noye': tile(16, 16, (x, y) => { const c = lily(x, y); return c === null || (x + y) % 2 ? null : c === PAD.l || c === PAD.G ? 0x6a4a9c : 0x573a88; }),
  'vanne-haute': art({ r: 0x2f68c0, R: 0x6fb2f4, w: 0xdfe8ee, W: 0xffffff, k: 0x2c3f46, P: 0x9fb9bd, p: 0x64838a }, VALVE),
  'vanne-basse': art({ r: 0xc04a2a, R: 0xf7935c, w: 0xeee4df, W: 0xffffff, k: 0x2c3f46, P: 0x9fb9bd, p: 0x64838a }, VALVE),

  'arene-serre-sol': tile(32, 16, brick), 'arene-serre-falaise': tile(32, 32, strata(true)), 'arene-serre-paroi': tile(32, 32, strata(false)),
  'arene-serre-roc-sol': tile(32, 32, soil), 'arene-serre-roc-falaise': tile(32, 32, strata(true)), 'arene-serre-roc-paroi': tile(32, 32, strata(false)),
  // Jarre plantee.
  'arene-serre-b': art({ g: 0x3f8a3c, G: 0x7fcf58, d: 0x2a5c2e, o: 0xb3582f, O: 0xdb8350, k: 0x5f2c18, h: 0xf2b07c }, ['......GG..G.....', '...GG.Gg.GGg....', '..GgGGggGGggg...', '..gGggGGgGgGGd..', '.GGggGggggGggg..', '.gggdggGgdggGd..', '..dgggdgggggd...', '...ddggdgddd....', '..kkkkkkkkkkk...', '..khOOOOOOook...', '..kkkkkkkkkkk...', '...khOOOOook....', '...khOOOOook....', '....kOOOook.....', '....kkkkkkk.....', '................']),
  terreau: tile(16, 16, loam),
  'fleurs-0': art({ a: 0xff6f8f, b: 0xfff2f6, c: 0xffd84a, g: 0x2f7a34 }, FLOWER, meadow), 'fleurs-1': art({ a: 0xffc93c, b: 0xff8f4a, c: 0xa3521c, g: 0x2f7a34 }, FLOWER, meadow), 'fleurs-2': art({ a: 0xb48cff, b: 0xff9fe0, c: 0xfff0a0, g: 0x2f7a34 }, FLOWER, meadow),
  coulee: tile(16, 16, sand),
  // Sable retenu par les racines.
  racines: tile(16, 16, (x, y) => { const a = Math.abs(x - 8 - Math.round(Math.sin(y / 16 * Math.PI * 2) * 4)), b = Math.abs(y - 8 - Math.round(Math.cos(x / 16 * Math.PI * 2) * 4)); return a === 0 || b === 0 ? 0x5f8f3a : a === 1 || b === 1 ? 0x8a6238 : sand(x, y); }),

  'arene-reflets-sol': tile(32, 32, slab), 'arene-reflets-falaise': tile(32, 32, facade(true)), 'arene-reflets-paroi': tile(32, 32, facade(false)),
  // Miroir brise sur pied.
  'arene-reflets-b': art({ k: 0x241d3a, m: 0xc9a75a, M: 0x8a6a34, b: 0xbfe6ff, B: 0x7fa8e0, d: 0x3b3560 }, ['......mmmm......', '....mmbbbbmm....', '...mbbbbBBBBm...', '..mbbbkBBBBdM...', '..mbbBBkBBddM...', '..mbBBBkkBddM...', '..mbBBkBBkddM...', '..mBBkBBBddkM...', '..mBBBBBdddM....', '...mBBBdddM.....', '....MMddMM......', '......MM........', '......MM........', '....MMMMMM......', '...kkkkkkkk.....', '................']),
  abime: tile(96, 96, abyss),
  'dalle-lune': seal(true, false), 'dalle-lune-prise': seal(true, true), 'dalle-nuit': seal(false, false), 'dalle-nuit-prise': seal(false, true),
  grille: art(IRON, ['.......b........', '......bBb.......', '.......b........', '.kkkkkkkkkkkkkk.', '.kmmmmmmmmmmmMk.', '.kkkkkkkkkkkkkk.', '..kmk.kmk.kmk...', '..kmk.kmk.kmk...', '..kmk.kmk.kmk...', '..kMk.kMk.kMk...', '.kkkkkkkkkkkkkk.', '.kmmmmbBbmmmmMk.', '.kkkkkkbkkkkkkk.', '..kmk.kmk.kmk...', '..kmk.kmk.kmk...', '..kmk.kmk.kmk...', '..kMk.kMk.kMk...', '..kMk.kMk.kMk...', '.kkkkkkkkkkkkkk.', '.kMMMMMMMMMMMMk.', '.kkkkkkkkkkkkkk.']),
  // Porte blindee du quartier general : deux battants, une bande orange et un voyant rouge.
  /** Grille doree de la Ligue, devant le portail d'un gardien : un voile de lumiere entre les barreaux. */
  'grille-ligue': tile(16, 28, (x, y) => {
    const top = Math.hypot(x - 7.5, y - 4);
    if (y < 8) return top < 3 ? (top < 1.5 ? 0xfff0a0 : 0xd83f5f) : top < 4.2 ? 0x6e4612 : y > 4 && top < 8.5 ? (top > 7.4 ? 0x6e4612 : 0xd4a640) : null;
    if (y === 8 || y === 26 || y === 27) return x < 1 || x > 14 ? null : y === 27 ? 0x6e4612 : 0xf2c94c;
    if (x < 1 || x > 14) return null;
    if (x % 3 === 1) return x === 1 || x === 13 ? 0xa8741e : 0xf2c94c;
    if (x % 3 === 2 && (y === 14 || y === 20)) return 0xd4a640;
    return (x + y) % 5 === 0 ? 0xe8f6ff : 0x9fd0ff;
  }),
  'porte-blindee': tile(16, 24, (x, y) => x === 0 || x === 15 || y === 0 || y === 23 ? 0x171a24 : y < 4 ? (x > 5 && x < 10 && y > 0 ? (y === 2 ? 0xff6a5a : 0xc8322e) : 0x4a5266) : x === 7 || x === 8 ? 0x1c202c : y === 4 || y === 22 ? 0x2c3242 : y > 11 && y < 16 ? ((x + y) % 6 < 3 ? 0xf08a2c : 0x262a38) : x === 1 || x === 9 ? 0xa5b0c6 : x === 6 || x === 14 ? 0x59637a : 0x7a86a0),
  /** Entree du quartier general, creusee dans la roche : porte ronde, anneau orange et atome. */
  'porte-qg': tile(64, 56, (x, y) => {
    const dx = x - 31.5, dy = y - 31, d = Math.hypot(dx, dy);
    if (d > 30.5 && y < 31) return null;
    if (Math.abs(dx) > 30) return null;
    const inside = y >= 31 ? Math.abs(dx) : d;
    if (inside > 28) return 0x171a24;
    if (inside > 22) return Math.floor((Math.atan2(dy, dx) + 4) * 5) % 2 ? 0x5a647c : 0x434b60;
    if (inside > 20) return 0xf08a2c;
    if (Math.abs(dx) < 1) return 0x171a24;
    const a = [0, 1, 2].some(i => { const t = i * Math.PI / 3, u = dx * Math.cos(t) + (dy - 2) * Math.sin(t), v = -dx * Math.sin(t) + (dy - 2) * Math.cos(t), r = Math.hypot(u / 14, v / 5); return r > 0.84 && r < 1.08; });
    if (Math.hypot(dx, dy - 2) < 2.6 || a) return 0xf6b45a;
    return y % 12 === 0 ? 0x252a38 : y % 12 === 1 ? 0x8792aa : 0x6a7690;
  }),
  // Recepteur du laboratoire : eteint, puis allume.
  recepteur: socket(false), 'recepteur-allume': socket(true),
  cierge: art(CANDLE, ['...f........f...', '..fF...ff...Ff..', '..FF..fFFf..FF..', '...F...FF...F...', '..ww...ww...ww..', '..wW...wW...wW..', '..wW...wW...wW..', '..kkk..wW..kkk..', '...mk..wW..km...', '...mmkkkkkkmm...', '....mmmmmmmm....', '.......mM.......', '.......mM.......', '.......mM.......', '.......mM.......', '.......mM.......', '.......mM.......', '.....kmmMMk.....', '....kkkkkkkk....']),
};

/** Bobine de cuivre et son miroir incline, qui montre vers ou part l'arc. */
function coil(rising: boolean): Tile {
  return tile(16, 20, (x, y) => {
    if (y < 11) { const k = rising ? 12 - x * 0.75 - y : x * 0.75 - y; return x < 2 || x > 13 ? null : Math.abs(k) < 1.1 ? 0xe8fbff : Math.abs(k) < 2.2 ? 0x5fc8ee : Math.abs(k) < 3 ? 0x1f4a6a : null; }
    return y > 17 ? (x > 1 && x < 14 ? 0x231c28 : null) : x < 4 || x > 11 ? null : x === 4 || x === 11 ? 0x5a2f18 : y % 2 ? 0xf0b070 : 0xb0682c;
  });
}
/** Foyer : braises froides, ou grand feu. */
function hearth(lit: boolean): Tile {
  return tile(16, 20, (x, y) => {
    if (y > 11) return y === 12 || y > 17 ? (x > 0 && x < 15 ? 0x231c28 : null) : x < 2 || x > 13 ? null : y === 13 ? 0xa8a0b4 : 0x6a6276;
    const h = 11 - y, w = 5.5 - h * 0.45 + Math.sin(y * 1.3) * 0.8, d = Math.abs(x - 7.5 - Math.sin(y * 0.8));
    if (!lit) return h < 3 && d < 5 ? (rnd(x, y, 38) > 0.6 ? 0x4a4250 : 0x332c3a) : null;
    return d > w ? null : d < w * 0.35 ? 0xfff6b0 : d < w * 0.7 ? 0xffb938 : 0xf0541c;
  });
}
/** Recepteur electrique : une boite et son voyant. */
function socket(lit: boolean): Tile {
  return tile(16, 20, (x, y) => {
    if (y < 8) { const d = Math.hypot(x - 7.5, y - 5); return d < 2 ? (lit ? 0xf4fff0 : 0x5a3038) : d < 3.6 ? (lit ? 0x6ae08a : 0x8a3238) : d < 4.6 ? 0x1c202c : null; }
    return x < 1 || x > 14 ? null : y === 8 || y > 18 || x === 1 || x === 14 ? 0x1c202c : y === 9 ? 0xb8c4d8 : y > 12 && y < 16 && x > 4 && x < 11 ? (lit ? 0x9af0b0 : 0x30364a) : x < 4 ? 0x95a2ba : 0x6a7690;
  });
}
/** Eclair qui se raccorde d'une case a l'autre. */
function bolt(x: number, y: number): number | null {
  const d = Math.abs(y - [8, 7, 5, 4, 5, 7, 9, 11, 12, 11, 9, 7, 6, 7, 8, 8][x]);
  return d < 1 ? 0xffffff : d < 2 ? 0xfff07a : d < 3 && (x + y) % 2 ? 0xffc02c : null;
}

let sheets: Map<string, HTMLCanvasElement> | null = null;
/** Image d'un dessin, dans le navigateur, ou undefined si ce nom vient du pack. */
export function drawn(name: string): HTMLCanvasElement | undefined {
  if (!Object.hasOwn(TILES, name)) return undefined;
  let c = (sheets ??= new Map()).get(name);
  if (!c) {
    const { w, h, at } = TILES[name], img = new ImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = at(x, y); if (v !== null) img.data.set([v >> 16, v >> 8 & 255, v & 255, 255], (y * w + x) * 4); }
    c = document.createElement('canvas');
    c.width = w; c.height = h;
    c.getContext('2d')!.putImageData(img, 0, 0);
    sheets.set(name, c);
  }
  return c;
}
