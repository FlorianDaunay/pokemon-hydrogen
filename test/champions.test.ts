import { describe, expect, it } from 'vitest';
import itemsJson from '../content/items.json';
import trainersJson from '../content/trainers.json';
import { CHAMPIONS, forced, hauntOf, rematch, residents, resting, squad, stageAt, winsOver } from '../src/game/champions.ts';
import { createMon, dex, learnable } from '../src/game/mons.ts';
import { KINDS, MAPS, passageOf } from '../src/game/places.ts';
import { runScript } from '../src/game/quests.ts';
import type { Save, Trainer } from '../src/game/types.ts';
import { reachable, World } from '../src/world/map.ts';

const save = (badges: string[], flags: Record<string, number> = {}): Save => ({ badges, flags, bag: {}, quests: {}, money: 0, name: 'Flo' }) as unknown as Save;

describe('revanches de champions', () => {
  it('8 à 14 Pokémon par champion, des attaques possibles et des objets connus', () => {
    for (const c of CHAMPIONS) {
      expect((trainersJson as Trainer[]).some(t => t.id === c.id && t.win?.some(x => 'badge' in x)), c.id).toBe(true);
      expect(c.pool.length + 1, c.id).toBeGreaterThanOrEqual(8);
      expect(c.pool.length + 1, c.id).toBeLessThanOrEqual(14);
      expect(new Set([...c.pool, c.ace].map(m => m.species)).size).toBe(c.pool.length + 1);
      for (const m of [...c.pool, c.ace]) {
        const s = dex.species.get(m.species);
        expect(s.exists && s.num <= 649, m.species).toBe(true);
        expect(m.moves.length).toBe(4);
        for (const v of m.moves) expect(learnable(m.species).has(v), `${m.species} ${v}`).toBe(true);
        if (m.ability) expect(Object.values(s.abilities).map(a => dex.abilities.get(a).id), m.species).toContain(m.ability);
        if (m.item) expect(dex.items.get(m.item).exists, m.item).toBe(true);
      }
      for (const r of c.rewards) expect(r.give in itemsJson || dex.items.get(r.give).exists, r.give).toBe(true);
    }
  });
  it("l'équipe tourne, garde toujours son as en dernier et reste crédible à tout niveau", () => {
    for (const c of CHAMPIONS) for (let badges = 1; badges <= 8; badges++) {
      const teams = Array.from({ length: 40 }, (_, turn) => squad(c, turn, badges, 0));
      expect(new Set(teams.map(t => t.map(m => m.species).sort().join())).size, `${badges} badges`).toBeGreaterThan(8);
      expect(new Set(teams.flatMap(t => t.map(m => m.species))).size).toBe(c.pool.length + 1);
      for (const t of teams) {
        expect(t.at(-1)!.species).toBe(stageAt(c.ace.species, t.at(-1)!.level));
        expect(Math.max(...t.map(m => m.level))).toBe(t.at(-1)!.level);
        expect(new Set(t.map(m => m.species)).size).toBe(t.length);
        for (const m of t) expect(createMon(m, { id: 'x', name: 'x' }).moves.length, m.species).toBeGreaterThan(0);
      }
    }
    expect(stageAt('archeops', 20)).toBe('archen');
    expect(stageAt('tyranitar', 35)).toBe('pupitar');
    expect(stageAt('togekiss', 60)).toBe('togekiss');
  });
  it('chaque lieu est libre, visible, et accessible avec les badges demandés', () => {
    const top = new World(MAPS.atomia, KINDS), start = MAPS.atomia.spawns[0], under = new World(MAPS.souterrain, KINDS);
    const walls = (m: typeof MAPS.atomia, badges: number) => new Set(m.npcs.filter(n => !n.when || ('not' in n.when && 'badges' in n.when.not && n.when.not.badges > badges)).map(n => `${n.x},${n.y}`));
    for (const c of CHAMPIONS) for (const p of c.places) {
      if (p.home) { expect(MAPS[p.map].npcs.some(n => n.trainer === c.id)).toBe(true); continue; }
      const map = MAPS[p.map], w = p.map === 'atomia' ? top : under, need = p.badges ?? 1;
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) expect(w.open(p.x + dx, p.y + dy), `${p.map} ${p.x},${p.y}`).toBe(true);
      expect(map.npcs.some(n => n.x === p.x && n.y === p.y)).toBe(false);
      expect(map.props.some(q => { const k = KINDS[q.model]; return k.building !== undefined && !k.low && p.x >= q.x && p.x < q.x + k.w && p.y < q.y && p.y >= q.y - 3; }), `${p.x},${p.y} caché`).toBe(false);
      const guards = walls(MAPS.atomia, need), seen = reachable(top, start.x, start.y, (x, y) => guards.has(`${x},${y}`));
      if (p.map === 'atomia') { expect(seen[p.y * map.width + p.x], `${p.x},${p.y} avec ${need} badge(s)`).toBeGreaterThan(0); continue; }
      const below = walls(map, need), doors = map.props.filter(q => KINDS[q.model].passage).filter(q => { const up = passageOf('souterrain', q)!; return seen[up.y * MAPS.atomia.width + up.x]; });
      expect(doors.some(q => reachable(w, q.x, q.y + 1, (x, y) => below.has(`${x},${y}`))[p.y * map.width + p.x]), `${p.map} ${p.x},${p.y}`).toBe(true);
    }
  });
  it('change de lieu, et passe partout', () => {
    for (const c of CHAMPIONS) {
      const at = Array.from({ length: 200 }, (_, t) => c.places.indexOf(hauntOf(c, t, 8)));
      expect(new Set(at).size).toBe(c.places.length);
      expect(at.filter((p, i) => i % 64 && p === at[i - 1])).toEqual([]);
      for (let t = 0; t < 200; t++) expect(hauntOf(c, t, 1).badges ?? 0).toBeLessThanOrEqual(1);
    }
  });
  it('un champion est toujours à un seul endroit, et une seule revanche par période', async () => {
    const c = CHAMPIONS[0], s = save([c.id]), gym = c.places.find(p => p.home)!.map;
    const find = (who: Save) => Object.values(MAPS).flatMap(m => residents(m.id, m.npcs, who, 0)).filter(n => n.id === `revanche.${c.id}` || n.trainer === c.id || (n.script && MAPS[gym].npcs.some(g => g.id === n.id && g.trainer === c.id)));
    expect(find(s).map(n => n.trainer)).toEqual([c.id]);
    s.flags[`battu.${c.id}`] = 1;
    for (forced.turn = 0; forced.turn < 30; forced.turn++) expect(find(s)).toHaveLength(1);
    const said: string[] = [], fights: string[] = [], host = { save: s, say: async (t: string) => void said.push(t), heal() {}, shop: async () => {}, changed() {}, battle: async (id: string) => { fights.push(id); return rematch(id, s, 0) !== undefined; } };
    const [npc] = find(s);
    await runScript(npc.script!, host);
    await runScript(npc.script!, host);
    expect(fights).toHaveLength(1);
    expect(winsOver(c, s)).toBe(1);
    expect(resting(c, s, forced.turn)).toBe(true);
    expect(s.bag[c.rewards[0].give]).toBe(c.rewards[0].count ?? 1);
    forced.turn++;
    await runScript(find(s)[0].script!, host);
    expect([fights.length, winsOver(c, s)]).toEqual([2, 2]);
    forced.turn = undefined;
  });
});
