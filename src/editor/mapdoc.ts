/** Map en cours d'edition : pinceaux, remplissage, copie, annulation. Sans affichage. */
import type { GameMap, Npc, PlaceName, Prop, PropKind, Spawn } from '../world/map.ts';

export type Layer = 'terrain' | 'heights' | 'biomes' | 'cover' | 'areas';
export const LAYERS: Layer[] = ['terrain', 'heights', 'biomes', 'cover', 'areas'];
/** Tout ce qui n'est pas une case. */
export interface Things { props: Prop[]; npcs: Npc[]; spawns: Spawn[]; places: PlaceName[]; areaNames: Record<string, string> }
export type ThingKind = 'props' | 'npcs' | 'spawns' | 'places';
export interface Picked { kind: ThingKind; index: number }
interface Step { cells: Map<number, [before: string, after: string]>; things: [before: string, after: string] | null }
export interface Clip { w: number; h: number; layers: Record<Layer, string[][]> }

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const big = (c: string) => c === 'A' || c === 'B' || c === 'R';

export class MapDoc {
  readonly w: number;
  readonly h: number;
  things: Things;
  dirty = false;
  /** La carte telle qu'ouverte : plongees, courants, ponts et mecanismes ne s'editent pas ici. */
  readonly base: GameMap;
  private rows: Record<Layer, string[][]>;
  private past: Step[] = [];
  private future: Step[] = [];
  private step: Step | null = null;
  private before = '';

  constructor(map: GameMap) {
    this.base = map;
    this.w = map.width;
    this.h = map.height;
    this.rows = Object.fromEntries(LAYERS.map(l => [l, map[l].map(r => [...r])])) as Record<Layer, string[][]>;
    this.things = structuredClone({ props: map.props, npcs: map.npcs, spawns: map.spawns, places: map.places, areaNames: map.areaNames });
  }

  inside(x: number, y: number): boolean { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  get(l: Layer, x: number, y: number): string { return this.rows[l][y]?.[x] ?? ''; }

  toMap(): GameMap {
    return { ...this.base, ...structuredClone(this.things), ...Object.fromEntries(LAYERS.map(l => [l, this.rows[l].map(r => r.join(''))])) } as GameMap;
  }

  // --- Etapes : tout ce qui se passe entre begin et commit s'annule d'un coup ---

  begin(): void {
    if (this.step) return;
    this.step = { cells: new Map(), things: null };
    this.before = JSON.stringify(this.things);
  }
  commit(): boolean {
    const s = this.step;
    this.step = null;
    if (!s) return false;
    const after = JSON.stringify(this.things);
    if (after !== this.before) s.things = [this.before, after];
    for (const [k, [a, b]] of s.cells) if (a === b) s.cells.delete(k);
    if (!s.cells.size && !s.things) return false;
    this.past.push(s);
    if (this.past.length > 200) this.past.shift();
    this.future = [];
    return this.dirty = true;
  }
  /** Une action simple, annulable. */
  edit(f: () => void): boolean { this.begin(); f(); return this.commit(); }
  get canUndo(): boolean { return this.past.length > 0; }
  get canRedo(): boolean { return this.future.length > 0; }
  undo(): boolean { this.commit(); return this.replay(this.past, this.future, 0); }
  redo(): boolean { this.commit(); return this.replay(this.future, this.past, 1); }
  private replay(from: Step[], to: Step[], side: 0 | 1): boolean {
    const s = from.pop();
    if (!s) return false;
    const n = this.w * this.h;
    for (const [k, v] of s.cells) { const c = k % n; this.rows[LAYERS[Math.floor(k / n)]][Math.floor(c / this.w)][c % this.w] = v[side]; }
    if (s.things) this.things = JSON.parse(s.things[side]) as Things;
    to.push(s);
    return this.dirty = true;
  }

  // --- Cases ---

  set(l: Layer, x: number, y: number, c: string): void {
    if (!this.inside(x, y)) return;
    const row = this.rows[l][y], was = row[x];
    if (was === c) return;
    const k = (LAYERS.indexOf(l) * this.h + y) * this.w + x, old = this.step?.cells.get(k);
    this.step?.cells.set(k, [old ? old[0] : was, c]);
    row[x] = c;
  }

  /** Obstacle qui couvre une case, ou null. Arbres et rochers occupent 2 x 2 cases depuis leur coin haut gauche. */
  coverAt(x: number, y: number): { x: number; y: number; c: string } | null {
    for (const [dx, dy] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) {
      const c = this.get('cover', x + dx, y + dy);
      if (c && c !== '.' && (big(c) || (!dx && !dy))) return { x: x + dx, y: y + dy, c };
    }
    return null;
  }
  clearCover(x: number, y: number): void { for (let c = this.coverAt(x, y); c; c = this.coverAt(x, y)) this.set('cover', c.x, c.y, '.'); }

  /** Peint une case. Les arbres se calent sur une grille de deux cases, pour former des bois sans trous. */
  paint(l: Layer, x: number, y: number, c: string): void {
    if (!this.inside(x, y)) return;
    if (l !== 'cover') {
      this.set(l, x, y, c);
      // Un chemin, de l'eau ou des herbes ne restent pas sous un arbre.
      if (l === 'terrain' && c !== '.') this.clearCover(x, y);
      return;
    }
    if (c === '.') return this.clearCover(x, y);
    if (!big(c)) { this.clearCover(x, y); return this.set('cover', x, y, c); }
    const bx = x & ~1, by = y & ~1;
    if (!this.inside(bx + 1, by + 1) || this.get('cover', bx, by) === c) return;
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) this.clearCover(bx + dx, by + dy);
    this.set('cover', bx, by, c);
  }
  raise(x: number, y: number, by: number): void {
    if (this.inside(x, y)) this.set('heights', x, y, Math.max(0, Math.min(35, parseInt(this.get('heights', x, y), 36) + by)).toString(36));
  }

  /** Cases voisines de meme valeur, a partir d'un point. Vide si la zone depasse `most` cases. */
  region(l: Layer, x: number, y: number, most = 30_000): [number, number][] {
    const want = this.get(l, x, y), seen = new Set<number>([y * this.w + x]), out: [number, number][] = [[x, y]];
    for (let i = 0; i < out.length; i++) {
      if (out.length > most) return [];
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const a = out[i][0] + dx, b = out[i][1] + dy, k = b * this.w + a;
        if (this.inside(a, b) && !seen.has(k) && this.get(l, a, b) === want) { seen.add(k); out.push([a, b]); }
      }
    }
    return out;
  }

  copy(x0: number, y0: number, x1: number, y1: number): Clip {
    const w = x1 - x0 + 1, h = y1 - y0 + 1;
    return { w, h, layers: Object.fromEntries(LAYERS.map(l => [l, Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => this.get(l, x0 + x, y0 + y)))])) as Record<Layer, string[][]> };
  }
  /** Colle le decor. Le nom du lieu n'est pas copie. */
  paste(c: Clip, x0: number, y0: number): void {
    for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) if (this.inside(x0 + x, y0 + y)) this.clearCover(x0 + x, y0 + y);
    for (const l of LAYERS) if (l !== 'areas') for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) {
      const v = c.layers[l][y][x];
      // Un arbre coupe par le bord de la selection n'est pas recopie.
      if (!v || (l === 'cover' && big(v) && (x + 1 >= c.w || y + 1 >= c.h || !this.inside(x0 + x + 1, y0 + y + 1)))) continue;
      this.set(l, x0 + x, y0 + y, v);
    }
  }

  /** Nouveau lieu : renvoie son caractere, ou null s'il n'en reste plus. */
  newArea(name: string): string | null {
    const c = [...LETTERS].find(n => !(n in this.things.areaNames));
    if (c) this.things.areaNames[c] = name;
    return c ?? null;
  }

  // --- Objets ---

  /** Objet sous une case, le plus petit d'abord. */
  thingAt(x: number, y: number, kinds: Record<string, PropKind>): Picked | null {
    for (const kind of ['npcs', 'spawns', 'places'] as const) {
      const index = this.things[kind].findIndex(t => t.x === x && t.y === y);
      if (index >= 0) return { kind, index };
    }
    const index = this.things.props.findIndex(p => { const k = kinds[p.model]; return x >= p.x && y >= p.y && x < p.x + k.w && y < p.y + k.h; });
    return index >= 0 ? { kind: 'props', index } : null;
  }
}
