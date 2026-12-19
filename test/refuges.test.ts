/** Tout Pokemon non legendaire s'obtient dans la region, et les starters sauvages se meritent. */
import { describe, expect, it } from 'vitest';
import rayons from '../content/rayons.json';
import shop from '../content/shop.json';
import { evolution, type Moment, type Surroundings } from '../src/game/growth.ts';
import { createMon, dex, levelMoves, remindable } from '../src/game/mons.ts';
import { diveOf, KINDS, MAPS } from '../src/game/places.ts';
import { DEX, habitats, moments } from '../src/game/pokedex.ts';
import { check } from '../src/game/quests.ts';
import type { Mon, Save } from '../src/game/types.ts';
import { ENCOUNTERS, odds, wildMon, type EncounterTable, type Spot } from '../src/game/wild.ts';
import { reachable, World } from '../src/world/map.ts';

const NAMES = ['atomia', 'souterrain', 'fonds'], worlds = Object.fromEntries(NAMES.map(m => [m, new World(MAPS[m], KINDS)]));
interface Can { surf?: boolean; climb?: boolean; dive?: boolean; suit?: boolean }
/** Cases atteintes sur les trois maps, barrages compris, par les grottes et les plongees. */
function explore(badges: number, can: Can): Record<string, Uint8Array> {
  const save = { badges: Array(badges).fill('x'), flags: {}, quests: {}, bag: {} } as unknown as Save, swim = can.surf ? { badges, climb: can.climb, suit: can.suit } : undefined;
  const seen: Record<string, Uint8Array> = Object.fromEntries(NAMES.map(m => [m, new Uint8Array(MAPS[m].width * MAPS[m].height)])), s = MAPS.atomia.spawns[0], todo: [string, number, number][] = [['atomia', s.x, s.y]];
  for (const [m, x, y] of todo) {
    const map = MAPS[m], W = map.width, got = seen[m];
    if (got[y * W + x]) continue;
    const guards = new Set(map.npcs.filter(n => n.id.startsWith('garde-') && check(n.when!, save)).map(n => `${n.x},${n.y}`));
    reachable(worlds[m], x, y, (a, b) => guards.has(`${a},${b}`), false, swim).forEach((v, i) => { if (v) got[i] = 1; });
    if (can.dive) for (const d of map.dives ?? []) if (got[d.y * W + d.x]) { const to = diveOf(m, d, d.x, d.y)!; todo.push([to.map, to.x, to.y]); }
    for (const p of map.props) if (KINDS[p.model].passage && got[(p.y + 1) * W + p.x]) for (const n of NAMES) if (n !== m) for (const q of MAPS[n].props) if (q.id === p.id && KINDS[q.model].passage) todo.push([n, q.x, q.y + 1]);
  }
  return seen;
}
type Where = Pick<Spot, 'biome' | 'area' | 'water'>;
/** Tout ce qui se foule, se surfe ou se peche parmi ces cases. */
function wheres(seen: Record<string, Uint8Array>): Where[] {
  const out = new Map<string, Where>();
  for (const m of NAMES) { const w = worlds[m], map = w.map; for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) {
    if (!seen[m][y * map.width + x]) continue;
    const at = { biome: w.biome(x, y), area: w.area(x, y) }, t = w.terrain(x, y), ways: Spot['water'][] = w.wet(x, y) ? t === 'lava' ? ['lave'] : ['surf', 3] : map.wild || t === 'tall' ? [undefined] : [];
    for (const water of ways) out.set(`${at.biome}|${at.area}|${water}`, { ...at, water });
  } }
  return [...out.values()];
}
const species = (list: Where[]): Set<string> => new Set(list.flatMap(w => moments(w.biome).flatMap(m => odds({ ...w, ...m }).filter(o => o.chance > 0).map(o => o.species))));
const ALL: Can = { surf: true, climb: true, dive: true, suit: true };
const everywhere = wheres(explore(8, ALL)), wild = species(everywhere);
const LEGEND = (id: string) => dex.species.get(id).tags.some(t => /Legendary|Mythical/.test(t));

/** Objets vendus, ou ramasses quelque part. */
const items = new Set([...shop.flatMap(s => s.items), ...Object.values(rayons).flatMap(r => r.items), ...Object.values(MAPS).flatMap(m => [...JSON.stringify(m.npcs).matchAll(/"(?:find|give)":"([a-z0-9]+)"/g)].map(x => x[1]))]);
/** Formes suivantes, en essayant pour de vrai chaque maniere d'evoluer qu'offre la region. */
function grows(id: string): Set<string> {
  const out = new Set<string>(), who = { id: 'a', name: 'A' }, biomes = [...new Set(everywhere.map(w => w.biome))], evos = dex.species.get(id).evos.map(e => dex.species.get(e)).filter(e => e.num > 0 && e.num <= 649 && !e.forme);
  if (!evos.length) return out;
  const tries: [Moment, string | undefined][] = [[{ on: 'level' }, undefined]];
  for (const e of evos) {
    const item = e.evoItem ? dex.items.get(e.evoItem).id : undefined;
    if (item && !items.has(item)) continue;
    if (e.evoType === 'useItem') tries.push([{ on: 'item', item: item! }, undefined]);
    else if (e.evoType === 'trade' && items.has('linkcable')) for (const partner of [undefined, 'shelmet', 'karrablast']) tries.push([{ on: 'trade', partner }, item]);
    else if (item) tries.push([{ on: 'level' }, item]);
  }
  for (const gender of ['M', 'F', 'N'] as const) for (const k of [0, 1, 2, 3]) {
    const m: Mon = { ...createMon({ species: id, level: 100, nature: ['Adamant', 'Bold', 'Hardy', 'Hardy'][k], evs: { hp: 0, atk: k === 0 ? 252 : 0, def: k === 1 ? 252 : 0, spa: 0, spd: 0, spe: 0 } as Mon['evs'] }, who), gender, friendship: 255, uid: `${k % 2}00${k}abcd` } as Mon;
    m.uid = `000${k}-x`; m.ivs = { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 };
    const moves = [...levelMoves(id, 100), ...remindable({ species: id, level: 100, moves: [] })];
    for (const e of evos) if (e.evoMove && moves.includes(dex.moves.get(e.evoMove).id)) m.moves = [{ ...m.moves[0], id: dex.moves.get(e.evoMove).id }];
    for (const [when, item] of tries) for (const hour of [12, 23]) for (const biome of biomes) {
      const at: Surroundings = { biome, hour, party: [{ species: 'remoraid' } as Mon] }, to = evolution({ ...m, item }, when, at);
      if (to) out.add(to);
    }
  }
  if (id === 'nincada') out.add('shedinja');
  return out;
}

describe('tout s’attrape', () => {
  it('chaque Pokémon non légendaire s’obtient : sauvage, ou par évolution d’un sauvage', () => {
    const got = new Set(wild);
    for (const id of got) for (const to of grows(id)) got.add(to);
    expect(DEX.filter(id => !LEGEND(id) && !got.has(id))).toEqual([]);
    expect([...wild].filter(LEGEND)).toEqual([]);
  }, 60_000);
  it('les formes de base restent visibles avec 8 Badges', () => {
    const spot: Spot = { biome: 'prairie', area: '', season: 'printemps', weather: 'clair', night: false }, seen = new Set(Array.from({ length: 3000 }, () => wildMon(spot, 8).species));
    expect(seen.has('starly') && seen.has('staravia')).toBe(true);
    expect(habitats('starly')[0].badges).toBe(0);
  });
  it('aucune ligne morte : chaque apparition a un moment et un lieu accessible', () => {
    const groups = { herbes: ENCOUNTERS, surf: ENCOUNTERS.surf, peche: ENCOUNTERS.peche, lave: ENCOUNTERS.lave }, dead: string[] = []; // L’eau du biome souterrain : des réserves pour l’éditeur, aucune mare n’y est dessinée.
    for (const [way, g] of Object.entries(groups)) {
      const water: Spot['water'] = way === 'herbes' ? undefined : way === 'surf' ? 'surf' : way === 'lave' ? 'lave' : 3, here = everywhere.filter(w => w.water === water);
      const look = (name: string, t: EncounterTable, biome: string, area: string) => { const found = new Set(moments(biome).flatMap(m => odds({ biome, area, water, ...m }).map(o => o.species))); for (const m of t.mons) if (!found.has(m.species)) dead.push(`${way} ${name} ${m.species}`); if (new Set(t.mons.map(m => m.species)).size !== t.mons.length) dead.push(`${way} ${name} : doublon`); };
      for (const [b, t] of Object.entries(g.biomes)) { look(b, t, b, ''); if (b !== 'souterrain' && !here.some(w => w.biome === b && !g.places[w.area])) dead.push(`${way} ${b} : nulle part`); }
      for (const [a, t] of Object.entries(g.places)) { look(a, t, t.biome!, a); if (!here.some(w => w.area === a && w.biome === t.biome)) dead.push(`${way} ${a} : pas de ${t.biome}`); }
    }
    expect(dead).toEqual([]);
  });
  it('à toute heure, par tout temps, il y a du choix partout', () => {
    for (const w of everywhere) for (const m of moments(w.biome)) expect(odds({ ...w, ...m }).length, `${w.area} ${w.biome} ${w.water} ${JSON.stringify(m)}`).toBeGreaterThan(2);
  });
  it('chaque biome a un nom, et des textures dessinées ou reteintées', async () => {
    const { TINTS } = await import('../src/world/teintes.ts'), { TILES } = await import('../src/world/tiles.ts'), habitatsJson = (await import('../content/habitats.json')).default as Record<string, string>;
    for (const b of Object.keys(TINTS)) { expect(TILES[`${b}-A`], b).toBeDefined(); expect(habitatsJson[b], b).toBeDefined(); expect(wild.size && ENCOUNTERS.biomes[b], b).toBeDefined(); }
  });
});

describe('refuges des starters', () => {
  const GRASS = ['bulbasaur', 'chikorita', 'treecko', 'turtwig', 'snivy'], FIRE = ['charmander', 'cyndaquil', 'torchic', 'chimchar', 'tepig'], WATER = ['squirtle', 'totodile', 'mudkip', 'oshawott'], among = (s: Set<string>, l: string[]) => l.filter(id => s.has(id));
  it('Plante et Feu : jamais avant 4 Badges, ni sans surfer (sur la lave pour la Forge)', () => {
    expect(among(species(wheres(explore(3, ALL))), [...GRASS, ...FIRE])).toEqual([]);
    expect(among(species(wheres(explore(8, {}))), [...GRASS, ...FIRE, ...WATER, 'piplup'])).toEqual([]);
    expect(among(species(wheres(explore(4, { surf: true, climb: true, dive: true }))), FIRE)).toEqual([]);
    expect(among(species(wheres(explore(4, ALL))), [...GRASS, ...FIRE])).toEqual([...GRASS, ...FIRE]);
  });
  it('Eau : seulement en remontant une cascade', () => {
    expect(among(species(wheres(explore(8, { surf: true, suit: true }))), WATER)).toEqual([]);
    expect(among(species(wheres(explore(1, { surf: true, climb: true }))), WATER)).toEqual(WATER);
  });
  it('chacun a son moment, et il en vient à chaque saison', () => {
    for (const id of [...GRASS, ...FIRE, ...WATER]) for (const h of habitats(id)) expect(h.seasons && (h.time || h.weathers), `${id} ${h.place}`).toBeTruthy();
    for (const l of [GRASS, FIRE, WATER]) for (const s of ['printemps', 'ete', 'automne', 'hiver'] as const) expect(l.filter(id => habitats(id).some(h => h.seasons!.includes(s))).length, `${l[0]} ${s}`).toBeGreaterThan(0);
  });
});
