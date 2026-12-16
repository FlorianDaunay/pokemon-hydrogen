/** Lio, le rival : starter qui bat celui du joueur, six rencontres dans l'ordre. */
import { describe, expect, it } from 'vitest';
import trainersJson from '../content/trainers.json';
import { createMon, dex } from '../src/game/mons.ts';
import { MAPS } from '../src/game/places.ts';
import { check } from '../src/game/quests.ts';
import { counter, grown, playerStarter, RIVAL_FLAG, rivalStarter, withStarter } from '../src/game/rival.ts';
import { newGame } from '../src/game/start.ts';
import { POOL } from '../src/game/starters.ts';
import { teamFor } from '../src/game/trainers.ts';
import type { Save, Trainer } from '../src/game/types.ts';

const trainers = trainersJson as Trainer[];
const rivals = trainers.filter(t => t.id.startsWith('rival-'));
const start = (starter: string): Save => newGame({ name: 'Flo', look: 'pt-m', colors: {}, starter, spawn: 0 });

describe('Rival', () => {
  it('prend un starter qui bat celui du joueur, et qui ne craint pas ses attaques de type quand c’est possible', () => {
    for (const { species } of POOL) {
      const pick = counter(species, 'clé'), mine = [...dex.species.get(species).types], his = [...dex.species.get(pick).types];
      expect(pick, species).not.toBe(species);
      const beaten = POOL.some(p => p.species !== species && dex.species.get(p.species).types.some(t => dex.getEffectiveness(t, mine) > 0 && dex.getImmunity(t, mine)));
      if (beaten) expect(his.some(t => dex.getEffectiveness(t, mine) > 0 && dex.getImmunity(t, mine)), `${species} -> ${pick}`).toBe(true);
      else expect(mine.every(t => dex.getEffectiveness(t, his) < 0), `${species} -> ${pick}`).toBe(true);
    }
    expect(['squirtle', 'totodile', 'mudkip', 'piplup', 'oshawott']).toContain(counter('charmander', 'x'));
  });
  it('garde son choix, même si le joueur change d’équipe', () => {
    const s = start('charmander'), first = rivalStarter(s);
    expect(s.flags[RIVAL_FLAG]).toBeGreaterThan(0);
    s.party = [createMon({ species: 'pikachu', level: 5 }, { id: s.playerId, name: 'Flo' })];
    expect(rivalStarter(s)).toBe(first);
  });
  it('retrouve le starter du joueur, évolué ou rangé dans la boîte, même retiré du vivier', () => {
    const old = start('cubone');
    old.party[0].species = 'marowak';
    expect(playerStarter(old)).toBe('cubone');
    const puff = start('jigglypuff');
    puff.party[0].species = 'wigglytuff';
    expect(playerStarter(puff)).toBe('jigglypuff');
    const s = start('charmander');
    s.party[0].species = 'charizard';
    s.box.push(s.party.shift()!);
    s.party.push(createMon({ species: 'pikachu', level: 5 }, { id: 'autre', name: 'Ami' }));
    expect(playerStarter(s)).toBe('charmander');
  });
  it('fait évoluer son starter avec les niveaux', () => {
    expect([6, 27, 38].map(l => grown('squirtle', l))).toEqual(['squirtle', 'wartortle', 'blastoise']);
    expect([27, 30].map(l => grown('pikachu', l))).toEqual(['pikachu', 'raichu']);
    expect(grown('ralts', 48)).toBe('gardevoir');
    expect([27, 30, 38, 40].map(l => grown('elekid', l))).toEqual(['elekid', 'electabuzz', 'electabuzz', 'electivire']);
    expect([25, 34, 35].map(l => grown('timburr', l))).toEqual(['gurdurr', 'gurdurr', 'conkeldurr']);
    const s = start('charmander'), team = withStarter(teamFor(rivals[2], 4), s);
    expect(team.at(-1)!.species).toBe(grown(rivalStarter(s), team.at(-1)!.level));
    expect(team.slice(0, -1).map(m => m.species)).toEqual(['unfezant', 'boldore', 'krokorok']);
  });
  it('six rencontres, une à la fois, de plus en plus fortes', () => {
    expect(rivals.map(t => t.id)).toEqual(['rival-1', 'rival-2', 'rival-3', 'rival-4', 'rival-5', 'rival-6']);
    const tops = rivals.map(t => Math.max(...t.tiers[0].team.map(m => m.level)));
    expect(tops).toEqual([...tops].sort((a, b) => a - b));
    for (const t of rivals) expect(t.tiers[0].team.filter(m => m.starter)).toHaveLength(1);
    const npcs = rivals.map(t => MAPS.atomia.npcs.find(n => n.trainer === t.id)!), s = start('charmander');
    const shown = () => npcs.filter(n => check(n.when!, s)).map(n => n.id);
    expect(shown()).toEqual(['rival-1']);
    s.flags['battu.rival-1'] = 1;
    expect(shown()).toEqual([]);
    s.badges = ['a', 'b'];
    expect(shown()).toEqual(['rival-2']);
    s.flags['battu.rival-2'] = 1;
    s.badges = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
    expect(shown()).toEqual(['rival-3']);
    s.flags['battu.rival-3'] = s.flags['battu.rival-4'] = s.flags['battu.rival-5'] = 1;
    expect(shown()).toEqual([]);
    s.flags['ligue.victoires'] = 1;
    expect(shown()).toEqual(['rival-6']);
  });
});
