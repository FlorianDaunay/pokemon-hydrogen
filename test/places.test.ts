import { describe, expect, it } from 'vitest';
import trainersJson from '../content/trainers.json';
import { GUARDIANS } from '../src/game/legends.ts';
import { dex } from '../src/game/mons.ts';
import { runScript } from '../src/game/quests.ts';
import { newGame } from '../src/game/start.ts';
import { atDoor, BUILDINGS, doorOf, interiorOf, KINDS, liftOf, MAPS, openMap, passageOf, refuge, stairsOf } from '../src/game/places.ts';
import { landing } from '../src/game/rooms.ts';
import type { Trainer } from '../src/game/types.ts';
import { DELTA, DIRS, OPPOSITE, reachable, validateMap, within, World, type GameMap } from '../src/world/map.ts';
import { Puzzle, type Boulder } from '../src/world/puzzle.ts';
import { buildTerrain, sky } from '../src/world/terrain.ts';
import { TILES } from '../src/world/tiles.ts';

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
    expect(refuge({ map: 'metropole-hotel/2', x: 2, y: 3, dir: 'up' }).map).toBe('centre@metropole');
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

describe('maisons et immeubles', () => {
  const rooms = Object.values(MAPS).filter(m => m.house), TALL = new Set(['plante', 'plante-fleurie', 'distributeur', 'rayon', 'statue', 'borne', 'armoire', 'bibliotheque', 'etagere', 'buffet', 'vaisselier', 'frigo', 'machine-bleue', 'appareil', 'serveur', 'chevet', 'colonne', 'arcade']);
  it('chaque bâtiment a une porte dans Atomia, et chaque porte un bâtiment', () => {
    const doors = outdoors.flatMap(m => m.props).filter(p => KINDS[p.model].interior === 'maison').map(p => p.id);
    expect(new Set(doors).size).toBe(doors.length);
    expect([...doors].sort()).toEqual(Object.keys(BUILDINGS).sort());
    expect(rooms.length).toBeGreaterThan(doors.length);
  });
  it('on peut parler à chacun, ramasser chaque objet, examiner chaque meuble et emprunter chaque escalier', () => {
    const hidden: string[] = [];
    for (const m of rooms) {
      const w = new World(m, KINDS), busy = new Set(m.npcs.filter(n => !['porte', 'grille'].includes(n.char)).map(n => `${n.x},${n.y}`)), s = m.spawns[0], seen = reachable(w, s.x, s.y, (x, y) => busy.has(`${x},${y}`));
      const at = (x: number, y: number) => !!seen[y * m.width + x], near = (x: number, y: number) => DIRS.some(d => at(x + DELTA[d][0], y + DELTA[d][1]));
      expect(new Set(m.npcs.map(n => `${n.x},${n.y}`)).size, m.id).toBe(m.npcs.length);
      if (!w.open(s.x, s.y) || busy.has(`${s.x},${s.y}`)) { hidden.push(`${m.id} : entrée`); continue; }
      for (const n of m.npcs) if (!w.open(n.x, n.y) || !near(n.x, n.y)) hidden.push(n.id);
      for (const p of m.props) {
        const k = KINDS[p.model], cells = Array.from({ length: k.w * k.h }, (_, i) => [p.x + i % k.w, p.y + Math.floor(i / k.w)] as const);
        if (p.script && !k.flat && !cells.some(c => near(...c))) hidden.push(`${m.id} : ${k.name}`);
        if (!k.stairs && !k.lift) continue;
        const l = landing(p);
        if (!at(l.x, l.y) || busy.has(`${l.x},${l.y}`)) hidden.push(`${m.id} : ${k.name}`);
        // Deux ascenseurs de part et d'autre d'une piece : on arrive devant le premier.
        if (k.lift) { const { map: _, ...to } = liftOf(m.id)!; expect(m.props.filter(q => KINDS[q.model].lift).map(landing)).toContainEqual(to); continue; }
        const there = stairsOf(m.id, p)!;
        expect(there, `${m.id} : ${k.name} sans étage`).toBeTruthy();
        const back = MAPS[there.map].props.find(q => KINDS[q.model].stairs === -k.stairs!)!;
        expect(stairsOf(there.map, back)).toMatchObject({ map: m.id, ...l });
      }
      for (const e of m.exits!) expect(at(e.x, e.y)).toBe(true);
      // Un meuble haut cacherait la personne ou l'objet juste derriere lui.
      for (const n of m.npcs) { const p = w.propAt(n.x, n.y + 1); if (p && TALL.has(p.model)) hidden.push(`${n.id} derrière ${KINDS[p.model].name}`); }
      expect(doorOf(m.id), m.id).toEqual(doorOf(m.id.split('/')[0]));
    }
    expect(hidden).toEqual([]);
  });
  it('l’ascenseur de la Ligue ne monte chez la Maître qu’après l’avoir battue dans le défi en cours', async () => {
    const lift = MAPS.ligue.props.find(p => KINDS[p.model].lift)!, s = newGame({ name: 'Flo', look: 'pt-m', colors: {}, starter: 'shinx', spawn: 0 });
    const ride = async () => { const went: string[] = []; await runScript(lift.script!, { save: s, say: async () => {}, heal() {}, shop: async () => {}, battle: async () => true, changed() {}, ask: async (_, list) => list.findIndex(l => l.includes('5')), go: async id => { went.push(id); } }); return went; };
    s.flags['ligue.victoires'] = 3;
    expect(await ride()).toEqual([]);
    s.flags['serie.ligue.5'] = 1;
    expect(await ride()).toEqual(['ligue/5']);
  });
  it('tous les étages se rejoignent depuis la porte', () => {
    for (const id of Object.keys(BUILDINGS)) {
      const seen = new Set([id]), open = rooms.filter(m => m.id.split('/')[0] === id).map(m => m.id);
      for (const here of seen) for (const p of MAPS[here].props) {
        const to = stairsOf(here, p);
        if (to) seen.add(to.map);
        const ask = KINDS[p.model].lift && p.script?.[0];
        if (ask && 'ask' in ask) { expect(ask.options.length, here).toBeGreaterThan(1); for (const g of JSON.stringify(ask).matchAll(/"go":"([^"]+)"/g)) seen.add(g[1]); }
      }
      expect([...seen].sort()).toEqual(open.sort());
    }
  });
  it('textures et décors existent', () => {
    for (const m of rooms) for (const name of [`piece-${m.house!.floor}`, `piece-${m.house!.floor2}`, `mur-${m.house!.wall}`]) expect(name in TILES, `${m.id} ${name}`).toBe(true);
  });
});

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
  /**
   * Toute l'arene d'un coup, position et etat des mecanismes compris. `rooms` : rangees a explorer separement, du bas vers le haut,
   * quand les mecanismes des salles sont independants ; chaque salle part de l'entree de la precedente, ses enigmes resolues.
   */
  const survey = (map: GameMap, from: Cell, won: (x: number, y: number) => boolean, rows: [number, number] = [0, map.height - 1], solved: string[] = []) => {
    const w = new World(map, KINDS), p = new Puzzle(w), W = map.width, posts = new Set(map.npcs.map(n => n.y * W + n.x)), busy = (x: number, y: number) => posts.has(y * W + x) || y < rows[0] || y > rows[1];
    const fixed = map.npcs.filter(n => n.sight && !n.sight.turns);
    const fresh = JSON.parse(p.snapshot()) as unknown[];
    fresh[1] = solved;
    p.load(JSON.stringify(fresh));
    const keys: [number, number, string][] = [[...from, p.snapshot()]], seen = new Map([[keys[0].join(), 0]]), back: number[][] = [[]], out: number[] = [], dist = [0];
    let clean = Infinity;
    const safe = [true];
    for (let i = 0; i < keys.length; i++) {
      const [x, y, state] = keys[i];
      if (x === from[0] && y === from[1]) out.push(i);
      if (safe[i] && won(x, y)) clean = Math.min(clean, dist[i]);
      const go = (act: () => Cell | null) => {
        p.load(state);
        const to = act();
        if (!to || fixed.some(g => p.seen(g, g.dir).some(([a, b]) => a === to[0] && b === to[1]))) return;
        if (!w.open(...to)) throw new Error(`coincé en ${to}`);
        const key: [number, number, string] = [...to, p.snapshot()], ok = safe[i] && !p.toxic(...to);
        let j = seen.get(key.join());
        // Un etat deja vu par la vase est repris s'il s'atteint aussi proprement.
        if (j === undefined) { j = keys.length; seen.set(key.join(), j); keys.push(key); back.push([]); dist.push(dist[i] + 1); safe.push(ok); }
        else if (ok && !safe[j]) { safe[j] = true; dist[j] = dist[i] + 1; keys.push(keys[j]); back.push(back[j]); dist.push(dist[j]); safe.push(true); }
        back[j].push(i);
      };
      for (const d of DIRS) {
        go(() => { let s = p.step(x, y, d, busy); if (s?.warp) return [s.warp.x, s.warp.y]; for (let n = s && p.carry(s.x, s.y, busy); n; n = p.carry(n.x, n.y, busy)) s = n; return s && [s.x, s.y]; });
        go(() => [null, 'danger'].includes(p.use(x + DELTA[d][0], y + DELTA[d][1], { x, y })) ? null : [x, y]);
      }
    }
    const ok = new Uint8Array(keys.length), todo = [...out];
    for (const i of todo) ok[i] = 1;
    for (let i = todo.pop(); i !== undefined; i = todo.pop()) for (const j of back[i]) if (!ok[j]) { ok[j] = 1; todo.push(j); }
    return { clean, stuck: ok.filter(v => !v).length, states: keys.length };
  };
  for (const id of ['salins', 'gorges', 'calcaires', 'metallique', 'aurore']) it(`${id} : se finit sans combattre ni traverser la vase, et on peut toujours ressortir`, () => {
    const map = MAPS[`arene-${id}`], boss = map.npcs.find(n => n.id === 'champion')!, door = map.exits![0];
    const { clean, stuck, states } = survey(map, [door.x, door.y], (x, y) => Math.abs(x - boss.x) + Math.abs(y - boss.y) === 1);
    if (process.env.DUMP) console.log(id, clean, stuck, states);
    expect(clean).toBeGreaterThan(40);
    expect(clean).toBeLessThan(400);
    expect(stuck).toBe(0);
  }, 120_000);
  it('alcalins : chaque foyer s’allume et ouvre sa grille, et on peut toujours ressortir', () => {
    const map = MAPS['arene-alcalins'], door = map.exits![0], gates = map.gates!;
    let from: Cell = [door.x, door.y], total = 0;
    gates.forEach((g, i) => {
      const { clean, stuck, states } = survey(map, from, (x, y) => x === g.x && y === g.y, [g.y, from[1]], gates.slice(0, i).map(o => o.id));
      if (process.env.DUMP) console.log('alcalins', g.id, clean, stuck, states);
      expect(clean).toBeLessThan(120);
      expect(stuck).toBe(0);
      total += clean;
      from = [g.x, g.y];
    });
    const boss = map.npcs.find(n => n.id === 'champion')!;
    expect(reachable(new World(map, KINDS), boss.x, boss.y + 1, (x, y) => y >= from[1])[(from[1] - 1) * map.width + from[0]]).toBeTruthy();
    expect(total).toBeGreaterThan(40);
  }, 120_000);
  it('quartier général : l’arc du laboratoire ouvre la grille, et on peut toujours ressortir', () => {
    const lab = MAPS['qg/-2'], map = { ...lab, npcs: lab.npcs.map(n => ({ ...n, sight: undefined })) }, g = map.gates![0], s = map.spawns[0];
    const { clean, stuck } = survey(map, [s.x, s.y], (x, y) => x === g.x && y === g.y);
    expect(clean).toBeGreaterThan(15);
    expect(clean).toBeLessThan(120);
    expect(stuck).toBe(0);
  }, 120_000);
  it('alluvial : chaque parterre a une solution, et l’arène se finit sans combattre', () => {
    const map = MAPS['arene-alluvial'], w = new World(map, KINDS), p = new Puzzle(w), W = map.width, boss = map.npcs.find(n => n.id === 'champion')!, door = map.exits![0];
    const posts = new Set(map.npcs.map(n => n.y * W + n.x)), beds = new Set(map.beds!.flatMap(b => b.cells.map(c => c.y * W + c.x)));
    const watched = new Set(map.npcs.filter(n => n.sight && !n.sight.turns).flatMap(n => p.seen(n, n.dir).map(([x, y]) => y * W + x)));
    /** Cases atteintes a pied depuis (x, y) sans etre vu ni entrer dans un parterre, avec la case d'ou l'on vient. */
    const walk = (x: number, y: number) => {
      const from = new Map([[y * W + x, -1]]), todo = [y * W + x];
      for (const c of todo) for (const d of DIRS) {
        const n = c + DELTA[d][0] + DELTA[d][1] * W, g = p.wind(n % W, Math.floor(n / W));
        if (from.has(n) || posts.has(n) || watched.has(n) || beds.has(n) || g || !w.move(c % W, Math.floor(c / W), d)) continue;
        from.set(n, c); todo.push(n);
      }
      return from;
    };
    const near = (from: Map<number, number>, x: number, y: number) => DIRS.some(d => from.has((y + DELTA[d][1]) * W + x + DELTA[d][0]));
    let at: [number, number] = [door.x, door.y];
    for (const bed of map.beds!) {
      const reach = walk(...at), cells = new Set(bed.cells.map(c => c.y * W + c.x)), path: number[] = [];
      expect(near(reach, boss.x, boss.y), `champion atteint avant le parterre ${bed.id}`).toBe(false);
      const solve = (c: number): boolean => { cells.delete(c); path.push(c); if (!cells.size || [1, -1, W, -W].some(s => cells.has(c + s) && solve(c + s))) return true; cells.add(c); path.pop(); return false; };
      const first = bed.cells.find(c => near(reach, c.x, c.y) && solve(c.y * W + c.x));
      expect(first, `parterre ${bed.id}`).toBeDefined();
      const dir = DIRS.find(d => reach.has(path[0] - DELTA[d][0] - DELTA[d][1] * W))!;
      let [x, y] = [first!.x - DELTA[dir][0], first!.y - DELTA[dir][1]];
      const follow = (n: number) => { for (const c of path.slice(0, n)) { const d = DIRS.find(k => x + DELTA[k][0] + (y + DELTA[k][1]) * W === c)!, s = p.step(x, y, d); expect(s?.changed, `${c % W},${Math.floor(c / W)}`).toBe(true); ({ x, y } = s!); } };
      // Sortir trop tot fait tout faner, et le sable coule toujours.
      const start: [number, number] = [x, y], fresh = p.snapshot();
      follow(1);
      expect(p.step(x, y, OPPOSITE[dir])).toMatchObject({ x: start[0], y: start[1], changed: true });
      expect(p.snapshot()).toBe(fresh);
      [x, y] = start;
      follow(path.length);
      expect(p.solved.has(bed.id)).toBe(true);
      at = [x, y];
      // On ne revient plus dans les fleurs que pour les traverser.
      for (const c of bed.cells) { expect(w.open(c.x, c.y)).toBe(true); beds.delete(c.y * W + c.x); }
    }
    const end = walk(...at);
    expect(near(end, boss.x, boss.y)).toBe(true);
    expect(end.has(door.y * W + door.x)).toBe(true);
  });
  it('enfermé par ses fleurs, on repart de la case où l’on est', () => {
    const p = new Puzzle(new World(MAPS['arene-alluvial'], KINDS));
    let [x, y] = [4, 11];
    for (const d of 'down down left down down right up'.split(' ') as (typeof DIRS)[number][]) ({ x, y } = p.step(x, y, d)!);
    expect([x, y]).toEqual([4, 14]);
    expect(JSON.parse(p.snapshot())[2]).toEqual([['2', [14 * p.world.map.width + 4]]]);
    expect(DIRS.filter(d => p.world.move(x, y, d))).toHaveLength(3);
  });
  for (const id of ['englouti', 'abysses']) it(`temple ${id} : on atteint le légendaire et chaque trésor, et on peut toujours ressortir`, () => {
    const map = MAPS[`donjon-${id}`], door = map.exits![0], beast = GUARDIANS.find(g => g.map === map.id)!, next = (s: { x: number; y: number }) => (x: number, y: number) => Math.abs(x - s.x) + Math.abs(y - s.y) === 1;
    const { clean, stuck } = survey(map, [door.x, door.y], next(beast));
    if (process.env.DUMP) console.log(id, clean, stuck);
    // Un courant ne compte que pour un pas.
    expect(clean).toBeGreaterThan(20);
    expect(clean).toBeLessThan(300);
    expect(stuck).toBe(0);
    const loot = map.npcs.filter(n => n.char === 'pl85');
    expect(loot.length).toBeGreaterThan(1);
    for (const t of loot) expect(survey(map, [door.x, door.y], next(t)).clean, t.id).toBeLessThan(Infinity);
  }, 120_000);
  it('chaque mécanisme est à sa place, et dessiné', () => {
    for (const map of indoors) {
      const w = new World(map, KINDS), p = new Puzzle(w), at = (x: number, y: number) => w.open(x, y);
      for (const t of map.twins ?? []) { expect(within(t.zone, t.mine.x, t.mine.y)).toBe(true); expect([at(t.x, t.y), at(t.its.x, t.its.y), at(t.mine.x, t.mine.y)]).toEqual([true, true, true]); }
      for (const g of map.gates ?? []) expect(p.twins.some(t => t.id === g.id) || map.sinks!.some(s => s.id === g.id), g.id).toBe(true);
      for (const s of [...map.coils ?? [], ...map.sinks ?? [], ...map.arcs ?? [], ...map.dragons ?? [], ...map.screens ?? []]) expect([w.terrain(s.x, s.y), map.cover[s.y][s.x]], `${map.id} ${s.x},${s.y}`).toEqual(['ground', '.']);
      for (const l of map.lanes ?? []) { const [dx, dy] = DELTA[l.dir]; for (let i = 0; i < l.length; i++) expect(w.terrain(l.x + dx * i, l.y + dy * i)).toBe('void'); expect([at(l.x - dx, l.y - dy), at(l.x + dx * l.length, l.y + dy * l.length)]).toEqual([true, true]); }
      for (const pair of map.portals ?? []) { expect(pair).toHaveLength(2); for (const s of pair) expect(at(s.x, s.y)).toBe(true); }
      for (const wind of map.winds ?? []) if (wind.until) expect(map.beds!.some(b => b.id === wind.until)).toBe(true);
      const ids = [...(map.twins ?? []), ...(map.beds ?? [])].map(t => t.id);
      for (const state of [p.snapshot(), JSON.stringify([false, ids, [], (map.twins ?? []).map(t => [t.x, t.y])])]) {
        p.load(state);
        // Les biomes d'arene dessines par le jeu n'ont rien dans le pack : tout doit etre dans tiles.ts.
        for (const b of [buildTerrain(w, 0, 0, map.width, map.height), sky(w)]) for (const name of b.parts.keys()) if (/^arene-(maree|serre|reflets|dojo|centrale|aimants|glaciale)|^temple-|^toxique|^abime|^ether|^aurore|^fosse/.test(name)) expect(TILES[name], name).toBeDefined();
        for (const d of w.decor.values()) expect(TILES[d.tile], d.tile).toBeDefined(); }
      // Seules les lampes a l'ecran comptent, mais une salle entiere doit tenir dans les 32 lumieres du ciel.
      if (map.lamps) expect(map.lamps.length).toBeLessThanOrEqual(24);
    }
    for (const [name, t] of Object.entries(TILES)) { let seen = 0; for (let y = 0; y < t.h; y++) for (let x = 0; x < t.w; x++) { const c = t.at(x, y); expect(c !== undefined && (c === null || c <= 0xffffff), name).toBe(true); if (c !== null) seen++; } expect(seen, name).toBeGreaterThan(40); }
  });
  const TYPES: Record<string, string[]> = { cristallin: ['Flying', 'Rock'], salins: ['Poison', 'Water'], alluvial: ['Ground', 'Grass'], gorges: ['Ghost', 'Dark'], calcaires: ['Normal', 'Fighting'], alcalins: ['Fire', 'Electric'], metallique: ['Steel', 'Psychic'], aurore: ['Ice', 'Dragon'] };
  it('chaque Pokémon d’arène a au moins un des deux types et de vraies attaques', () => {
    for (const t of trainers.filter(x => Object.hasOwn(TYPES, x.id.split('-')[0]))) {
      const types = TYPES[t.id.split('-')[0]];
      expect(t.lines).toBeDefined();
      for (const k of t.tiers) for (const m of k.team) {
        const s = dex.species.get(m.species);
        expect(s.types.some(x => types.includes(x)), `${t.id} ${m.species}`).toBe(true);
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
