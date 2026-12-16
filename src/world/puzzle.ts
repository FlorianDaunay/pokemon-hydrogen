/**
 * Mecanismes d'arene, sans affichage pour que les tests verifient chaque enigme : rochers et courants d'air, maree, parterres, reflets, elan, arcs electriques, aimants, glace.
 * Un rocher pousse dans le vide le comble, coupe le vent s'il est sur son passage, et cache le joueur des dresseurs.
 * L'etat repart de zero a chaque entree dans la salle : on peut toujours sortir et recommencer.
 */
import type { Dir } from '../game/types.ts';
import { DELTA, DIRS, OPPOSITE, within, type Move, type Npc, type Swim, type Pole, type Spot, type Wind, type World } from './map.ts';

export type Busy = (x: number, y: number) => boolean;
export interface Boulder { x: number; y: number; sunk: boolean }
export interface Step { kind: Move | 'fly'; x: number; y: number; /** Rocher pousse. */ boulder?: Boulder; /** Le decor a change. */ changed?: boolean; /** Sortie du portail ou l'on vient d'entrer. */ warp?: Spot }
/** Longueur du souffle d'un dragon, et nombre de pas au-dela duquel l'elan ne compte plus. */
const BREATH = 5, MOMENTUM = 5;
const BEND: Record<'/' | '\\', Record<Dir, Dir>> = { '/': { right: 'up', up: 'right', left: 'down', down: 'left' }, '\\': { right: 'down', down: 'right', left: 'up', up: 'left' } };
export interface Twin extends Spot { id: string; dir: Dir }

export class Puzzle {
  readonly boulders: Boulder[];
  readonly world: World;
  private gusts = new Map<number, Dir>();
  /** Maree haute ? */
  high = true;
  /** Enigmes resolues, parterres et salles des reflets. */
  readonly solved = new Set<string>();
  readonly twins: Twin[];
  /** Cases fleuries de chaque parterre commence, dans l'ordre du passage. */
  private bloom = new Map<string, number[]>();
  private broken = new Set<number>();
  /** Pas faits d'affilee dans la meme direction. */
  run: { dir: Dir; n: number } = { dir: 'up', n: 0 };
  private tilts: ('/' | '\\')[];
  pole: Pole = 'rouge';
  private aims: number[];
  private thaw = new Set<number>();
  private slide: Dir | null = null;

  constructor(world: World) {
    this.world = world;
    this.boulders = (world.map.boulders ?? []).map(b => ({ ...b, sunk: false }));
    this.twins = (world.map.twins ?? []).map(t => ({ id: t.id, x: t.x, y: t.y, dir: 'up' }));
    this.tilts = (world.map.coils ?? []).map(c => c.tilt);
    this.aims = (world.map.dragons ?? []).map(() => 0);
    this.sync();
  }

  /** Reporte l'etat des mecanismes sur la map. */
  private sync(): void {
    const w = this.world, m = w.map, put = (s: Spot, tile: string, up = false) => w.decor.set(this.key(s.x, s.y), { tile, up });
    w.over.clear(); w.shut.clear(); w.decor.clear();
    for (const d of m.decor ?? []) { put(d, d.tile, !!d.solid); if (d.solid) w.shut.add(this.key(d.x, d.y)); }
    const each = (areas: { x: number; y: number; w: number; h: number }[] | undefined, f: (x: number, y: number) => void) => { for (const a of areas ?? []) for (let y = a.y; y < a.y + a.h; y++) for (let x = a.x; x < a.x + a.w; x++) f(x, y); };
    each(m.toxic, (x, y) => put({ x, y }, 'vase'));
    if (m.tide) {
      const look = (name: string) => m.tide!.look ? `${name}-${m.tide!.look}` : name;
      w.drop = this.high ? 5 : 13;
      each(m.tide.rafts, (x, y) => { w.over.set(this.key(x, y), this.high ? 'bridge' : 'water'); put({ x, y }, look(this.high ? 'radeau' : 'radeau-noye')); });
      each(m.tide.banks, (x, y) => { w.over.set(this.key(x, y), this.high ? 'water' : 'ground'); if (!this.high) put({ x, y }, look('sel')); });
      for (const l of m.tide.levers) { put(l, look(this.high ? 'vanne-haute' : 'vanne-basse'), true); w.shut.add(this.key(l.x, l.y)); }
    }
    for (const s of m.winds ?? []) if (s.sand) { const [dx, dy] = DELTA[s.dir]; for (let i = 0; i < s.length; i++) put({ x: s.x + dx * i, y: s.y + dy * i }, s.until && this.solved.has(s.until) ? 'racines' : 'coulee'); }
    for (const b of m.beds ?? []) {
      const open = this.solved.has(b.id), grown = this.bloom.get(b.id) ?? [];
      for (const c of b.cells) put(c, open || grown.includes(this.key(c.x, c.y)) ? `fleurs-${(c.x * 7 + c.y * 5) % 3}` : 'terreau');
      // La case ou l'on se tient reste libre ; les autres fleurs, on ne marche pas dessus.
      if (!open) for (const k of grown.slice(0, -1)) w.shut.add(k);
    }
    for (const s of m.screens ?? []) { const k = this.key(s.x, s.y); if (this.broken.has(k)) put(s, 'eclats-bois'); else { put(s, s.run > 3 ? 'mur-briques' : 'cloison', true); w.shut.add(k); } }
    this.thaw.clear();
    (m.dragons ?? []).forEach((d, i) => { put(d, `dragon-${d.dirs[this.aims[i]]}`, true); w.shut.add(this.key(d.x, d.y)); });
    (m.dragons ?? []).forEach((d, i) => {
      const [dx, dy] = DELTA[d.dirs[this.aims[i]]];
      for (let n = 1; n <= BREATH; n++) { const x = d.x + dx * n, y = d.y + dy * n; if (!w.open(x, y)) break; this.thaw.add(this.key(x, y)); }
    });
    each(m.ice, (x, y) => { if (w.open(x, y)) put({ x, y }, this.thaw.has(this.key(x, y)) ? 'fonte' : 'glace'); });
    for (const l of m.lanes ?? []) {
      const [dx, dy] = DELTA[l.dir];
      for (let i = 0; i < l.length; i++) put({ x: l.x + dx * i, y: l.y + dy * i }, `rail-${l.pole}${dx ? '-h' : '-v'}`);
      put({ x: l.x + dx * l.length, y: l.y + dy * l.length }, `aimant-${l.pole}`);
    }
    for (const p of m.portals ?? []) for (const s of p) put(s, 'portail');
    (m.coils ?? []).forEach((c, i) => { put(c, this.tilts[i] === '/' ? 'bobine-a' : 'bobine-b', true); w.shut.add(this.key(c.x, c.y)); });
    for (const a of m.arcs ?? []) { put(a, 'generateur', true); w.shut.add(this.key(a.x, a.y)); }
    for (const s of m.sinks ?? []) w.shut.add(this.key(s.x, s.y));
    this.spark();
    for (const s of m.sinks ?? []) put(s, `${m.house ? 'recepteur' : 'foyer'}${this.solved.has(s.id) ? '-allume' : ''}`, true);
    for (const t of m.twins ?? []) { const on = this.solved.has(t.id) ? '-prise' : ''; put(t.mine, `dalle-lune${on}`); put(t.its, `dalle-nuit${on}`); }
    for (const g of m.gates ?? []) if (!this.solved.has(g.id)) { put(g, 'grille', true); w.shut.add(this.key(g.x, g.y)); }
    this.blow();
  }

  /** Trajet des arcs electriques. Ils passent au-dessus du vide et de la lave, et s'arretent au premier obstacle. */
  private spark(): void {
    const m = this.world.map, w = this.world, coil = new Map((m.coils ?? []).map((c, i) => [this.key(c.x, c.y), i]));
    const lit: [number, boolean][] = [];
    for (const a of m.arcs ?? []) {
      let d = a.dir, [x, y] = [a.x + DELTA[d][0], a.y + DELTA[d][1]];
      for (let n = 0; n < 200; n++, x += DELTA[d][0], y += DELTA[d][1]) {
        const k = this.key(x, y), i = coil.get(k);
        if (i !== undefined) { d = BEND[this.tilts[i]][d]; continue; }
        const sink = m.sinks?.find(s => s.x === x && s.y === y);
        if (sink) this.solved.add(sink.id);
        if (!w.inside(x, y) || w.level(x, y) !== w.level(a.x, a.y) || w.shut.has(k) || (!w.open(x, y) && w.terrain(x, y) !== 'lava')) break;
        lit.push([k, d === 'left' || d === 'right']);
      }
    }
    // Apres coup : deux arcs peuvent se croiser.
    for (const [k, flat] of lit) { w.decor.set(k, { tile: w.decor.get(k)?.tile.startsWith('arc-') && w.decor.get(k)!.tile !== (flat ? 'arc-h' : 'arc-v') ? 'arc-x' : flat ? 'arc-h' : 'arc-v', up: false }); w.shut.add(k); }
  }

  /** Actionne ce qui se trouve en (x, y) : vanne, bobine ou dragon. `danger` : l'arc toucherait le joueur, rien ne bouge. */
  use(x: number, y: number, me: Spot): 'vanne' | 'bobine' | 'dragon' | 'danger' | null {
    const m = this.world.map, here = (s: Spot) => s.x === x && s.y === y;
    if (m.tide?.levers.some(here)) { this.high = !this.high; this.sync(); return 'vanne'; }
    const c = (m.coils ?? []).findIndex(here), d = (m.dragons ?? []).findIndex(here);
    if (c >= 0) {
      const turn = () => { this.tilts[c] = this.tilts[c] === '/' ? '\\' : '/'; this.sync(); }, solved = [...this.solved];
      turn();
      if (!this.world.shut.has(this.key(me.x, me.y))) return 'bobine';
      this.solved.clear(); for (const id of solved) this.solved.add(id);
      turn();
      return 'danger';
    }
    if (d >= 0) { this.aims[d] = (this.aims[d] + 1) % m.dragons![d].dirs.length; this.sync(); return 'dragon'; }
    return null;
  }
  /** Sol glissant ? */
  icy(x: number, y: number): boolean { return !!this.world.map.ice?.some(a => within(a, x, y)) && !this.thaw.has(this.key(x, y)); }
  /** Courants qui portent le joueur, aimants compris : leur sens depend de sa polarite. */
  get flows(): Wind[] {
    const m = this.world.map;
    return [...(m.winds ?? []).filter(w => !w.until || !this.solved.has(w.until)), ...(m.lanes ?? []).map(l => {
      const [dx, dy] = DELTA[l.dir];
      return l.pole !== this.pole ? { ...l } : { ...l, x: l.x + dx * (l.length - 1), y: l.y + dy * (l.length - 1), dir: OPPOSITE[l.dir] };
    })];
  }
  toxic(x: number, y: number): boolean { return !!this.world.map.toxic?.some(a => within(a, x, y)); }

  /** Tout ce qui change, sauf les rochers. Sert aux tests. */
  snapshot(): string { return JSON.stringify([this.high, [...this.solved].sort(), [...this.bloom], this.twins.map(t => [t.x, t.y]), [...this.broken].sort(), this.run, this.tilts, this.pole, this.aims]); }
  load(s: string): void {
    const [high, solved, bloom, twins, broken = [], run, tilts, pole, aims] = JSON.parse(s) as [boolean, string[], [string, number[]][], [number, number][], number[]?, Puzzle['run']?, ('/' | '\\')[]?, Pole?, number[]?];
    this.broken = new Set(broken);
    if (run) this.run = run;
    if (tilts) this.tilts = tilts;
    if (pole) this.pole = pole;
    if (aims) this.aims = aims;
    this.slide = null;
    this.high = high;
    this.solved.clear(); for (const id of solved) this.solved.add(id);
    this.bloom = new Map(bloom);
    twins.forEach(([x, y], i) => Object.assign(this.twins[i], { x, y }));
    this.sync();
  }

  /** Suites d'un pas de (x, y) vers (nx, ny). Renvoie vrai si le decor change. */
  private after(x: number, y: number, dir: Dir, nx: number, ny: number): boolean {
    const m = this.world.map, w = this.world;
    let changed = false;
    for (const b of m.beds ?? []) if (!this.solved.has(b.id)) {
      const grown = this.bloom.get(b.id), here = this.key(nx, ny);
      if (!b.cells.some(c => c.x === nx && c.y === ny)) { if (grown) { this.bloom.delete(b.id); changed = true; } continue; }
      this.bloom.set(b.id, [...grown ?? [], here]);
      if ((grown?.length ?? 0) + 1 === b.cells.length) this.solved.add(b.id);
      this.sync();
      // Enferme par ses propres fleurs : elles fanent, et l'on repart de cette case.
      if (!this.solved.has(b.id) && !DIRS.some(d => w.move(nx, ny, d))) this.bloom.set(b.id, [here]);
      changed = true;
    }
    (m.twins ?? []).forEach((t, i) => {
      if (this.solved.has(t.id)) return;
      const me = this.twins[i];
      if (!within(t.zone, nx, ny)) { Object.assign(me, { x: t.x, y: t.y, dir: 'up' }); return; }
      if (!within(t.zone, x, y)) return;
      const d = (t.flip === 'x') === (dir === 'left' || dir === 'right') ? OPPOSITE[dir] : dir;
      me.dir = d;
      if (w.move(me.x, me.y, d)) { me.x += DELTA[d][0]; me.y += DELTA[d][1]; }
      if (nx === t.mine.x && ny === t.mine.y && me.x === t.its.x && me.y === t.its.y) { this.solved.add(t.id); changed = true; }
    });
    if (changed) this.sync();
    return changed;
  }

  private key(x: number, y: number): number { return y * this.world.map.width + x; }
  boulderAt(x: number, y: number): Boulder | undefined { return this.boulders.find(b => !b.sunk && b.x === x && b.y === y); }
  wind(x: number, y: number): Dir | undefined { return this.gusts.get(this.key(x, y)); }

  /** Cases balayees par le vent : chaque courant s'arrete au premier rocher ou mur. */
  private blow(): void {
    this.gusts.clear();
    for (const w of this.flows) {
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
    if (this.slide && this.icy(x, y)) {
      const [dx, dy] = DELTA[this.slide];
      if (this.world.move(x, y, this.slide, busy) === 'walk') return { kind: 'fly', x: x + dx, y: y + dy };
    }
    this.slide = null;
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

  /** Deplacement d'une case, ou null s'il est impossible. Deplace le rocher pousse et fait reagir les mecanismes. */
  step(x: number, y: number, dir: Dir, busy: Busy = () => false, swim?: Swim, up = false): Step | null {
    const m = this.world.map, [dx, dy] = DELTA[dir], k = this.key(x + dx, y + dy), screen = m.screens?.find(s => s.x === x + dx && s.y === y + dy && !this.broken.has(k));
    const smash = !!screen && this.run.dir === dir && this.run.n >= screen.run;
    if (smash) { this.broken.add(k); this.sync(); }
    const s = this.move(x, y, dir, busy, swim, up);
    if (!s) return null;
    if (this.after(x, y, dir, s.x, s.y) || smash) s.changed = true;
    if (m.screens) this.run = smash ? { dir, n: 0 } : { dir, n: this.run.dir === dir ? Math.min(MOMENTUM, this.run.n + 1) : 1 };
    if (m.ice) this.slide = dir;
    const gate = m.portals?.find(p => p.some(e => e.x === s.x && e.y === s.y));
    if (gate) {
      s.warp = gate.find(e => e.x !== s.x || e.y !== s.y);
      this.pole = this.pole === 'rouge' ? 'bleu' : 'rouge';
      this.blow();
      s.changed = true;
    }
    return s;
  }

  private move(x: number, y: number, dir: Dir, busy: Busy = () => false, swim?: Swim, up = false): Step | null {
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
    // Un nageur regarde au ras de l'eau.
    const [dx, dy] = DELTA[dir], wet = this.world.wet(n.x, n.y), out: [number, number][] = [];
    for (let i = 1; i <= (n.sight?.range ?? 0); i++) {
      const x = n.x + dx * i, y = n.y + dy * i;
      if (!(wet ? this.world.wet(x, y) : this.world.open(x, y)) || this.boulderAt(x, y) || this.world.level(x, y) !== this.world.level(n.x, n.y)) break;
      out.push([x, y]);
    }
    return out;
  }
}
