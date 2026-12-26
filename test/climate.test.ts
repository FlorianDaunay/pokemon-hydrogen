import { afterEach, describe, expect, it } from 'vitest';
import { createMon, dex } from '../src/game/mons.ts';
import { KINDS, MAPS } from '../src/game/places.ts';
import type { Mon, Save } from '../src/game/types.ts';
import { ENCOUNTERS, odds, wildMon, type Spot } from '../src/game/wild.ts';
import { BattleSession } from '../src/battle/session.ts';
import { ambientAt, boost, CLIMATE, force, hourAt, isNight, lightAt, phase, SEASONS, seasonAt, weatherAt } from '../src/world/climate.ts';
import { BIOMES, reachable, World } from '../src/world/map.ts';
import { MOST, Roam, roamable, type Roamer, SCHOOL } from '../src/world/roam.ts';

const MIN = 60_000, DAY = 86_400_000;
/** Hasard reproductible. */
const dice = (seed = 7) => () => { seed = Math.imul(seed ^ seed >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; return ((seed ^ seed >>> 14) >>> 0) / 2 ** 32; };
afterEach(() => { delete force.hour; delete force.season; delete force.weather; });

describe('temps', () => {
  it('dix minutes de jour, dix minutes de nuit, avec aube et crépuscule', () => {
    let night = 0;
    const seen = new Set<string>();
    for (let s = 0; s < 1200; s++) { const h = hourAt(s * 1000); if (isNight(h)) night++; seen.add(phase(h)); }
    expect(night).toBe(600);
    expect([...seen].sort()).toEqual(['Aube', 'Crépuscule', 'Jour', 'Nuit']);
    for (let h = 0; h < 24; h += 0.1) for (const v of lightAt(h)) expect(v > 0.4 && v <= 1).toBe(true);
    expect(lightAt(12)).toEqual([1, 1, 1]);
  });
  it('une saison par jour, dans l’ordre', () => {
    const t = Date.UTC(2026, 11, 12, 12), first = SEASONS.indexOf(seasonAt(t));
    for (let d = 0; d < 8; d++) expect(seasonAt(t + d * DAY)).toBe(SEASONS[(first + d) % 4]);
    // Minuit en France, l'hiver.
    expect(seasonAt(Date.UTC(2026, 11, 12, 22, 59))).not.toBe(seasonAt(Date.UTC(2026, 11, 12, 23, 1)));
  });
  it('météo : propre à chaque région, stable, et fidèle aux chances prévues', () => {
    const t0 = Date.UTC(2026, 0, 1);
    for (const [zone, table] of Object.entries(CLIMATE.zones)) {
      expect(Object.values(BIOMES)).toContain(zone);
      for (const season of SEASONS) {
        force.season = season;
        const count: Record<string, number> = {}, n = 3000;
        for (let i = 0; i < n; i++) { const w = weatherAt(t0 + i * 5 * MIN, zone); count[w] = (count[w] ?? 0) + 1; }
        const total = Object.values(table[season]).reduce((a, b) => a + b, 0);
        for (const [w, share] of Object.entries(table[season])) if (w !== 'clair' && w !== 'soleil') expect(Math.abs((count[w] ?? 0) / n - share / total), `${zone} ${season} ${w}`).toBeLessThan(0.05);
        expect(count.clair ?? 0).toBeGreaterThan(0);
      }
    }
    force.season = 'printemps';
    let changes = 0;
    for (let i = 1; i < 600; i++) if (weatherAt(t0 + i * 1000, 'prairie') !== weatherAt(t0 + (i - 1) * 1000, 'prairie')) changes++;
    expect(changes).toBeLessThanOrEqual(3);
    expect(weatherAt(t0, 'souterrain')).toBe('clair');
  });
  it('pas de grand soleil ni de pétales la nuit, pas de lucioles le jour', () => {
    force.season = 'ete'; force.hour = 23;
    for (let i = 0; i < 300; i++) expect(weatherAt(i * 5 * MIN, 'canyon')).not.toBe('soleil');
    expect(ambientAt(0, 'prairie')).toBe('lucioles');
    force.hour = 12;
    expect(ambientAt(0, 'prairie')).toBeNull();
    force.season = 'printemps';
    expect(ambientAt(0, 'prairie')).toBe('petales');
  });
  it('la saison habille les biomes sans changer la carte', () => {
    const w = new World(MAPS.atomia, KINDS), [x, y] = [320, 249];
    expect(w.skin(x, y)).toBe('prairie');
    w.season = 'hiver';
    expect([w.skin(x, y), w.biome(x, y)]).toEqual(['neige', 'prairie']);
    for (const [from, s] of Object.entries(CLIMATE.skins)) for (const to of [from, ...Object.values(s)]) expect(Object.values(BIOMES)).toContain(to);
  });
});

describe('rencontres', () => {
  const at = (more: Partial<Spot> = {}): Spot => ({ biome: 'prairie', area: 'Route 1', season: 'printemps', weather: 'clair', night: false, ...more });
  const share = (s: Spot, species: string) => odds(s).find(m => m.species === species)?.chance ?? 0;
  it('espèces connues, taux positifs, lieux existants', () => {
    const areas = new Set(Object.values(MAPS).flatMap(m => [m.name, ...Object.values(m.areaNames)]));
    for (const p of Object.keys(ENCOUNTERS.places)) expect(areas).toContain(p);
    for (const t of [...Object.values(ENCOUNTERS.biomes), ...Object.values(ENCOUNTERS.places)]) {
      expect(t.levels[0]).toBeLessThanOrEqual(t.levels[1]);
      for (const m of t.mons) { expect(dex.species.get(m.species).exists, m.species).toBe(true); expect(m.rate).toBeGreaterThan(0); }
    }
  });
  it('la météo et l’heure changent les chances', () => {
    expect(odds(at()).reduce((n, m) => n + m.chance, 0)).toBeCloseTo(1);
    expect(share(at({ weather: 'orage' }), 'shinx')).toBeGreaterThan(2 * share(at(), 'shinx'));
    expect(share(at({ biome: 'automne', night: true }), 'hoothoot')).toBeGreaterThan(0);
    expect(share(at({ biome: 'automne' }), 'hoothoot')).toBe(0);
    expect(boost(['Ghost'], 'brume', true)).toBe(5);
  });
  it('une table de lieu remplace celle du biome, avec ses conditions', () => {
    const all = { ...ENCOUNTERS, places: { 'Route 1': { levels: [3, 3] as [number, number], mons: [{ species: 'snorunt', rate: 1, seasons: ['hiver' as const] }, { species: 'lotad', rate: 1, weathers: ['pluie' as const] }, { species: 'bidoof', rate: 1 }] } } };
    expect(odds(at(), all).map(m => m.species)).toEqual(['bidoof']);
    expect(odds(at({ season: 'hiver', weather: 'pluie' }), all).length).toBe(3);
  });
  it('le combat commence sous la météo de la région, et elle dure', () => {
    const save = { party: [createMon({ species: 'snorlax', level: 50, moves: ['splash'] }, { id: 'a', name: 'A' })], bag: {}, dex: {}, badges: [], money: 0 } as unknown as Save;
    const b = new BattleSession({ kind: 'wild', save, foes: [createMon({ species: 'chansey', level: 50, moves: ['splash'] }, { id: 's', name: 's' })], weather: 'raindance', random: dice() });
    for (let i = 0; i < 9; i++) b.act({ move: 'splash' });
    const said = b.events.flatMap(e => e.t === 'text' ? [e.text] : []);
    expect(said).toContain('Il commence à pleuvoir !');
    expect(said.filter(t => t === 'La pluie continue de tomber.').length).toBeGreaterThanOrEqual(8);
  });
});

describe('sauvages visibles', () => {
  const world = new World(MAPS.atomia, KINDS);
  const run = (w: World, x: number, y: number, seconds: number) => {
    const random = dice(), roam = new Roam(), spot: Spot = { biome: 'prairie', area: '', season: 'ete', weather: 'clair', night: false };
    const around = { world: w, x, y, busy: () => false, make: () => wildMon(spot, 0, random), random };
    let steps = 0, most = 0, touched = 0;
    for (let t = 0; t < seconds; t += 0.1) {
      const { moved, touch } = roam.tick(0.1, around);
      steps += moved.length;
      most = Math.max(most, roam.list.length);
      if (touch) { touched++; roam.remove(touch); }
      for (const r of roam.list) {
        if (!roamable(w, r.x, r.y)) throw new Error(`mal placé en ${r.x},${r.y}`);
        if (Math.max(Math.abs(r.x - r.home[0]), Math.abs(r.y - r.home[1])) > 4) throw new Error('trop loin');
        if (r.x === x && r.y === y) throw new Error('sur le joueur');
        if (['path', 'bridge', 'water'].includes(w.terrain(r.x, r.y)!)) throw new Error('sur un chemin');
      }
      if (new Set(roam.list.map(r => `${r.x},${r.y}`)).size !== roam.list.length) throw new Error('deux sur la même case');
    }
    return { steps, most, touched, roam };
  };
  it('restent près de leur touffe, sans jamais marcher sur un chemin', () => {
    const { steps, most } = run(world, 335, 232, 600);
    expect(most).toBeGreaterThan(2);
    expect(most).toBeLessThanOrEqual(MOST + SCHOOL);
    expect(steps).toBeGreaterThan(100);
  });
  it('peuvent toucher un joueur immobile dans les herbes', () => {
    const random = dice(), roam = new Roam(), spot: Spot = { biome: 'prairie', area: '', season: 'ete', weather: 'clair', night: false };
    const around = { world, x: 335, y: 232, busy: () => false, make: () => wildMon(spot, 0, random), random };
    roam.tick(0.1, around);
    // Le joueur vient se planter a deux cases d'un sauvage.
    const r = roam.list[0], [dx] = [2, -2].filter(d => world.open(r.x + d, r.y) && world.open(r.x + d / 2, r.y)), here = { ...around, x: r.x + dx, y: r.y };
    let touch: Roamer | null = null;
    for (let t = 0; t < 1200 && !touch; t++) touch = roam.tick(0.1, here).touch;
    expect(touch).not.toBeNull();
  });
  it('aucun n’apparaît sur un plateau ou une île inaccessible', () => {
    const s = world.map.spawns[0], all = reachable(world, s.x, s.y, undefined, false, { badges: 99, climb: true, suit: true }), W = world.map.width, N = W * world.map.height;
    const ok = (x: number, y: number) => !!(all[y * W + x] || all[y * W + x + N] || all[y * W + x + 2 * N]);
    const random = dice(), roam = new Roam(), stops = [...all.keys()].filter(i => i < N && all[i] && world.terrain(i % W, i / W | 0) === 'path' && random() < 0.004), bad: string[] = [];
    let n = 0;
    for (const i of stops) {
      roam.clear();
      roam.tick(0.4, { world, x: i % W, y: i / W | 0, busy: () => false, make: () => ({}) as Mon, random });
      for (const r of roam.list) { n++; if (!ok(r.x, r.y)) bad.push(`${r.x},${r.y}`); }
    }
    expect(n).toBeGreaterThan(200);
    expect(bad).toEqual([]);
  });
  it('il y en a toujours devant un joueur qui court', () => {
    // Route 15, d'un bout a l'autre, a 0,13 s par case.
    const random = dice(), roam = new Roam(), W = world.map.width, from = [...reachable(world, world.map.spawns[0].x, world.map.spawns[0].y).keys()].filter(i => world.area(i % W, i / W | 0) === 'Route 15' && world.terrain(i % W, i / W | 0) === 'path');
    from.sort((a, b) => a % W - b % W);
    let empty = 0, seen = 0;
    for (const i of from) {
      const x = i % W, y = i / W | 0;
      for (let k = 0; k < 2; k++) roam.tick(0.065, { world, x, y, busy: () => false, make: () => ({}) as Mon, random });
      const n = roam.list.filter(r => Math.abs(r.x - x) <= 14 && Math.abs(r.y - y) <= 9).length;
      seen += n; if (!n) empty++;
    }
    expect(from.length).toBeGreaterThan(100);
    expect(empty).toBe(0);
    expect(seen / from.length).toBeGreaterThan(3);
  });
  it('chacun reste dans son milieu', () => {
    const random = dice(), roam = new Roam(), w = new World(MAPS.souterrain, KINDS), p = w.map.dives!.find(d => d.id === 'egouts')!, homes = new Map<Roamer, boolean>();
    for (let t = 0; t < 4000; t++) {
      roam.tick(0.1, { world: w, x: p.x, y: p.y + 6, busy: () => false, make: () => ({}) as Mon, random });
      for (const r of roam.list) { const wet = w.wet(r.x, r.y); if (!homes.has(r)) homes.set(r, wet); if (homes.get(r) !== wet) throw new Error('il a changé de milieu'); }
    }
    expect(new Set(homes.values()).size).toBe(2);
  });
  it('vivent aussi sous terre, mais pas en ville', () => {
    const under = new World(MAPS.souterrain, KINDS), hole = MAPS.souterrain.props.find(p => p.id === 'hydrogene')!;
    expect(run(under, hole.x, hole.y + 1, 60).most).toBeGreaterThan(0);
  });
});
