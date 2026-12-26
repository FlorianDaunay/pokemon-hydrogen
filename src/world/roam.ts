/** Pokemon sauvages visibles : chacun flane autour de sa touffe d'herbe. Propres a chaque joueur, sans affichage ici. */
import type { Dir, Mon } from '../game/types.ts';
import { DELTA, DIRS, type Swim, type World } from './map.ts';

export interface Roamer { mon: Mon; x: number; y: number; dir: Dir; home: [number, number]; /** Secondes avant le prochain mouvement. */ wait: number; age: number }
export interface Around {
  world: World; x: number; y: number;
  /** Personnage sur la case. */
  busy(x: number, y: number): boolean;
  make(x: number, y: number): Mon;
  random(): number;
  /** Demi-ecran reellement visible, en cases. Absent : celui d'un ecran de taille moyenne. */
  view?: [number, number];
}
/** Sauvages presents a la fois, a terre puis dans l'eau. */
export const MOST = 12, SCHOOL = 7;
/** Eloignement maximal du point d'apparition, et des hautes herbes. */
const LEASH = 4, SPILL = 2;
/** Demi-ecran, en cases : on n'apparait ni ne disparait sous les yeux du joueur. */
const VIEW: [number, number] = [14, 9];
/** Marge de la zone entretenue autour de l'ecran : juste un peu plus grande, pour que ceux qu'on laisse derriere soi cedent vite leur place. */
const MARGIN: [number, number] = [8, 7];
const LIFE = 150, VIEW_DEFAULT = VIEW;
/** Les sauvages de l'eau vont partout, sauf dans les cascades. */
const FISH: Swim = { badges: Infinity, suit: true };
/** Tout ce que le joueur saura faire un jour : un sauvage n'apparait que la ou il pourra aller. */
const ALL: Swim = { badges: Infinity, climb: true, suit: true };
/** Marge du cadre explore autour de la zone entretenue : un detour peut sortir un peu de l'ecran. */
const DETOUR = 16, REFRESH = 6;

/** Cases que le joueur peut atteindre sans sortir d'un cadre autour de lui : a pied, en sautant, a la nage. */
export function reachableNear(w: World, x0: number, y0: number, rx: number, ry: number): Set<number> {
  const W = w.map.width, seen = new Set<number>(), cells = new Set<number>(), start = w.wet(x0, y0) ? 1 : 0, todo = [(y0 * W + x0) * 2 + start];
  seen.add(todo[0]);
  while (todo.length) {
    const k = todo.pop()!, afloat = k & 1, i = k >> 1, x = i % W, y = (i - x) / W;
    cells.add(i);
    for (const dir of DIRS) {
      const [dx, dy] = DELTA[dir], nx = x + dx, ny = y + dy;
      if (Math.abs(nx - x0) > rx || Math.abs(ny - y0) > ry || !w.move(x, y, dir, undefined, { ...ALL, afloat: !!afloat })) continue;
      const n = (ny * W + nx) * 2 + (w.afloat(nx, ny, !!afloat) ? 1 : 0);
      if (!seen.has(n)) { seen.add(n); todo.push(n); }
    }
  }
  return cells;
}

/** Case ou un sauvage peut se tenir : eau, herbes, ou tout pres, mais ni chemin, ni pont, ni escalier. */
export function roamable(w: World, x: number, y: number): boolean {
  if (w.wet(x, y)) return true;
  if (!w.open(x, y) || w.deck(x, y)) return false;
  const t = w.terrain(x, y);
  if (t === 'tall') return true;
  if (t !== 'ground' && t !== 'flower' && t !== 'beach') return false;
  if (w.map.wild) return true;
  for (let dy = -SPILL; dy <= SPILL; dy++) for (let dx = -SPILL; dx <= SPILL; dx++) if (w.terrain(x + dx, y + dy) === 'tall') return true;
  return false;
}

export class Roam {
  readonly list: Roamer[] = [];
  private clock = 0;
  private view: number[] = VIEW;
  private ring: number[] = [VIEW[0] + MARGIN[0], VIEW[1] + MARGIN[1]];
  private fresh = true;
  /** Place du joueur au dernier peuplement : donne le sens de sa marche. */
  private last: [number, number] = [0, 0];
  /** Cases accessibles autour du joueur, et d'ou elles ont ete calculees. */
  private reach: { world: World; x: number; y: number; cells: Set<number> } | null = null;

  at(x: number, y: number): Roamer | undefined { return this.list.find(r => r.x === x && r.y === y); }
  remove(r: Roamer): void { const i = this.list.indexOf(r); if (i >= 0) this.list.splice(i, 1); }
  clear(): void { this.list.length = 0; this.fresh = true; this.clock = 0; this.reach = null; }

  /** Fait vivre les sauvages. Renvoie ceux qui ont bouge, et celui qui vient de toucher le joueur. */
  tick(dt: number, a: Around): { moved: Roamer[]; touch: Roamer | null } {
    const [vx, vy] = a.view ?? VIEW, VIEW_ = [Math.max(VIEW[0], vx), Math.max(VIEW[1], vy)], RING = [VIEW_[0] + MARGIN[0], VIEW_[1] + MARGIN[1]];
    this.view = VIEW_; this.ring = RING;
    for (const r of [...this.list]) {
      r.age += dt;
      const dx = Math.abs(r.x - a.x), dy = Math.abs(r.y - a.y), seen = dx <= VIEW_[0] && dy <= VIEW_[1];
      if (dx > RING[0] + 2 || dy > RING[1] + 2 || (!seen && r.age > LIFE)) this.remove(r);
    }
    if ((this.clock -= dt) <= 0) { this.clock = 0.3; this.populate(a); }
    const moved: Roamer[] = [];
    let touch: Roamer | null = null;
    for (const r of this.list) {
      if ((r.wait -= dt) > 0) continue;
      // Curieux : un joueur tout proche attire parfois leur attention.
      const gx = a.x - r.x, gy = a.y - r.y, near = Math.abs(gx) + Math.abs(gy) <= 4 && a.random() < 0.3;
      const dir = !near ? DIRS[Math.floor(a.random() * 4)] : Math.abs(gx) > Math.abs(gy) ? gx > 0 ? 'right' : 'left' : gy > 0 ? 'down' : 'up';
      const [dx, dy] = DELTA[dir], x = r.x + dx, y = r.y + dy;
      // Quelques pas de suite, puis une pause.
      r.wait = a.random() < 0.45 ? 0.5 : 1.5 + a.random() * 4;
      r.dir = dir;
      moved.push(r);
      if (x === a.x && y === a.y && a.world.wet(x, y) === a.world.wet(r.x, r.y) && a.world.move(r.x, r.y, dir, undefined, FISH) === 'walk') { touch = r; break; }
      if (Math.max(Math.abs(x - r.home[0]), Math.abs(y - r.home[1])) > LEASH || a.world.wet(x, y) !== a.world.wet(r.x, r.y) || a.world.move(r.x, r.y, dir, a.busy, FISH) !== 'walk' || !roamable(a.world, x, y) || this.at(x, y)) continue;
      r.x = x; r.y = y;
    }
    return { moved, touch };
  }

  private populate(a: Around): void {
    // A l'arrivee dans un lieu, tout le monde est deja la ; ensuite on n'apparait que hors de l'ecran.
    const VIEW = this.view, RING = this.ring, w = a.world, mx = this.fresh ? 0 : a.x - this.last[0], my = this.fresh ? 0 : a.y - this.last[1], moving = mx || my;
    this.last = [a.x, a.y];
    const hidden = (dx: number, dy: number) => Math.abs(dx) > VIEW[0] || Math.abs(dy) > VIEW[1], behind = (dx: number, dy: number) => dx * mx + dy * my < 0;
    // En chemin, ceux qu'on vient de depasser laissent la place aux suivants.
    if (moving) for (const r of [...this.list]) if (hidden(r.x - a.x, r.y - a.y) && behind(r.x - a.x, r.y - a.y)) this.remove(r);
    // Un grand ecran montre plus de terrain : autant de sauvages par case qu'ailleurs, jusqu'au double.
    const more = Math.min(2, Math.max(1, (RING[0] * RING[1]) / ((VIEW_DEFAULT[0] + MARGIN[0]) * (VIEW_DEFAULT[1] + MARGIN[1])))), room = [Math.round(MOST * more), Math.round(SCHOOL * more)];
    for (const r of this.list) room[+w.wet(r.x, r.y)]--;
    let reach = this.reach;
    if (!reach || reach.world !== w || Math.max(Math.abs(reach.x - a.x), Math.abs(reach.y - a.y)) >= REFRESH || !reach.cells.has(a.y * w.map.width + a.x))
      reach = this.reach = { world: w, x: a.x, y: a.y, cells: reachableNear(w, a.x, a.y, RING[0] + DETOUR, RING[1] + DETOUR) };
    for (let k = 0; k < 300 && (room[0] > 0 || room[1] > 0); k++) {
      const dx = Math.floor(a.random() * (RING[0] * 2 + 1)) - RING[0], dy = Math.floor(a.random() * (RING[1] * 2 + 1)) - RING[1], x = a.x + dx, y = a.y + dy;
      if (Math.abs(dx) + Math.abs(dy) < 5 || (!this.fresh && (!hidden(dx, dy) || (moving && behind(dx, dy))))) continue;
      if (w.wet(x, y)) {
        if (room[1] <= 0 || a.busy(x, y) || this.at(x, y)) continue;
      } else if (room[0] <= 0 || !w.open(x, y) || a.busy(x, y) || this.at(x, y) || (w.map.wild ? !roamable(w, x, y) : w.terrain(x, y) !== 'tall')) continue;
      // Jamais sur un plateau ou une ile qu'on ne peut pas atteindre.
      if (!reach.cells.has(y * w.map.width + x)) continue;
      if (this.list.some(r => Math.max(Math.abs(r.home[0] - x), Math.abs(r.home[1] - y)) < 4)) continue;
      room[+w.wet(x, y)]--;
      this.list.push({ mon: a.make(x, y), x, y, dir: DIRS[Math.floor(a.random() * 4)], home: [x, y], wait: a.random() * 3, age: 0 });
    }
    this.fresh = false;
  }
}
