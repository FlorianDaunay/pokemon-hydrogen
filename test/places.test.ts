import { describe, expect, it } from 'vitest';
import trainersJson from '../content/trainers.json';
import { dex } from '../src/game/mons.ts';
import { atDoor, doorOf, interiorOf, KINDS, MAPS, openMap, passageOf, refuge } from '../src/game/places.ts';
import type { Trainer } from '../src/game/types.ts';
import { DIRS, reachable, validateMap, World, type GameMap } from '../src/world/map.ts';
import { Puzzle, type Boulder } from '../src/world/puzzle.ts';

const trainers = trainersJson as Trainer[];
const outdoors = Object.values(MAPS).filter(m => !m.exits), indoors = Object.values(MAPS).filter(m => m.exits);

describe('portes', () => {
  it('chaque porte mène à un intérieur et ramène au même endroit', () => {
    let n = 0;
    for (const m of outdoors) {
      const w = new World(m, KINDS);
      for (const p of m.props) {
        const id = interiorOf(p);
        if (!id) continue;
        n++;
        const inside = openMap(id)!, out = doorOf(id)!, s = inside.spawns[0];
        expect(new World(inside, KINDS).open(s.x, s.y), id).toBe(true);
        expect(inside.exits).toContainEqual({ x: s.x, y: s.y });
        expect(out.map).toBe(m.id);
        expect(w.open(out.x, out.y), `devant ${id}`).toBe(true);
        expect(atDoor(w.propAt(out.x, out.y - 1)!, out.x, out.y - 1)).toBe(true);
      }
    }
    expect(n).toBeGreaterThan(20);
  });
  it('après une défaite, on se réveille toujours devant une infirmière', () => {
    const here = refuge({ map: 'centre@cristallin', x: 8, y: 12, dir: 'up' });
    expect(here).toEqual({ map: 'centre@cristallin', x: 8, y: 6, dir: 'up' });
    const s = MAPS.atomia.spawns[0];
    expect(refuge({ map: 'atomia', x: s.x, y: s.y, dir: 'down' }).map).toBe('centre@hydrogene');
    expect(refuge({ map: 'boutique@cristallin', x: 3, y: 7, dir: 'up' }).map).toBe('centre@cristallin');
    expect(refuge({ map: 'disparue', x: 0, y: 0, dir: 'up' }).map).toMatch(/^centre@/);
    const m = openMap(here.map)!, w = new World(m, KINDS);
    expect(w.open(here.x, here.y)).toBe(true);
    expect(m.npcs.find(n => n.id === m.wake!.npc)).toMatchObject({ x: here.x, y: here.y - 2 });
  });
  it('chaque entrée mène à sa jumelle, et les tunnels respectent la limite des 4 badges', () => {
    const under = MAPS.souterrain, w = new World(under, KINDS), holes = under.props.filter(p => KINDS[p.model].passage);
    expect(validateMap(under, KINDS)).toEqual([]);
    expect(holes.length).toBe(7);
    for (const p of holes) {
      const up = passageOf('souterrain', p)!, top = new World(MAPS.atomia, KINDS), twin = top.propAt(up.x, up.y - 1)!;
      expect(top.open(up.x, up.y), p.id).toBe(true);
      // Jamais de trou au milieu du terrain : une bouche est creusee dans une paroi d'au moins deux niveaux.
      for (const [m, q] of [[w, p], [top, twin]] as const) if (KINDS[q.model].building === undefined) for (const dx of [-1, 0, 1]) expect(m.level(q.x + dx, q.y) - m.level(q.x, q.y + 1), q.id).toBeGreaterThanOrEqual(2);
      expect(passageOf('atomia', twin)).toMatchObject({ map: 'souterrain', x: p.x, y: p.y + 1 });
    }
    const guards = new Set(under.npcs.map(n => `${n.x},${n.y}`)), part1 = ['hydrogene', 'metropole', 'lac'];
    for (const a of holes.filter(p => part1.includes(p.id!))) {
      const seen = reachable(w, a.x, a.y + 1, (x, y) => guards.has(`${x},${y}`));
      for (const b of holes.filter(p => !part1.includes(p.id!))) expect(seen[(b.y + 1) * under.width + b.x], `${a.id} vers ${b.id}`).toBe(0);
    }
  });
  it('aucun habitant n’est caché derrière un bâtiment', () => {
    const m = MAPS.atomia, hidden = m.npcs.filter(n => m.props.some(p => { const k = KINDS[p.model]; return k.building !== undefined && !k.low && n.x >= p.x && n.x < p.x + k.w && n.y < p.y && n.y >= p.y - 3; }));
    expect(hidden.map(n => n.id)).toEqual([]);
  });
  it('refuse les lieux inconnus', () => {
    expect(openMap('centre@nulle-part')).toBeNull();
    expect(openMap('toString')).toBeNull();
  });
  it('les dresseurs et les rochers des intérieurs sont bien placés', () => {
    for (const m of indoors) {
      const w = new World(m, KINDS);
      for (const b of m.boulders ?? []) expect(w.open(b.x, b.y)).toBe(true);
      for (const n of m.npcs) if (n.trainer) expect(trainers.some(t => t.id === n.trainer), n.trainer).toBe(true);
    }
  });
});

type Cell = [number, number];
interface Room { name: string; from: Cell; goals: Cell[]; /** Retour possible vers la sortie. */ back: Cell[]; /** Rochers de la salle ; les autres restent ou ils sont. */ rocks: number[]; placed?: Record<number, Cell> }

/** Explore tous les etats d'une salle : position du joueur et des rochers de cette salle. */
function explore(map: GameMap, room: Room): { goals: boolean[]; stuck: number; states: number } {
  const w = new World(map, KINDS), p = new Puzzle(w), W = map.width, N = W * map.height, posts = new Set(map.npcs.map(n => n.y * W + n.x));
  const busy = (x: number, y: number) => posts.has(y * W + x), fixed = map.npcs.filter(n => n.sight && !n.sight.turns);
  const base: Boulder[] = map.boulders!.map((b, i) => { const [x, y] = room.placed?.[i] ?? [b.x, b.y]; return { x, y, sunk: map.terrain[y][x] === 'o' }; });
  const pack = (x: number, y: number) => room.rocks.reduce((k, i) => k * N + p.boulders[i].y * W + p.boulders[i].x, y * W + x);
  const read = (key: number): Cell => {
    const state = base.slice();
    for (const i of room.rocks.toReversed()) { const c = key % N, y = Math.floor(c / W); key = Math.floor(key / N); state[i] = { x: c % W, y, sunk: map.terrain[y][c % W] === 'o' }; }
    p.restore(state);
    return [key % W, Math.floor(key / W)];
  };
  const seen = new Map<number, number>(), keys: number[] = [], back: number[][] = [], exits: number[] = [], goals = room.goals.map(() => false);
  const add = (key: number, from: number) => {
    let i = seen.get(key);
    if (i === undefined) { i = keys.length; seen.set(key, i); keys.push(key); back.push([]); }
    if (from >= 0) back[i].push(from);
  };
  p.restore(base);
  add(pack(...room.from), -1);
  for (let i = 0; i < keys.length; i++) {
    const [x, y] = read(keys[i]);
    room.goals.forEach(([a, b], g) => { if (a === x && b === y) goals[g] = true; });
    if (i && room.back.some(([a, b]) => a === x && b === y)) { exits.push(i); continue; }
    let moved = false;
    for (const dir of DIRS) {
      if (moved) { read(keys[i]); moved = false; }
      let s = p.step(x, y, dir, busy);
      if (!s) continue;
      moved = !!s.boulder;
      if (s.boulder && !room.rocks.includes(p.boulders.indexOf(s.boulder))) continue;
      for (let n = p.carry(s.x, s.y, busy), k = 0; n; n = p.carry(n.x, n.y, busy)) { s = n; if (++k > 500) throw new Error('vent sans fin'); }
      if (!w.open(s.x, s.y)) throw new Error(`posé dans le vide en ${s.x},${s.y}`);
      // Un dresseur qui tourne la tete se contourne en attendant : seuls les regards fixes comptent.
      if (fixed.some(g => p.seen(g, g.dir).some(([a, b]) => a === s!.x && b === s!.y))) continue;
      add(pack(s.x, s.y), i);
    }
  }
  const ok = new Uint8Array(keys.length), todo = [...exits];
  for (const i of todo) ok[i] = 1;
  for (let i = todo.pop(); i !== undefined; i = todo.pop()) for (const j of back[i]) if (!ok[j]) { ok[j] = 1; todo.push(j); }
  return { goals, stuck: ok.filter(v => !v).length, states: keys.length };
}

describe('arènes', () => {
  // Salle par salle : les explorer ensemble multiplierait les etats pour rien.
  const gym = MAPS['arene-cristallin'], at = (x: number, y: number) => gym.boulders!.findIndex(b => b.x === x && b.y === y);
  const rooms: Room[] = [
    { name: 'hall', from: [10, 38], goals: [[6, 29], [14, 29]], back: [[10, 38]], rocks: [at(10, 34)] },
    { name: 'îlot gauche', from: [6, 31], goals: [[5, 17]], back: [[6, 31], [16, 14]], rocks: [], placed: { [at(10, 34)]: [6, 30] } },
    { name: 'îlot droit', from: [14, 31], goals: [[15, 17]], back: [[14, 31], [15, 17]], rocks: [at(13, 28)], placed: { [at(10, 34)]: [14, 30] } },
    { name: 'bourrasque', from: [5, 17], goals: [[10, 11]], back: [[16, 34], [18, 34]], rocks: [at(8, 15), at(12, 15)], placed: { [at(10, 34)]: [6, 30] } },
    { name: 'champion', from: [10, 11], goals: [[11, 3]], back: [[18, 34]], rocks: [], placed: { [at(10, 34)]: [6, 30] } },
  ];
  for (const r of rooms) it(`Plateau Cristallin, ${r.name} : se passe sans combattre, et on peut toujours ressortir`, () => {
    const { goals, stuck, states } = explore(gym, r);
    expect(states).toBeGreaterThan(5);
    expect(goals).toEqual(r.goals.map(() => true));
    expect(stuck).toBe(0);
  }, 120_000);
  it('Vol et Roche : chaque Pokémon a au moins un des deux types et de vraies attaques', () => {
    for (const t of trainers.filter(x => x.id.startsWith('cristallin'))) {
      expect(t.lines).toBeDefined();
      for (const k of t.tiers) for (const m of k.team) {
        const s = dex.species.get(m.species);
        expect(s.types.some(x => x === 'Flying' || x === 'Rock'), m.species).toBe(true);
        for (const id of m.moves) {
          const move = dex.moves.get(id);
          expect(move.exists && move.gen <= 5, id).toBe(true);
          let can = false;
          for (let q = s; q.exists && !can; q = dex.species.get(q.prevo)) { can = id in (dex.species.getLearnsetData(q.id).learnset ?? {}); if (!q.prevo) break; }
          expect(can, `${m.species} ne peut pas apprendre ${id}`).toBe(true);
        }
      }
    }
  });
});
