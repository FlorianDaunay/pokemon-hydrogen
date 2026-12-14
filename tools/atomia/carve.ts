/**
 * Outils communs aux scripts qui sculptent une carte deja editee : sentiers, clairieres, decors.
 * Rien n'est jamais rendu inaccessible : `save` compare l'avant et l'apres, et refuse d'ecrire au moindre doute.
 */
import fs from 'node:fs';
import { DELTA, reachable, validateMap, World, type GameMap, type Npc, type Prop, type PropKind, type Swim } from '../../src/world/map.ts';
import type { Command, Dir } from '../../src/game/types.ts';
import { noise } from '../noise.ts';

export type Pt = [number, number];
export class Carver {
  readonly map: GameMap;
  readonly kinds = JSON.parse(fs.readFileSync('content/props.json', 'utf8')) as Record<string, PropKind>;
  readonly T: string[][]; readonly L: string[][]; readonly C: string[][]; readonly B: string[][]; readonly A: string[][];
  private file: string;
  private was: { swim?: Swim; seen: Uint8Array }[];
  private names = new Set<string>();

  constructor(id: string) {
    this.file = `content/maps/${id}.json`;
    this.map = JSON.parse(fs.readFileSync(this.file, 'utf8')) as GameMap;
    const grid = (rows: string[]) => rows.map(r => [...r]), m = this.map;
    [this.T, this.L, this.C, this.B, this.A] = [m.terrain, m.heights, m.cover, m.biomes, m.areas].map(grid);
    const w = new World(structuredClone(m), this.kinds);
    this.was = [undefined, { badges: 99, climb: true }].map(swim => ({ swim, seen: this.flood(w, swim) }));
    this.held = this.flood(w, undefined, true);
  }
  /** Cases ou l'on va a pied sans passer aucun garde. */
  private held: Uint8Array;
  private flood(w: World, swim?: Swim, guarded = false): Uint8Array {
    const out = new Uint8Array(w.map.width * w.map.height), walls = new Set(w.map.npcs.filter(n => n.id.startsWith('garde-')).map(n => `${n.x},${n.y}`));
    for (const s of w.map.spawns) reachable(w, s.x, s.y, guarded ? (x, y) => walls.has(`${x},${y}`) : undefined, false, swim).forEach((v, i) => { if (v) out[i] = 1; });
    return out;
  }

  inside(x: number, y: number): boolean { return y >= 0 && x >= 0 && y < this.map.height && x < this.map.width; }
  level(x: number, y: number): number { return parseInt(this.L[y][x], 36); }
  area(name: string): string {
    const known = Object.keys(this.map.areaNames).find(k => this.map.areaNames[k] === name);
    if (known) return known;
    const free = [...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789@$%&*+-:;<>?éèàùç'].find(c => !(c in this.map.areaNames))!;
    this.map.areaNames[free] = name;
    return free;
  }
  place(name: string, x: number, y: number, kind: 'place' | 'town' = 'place'): void { if (!this.map.places!.some(p => p.name === name)) this.map.places!.push({ name, x, y, kind } as NonNullable<GameMap['places']>[number]); }

  /** Case prise par un batiment ou un decor. */
  propAt(x: number, y: number, skin = 0): boolean { return this.map.props.some(p => { const k = this.kinds[p.model]; return x >= p.x - skin && y >= p.y - skin && x < p.x + k.w + skin && y < p.y + k.h + skin; }); }
  npcAt(x: number, y: number, skin = 0): boolean { return this.map.npcs.some(n => Math.max(Math.abs(n.x - x), Math.abs(n.y - y)) <= skin); }
  /** Retire ce qui deborde sur une case, y compris un arbre ancre a cote. */
  clear(x: number, y: number): void { for (const [dx, dy] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) if (this.inside(x + dx, y + dy)) { const c = this.C[y + dy][x + dx]; if (c !== '.' && ((!dx && !dy) || !'b#'.includes(c))) this.C[y + dy][x + dx] = '.'; } }
  covered(x: number, y: number): boolean { return [[0, 0], [-1, 0], [0, -1], [-1, -1]].some(([dx, dy]) => { const c = this.C[y + dy]?.[x + dx] ?? '.'; return c !== '.' && ((!dx && !dy) || !'b#'.includes(c)); }); }
  /** Arbre ou rocher de deux cases, s'il y a la place. */
  tree(x: number, y: number, kind: string, ok: (x: number, y: number) => boolean = () => true): boolean {
    const l = this.L[y]?.[x];
    for (let b = y; b < y + 2; b++) for (let a = x; a < x + 2; a++) if (!this.inside(a, b) || this.L[b][a] !== l || !'.tf'.includes(this.T[b][a]) || this.covered(a, b) || this.propAt(a, b) || this.npcAt(a, b, 1) || !ok(a, b)) return false;
    this.C[y][x] = kind;
    return true;
  }
  /** Decor, apres avoir fait place nette. Refuse de se poser sur autre chose, a cheval sur une falaise ou dans l'eau (sauf s'il flotte). */
  put(model: string, x: number, y: number, more: Omit<Prop, 'model' | 'x' | 'y'> = {}): void {
    const k = this.kinds[model];
    if (!k) throw new Error(`Décor inconnu : ${model}`);
    for (let b = y; b < y + k.h; b++) for (let a = x; a < x + k.w; a++) {
      const wet = '~l'.includes(this.T[b][a]);
      if (this.L[b][a] !== this.L[y][x] || wet !== !!k.afloat || '^v<>=o'.includes(this.T[b][a]) || this.propAt(a, b) || this.npcAt(a, b)) throw new Error(`${model} en ${x},${y} : case ${a},${b} prise (« ${this.T[b][a]} », niveau ${this.L[b][a]})`);
      this.clear(a, b);
    }
    this.map.props.push({ model, x, y, ...more });
  }
  /** Meme chose, mais renonce sans bruit. */
  maybe(model: string, x: number, y: number): boolean { try { this.put(model, x, y); return true; } catch { return false; } }

  // --- Personnages ---
  npc(n: Npc): void { if (this.names.has(n.id) || this.map.npcs.some(o => o.id === n.id)) throw new Error(`PNJ en double : ${n.id}`); this.names.add(n.id); this.clear(n.x, n.y); this.map.npcs.push(n); }
  talk(id: string, char: string, x: number, y: number, dir: Dir, ...say: string[]): void { this.npc({ id, char, x, y, dir, script: say.map(t => ({ say: t })) }); }
  foe(id: string, char: string, x: number, y: number, dir: Dir, range = 4): void { this.npc({ id, char, x, y, dir, trainer: id, ...range ? { sight: { range } } : {} }); }
  /** Objet au sol, a ramasser une seule fois. */
  loot(item: string, x: number, y: number, count = 1): void {
    const flag = `objet.${this.map.id}.${x}-${y}`, script: Command[] = [{ set: flag }, { find: item, ...count > 1 ? { count } : {} }];
    this.npc({ id: `objet-${x}-${y}`, char: 'pl85', x, y, dir: 'down', when: { not: { flag } }, script });
  }

  // --- Terrain ---
  /** Zone ronde ou ovale au bord ondule. */
  blob(cx: number, cy: number, rx: number, ry: number, seed: number, f: (x: number, y: number, edge: number) => void): void {
    for (let y = Math.floor(cy - ry * 1.4); y <= cy + ry * 1.4; y++) for (let x = Math.floor(cx - rx * 1.4); x <= cx + rx * 1.4; x++) {
      if (!this.inside(x, y)) continue;
      const d = Math.hypot((x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry) + (noise(x, y, 5, seed) - 0.5) * 0.45;
      if (d < 1) f(x, y, 1 - d);
    }
  }
  /** Courbe douce passant par des points, avec un peu d'errance. */
  curve(points: Pt[], wander = 0, seed = 1): Pt[] {
    const out: Pt[] = [];
    for (let i = 0; i + 1 < points.length; i++) {
      const p = [points[i - 1] ?? points[i], points[i], points[i + 1], points[i + 2] ?? points[i + 1]], n = Math.ceil(Math.hypot(p[2][0] - p[1][0], p[2][1] - p[1][1]) * 2);
      for (let s = 0; s < n; s++) {
        const t = s / n, at = (k: 0 | 1) => 0.5 * (2 * p[1][k] + (p[2][k] - p[0][k]) * t + (2 * p[0][k] - 5 * p[1][k] + 4 * p[2][k] - p[3][k]) * t * t + (3 * p[1][k] - p[0][k] - 3 * p[2][k] + p[3][k]) * t ** 3), fade = Math.sin(t * Math.PI) * wander;
        out.push([at(0) + (noise(i * 50 + s, 0, 7, seed) - 0.5) * 2 * fade, at(1) + (noise(i * 50 + s, 99, 7, seed) - 0.5) * 2 * fade]);
      }
    }
    out.push(points.at(-1)!);
    return out;
  }
  /** Cases a moins de `r` d'une courbe. */
  along(line: Pt[], r: number, f: (x: number, y: number) => void): void {
    const done = new Set<number>();
    for (const [px, py] of line) for (let y = Math.floor(py - r); y <= py + r; y++) for (let x = Math.floor(px - r); x <= px + r; x++) {
      const k = y * this.map.width + x;
      if (!this.inside(x, y) || done.has(k) || Math.hypot(x + 0.5 - px, y + 0.5 - py) > r) continue;
      done.add(k); f(x, y);
    }
  }

  /** Bloc de 2x2 cases libre et plat. */
  free(x: number, y: number): boolean {
    for (let b = y; b < y + 2; b++) for (let a = x; a < x + 2; a++) if (!this.inside(a, b) || a < 2 || b < 2 || this.L[b][a] !== this.L[y][x] || !'.,tfb'.includes(this.T[b][a]) || this.propAt(a, b) || this.npcAt(a, b)) return false;
    return true;
  }
  /** Bloc libre le plus proche qui convient, ou null. */
  nearest(x: number, y: number, ok: (x: number, y: number) => boolean = () => true, far = 60): Pt | null {
    let best: Pt | null = null, d = far * far;
    for (let b = y - far; b <= y + far; b++) for (let a = x - far; a <= x + far; a++) { const n = (a - x) ** 2 + (b - y) ** 2; if (n < d && this.inside(a, b) && this.free(a, b) && ok(a, b)) { d = n; best = [a, b]; } }
    return best;
  }
  /** Accessible a pied avant tout changement. */
  reached(x: number, y: number): boolean { return !!this.was[0].seen[y * this.map.width + x]; }

  /**
   * Sentier de deux cases de large entre deux endroits, qui serpente, contourne l'eau et les batiments, et taille des escaliers dans les falaises.
   * `paint` : terrain laisse sous les pas (`,` chemin, `.` simple trouee entre les arbres).
   */
  trail(from: Pt, to: Pt, o: { paint?: string; seed?: number; sway?: number; stairs?: number; avoid?: (x: number, y: number) => boolean } = {}): Pt[] {
    const { paint = ',', seed = 1, sway = 6, stairs = 14 } = o, W = this.map.width, N = W * this.map.height;
    /** Cases a aplanir pour qu'un bloc soit de niveau, ou -1 s'il est impraticable. Au plus un niveau d'ecart. */
    const rough = (x: number, y: number): number => {
      let n = 0;
      for (let b = y; b < y + 2; b++) for (let a = x; a < x + 2; a++) {
        if (!this.inside(a, b) || a < 2 || b < 2 || !'.,tfb'.includes(this.T[b][a]) || this.propAt(a, b) || this.npcAt(a, b) || o.avoid?.(a, b)) return -1;
        const d = Math.abs(this.level(a, b) - this.level(x, y));
        if (d > 1 || (d && (this.T[b][a] === ',' || this.T[b][a] === 'b' || Object.values(DELTA).some(([p, q]) => '^v<>=~'.includes(this.T[b + q]?.[a + p] ?? '.'))))) return -1;
        n += d;
      }
      return n;
    };
    const memo = new Map<number, number>(), bumps = (x: number, y: number) => { const k = y * W + x; let v = memo.get(k); if (v === undefined) memo.set(k, v = rough(x, y)); return v; }, ok = (x: number, y: number) => bumps(x, y) >= 0;
    const cost = new Float64Array(N).fill(Infinity), came = new Int32Array(N).fill(-1), start = from[1] * W + from[0], goal = to[1] * W + to[0];
    const heap: [number, number][] = [];
    const push = (c: number, k: number) => { heap.push([c, k]); for (let i = heap.length - 1; i;) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop()!; if (heap.length) { heap[0] = last; for (let i = 0; ;) { let m = i; for (const c of [2 * i + 1, 2 * i + 2]) if (c < heap.length && heap[c][0] < heap[m][0]) m = c; if (m === i) break;[heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
    if (!ok(...from) || !ok(...to)) throw new Error(`Sentier ${from} → ${to} : extrémité prise (${ok(...from) ? 'arrivée' : 'départ'})`);
    cost[start] = 0; push(0, start);
    const est = (k: number) => Math.hypot(k % W - to[0], Math.floor(k / W) - to[1]);
    while (heap.length) {
      const [c, k] = pop();
      if (k === goal) break;
      const x = k % W, y = Math.floor(k / W);
      if (c > cost[k] + est(k) + 1e-6) continue;
      for (const [dx, dy] of Object.values(DELTA)) {
        const step = (nx: number, ny: number, price: number) => { const n = ny * W + nx, t = cost[k] + price; if (t < cost[n]) { cost[n] = t; came[n] = k; push(t + est(n), n); } };
        if (ok(x + dx, y + dy) && this.L[y + dy][x + dx] === this.L[y][x]) { step(x + dx, y + dy, 1 + noise(x, y, 6, seed) * sway + bumps(x + dx, y + dy) * 2.5 + (this.covered(x + dx, y + dy) ? 0.3 : 0)); continue; }
        // Marche : deux cases d'escalier au pied de la falaise, puis le palier. Jamais en travers d'une rampe.
        const up = this.inside(x + dx * 3, y + dy * 3) ? this.level(x + dx * 3, y + dy * 3) - this.level(x, y) : 0;
        if (Math.abs(up) !== 1 || !ok(x + dx * 3, y + dy * 3)) continue;
        if (this.stair(x, y, dx, dy, up, true)) step(x + dx * 3, y + dy * 3, stairs + bumps(x + dx * 3, y + dy * 3) * 2.5);
      }
    }
    if (!Number.isFinite(cost[goal])) throw new Error(`Sentier ${from} → ${to} : aucun passage`);
    const way: number[] = [];
    for (let k = goal; k >= 0; k = came[k]) way.push(k);
    const laid: Pt[] = [], lay = (x: number, y: number, level?: string) => { laid.push([x, y]); this.clear(x, y); if (level) this.L[y][x] = level; if ('.tf'.includes(this.T[y][x])) this.T[y][x] = paint; };
    const levels = new Map(way.map(k => [k, this.L[Math.floor(k / W)][k % W]]));
    way.reverse().forEach((k, i) => {
      const x = k % W, y = Math.floor(k / W), p = way[i - 1];
      for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) lay(x + a, y + b, levels.get(k));
      if (p === undefined) return;
      const dx = Math.sign(x - p % W), dy = Math.sign(y - Math.floor(p / W)), far = Math.abs(x - p % W) + Math.abs(y - Math.floor(p / W));
      if (far > 1) this.stair(p % W, Math.floor(p / W), dx, dy, parseInt(levels.get(k)!, 36) - parseInt(levels.get(p)!, 36), false, lay);
    });
    return laid;
  }
  /** Essaie (ou taille) la marche entre le bloc (x, y) et celui trois cases plus loin. La case du milieu, au niveau bas, porte l'escalier. */
  private stair(x: number, y: number, dx: number, dy: number, up: number, dry: boolean, lay: (x: number, y: number) => void = () => undefined): boolean {
    const low = up > 0 ? this.level(x, y) : this.level(x, y) - 1, side: Pt = dx ? [0, 1] : [1, 0], out: [Pt, Pt][] = [];
    // Les rangees entre les deux blocs, dans le sens de la marche.
    const base: Pt = [dx > 0 ? x + 2 : dx < 0 ? x - 1 : x, dy > 0 ? y + 2 : dy < 0 ? y - 1 : y];
    const cells = (i: number): Pt[] => [0, 1].map(s => [base[0] + (dx * i) + side[0] * s, base[1] + (dy * i) + side[1] * s] as Pt);
    // Le bloc suivant commence trois cases plus loin : une seule rangee les separe.
    const row = cells(0);
    for (const [a, b] of row) if (!this.inside(a, b) || !'.,tf'.includes(this.T[b][a]) || this.propAt(a, b) || this.npcAt(a, b)) return false;
    const lv = row.map(([a, b]) => this.level(a, b));
    if (lv.some(l => l < low || l > low + 1)) return false;
    // Pas d'escalier colle a un autre, en travers.
    for (const [a, b] of row) for (const [ex, ey] of Object.values(DELTA)) if ('^v<>'.includes(this.T[b + ey]?.[a + ex] ?? '.')) return false;
    if (dry) return true;
    void out;
    const dir = up > 0 ? dx > 0 ? '>' : dx < 0 ? '<' : dy > 0 ? 'v' : '^' : dx > 0 ? '<' : dx < 0 ? '>' : dy > 0 ? '^' : 'v';
    for (const [a, b] of row) { lay(a, b); this.clear(a, b); this.L[b][a] = low.toString(36); this.T[b][a] = dir; }
    return true;
  }

  /** Verifie tout, puis ecrit. `may` : cases qu'on a le droit de fermer. */
  save(message: string, may: (x: number, y: number) => boolean = () => false): void {
    const m = this.map, flat = (g: string[][]) => g.map(r => r.join(''));
    Object.assign(m, { terrain: flat(this.T), heights: flat(this.L), cover: flat(this.C), biomes: flat(this.B), areas: flat(this.A) });
    // Replis ou l'on tomberait sans pouvoir remonter, et qui n'existaient pas : des buissons les bouchent.
    const W = m.width;
    let shut = 0;
    for (let k = 0; k < 6; k++) {
      const t = new World(m, this.kinds), s = m.spawns[0], go = reachable(t, s.x, s.y), back = reachable(t, s.x, s.y, undefined, true), holes = [...go.keys()].filter(i => go[i] && !back[i] && !this.was[0].seen[i]);
      if (!holes.length) break;
      for (const i of holes) { const x = i % W, y = Math.floor(i / W); if (!this.npcAt(x, y)) { this.C[y][x] = 'b'; shut++; } }
      m.cover = flat(this.C);
    }
    if (shut) console.log(`${shut} cases sans retour bouchées par des buissons`);
    const w = new World(m, this.kinds), errors = validateMap(m, this.kinds);
    for (const { swim, seen } of this.was) {
      const now = this.flood(w, swim);
      let lost = 0, at = '';
      seen.forEach((v, i) => { const x = i % W, y = Math.floor(i / W); if (v && !now[i] && (w.open(x, y) || w.wet(x, y)) && !may(x, y)) { lost++; at ||= `${x},${y}`; } });
      if (lost) errors.push(`${swim ? 'à la nage' : 'à pied'} : ${lost} cases ne sont plus accessibles, dont ${at}`);
    }
    const free = this.flood(w, undefined, true), sneak = free.findIndex((v, i) => !!v && !this.held[i] && !!this.was[0].seen[i]);
    if (sneak >= 0) errors.push(`un passage contourne les gardes : ${sneak % W},${Math.floor(sneak / W)} s’atteint sans badge`);
    const spot = new Set<string>();
    for (const n of m.npcs) {
      if (this.names.has(n.id) && !w.open(n.x, n.y) && !w.wet(n.x, n.y)) errors.push(`${n.id} mal placé en ${n.x},${n.y}`);
      if (spot.has(`${n.x},${n.y}`)) errors.push(`${n.id} : deux personnages en ${n.x},${n.y}`);
      spot.add(`${n.x},${n.y}`);
    }
    if (errors.length) { console.error([...new Set(errors)].slice(0, 40).join('\n')); process.exit(1); }
    if (process.argv.includes('--essai')) return void console.log(`${message} (essai : rien n’est écrit)`);
    const copy = `packs/copies/${m.id}-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`;
    fs.mkdirSync('packs/copies', { recursive: true });
    fs.copyFileSync(this.file, copy);
    fs.writeFileSync(this.file, JSON.stringify(m, null, 1) + '\n');
    console.log(`${message} Ancienne version : ${copy}`);
  }
}
