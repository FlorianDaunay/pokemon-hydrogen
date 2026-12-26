import { describe, expect, it } from 'vitest';
import { grown } from '../src/game/growth.ts';
import { able } from '../src/game/bag.ts';
import { KINDS, MAPS } from '../src/game/places.ts';
import { DEX, DEX_SIZE, habitats } from '../src/game/pokedex.ts';
import { newGame, SPAWNS, START_MAP } from '../src/game/start.ts';
import { ENCOUNTERS, odds } from '../src/game/wild.ts';
import { catchUp, isLit, landing, light, stops, visit, zoneAt, ZONES } from '../src/game/zones.ts';
import { parseSave } from '../src/save/schema.ts';
import { reachable, World } from '../src/world/map.ts';

const map = MAPS[START_MAP], world = new World(map, KINDS);
const fresh = (spawn = 0) => newGame({ name: 'Flo', look: 'pt-m', colors: {}, starter: 'shinx', spawn });

describe('veilleuses', () => {
  it('se tiennent chacune dans leur zone, sur une case libre et accessible', () => {
    const reach = reachable(world, SPAWNS[0].x, SPAWNS[0].y, undefined, false, { badges: 8, climb: true });
    for (const z of ZONES) {
      expect(zoneAt(z.x, z.y).id, z.id).toBe(z.id);
      expect(world.open(z.x, z.y) && reach[z.y * map.width + z.x], z.id).toBeTruthy();
      expect(map.npcs.some(n => n.x === z.x && n.y === z.y), z.id).toBe(false);
    }
  });
  it('ne barrent jamais un passage', () => {
    const solid = new Set(ZONES.map(z => z.y * map.width + z.x)), swim = { badges: 8, climb: true };
    const before = reachable(world, SPAWNS[0].x, SPAWNS[0].y, undefined, false, swim), after = reachable(world, SPAWNS[0].x, SPAWNS[0].y, (x, y) => solid.has(y * map.width + x), false, swim);
    expect(before.reduce((n, v, i) => n + (v && !after[i] && !solid.has(i) ? 1 : 0), 0)).toBe(0);
  });
  it('laissent la carte vide au début, et rendent à une ancienne partie ce qu’elle connaissait', () => {
    const s = fresh(), known = [{ name: 'Port Alluvial', x: 280, y: 296 }];
    catchUp(s, map.places, known);
    expect(ZONES.some(z => isLit(s, z))).toBe(false);
    const old = { ...fresh(), playSeconds: 7200, flags: {} };
    catchUp(old, map.places, known);
    expect(isLit(old, zoneAt(280, 296))).toBe(true);
    expect(stops(old, map.places).map(p => p.name)).toContain('Port Alluvial');
    expect(parseSave(old)).toBeTruthy();
  });
});

describe('Vol', () => {
  it('demande la CS ou un Pokémon qui connaît l’attaque', () => {
    const s = fresh();
    expect(able(s, 'fly')).toBe(false);
    s.bag.cs02 = 1;
    expect(able(s, 'fly')).toBe(true);
  });
  it('laisse remonter à pied de la plage des Contrebandiers', () => {
    const p = map.places.find(q => q.name === 'Crique des Contrebandiers')!, at = landing(world, p, 0)!, back = reachable(world, SPAWNS[0].x, SPAWNS[0].y, undefined, true);
    expect(back[at.y * map.width + at.x]).toBe(1);
  });
  it('se pose partout sur une case libre', () => {
    const s = fresh();
    expect(visit(s, map.places, 'Nulle part')).toBe(false);
    for (const p of map.places) visit(s, map.places, p.name);
    for (const z of ZONES) light(s, z);
    const all = stops(s, map.places);
    expect(all.length).toBeGreaterThan(ZONES.length + 10);
    for (const p of all) { const to = landing(world, p, 8); expect(to && world.open(to.x, to.y), p.name).toBeTruthy(); /* L’île de la Forge se gagne par la lave : on se pose sur la rive. */ expect(Math.hypot(to!.x - p.x, to!.y - p.y), p.name).toBeLessThan(p.name === 'Forge du Volcan' ? 14 : 9); }
    // Une trentaine de secondes seul, le double quand toute la suite tourne en parallele.
  }, 180_000);
});

describe('Pokédex', () => {
  it('connaît les 649 espèces', () => { expect(new Set(DEX).size).toBe(DEX_SIZE); });
  it('localise chaque espèce des tables, avec des chances exactes', () => {
    for (const t of Object.values(ENCOUNTERS.biomes)) for (const m of t.mons) expect(habitats(grown(m.species, t.levels[0])).length, m.species).toBeGreaterThan(0);
    const h = habitats('starly').find(x => x.place === 'Prairies')!, now = odds({ biome: 'prairie', area: '', ...h.best }).find(m => m.species === 'starly')!;
    expect(h.high).toBeCloseTo(now.chance, 10);
    expect(h.low).toBeLessThanOrEqual(h.high);
  });
  it('dit quand une espèce ne sort que la nuit, et à partir de quand elle a évolué', () => {
    expect(habitats('hoothoot').find(h => h.place === 'Bois d’automne')?.time).toBe('nuit');
    expect(habitats('staravia').every(h => h.from !== 'starly' || h.badges > 0)).toBe(true);
    expect(habitats('mewtwo')).toEqual([]);
  });
});
