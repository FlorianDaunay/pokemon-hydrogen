/**
 * Mecanismes d'arene : rochers a pousser et courants d'air. Sans affichage, pour que les tests verifient chaque enigme.
 * Un rocher pousse dans le vide le comble, coupe le vent s'il est sur son passage, et cache le joueur des dresseurs.
 * L'etat repart de zero a chaque entree dans la salle : on peut toujours sortir et recommencer.
 */
import type { Dir } from '../game/types.ts';
import { DELTA, OPPOSITE, type Move, type Npc, type Swim, type World } from './map.ts';

export type Busy = (x: number, y: number) => boolean;
export interface Boulder { x: number; y: number; sunk: boolean }
export interface Step { kind: Move | 'fly'; x: number; y: number; /** Rocher pousse. */ boulder?: Boulder }

export class Puzzle {
  readonly boulders: Boulder[];
  readonly world: World;
  private gusts = new Map<number, Dir>();

  constructor(world: World) {
    this.world = world;
    this.boulders = (world.map.boulders ?? []).map(b => ({ ...b, sunk: false }));
    this.blow();
  }

  private key(x: number, y: number): number { return y * this.world.map.width + x; }
  boulderAt(x: number, y: number): Boulder | undefined { return this.boulders.find(b => !b.sunk && b.x === x && b.y === y); }
  wind(x: number, y: number): Dir | undefined { return this.gusts.get(this.key(x, y)); }

  /** Cases balayees par le vent : chaque courant s'arrete au premier rocher ou mur. */
  private blow(): void {
    this.gusts.clear();
    for (const w of this.world.map.winds ?? []) {
      const [dx, dy] = DELTA[w.dir];
      for (let i = 0, x = w.x, y = w.y; i < w.length; i++, x += dx, y += dy) {
        if ((!this.world.open(x, y) && this.world.terrain(x, y) !== 'void') || this.boulderAt(x, y)) break;
        if (!this.gusts.has(this.key(x, y))) this.gusts.set(this.key(x, y), w.dir);
      }
    }
  }

  /** Remet les rochers dans un etat donne (tests). */
  restore(state: Boulder[]): void {
    this.world.filled.clear();
    state.forEach((b, i) => { Object.assign(this.boulders[i], b); if (b.sunk) this.world.filled.add(this.key(b.x, b.y)); });
    this.blow();
  }

  /** Case suivante d'un vol, ou null quand le vent lache le joueur. */
  carry(x: number, y: number, busy: Busy): Step | null {
    const d = this.wind(x, y);
    if (!d) return null;
    const nx = x + DELTA[d][0], ny = y + DELTA[d][1];
    if (this.boulderAt(nx, ny) || busy(nx, ny) || this.world.level(nx, ny) !== this.world.level(x, y)) return null;
    return this.world.open(nx, ny) || this.wind(nx, ny) ? { kind: 'fly', x: nx, y: ny } : null;
  }

  /** Le vent depose-t-il le joueur sur un sol ? */
  private lands(x: number, y: number, busy: Busy): boolean {
    for (let i = 0; i < 500; i++) {
      const n = this.carry(x, y, busy);
      if (!n) return this.world.open(x, y);
      ({ x, y } = n);
    }
    return false;
  }

  /** Deplacement d'une case, ou null s'il est impossible. Deplace le rocher pousse. */
  step(x: number, y: number, dir: Dir, busy: Busy = () => false, swim?: Swim, up = false): Step | null {
    const [dx, dy] = DELTA[dir], nx = x + dx, ny = y + dy, w = this.world, gust = this.wind(nx, ny);
    if (gust && (gust === OPPOSITE[dir] || (w.level(nx, ny) === w.level(x, y) && !busy(nx, ny) && !this.lands(nx, ny, busy)))) return null;
    const b = this.boulderAt(nx, ny);
    if (b) {
      const bx = nx + dx, by = ny + dy, hole = w.terrain(bx, by) === 'void';
      if (w.move(x, y, dir, busy) !== 'walk' || this.boulderAt(bx, by) || busy(bx, by) || w.stairs(nx, ny) || w.terrain(bx, by) === 'bridge') return null;
      if (hole ? w.level(bx, by) !== w.level(nx, ny) : w.move(nx, ny, dir, busy) !== 'walk' || w.stairs(bx, by)) return null;
      Object.assign(b, { x: bx, y: by, sunk: hole });
      if (hole) w.filled.add(this.key(bx, by));
      this.blow();
      return { kind: 'walk', x: nx, y: ny, boulder: b };
    }
    if (gust && w.terrain(nx, ny) === 'void') return w.level(nx, ny) === w.level(x, y) ? { kind: 'fly', x: nx, y: ny } : null;
    const kind = w.move(x, y, dir, busy, swim, up);
    return kind && { kind, x: nx, y: ny };
  }

  /** Cases surveillees par un dresseur tourne vers `dir`. Un rocher, un mur, un vide ou un denivele bouche la vue. */
  seen(n: Npc, dir: Dir): [number, number][] {
    const [dx, dy] = DELTA[dir], out: [number, number][] = [];
    for (let i = 1; i <= (n.sight?.range ?? 0); i++) {
      const x = n.x + dx * i, y = n.y + dy * i;
      if (!this.world.open(x, y) || this.boulderAt(x, y) || this.world.level(x, y) !== this.world.level(n.x, n.y)) break;
      out.push([x, y]);
    }
    return out;
  }
}
