/** Surf, cascades, plongee et peche : on n'est jamais coince, et l'eau ne contourne aucun barrage. */
import { describe, expect, it } from 'vitest';
import { able, remember, useItem } from '../src/game/bag.ts';
import { check } from '../src/game/quests.ts';
import { createMon, dex } from '../src/game/mons.ts';
import { diveOf, KINDS, MAPS } from '../src/game/places.ts';
import type { Save } from '../src/game/types.ts';
import { odds, wildMon, type Spot } from '../src/game/wild.ts';
import { reachable, World, type GameMap } from '../src/world/map.ts';

const NAMES = ['atomia', 'souterrain', 'fonds'], worlds = Object.fromEntries(NAMES.map(m => [m, new World(MAPS[m], KINDS)]));
const busyFor = (map: GameMap, badges: number) => { const s = { badges: Array(badges).fill('x'), flags: {}, quests: {}, bag: {} } as unknown as Save, g = new Set(map.npcs.filter(n => n.id.startsWith('garde-') && check(n.when!, s)).map(n => `${n.x},${n.y}`)); return (x: number, y: number) => g.has(`${x},${y}`); };

/** Cases atteintes sur les trois maps depuis un point, en passant par les grottes et les plongees. */
function explore(badges: number, can: { surf?: boolean; climb?: boolean; dive?: boolean }, from: [string, number, number]): Record<string, Uint8Array> {
  const seen: Record<string, Uint8Array> = Object.fromEntries(NAMES.map(m => [m, new Uint8Array(MAPS[m].width * MAPS[m].height)])), todo = [from], swim = can.surf ? { badges, climb: can.climb } : undefined;
  for (const [m, x, y] of todo) {
    const map = MAPS[m], W = map.width, got = seen[m];
    if (got[y * W + x]) continue;
    reachable(worlds[m], x, y, busyFor(map, badges), false, swim).forEach((v, i) => { if (v) got[i] = 1; });
    if (can.dive) for (const d of map.dives ?? []) if (got[d.y * W + d.x]) { const to = diveOf(m, d, d.x, d.y)!; todo.push([to.map, to.x, to.y]); }
    for (const p of map.props) if (KINDS[p.model].passage && got[(p.y + 1) * W + p.x]) for (const n of NAMES) if (n !== m) for (const q of MAPS[n].props) if (q.id === p.id && KINDS[q.model].passage) todo.push([n, q.x, q.y + 1]);
  }
  return seen;
}
const start = MAPS.atomia.spawns[0], home: [string, number, number] = ['atomia', start.x, start.y];
const at = (s: Record<string, Uint8Array>, m: string, x: number, y: number) => !!s[m][y * MAPS[m].width + x];

describe('ponts suspendus', () => {
  const cols = '.'.repeat(7), mini = { ...MAPS.atomia, props: [], npcs: [], dives: [], currents: [], width: 7, height: 5, terrain: Array(5).fill(cols), biomes: Array(5).fill('d'.repeat(7)), cover: Array(5).fill(cols), areas: Array(5).fill(cols), heights: Array(5).fill('5522255'), decks: [{ x: 2, y: 2, w: 3, h: 1, level: 5 }] } as unknown as GameMap;
  const w = new World(mini, KINDS), guard = (x: number, y: number) => x === 3 && y === 2;
  it('on passe dessus sans voir ce qui est dessous, et inversement', () => {
    expect([w.raised(2, 2, 1, 2, false), w.move(1, 2, 'right', guard)]).toEqual([true, 'walk']);
    expect([w.move(2, 2, 'right', guard, undefined, true), w.move(3, 2, 'right', guard, undefined, true), w.move(4, 2, 'right', guard, undefined, true)]).toEqual(['walk', 'walk', 'walk']);
    expect([w.move(3, 2, 'up', guard, undefined, true), w.move(3, 2, 'down', guard, undefined, true)]).toEqual([null, null]);
    expect([w.raised(3, 2, 3, 1, false), w.move(3, 1, 'down', guard), w.move(3, 1, 'down')]).toEqual([false, null, 'walk']);
    expect([w.raised(2, 2, 2, 1, false), w.move(2, 2, 'left')]).toEqual([false, null]);
  });
  it('le pont relie les deux bords, jamais le fond', () => {
    const top = reachable(w, 0, 0), low = reachable(w, 3, 0), at = (r: Uint8Array, x: number, y: number) => r[y * 7 + x];
    expect([at(top, 6, 4), at(top, 3, 2), at(top, 3, 1)]).toEqual([1, 1, 0]);
    expect([at(low, 3, 4), at(low, 1, 2), at(low, 5, 2)]).toEqual([1, 0, 0]);
    expect(at(reachable(w, 6, 0, undefined, true), 0, 0)).toBe(1);
  });
  it('la Dorsale se parcourt d’un bout à l’autre sans badge, sans ouvrir la partie 2', () => {
    const m = MAPS.atomia, r = new World(m, KINDS), seen = reachable(r, m.spawns[0].x, m.spawns[0].y, busyFor(m, 0), false, { badges: 0 }), on = (x: number, y: number) => seen[y * m.width + x];
    expect(m.decks!.filter(d => d.x < 540), 'les ponts de la Dorsale').toHaveLength(3);
    for (const name of ['Pointe du Couchant', 'Cime d’Atomia', 'Nid des Rapaces', 'Cap des Embruns']) { const p = m.places.find(q => q.name === name)!; expect([0, 1, 2].some(k => on(p.x + k, p.y)), name).toBe(true); }
    for (const name of ['Valence', 'Monts Métalliques', 'Cimes d’Aurore', 'Sources d’Alkali']) { const p = m.places.find(q => q.name === name)!; expect([0, 1, 2, 3].some(k => on(p.x + k, p.y)), name).toBe(false); }
  });
});

describe('eau', () => {
  const water = (rows: string[], levels: string[]): World => { const f = (c: string) => rows.map(r => c.repeat(r.length)); return new World({ ...MAPS.atomia, width: rows[0].length, height: rows.length, terrain: rows, heights: levels, biomes: f('g'), cover: f('.'), areas: f('.'), props: [], npcs: [], spawns: [], places: [], currents: [], dives: [] }, KINDS); };
  it('on descend une cascade, on ne la remonte qu’avec Cascade', () => {
    const w = water(['~~~~'], ['3311']), s = { badges: 0 };
    expect([w.move(0, 0, 'right', undefined, s), w.move(1, 0, 'right', undefined, s), w.move(2, 0, 'left', undefined, s), w.move(2, 0, 'left', undefined, { ...s, climb: true })]).toEqual(['walk', 'fall', null, 'climb']);
    expect(w.move(1, 0, 'right')).toBeNull();
  });
  it('on passe sous un pont sans monter dessus, et on marche dessus sans tomber à l’eau', () => {
    const w = water(['.=.', '.=.', '~~~'].map((_, i) => ['~~~', '===', '~~~'][i]), ['111', '333', '111']), on = { badges: 0, afloat: true };
    expect([w.move(1, 0, 'down', undefined, on), w.move(1, 1, 'down', undefined, on), w.move(1, 1, 'right', undefined, on)]).toEqual(['walk', 'walk', 'walk']);
    expect([w.move(1, 1, 'down', undefined, { badges: 0 }), w.move(1, 1, 'right', undefined, { badges: 0 })]).toEqual([null, 'walk']);
  });
  it('un ponton au niveau de l’eau : on monte dessus en surfant, et on en repart à la nage', () => {
    const w = water(['~~~', '===', '~~~'], ['111', '111', '111']), on = { badges: 0, afloat: true };
    expect(w.move(1, 0, 'down', undefined, on)).toBe('walk');
    expect(w.afloat(1, 1, true)).toBe(false);
    expect([w.move(1, 1, 'down', undefined, { badges: 0 }), w.move(1, 1, 'down')]).toEqual(['walk', null]);
    // Un pont plus haut que l'eau : on passe dessous, sans monter.
    const high = water(['~~~', '===', '~~~'], ['111', '222', '111']);
    expect([high.move(1, 0, 'down', undefined, on), high.afloat(1, 1, true)]).toEqual(['walk', true]);
  });
  it('on n’entre et ne sort de l’eau que de plain-pied', () => {
    const w = water(['.~.'], ['211']), s = { badges: 0 };
    expect([w.move(0, 0, 'right', undefined, s), w.move(1, 0, 'left', undefined, s), w.move(1, 0, 'right', undefined, s), w.move(2, 0, 'left', undefined, s), w.move(2, 0, 'left')]).toEqual([null, null, 'walk', 'walk', null]);
  });
  it('aucun point sans retour, avec ou sans Cascade', () => {
    for (const name of NAMES) for (const badges of [0, 4, 8]) for (const climb of [false, true]) {
      const m = MAPS[name], busy = busyFor(m, badges), swim = { badges, climb };
      for (const s of m.spawns) {
        const go = reachable(worlds[name], s.x, s.y, busy, false, swim), back = reachable(worlds[name], s.x, s.y, busy, true, swim);
        expect([...go.keys()].filter(i => go[i] && !back[i]).slice(0, 5).map(i => `${i % m.width},${i / m.width | 0}`), `${name} ${s.id} ${badges} ${climb}`).toEqual([]);
      }
    }
  });
  it('la mer, les fonds et le souterrain respectent les barrages à 4 et 8 badges', () => {
    const all = { surf: true, climb: true, dive: true };
    for (const [badges, next] of [[0, 4], [4, 8]]) {
      const swum = explore(badges, all, home), before = explore(badges, {}, home), after = explore(next, {}, home);
      const leaks = [...after.atomia.keys()].filter(i => after.atomia[i] && !before.atomia[i] && swum.atomia[i]);
      expect(leaks.slice(0, 5).map(i => `${i % 640},${i / 640 | 0}`)).toEqual([]);
      const gates = MAPS.atomia.places.filter(p => p.kind === 'gym' && at(swum, 'atomia', p.x, p.y)).length;
      expect(gates).toBe(badges ? 8 : 4);
    }
  });
  it('les fonds relient les mers, le lac et le souterrain', () => {
    const open = explore(4, { surf: true, climb: true, dive: true }, home);
    for (const m of NAMES) for (const d of MAPS[m].dives!) expect(at(open, m, d.x, d.y), `${m} ${d.id}`).toBe(true);
    for (const d of MAPS.fonds.dives!) { const to = diveOf('fonds', d, d.x, d.y)!; expect(worlds[to.map].wet(to.x, to.y), d.id).toBe(true); expect(diveOf(to.map, worlds[to.map].dive(to.x, to.y)!, to.x, to.y)).toMatchObject({ map: 'fonds', x: d.x, y: d.y }); }
    const part1 = explore(0, { surf: true, dive: true }, home);
    expect(at(part1, 'fonds', 130, 77)).toBe(true);
    const pond = MAPS.souterrain.dives!.find(d => d.id === 'sub-atoma')!;
    expect(at(part1, 'souterrain', pond.x, pond.y)).toBe(false);
  });
  it('les CS s’obtiennent dans l’ordre : Surf, Cascade, Plongée, sans quitter la première moitié', () => {
    const near = (s: Record<string, Uint8Array>, id: string) => { const n = MAPS.atomia.npcs.find(q => q.id === id)!; return [[0, 1], [0, -1], [1, 0], [-1, 0]].some(([dx, dy]) => at(s, 'atomia', n.x + dx, n.y + dy)); };
    const foot = explore(1, {}, home), swum = explore(1, { surf: true }, home);
    expect([near(foot, 'navigatrice'), near(foot, 'pecheur-port'), near(foot, 'iles-marina'), near(foot, 'plongeuse-lac')]).toEqual([true, true, false, false]);
    expect([near(swum, 'iles-marina'), near(swum, 'plongeuse-lac'), near(swum, 'ermite-canne'), near(swum, 'maitre-peche')]).toEqual([true, true, true, false]);
  });
});

describe('pêche et rencontres aquatiques', () => {
  const spot = (water: Spot['water'], more: Partial<Spot> = {}): Spot => ({ biome: 'prairie', area: '', season: 'ete', weather: 'clair', night: false, water, ...more });
  it('l’eau a ses propres espèces', () => {
    for (const biome of ['prairie', 'automne', 'marais', 'gorge', 'cristal', 'volcan', 'souterrain', 'egouts']) for (const water of ['surf', 1, 2, 3] as const) for (const night of [false, true]) {
      const land = new Set(odds(spot(undefined, { biome, night })).map(o => o.species));
      for (const o of odds(spot(water, { biome, night }))) {
        const { types } = dex.species.get(o.species);
        // Ducklett vole et nage, Tadmorv flotte : sinon, que des Pokemon Eau.
        expect(types.includes('Water') || ['grimer', 'stunfisk', 'dratini'].includes(o.species), `${biome} ${o.species}`).toBe(true);
      }
      expect(land.has('rattata') && odds(spot(water, { biome })).some(o => o.species === 'rattata')).toBe(false);
    }
  });
  it('une meilleure canne attrape d’autres Pokémon, plus forts', () => {
    const has = (rod: number, id: string) => odds(spot(rod)).some(o => o.species === id);
    expect([has(1, 'magikarp'), has(1, 'krabby'), has(2, 'krabby'), has(2, 'gyarados'), has(3, 'gyarados')]).toEqual([true, false, true, false, true]);
    expect(wildMon(spot(3), 0, () => 0).level - wildMon(spot(1), 0, () => 0).level).toBe(8);
  });
  it('une CS s’apprend sans s’user, et seulement par qui le peut', () => {
    const who = { id: 'a', name: 'A' }, fish = createMon({ species: 'buizel', level: 10 }, who), bird = createMon({ species: 'pidgey', level: 10 }, who);
    const s = { bag: { cs03: 1 }, flags: {}, party: [fish, bird] } as unknown as Save, here = { biome: 'prairie', party: s.party, hour: 12 };
    expect(useItem(s, 'cs03', fish, undefined, here).prompts).toEqual([{ t: 'learn', uid: fish.uid, move: 'surf' }]);
    expect(useItem(s, 'cs03', bird, undefined, here).prompts).toBeUndefined();
    expect(s.bag.cs03).toBe(1);
  });
  it('un Pokémon qui connaît Surf suffit, et on ne reste pas coincé s’il part', () => {
    const mon = { moves: [{ id: 'surf' }] }, s = { bag: {}, flags: {}, party: [mon] } as unknown as Save;
    expect([able(s, 'surf'), able(s, 'waterfall'), able(s, 'dive')]).toEqual([true, false, false]);
    expect(able({ ...s, party: [] }, 'surf')).toBe(false);
    remember(s);
    expect([able({ ...s, party: [] }, 'surf'), able({ ...s, party: [] }, 'dive')]).toEqual([true, false]);
  });
  it('sous l’eau et sous terre, tous les passages font au moins deux cases de large', () => {
    // On promene un carre de deux cases : s'il passe partout, aucun goulet n'est cache derriere un decor.
    for (const id of ['fonds', 'souterrain']) {
      const m = MAPS[id], w = new World(m, KINDS), W = m.width, fit = (x: number, y: number) => [[0, 0], [1, 0], [0, 1], [1, 1]].every(([a, b]) => w.open(x + a, y + b) || w.wet(x + a, y + b));
      const beside = (x: number, y: number) => [[0, 0], [-1, 0], [0, -1], [-1, -1], [0, 1], [-1, 1]].map(([a, b]) => [x + a, y + b]).filter(([a, b]) => fit(a, b));
      const goals = [...(m.dives ?? []).map(d => [d.x, d.y]), /* Un simple décor n’a pas à être atteint ; ce qui se lit, si. */ ...m.props.filter(p => id !== 'fonds' || p.script).map(p => [p.x, p.y + KINDS[p.model].h])];
      const todo = beside(goals[0][0], goals[0][1]), seen = new Set(todo.map(([x, y]) => y * W + x));
      for (const [x, y] of todo) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = (y + dy) * W + x + dx; if (!seen.has(n) && fit(x + dx, y + dy)) { seen.add(n); todo.push([x + dx, y + dy]); } }
      for (const [x, y] of goals) if (id === 'fonds' || w.area(x, y) !== 'Égouts de la Métropole') expect(beside(x, y).some(([a, b]) => seen.has(b * W + a)), `${id} ${x},${y}`).toBe(true);
    }
  });
});

describe('lave', () => {
  const w = worlds.atomia, W = w.map.width, [x, y] = [475, 98];
  it('ne se traverse qu’avec la tenue ignifugée', () => {
    expect([w.hot(x, y - 1), w.open(x, y)]).toEqual([true, true]);
    expect(w.move(x, y, 'up')).toBeNull();
    expect(w.move(x, y, 'up', undefined, { badges: 8 })).toBeNull();
    expect(w.move(x, y, 'up', undefined, { badges: 8, suit: true })).toBe('walk');
    // Et l'on peut toujours en ressortir.
    const swim = { badges: 8, suit: true }, go = reachable(w, x, y, undefined, false, swim), back = reachable(w, x, y, undefined, true, swim);
    expect([go[(y - 1) * W + x], back[(y - 1) * W + x]]).toEqual([1, 1]);
  });
  it('reste un obstacle dans les arènes et au fond de la mer', () => {
    for (const m of ['fonds', 'arene-alcalins']) {
      const map = MAPS[m], at = map.terrain.flatMap((r, v) => [...r].flatMap((c, u) => c === 'l' ? [[u, v]] : []));
      expect(at.length).toBeGreaterThan(0);
      for (const [u, v] of at) expect(new World(map, KINDS).wet(u, v)).toBe(false);
    }
  });
});
