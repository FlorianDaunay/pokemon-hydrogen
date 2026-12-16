/**
 * Portraits des personnages pour l'ecran « VS » des grands combats : un buste de 64 x 64 dessine a partir de la meme allure
 * que le personnage de la carte (content/characters.json). Aucune image importee : des formes simples, ombrees en trois tons
 * avec la lumiere en haut a gauche, un trait sombre au bord de chaque piece, puis un contour autour du tout.
 * Coordonnees des formes : `u` depuis l'axe du visage (negatif a gauche), `v` depuis le haut, au centre des pixels.
 */
import { inks, LINE, PLAIN, WHITE, type Ink, type Inks, type Look } from './look.ts';

export const PORTRAIT = 64;
const N = PORTRAIT, EMPTY = -1;
type Shape = (u: number, v: number) => boolean;

// --- Formes ---

const ell = (cu: number, cv: number, ru: number, rv: number): Shape => (u, v) => ((u - cu) / ru) ** 2 + ((v - cv) / rv) ** 2 <= 1;
const box = (u0: number, v0: number, u1: number, v1: number): Shape => (u, v) => u >= u0 && u <= u1 && v >= v0 && v <= v1;
const and = (...s: Shape[]): Shape => (u, v) => s.every(f => f(u, v));
const or = (...s: Shape[]): Shape => (u, v) => s.some(f => f(u, v));
const not = (s: Shape): Shape => (u, v) => !s(u, v);
/** La forme et son reflet de l'autre cote du visage. */
const both = (s: Shape): Shape => (u, v) => s(u, v) || s(-u, v);
/** Trait epais le long de points, d'epaisseur `w` (ou de `w` a `w2` du premier au dernier point). */
function stroke(pts: readonly (readonly [number, number])[], w: number, w2 = w): Shape {
  const len = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1])), all = len.reduce((a, b) => a + b, 0);
  return (u, v) => {
    let run = 0;
    for (let i = 0; i < len.length; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1], dx = bx - ax, dy = by - ay;
      const t = Math.max(0, Math.min(1, ((u - ax) * dx + (v - ay) * dy) / (dx * dx + dy * dy || 1)));
      const at = (run + t * len[i]) / (all || 1), r = (w + (w2 - w) * at) / 2;
      if (Math.hypot(u - ax - t * dx, v - ay - t * dy) <= r) return true;
      run += len[i];
    }
    return false;
  };
}
function tri(a: readonly [number, number], b: readonly [number, number], c: readonly [number, number]): Shape {
  const side = (p: readonly [number, number], q: readonly [number, number], u: number, v: number) => (q[0] - p[0]) * (v - p[1]) - (q[1] - p[1]) * (u - p[0]);
  return (u, v) => { const s1 = side(a, b, u, v), s2 = side(b, c, u, v), s3 = side(c, a, u, v); return (s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0); };
}

const rgbOf = (c: number) => [c >> 16 & 255, c >> 8 & 255, c & 255];
const blend = (a: number, b: number, t: number) => rgbOf(a).map((x, i) => Math.round(x + (rgbOf(b)[i] - x) * t)).reduce((n, x) => n * 256 + x, 0);

// --- Planche ---

interface Paint { /** Largeur de l'ombre en bas a droite. */ rim?: number; /** Largeur du reflet en haut a gauche, 0 pour aucun. */ glow?: number; flat?: boolean; /** Pas de trait au bord. */ bare?: boolean; /** Reprend une piece deja posee, sans trait entre les deux. */ into?: number }

class Board {
  readonly px = new Int32Array(N * N).fill(EMPTY);
  readonly z = new Int16Array(N * N);
  /** Trait de chaque piece, -1 pour aucun. La piece 0 est le vide. */
  private readonly lines: number[] = [-1];

  /** Pose une forme en trois tons. Renvoie le numero de la piece. */
  fill(s: Shape, k: Ink, o: Paint = {}): number {
    const part = o.into ?? (this.lines.push(o.bare ? -1 : k[3]), this.lines.length - 1), r = o.rim ?? 2, g = o.glow ?? 1.5;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x + 0.5 - N / 2, v = y + 0.5;
      if (!s(u, v)) continue;
      let t = 1;
      if (!o.flat) {
        if (!s(u + r, v + r * 0.5) || !s(u + r * 0.5, v + r)) t = 2;
        else if (g && (!s(u - g, v - g) || !s(u - g * 1.4, v))) t = 0;
      }
      this.px[y * N + x] = k[t]; this.z[y * N + x] = part;
    }
    return part;
  }
  /** Pixel de detail : ne change pas la piece. */
  dot(x: number, y: number, c: number): void { if (x >= 0 && y >= 0 && x < N && y < N && this.px[y * N + x] !== EMPTY) this.px[y * N + x] = c; }
  /** Le pixel et son reflet. */
  pair(x: number, y: number, c: number): void { this.dot(x, y, c); this.dot(N - 1 - x, y, c); }
  at(x: number, y: number): number { return x < 0 || y < 0 || x >= N || y >= N ? 0 : this.z[y * N + x]; }
  /** Ombre portee par une piece sur celles qu'elle couvre, juste dessous. */
  shade(from: number, onto: readonly number[], depth: number, k: Ink): void {
    for (let y = N - 1; y >= 0; y--) for (let x = 0; x < N; x++) {
      if (!onto.includes(this.z[y * N + x])) continue;
      for (let d = 1; d <= depth; d++) if (this.at(x, y - d) === from || (d < depth && this.at(x - d, y - d) === from)) { this.px[y * N + x] = k[2]; break; }
    }
  }
  /** Teinte ce qui est deja pose sous une forme, comme a travers un verre. */
  glass(s: Shape, c: number, t: number): void {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (s(x + 0.5 - N / 2, y + 0.5) && this.px[y * N + x] !== EMPTY) this.px[y * N + x] = blend(this.px[y * N + x], c, t);
  }
  /** Traits entre les pieces, puis contour exterieur. */
  finish(): Uint8ClampedArray<ArrayBuffer> {
    const px = this.px.slice(), z = this.z;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, a = z[i], line = this.lines[a];
      if (px[i] === EMPTY || line < 0) continue;
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const b = this.at(x + dx, y + dy); return b > 0 && b < a; })) this.px[i] = line;
    }
    const out = new Uint8ClampedArray(N * N * 4), from = this.px.slice();
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let c = from[y * N + x];
      if (c === EMPTY) {
        const near = [[0, 1], [0, -1], [-1, 0], [1, 0]].map(([dx, dy]) => x + dx < 0 || y + dy < 0 || x + dx >= N || y + dy >= N ? EMPTY : from[(y + dy) * N + x + dx]).find(n => n !== EMPTY);
        if (near === undefined) continue;
        c = blend(blend(near, 0, 0.7), LINE, 0.6);
      }
      out.set([c >> 16 & 255, c >> 8 & 255, c & 255, 255], (y * N + x) * 4);
    }
    void px;
    return out;
  }
}

// --- Mesures ---

const HEAD: Record<Look['body'], number> = { homme: 11, femme: 10.3, costaud: 12.2 };
const SHOULDERS: Record<Look['body'], number> = { homme: 25, femme: 21, costaud: 29 };
const NECK: Record<Look['body'], number> = { homme: 4.6, femme: 3.8, costaud: 6.2 };
/** Bas du menton. */
const CHIN = 43;

// --- Cheveux ---

/** Coupe : volume autour du crane, ligne du front selon `u`, bas des cotes, et ce qui depasse. */
interface Cut { vol: number; line: (u: number, hw: number) => number; side: number; more?: (hw: number) => Shape; bumpy?: number }
const jag = (u: number, every: number, by: number) => (Math.floor(u + 64) % every < every / 2 ? by : 0);
const CUTS: Record<Exclude<Look['hair'], 'chauve' | 'rase'>, Cut> = {
  court: { vol: 1.2, line: u => 20.5 + jag(u, 3, 1.5), side: 29 },
  meche: { vol: 2, line: (u, hw) => u < -hw + 4 ? 33 : 19 + (hw - u) / (2 * hw) * 13, side: 31 },
  balayee: { vol: 2, line: (u, hw) => 18 + (u + hw) / (2 * hw) * 8 + jag(u, 4, 1), side: 31 },
  raie: { vol: 1.8, line: u => Math.min(34, 15.5 + Math.abs(u) * 1.15), side: 35 },
  frange: { vol: 2, line: u => 25.5 + (Math.abs(u) > 9 ? 2 : 0), side: 33 },
  plaque: { vol: 1, line: u => 19 + u * u / 45, side: 27 },
  heriss: { vol: 2, line: u => 20.5 + jag(u, 4, 2), side: 27, more: hw => or(...[-2, -1, 0, 1, 2].map(i => tri([i * (hw / 2.4) - 4, 15], [i * (hw / 2.4) + 4, 15], [i * (hw / 2.4) + i * 1.5, 4 + Math.abs(i) * 2.2]))) },
  crete: { vol: 0, line: () => 0, side: 0 },
  boucles: { vol: 3.5, line: u => 21 + jag(u, 4, 1.5), side: 33, bumpy: 9 },
  afro: { vol: 0, line: u => 20 + u * u / 60, side: 31 },
  sauvage: { vol: 3, line: u => 22 + jag(u, 3, 2), side: 32, bumpy: 7 },
};

/** Calotte autour du crane. */
function cap(l: Look, hw: number): Shape {
  if (l.hair === 'afro') return ell(0, 22, hw + 9.5, 19.5);
  const c = l.hair === 'chauve' || l.hair === 'rase' || l.hair === 'crete' ? { vol: 0.5, bumpy: 0 } : CUTS[l.hair], ru = hw + 1.8 + c.vol, rv = 15.5 + c.vol * 0.6, cv = 27;
  if (!c.bumpy) return (u, v) => v <= 33 && ((u / ru) ** 2 + ((v - cv) / rv) ** 2) <= 1;
  return (u, v) => { const a = Math.atan2(v - cv, u), m = 1 + 0.07 * Math.abs(Math.sin(a * c.bumpy!)); return v <= 34 && (u / ru) ** 2 + ((v - cv) / rv) ** 2 <= m * m; };
}

/** Longueurs derriere la tete et le buste. */
function backHair(b: Board, l: Look, k: Inks, hw: number): void {
  const h = k.hair, tie = k.dye;
  if (l.back === 'chignon') b.fill(ell(0, 10, 6.5, 5.5), h);
  if (l.back === 'macarons') b.fill(both(ell(10.5, 12, 5.2, 5)), h);
  if (l.back === 'queue') { b.fill(stroke([[hw + 1, 22], [hw + 5, 31], [hw + 6.5, 43], [hw + 4, 54]], 7, 3), h); b.fill(ell(hw + 2.5, 23.5, 2.2, 2.2), tie); }
  if (l.back === 'couettes') { b.fill(both(stroke([[hw + 1.5, 23], [hw + 6, 32], [hw + 7, 44], [hw + 5, 54]], 7, 3)), h); b.fill(both(ell(hw + 2.5, 24, 2.2, 2.2)), tie); }
  const end = l.back === 'carre' ? 43 : l.back === 'long' ? 58 : l.back === 'tres' ? 66 : 0;
  if (end) b.fill((u, v) => v >= 22 && v <= end - jag(u, 3, 1.5) && Math.abs(u) <= hw + 4.5 + Math.max(0, v - 30) * 0.15, h, { rim: 3 });
}

/** Meches qui tombent devant les epaules, de part et d'autre du visage. */
function locks(b: Board, l: Look, k: Inks, hw: number): void {
  const h = k.hair;
  if (l.back === 'carre') b.fill(both((u, v) => u >= hw - 2.5 && u <= hw + 4 && v >= 24 && v <= 43 - jag(v + u, 3, 1) - (u > hw + 2.5 ? 1.5 : 0)), h);
  if (l.back === 'long' || l.back === 'tres') {
    const end = l.back === 'long' ? 58 : 66;
    b.fill(both((u, v) => v >= 24 && v <= end - jag(u * 2, 3, 2) && u >= hw - 2.5 + Math.max(0, v - 44) * 0.2 && u <= hw + 4.5 + Math.max(0, v - 34) * 0.25), h, { rim: 2.5 });
  }
  if (l.back === 'tresse') {
    const parts = [0, 1, 2, 3, 4, 5].map(i => ell(-hw - 0.5 + (i % 2 ? 1 : -1) * 0.8 - i * 0.3, 34 + i * 4.3, 3.2, 2.8));
    for (const p of parts) b.fill(p, h, { rim: 1.2 });
    b.fill(ell(-hw - 2, 60, 2, 1.6), k.dye);
    b.fill(stroke([[-hw - 1.8, 61], [-hw - 1, 65]], 3, 4), h);
  }
}

/** Frange et cotes, devant le front. Renvoie la piece. */
function fringe(b: Board, l: Look, k: Inks, hw: number): number {
  const h = k.hair, d = k.dye;
  if (l.hair === 'chauve') return -1;
  if (l.hair === 'rase') {
    const top = and(cap(l, hw), (u, v) => v < 21 || (Math.abs(u) > hw - 1.5 && v < 27));
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (top(x + 0.5 - N / 2, y + 0.5) && (x + y) % 2 === 0) b.dot(x, y, h[2]);
    return -1;
  }
  if (l.hair === 'crete') {
    const id = b.fill((u, v) => Math.abs(u) <= 3.5 - Math.max(0, 6 - v) * 0.4 && v >= 1 && v <= 21, h);
    for (let y = 1; y < 21; y += 3) b.dot(N / 2 - 3, y, d[1]);
    const shaved = and(cap(l, hw), (u, v) => v < 22 || (Math.abs(u) > hw - 1.5 && v < 28));
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (shaved(x + 0.5 - N / 2, y + 0.5) && b.at(x, y) !== id && (x + y) % 2 === 0) b.dot(x, y, h[2]);
    return id;
  }
  const c = CUTS[l.hair], top = cap(l, hw);
  const shape = or(and(top, (u, v) => v < c.line(u, hw) || (Math.abs(u) >= hw - 2.3 && v < c.side)), c.more?.(hw) ?? (() => false));
  const id = b.fill(shape, h, { rim: 2.5, glow: 2 }), dyed = l.hair2 !== l.hair1;
  // Pointes de la seconde couleur, et meches plus sombres.
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (b.at(x, y) !== id) continue;
    const u = x + 0.5 - N / 2, v = y + 0.5;
    const edge = Math.abs(u) >= hw - 2.3 ? c.side : c.line(u, hw), lane = (x + (Math.abs(u) >= hw - 2.3 ? 0 : 2)) % 4;
    // Meches : des traits qui finissent sur les pointes, plus sombres entre deux, de la seconde couleur au milieu.
    if (lane === 3 && v > edge - 4 && v < edge - 0.5) b.dot(x, y, h[2]);
    if (dyed && lane === 1 && v > edge - 6 && v < edge - 1) b.dot(x, y, d[v > edge - 2.5 ? 2 : 1]);
  }
  // Reflet sur le haut du crane.
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x + 0.5 - N / 2, v = y + 0.5, r = (u + 3) ** 2 / 60 + (v - 18) ** 2 / 30;
    if (b.at(x, y) === id && r > 0.9 && r < 1.25 && u < 4 && v < 18) b.dot(x, y, h[0]);
  }
  if (l.hair === 'raie') for (let y = 12; y < 16; y++) b.dot(N / 2 - 1, y, h[3]);
  if (l.hair === 'plaque') for (const x of [24, 28, 35]) for (let y = 13; y < 19; y++) if (b.at(x, y) === id) b.dot(x + (y > 15 ? 1 : 0), y, h[0]);
  return id;
}

// --- Visage ---

function eyes(b: Board, l: Look, k: Inks): void {
  const s = k.skin, i = k.iris, W = WHITE;
  const lid = (y: number, x0: number, x1: number) => { for (let x = x0; x <= x1; x++) b.pair(x, y, LINE); };
  const white = (y0: number) => { for (let y = y0; y <= 32; y++) for (let x = 23; x <= 27; x++) b.pair(x, y, y === y0 ? W[2] : W[1]); };
  const iris = (y0: number) => {
    for (let y = y0; y <= 32; y++) for (let x = 24; x <= 26; x++) b.pair(x, y, y === y0 ? i[3] : y === 32 ? i[0] : i[1]);
    for (let y = y0 + 1; y <= 31; y++) b.pair(25, y, i[3]);
    b.pair(24, 32, i[0]); b.pair(26, 32, i[1]);
    b.dot(24, y0 + 1, W[0]); b.dot(N - 1 - 26, y0 + 1, W[0]);
  };
  switch (l.eyes) {
    case 'ferme': lid(31, 23, 27); b.pair(22, 32, LINE); b.pair(28, 30, s[2]); break;
    case 'dur': white(30); iris(30); lid(29, 23, 27); lid(30, 26, 27); b.pair(22, 31, LINE); b.pair(27, 29, LINE); b.pair(28, 30, LINE); break;
    case 'fatigue': white(30); iris(30); lid(29, 22, 27); lid(30, 23, 27); for (let x = 23; x <= 27; x++) b.pair(x, 28, s[2]); for (let x = 23; x <= 27; x++) b.pair(x, 34, s[2]); break;
    case 'doux': white(29); iris(29); lid(28, 22, 27); lid(29, 22, 22); b.pair(21, 27, LINE); b.pair(21, 28, LINE); b.pair(23, 33, LINE); b.dot(26, 32, W[0]); b.dot(N - 1 - 24, 32, W[0]); break;
    case 'vif': white(29); iris(29); lid(28, 23, 27); b.pair(22, 29, LINE); b.pair(22, 30, LINE); b.dot(26, 32, W[0]); b.dot(N - 1 - 24, 32, W[0]); break;
    default: white(29); iris(29); lid(28, 23, 27); b.pair(22, 29, LINE);
  }
  if (l.eyes !== 'ferme') for (let x = 24; x <= 26; x++) b.pair(x, 33, s[2]);
  // Sourcils.
  const h = k.hair[l.hair === 'chauve' ? 2 : 3], brow: [number, number][] = l.eyes === 'dur' ? [[22, 24], [23, 24], [24, 25], [25, 25], [26, 26], [27, 27]]
    : l.eyes === 'doux' ? [[22, 26], [23, 25], [24, 24], [25, 24], [26, 24], [27, 25]] : l.eyes === 'fatigue' ? [[22, 26], [23, 26], [24, 26], [25, 25], [26, 25], [27, 24]]
    : [[22, 26], [23, 25], [24, 25], [25, 25], [26, 25], [27, 26]];
  for (const [x, y] of brow) b.pair(x, y, h);
  if (l.body === 'costaud') for (const [x, y] of brow.slice(1)) b.pair(x, y + 1, h);
}

function features(b: Board, l: Look, k: Inks, hw: number): void {
  const s = k.skin;
  eyes(b, l, k);
  // Nez, bouche.
  b.dot(32, 33, s[2]); b.dot(32, 34, s[2]); b.dot(31, 35, s[2]); b.dot(32, 35, s[3]); b.dot(30, 34, s[0]);
  if (l.body === 'femme') { for (let x = 30; x <= 33; x++) b.dot(x, 38, blend(s[3], 0xc0505a, 0.6)); b.dot(31, 39, blend(s[1], 0xe07a80, 0.45)); b.dot(32, 39, blend(s[1], 0xe07a80, 0.45)); }
  else { for (let x = 30; x <= 33; x++) b.dot(x, 38, s[3]); b.dot(31, 39, s[2]); b.dot(32, 39, s[2]); }
  b.dot(29, 37, s[2]); b.dot(34, 37, s[2]);
  const rose = blend(s[1], 0xf06a70, 0.4);
  if (l.mark === 'joues') for (const [x, y] of [[21, 35], [22, 35], [23, 35], [22, 36]]) b.pair(x, y, rose);
  if (l.mark === 'rousseur') for (const [x, y] of [[21, 35], [23, 34], [24, 36], [22, 37], [26, 35]]) b.pair(x, y, blend(s[2], 0x8a4a2a, 0.35));
  if (l.mark === 'balafre') for (let j = 0; j < 9; j++) b.dot(40 - Math.round(j * 0.4), 27 + j, j % 3 === 1 ? 0xe0a090 : 0xb0584c);
  if (l.mark === 'suie') for (const [x, y] of [[20, 35], [21, 35], [21, 36], [22, 36], [23, 36], [22, 37], [40, 28], [41, 29]]) b.dot(x, y, blend(s[1], 0x3a3642, 0.55));
  void hw;
}

function beard(b: Board, l: Look, k: Inks, hw: number, face: Shape): void {
  if (l.beard === 'aucune') return;
  const h = k.hair, mouth = ell(0, 38.5, 3.2, 1.2);
  if (l.beard === 'moustache') b.fill(or(box(-4.5, 36, 4.5, 37.5), both(box(3.5, 37.5, 5, 39.5))), h, { rim: 1, glow: 1 });
  if (l.beard === 'bouc') b.fill(or(and(ell(0, 42.5, 3.6, 3.8), (u, v) => v > 40), box(-1, 39.5, 1, 40.5), box(-4, 36, 4, 37)), h, { rim: 1 });
  if (l.beard === 'courte' || l.beard === 'longue') {
    const jaw = and(face, (u, v) => (v >= 35.5 || (Math.abs(u) >= hw - 2.5 && v >= 29)) && !mouth(u, v));
    b.fill(l.beard === 'longue' ? or(jaw, and(ell(0, 45, 7.5, 9.5), (u, v) => v >= 40)) : jaw, h, { rim: 2 });
    for (let x = 30; x <= 33; x++) b.dot(x, 38, k.skin[3]);
  }
}

// --- Vetements ---

function torso(b: Board, l: Look, k: Inks, sw: number, nk: number): number {
  const t = k.top, u2 = k.trim, s = k.skin;
  const body: Shape = (u, v) => Math.abs(u) <= sw && v >= 46 + Math.max(0, (Math.abs(u) - nk - 2) / (sw - nk - 2)) ** 2 * 7;
  const open = (h: number, w: number): Shape => (u, v) => v < 46 + h * (1 - (u / w) ** 2);
  const bare = l.top === 'debardeur' || l.top === 'robe';
  const base = b.fill(and(body, not(open(l.top === 'tshirt' ? 2.5 : 1.6, nk + 1.5))), bare ? s : t, { rim: 3, glow: 2 });
  switch (l.top) {
    case 'tshirt':
      b.fill(and(body, ell(0, 46, nk + 2.6, 3.4), not(open(2.5, nk + 1.5))), u2, { rim: 1, into: undefined });
      if (l.badge === 'aucun') b.fill(and(body, box(-sw, 55, sw, 57)), u2, { flat: true, bare: true });
      break;
    case 'debardeur':
      b.fill(and(body, or(both(box(7.5, 45, 11, 64)), (u, v) => Math.abs(u) <= 14 && v >= 49.5 + 2.5 * Math.max(0, 1 - (u / 8) ** 2))), t, { rim: 2 });
      break;
    case 'robe':
      b.fill(and(body, or(both(box(7, 45, 10, 64)), (u, v) => Math.abs(u) <= sw - 5 && v >= 50.5 + 1.5 * Math.max(0, 1 - (u / 9) ** 2))), t, { rim: 2 });
      b.fill(and(body, (u, v) => Math.abs(u) <= sw - 5 && v >= 50.5 + 1.5 * Math.max(0, 1 - (u / 9) ** 2) && v <= 52.5 + 1.5 * Math.max(0, 1 - (u / 9) ** 2)), u2, { flat: true });
      break;
    case 'chemise':
      b.fill(tri([-1, 46], [1, 46], [0, 49.5]), s, { into: base, flat: true });
      b.fill(or(tri([-nk - 2.5, 44.5], [-0.5, 46.5], [-3, 50.5]), tri([nk + 2.5, 44.5], [0.5, 46.5], [3, 50.5])), t, { rim: 1, glow: 3 });
      for (const y of [52, 56, 60]) b.dot(31, y, u2[1]);
      for (let y = 50; y < N; y++) b.dot(32, y, t[2]);
      break;
    case 'pull':
      b.fill(and(box(-nk - 1.8, 41.5, nk + 1.8, 48), not(ell(0, 41.5, nk + 1.8, 1))), t, { rim: 1.5 });
      for (let x = 27; x <= 36; x += 2) for (let y = 43; y <= 47; y++) b.dot(x, y, t[2]);
      b.fill(and(body, box(-sw, 57, sw, 59.5)), u2, { flat: true, bare: true });
      break;
    case 'sweat':
      b.fill(and(ell(0, 46.5, nk + 8.5, 4.5), not(ell(0, 45.5, nk + 1.6, 3.2))), t, { rim: 1.5, glow: 2 });
      b.fill(both(stroke([[3, 49], [3.5, 58]], 1.2)), u2, { flat: true, bare: true });
      b.fill(both(ell(3.5, 58.5, 1, 1)), u2, { bare: true });
      break;
    case 'blouson':
      b.fill(and(ell(0, 45, nk + 4.5, 4.5), not(ell(0, 44.2, nk + 1, 3.8))), u2, { rim: 1.5 });
      b.fill(and(body, box(-0.6, 48, 0.6, 64)), u2, { flat: true, bare: true });
      b.fill(box(-1.4, 50, 1.4, 52), u2, { rim: 1 });
      break;
    case 'veste': case 'costume': case 'blouse': {
      const w = l.top === 'costume' ? 0.45 : l.top === 'veste' ? 0.6 : 0.75, inner: Shape = (u, v) => v >= 45 && Math.abs(u) <= 1.5 + (v - 45) * w;
      b.fill(and(body, inner), u2, { rim: 1.5 });
      if (l.top === 'costume') { b.fill(both(tri([0.5, 46.5], [nk + 1.5, 45.5], [3, 51])), u2, { rim: 1, glow: 2 }); }
      b.fill(and(body, both((u, v) => v >= 46 && u >= 1.5 + (v - 45) * w && u <= 3.5 + (v - 45) * w && v <= 58)), t, { rim: 1, glow: 4 });
      if (l.top === 'blouse') { b.fill(box(7, 53, 12, 57), t, { rim: 1, glow: 0 }); b.fill(stroke([[9.5, 51], [9.5, 55]], 1.2), u2, { bare: true }); }
      if (l.top === 'costume') for (const y of [58, 62]) b.dot(28, y, t[3]);
      break;
    }
    case 'uniforme':
      b.fill(and(box(-nk - 1.5, 42.5, nk + 1.5, 47.5), not(ell(0, 42.5, nk + 1.5, 1))), u2, { rim: 1 });
      for (const y of [51, 55, 59, 63]) for (const x of [27, 36]) { b.dot(x, y, u2[0]); b.dot(x + 1, y, u2[2]); }
      for (let y = 48; y < N; y++) b.dot(32, y, t[2]);
      break;
    case 'combi':
      b.fill(or(tri([-nk - 3, 44.5], [-0.5, 47], [-5, 51]), tri([nk + 3, 44.5], [0.5, 47], [5, 51])), u2, { rim: 1, glow: 2 });
      b.fill(and(body, box(-0.6, 47, 0.6, 64)), u2, { flat: true, bare: true });
      break;
    case 'manteau':
      b.fill(and(ell(0, 45, nk + 6.5, 7.5), not(ell(0, 44.5, nk + 1.2, 6.5)), (u, v) => v >= 38.5), t, { rim: 2, glow: 2 });
      for (const y of [53, 58, 63]) for (const x of [27, 36]) { b.dot(x, y, u2[0]); b.dot(x + 1, y, u2[2]); }
      b.fill(and(body, stroke([[-1, 47], [3, 64]], 1)), t, { flat: true, bare: true, into: undefined });
      break;
  }
  return base;
}

function shoulders(b: Board, l: Look, k: Inks, sw: number, nk: number): void {
  const c = k.badge, body: Shape = (u, v) => Math.abs(u) <= sw && v >= 46 + Math.max(0, (Math.abs(u) - nk - 2) / (sw - nk - 2)) ** 2 * 7;
  if (l.shoulders === 'epaulettes') { b.fill(and(body, both(ell(sw - 5, 51, 6, 3.2))), c, { rim: 1.5 }); for (let x = 32 + sw - 11; x <= 32 + sw - 1; x += 2) b.pair(x, 54, c[2]); }
  if (l.shoulders === 'galons') for (const dv of [0, 2.5]) b.fill(and(body, both(stroke([[sw - 9, 48.5 + dv], [sw - 3, 51 + dv]], 1.2))), c, { flat: true, bare: true });
  if (l.shoulders === 'brassard') b.fill(and(body, box(-sw, 56, -sw + 5, 59.5)), c, { rim: 1 });
  if (l.shoulders === 'fourrure') b.fill(and((u, v) => { const a = Math.atan2(v - 46, u), m = 1 + 0.1 * Math.abs(Math.sin(a * 11)); return ((u / (nk + 9)) ** 2 + ((v - 46) / 5.5) ** 2) <= m * m; }, not(ell(0, 44, nk + 1.5, 3.5))), c, { rim: 2, glow: 2 });
}

function emblem(b: Board, l: Look, k: Inks, sw: number): void {
  const c = k.badge;
  const art = (x0: number, y0: number, rows: readonly string[]) => rows.forEach((r, j) => [...r].forEach((ch, i) => { const t = '0123'.indexOf(ch); if (t >= 0) b.dot(x0 + i, y0 + j, c[t]); else if (ch === '#') b.dot(x0 + i, y0 + j, LINE); }));
  if (l.badge === 'atome') art(19, 52, ['..3.3..', '.31313.', '3.101.3', '1110111', '3.101.3', '.31313.', '..3.3..']);
  if (l.badge === 'eclair') art(20, 51, ['..33', '.313', '.31.', '3113', '.313', '.13.', '.3..', '3...']);
  if (l.badge === 'bande') b.fill(and((u, v) => v >= 46 && Math.abs(u) <= sw, stroke([[-sw + 6, 46], [sw - 6, 66]], 4.5)), c, { rim: 1.5 });
  if (l.badge === 'sac' || l.badge === 'bouteille') { b.fill(both(and(box(9, 47.5, 12, 64), (u, v) => v >= 46 + Math.max(0, (Math.abs(u) - 6) / (sw - 6)) ** 2 * 7)), c, { rim: 1 }); b.fill(both(box(9.5, 57, 11.5, 59)), WHITE, { rim: 1, bare: true }); }
}

function neckwear(b: Board, l: Look, k: Inks, nk: number): void {
  const c = k.neck;
  switch (l.neck) {
    case 'cravate': b.fill((u, v) => v >= 48.5 && Math.abs(u) <= 1.4 + (v - 48.5) * 0.11, c, { rim: 1 }); b.fill(ell(0, 47.5, 2.3, 1.8), c, { rim: 1 }); break;
    case 'echarpe': b.fill(ell(0, 45.5, nk + 6, 4), c, { rim: 2 }); b.fill(stroke([[-5, 46], [-6.5, 60]], 4.5, 5.5), c, { rim: 1.5 }); for (const y of [51, 55, 59]) for (let x = 24; x <= 27; x++) b.dot(x, y, c[2]); break;
    case 'foulard': b.fill((u, v) => v >= 44 && v <= 54 && Math.abs(u) <= (54 - v) * 0.95, c, { rim: 1.5 }); b.fill(ell(0, 44.5, nk + 3.5, 2.2), c, { rim: 1 }); break;
    case 'papillon': b.fill(both(ell(2.9, 47, 2.6, 1.9)), c, { rim: 1 }); b.fill(ell(0, 47, 1.1, 1.3), c, { glow: 0 }); break;
    case 'collier': {
      const w = nk + 4.5;
      for (let u = -w; u <= w; u += 2) { const v = 46.5 + 4 * (1 - (u / w) ** 2); b.dot(Math.floor(u + 32), Math.floor(v), c[1]); b.dot(Math.floor(u + 32), Math.floor(v) - 1, c[0]); }
      b.fill(ell(0, 52.5, 1.6, 2), c, { rim: 1 });
      break;
    }
  }
}

// --- Coiffes et lunettes ---

function headwear(b: Board, l: Look, k: Inks, hw: number): void {
  const c = k.hat, d = k.hat2;
  switch (l.hat) {
    case 'casquette': b.fill(and(ell(0, 22, hw + 2.6, 12.5), (u, v) => v <= 21), c, { rim: 3 }); b.fill(and(ell(0, 21.5, hw + 4.5, 3.2), (u, v) => v >= 20), d, { rim: 1, glow: 1 }); b.fill(ell(0, 15, 2, 2), d, { rim: 1 }); break;
    case 'bonnet': b.fill(and(ell(0, 22, hw + 3, 13.5), (u, v) => v <= 22.5), c, { rim: 3 }); b.fill(and(ell(0, 22, hw + 3, 13.5), box(-hw - 4, 18.5, hw + 4, 23)), d, { rim: 1 }); for (let x = 32 - hw - 2; x <= 32 + hw + 2; x += 2) for (let y = 19; y <= 22; y++) if (b.at(x, y)) b.dot(x, y, d[2]); b.fill(ell(0, 8.5, 3.6, 3.2), d, { rim: 1.5 }); break;
    case 'beret': b.fill(ell(-2.5, 16, hw + 5, 5.5), c, { rim: 2.5 }); b.fill(ell(-1, 10, 1, 1.4), c); break;
    case 'kepi': b.fill((u, v) => v >= 7.5 && v <= 20.5 && Math.abs(u) <= hw + 1 - (20.5 - v) * 0.1, c, { rim: 3 }); b.fill(box(-hw - 0.5, 16, hw + 0.5, 19), d, { rim: 1 }); b.fill(and(ell(0, 20.5, hw + 1.5, 3), (u, v) => v >= 19.5), [0x4a4f5c, 0x2c2f38, 0x1c1e26, LINE], { rim: 1 }); b.fill(ell(0, 12.5, 1.8, 2), d, { rim: 1 }); break;
    case 'casque': b.fill(and(ell(0, 21, hw + 3.5, 12.5), (u, v) => v <= 20.5), c, { rim: 3, glow: 2.5 }); b.fill(and(box(-hw - 6, 19.5, hw + 6, 22.5), ell(0, 21, hw + 7, 3)), c, { rim: 1.5 }); b.fill(box(-1.2, 8.8, 1.2, 19.5), c, { rim: 1, glow: 1.5 }); break;
    case 'capuche': case 'cagoule': {
      const hood = l.hat === 'capuche';
      b.fill(and(or(ell(0, 29, hw + (hood ? 6 : 3.2), hood ? 20 : 17.5), hood ? box(-hw - 9, 40, hw + 9, 49) : () => false), not(ell(0, 31.5, hw - (hood ? -0.5 : 0.5), hood ? 14.5 : 12.5)), (u, v) => v <= (hood ? 50 : 46)), c, { rim: 3, glow: 2 });
      break;
    }
    case 'chapeau': b.fill((u, v) => Math.abs(u) <= hw - 0.5 && v <= 19 && v >= 7 + (Math.abs(u) < 3 ? 1.5 : 0), c, { rim: 3 }); b.fill(box(-hw + 0.5, 15, hw - 0.5, 18.5), d, { rim: 1 }); b.fill(ell(0, 19.5, hw + 9, 3), c, { rim: 1.5 }); break;
    case 'paille': b.fill(and(ell(0, 17, hw - 0.5, 9), (u, v) => v <= 18.5), c, { rim: 2.5 }); b.fill(box(-hw + 0.5, 14.5, hw - 0.5, 18), d, { rim: 1 }); b.fill(ell(0, 19.5, hw + 14, 4.4), c, { rim: 1.5 }); for (let x = 12; x < 52; x += 3) b.dot(x, 19, c[2]); break;
    case 'bandeau': b.fill(and(box(-hw - 2, 18, hw + 2, 21.5), ell(0, 27, hw + 2.2, 16)), c, { rim: 1 }); b.fill(and(box(-hw - 2, 19.5, hw + 2, 20), ell(0, 27, hw + 2.2, 16)), d, { flat: true, bare: true }); b.fill(stroke([[hw + 1.5, 20], [hw + 5, 26], [hw + 4, 31]], 2.2, 1.6), c, { rim: 1 }); break;
    case 'lunettes': b.fill(and(box(-hw - 2.5, 17, hw + 2.5, 19.5), ell(0, 27, hw + 2.6, 16)), c, { rim: 1 }); b.fill(both(ell(5.5, 18.5, 4.4, 3.8)), c, { rim: 1 }); b.fill(both(ell(5.5, 18.5, 3, 2.5)), d, { rim: 1, glow: 1.2, bare: true }); b.pair(24, 17, WHITE[0]); break;
    case 'ecouteurs': b.fill(and(ell(0, 26, hw + 4, 16.5), not(ell(0, 26, hw + 2.2, 14.6)), (u, v) => v <= 27), c, { rim: 1, glow: 1 }); b.fill(both(ell(hw + 2.6, 31, 3, 5)), c, { rim: 1.5 }); b.fill(both(ell(hw + 2.9, 31, 1.4, 3)), d, { flat: true, bare: true }); break;
    case 'noeud': b.fill(or(tri([8, 13], [3, 9], [3.5, 17]), tri([8, 13], [13, 9], [12.5, 17])), c, { rim: 1.5 }); b.fill(ell(8, 13, 1.6, 2), d, { rim: 1 }); break;
    case 'fleur': for (let i = 0; i < 5; i++) b.fill(ell(hw - 1 + Math.cos(i * 1.257 - 1.57) * 2.6, 17 + Math.sin(i * 1.257 - 1.57) * 2.6, 2.1, 2.1), c, { rim: 1 }); b.fill(ell(hw - 1, 17, 1.4, 1.4), d, { rim: 0.8 }); break;
  }
}

function eyewear(b: Board, l: Look, k: Inks, hw: number, face: Shape): void {
  const c = k.face;
  const frames = (fill: number | null) => {
    const lens = both(box(4.5, 28.5, 10.5, 34.5)), rim = and(lens, not(both(box(5.5, 29.5, 9.5, 33.5))));
    if (fill !== null) b.fill(both(box(5.5, 29.5, 9.5, 33.5)), [fill, fill, blend(fill, 0, 0.3), LINE], { glow: 0, rim: 1 });
    b.fill(or(rim, box(-4.5, 30, 4.5, 30.8), both(box(10.5, 30, hw + 0.5, 30.8))), c, { flat: true, bare: true });
    b.pair(27, 30, WHITE[fill === null ? 1 : 2]); b.pair(26, 30, fill === null ? WHITE[2] : blend(fill, 0xffffff, 0.3));
  };
  switch (l.face) {
    case 'lunettes': frames(null); break;
    case 'noires': frames(blend(c[3], LINE, 0.5)); break;
    case 'visiere': b.glass(and(box(-hw - 1.5, 28, hw + 1.5, 33.5), ell(0, 30, hw + 2.5, 16)), c[1], 0.6); b.fill(and(box(-hw - 1.5, 27.5, hw + 1.5, 28.4), ell(0, 30, hw + 2.5, 16)), c, { flat: true, bare: true }); break;
    case 'masque': b.fill(both(box(7, 33, hw + 0.5, 33.8)), c, { flat: true, bare: true }); b.fill(and(ell(0, 38.5, 8, 6.5), (u, v) => v >= 32.5), c, { rim: 2, glow: 2 }); b.fill(both(ell(8.5, 40.5, 3, 3.4)), [c[2], c[2], c[3], LINE], { rim: 1 }); for (const y of [37, 39, 41]) for (let x = 29; x <= 34; x++) b.dot(x, y, c[3]); break;
    case 'cache': b.fill(stroke([[4, 28], [-hw - 1, 22]], 1.2), c, { flat: true, bare: true }); b.fill(ell(6.5, 31, 4, 3.4), [c[2], c[3], LINE, LINE], { rim: 1 }); break;
    case 'bouche': b.fill(or(and(face, (u, v) => v >= 34.5), and(box(-hw - 1, 38, hw + 1, 48), ell(0, 44, hw + 1, 8))), c, { rim: 2.5 }); for (const y of [38, 42]) for (let x = 25; x <= 38; x++) if (b.at(x, y)) b.dot(x, y, c[2]); break;
    case 'plongee': {
      const rim = ell(0, 31, hw + 0.5, 6.5), glass = ell(0, 31, hw - 1.2, 4.8);
      b.fill(and(rim, not(glass)), c, { rim: 1 }); b.glass(glass, 0xa9dcf2, 0.4); b.dot(23, 28, 0xffffff); b.dot(24, 28, 0xe4f6ff);
      b.fill(and(ell(0, 37, 3, 2.5), (u, v) => v >= 35.5), c, { rim: 1 });
      b.fill(stroke([[hw + 2, 36], [hw + 3.5, 26], [hw + 3.5, 12]], 2.6), k.hat2, { rim: 1 });
      break;
    }
  }
}

// --- Assemblage ---

/** Buste en RGBA, 64 x 64. */
export function portrait(look: Partial<Look>): Uint8ClampedArray<ArrayBuffer> {
  const l: Look = { ...PLAIN, ...look }, k = inks(l), b = new Board();
  const hw = HEAD[l.body], sw = SHOULDERS[l.body], nk = NECK[l.body], p = l.body === 'costaud' ? 3.5 : l.body === 'femme' ? 1.8 : 2.4;
  const face: Shape = (u, v) => {
    if (v < 12 || v > CHIN) return false;
    if (v <= 28) return (u / hw) ** 2 + ((v - 28) / 16) ** 2 <= 1;
    const w = hw * Math.max(0, 1 - ((v - 28) / (CHIN - 28)) ** p) ** (1 / p);
    return Math.abs(u) <= Math.max(w, 3);
  };
  const hood = l.hat === 'capuche' || l.hat === 'cagoule';

  if (l.cape !== 'aucune') b.fill((u, v) => v >= 44 && Math.abs(u) <= sw - 3 + (v - 44) * (l.cape === 'longue' ? 0.7 : 0.4), k.cape, { rim: 3 });
  if (l.badge === 'bouteille') { b.fill(and(box(13, 28, 19.5, 64), or(ell(16.25, 29, 3.25, 2.5), (u, v) => v >= 29)), k.badge, { rim: 2, glow: 1.5 }); b.fill(box(15, 24, 17.5, 27.5), [0x8b909c, 0x6a6e7a, 0x4a4f5c, LINE], { rim: 1 }); }
  if (l.hair !== 'chauve' && !hood) { backHair(b, l, k, hw); if (l.hair !== 'rase' && l.hair !== 'crete') b.fill(cap(l, hw), k.hair, { rim: 3, glow: 2 }); }
  const neck = b.fill((u, v) => Math.abs(u) <= nk && v >= 34 && v <= 52, k.skin, { glow: 0, rim: 1.5 });
  const shirt = torso(b, l, k, sw, nk);
  shoulders(b, l, k, sw, nk);
  emblem(b, l, k, sw);
  if (l.cape !== 'aucune') { b.fill(and(both(ell(nk + 6, 44, 3.4, 5)), (u, v) => v <= 48), k.cape, { rim: 1.5 }); b.fill(both(ell(nk + 2.5, 47.5, 1.6, 1.6)), [0xffe08a, 0xf0b429, 0xb8862b, LINE], { rim: 1 }); }
  neckwear(b, l, k, nk);
  if (l.hair !== 'chauve' && !hood) locks(b, l, k, hw);
  const ears = b.fill(both(ell(hw + 0.3, 31.5, 2.6, 4)), k.skin, { glow: 0.8, rim: 1 });
  b.pair(32 + Math.round(hw), 31, k.skin[2]); b.pair(32 + Math.round(hw), 32, k.skin[2]);
  const head = b.fill(face, k.skin, { rim: 2.5, glow: 2 });
  b.shade(head, [neck], 4, k.skin);
  void shirt;
  features(b, l, k, hw);
  beard(b, l, k, hw, face);
  const hair = hood ? -1 : fringe(b, l, k, hw);
  if (hair > 0) b.shade(hair, [head, ears], 2, k.skin);
  eyewear(b, l, k, hw, face);
  headwear(b, l, k, hw);
  return b.finish();
}
