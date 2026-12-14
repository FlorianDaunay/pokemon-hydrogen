import { describe, expect, it } from 'vitest';
import champions from '../content/champions.json';
import maps from '../content/maps/atomia.json';
import trainers from '../content/trainers.json';
import rayons from '../content/rayons.json';
import type { Ev } from '../src/battle/log.ts';
import { BattleSession, ITEMS, MEGA_RING, type BattleMsg } from '../src/battle/session.ts';
import { createMon, dex, levelMoves } from '../src/game/mons.ts';
import { teamFor } from '../src/game/trainers.ts';
import type { Mon, Save, Trainer } from '../src/game/types.ts';
import { abilityName, moveName, typeName } from '../src/ui/names.ts';

const rng = (seed: number) => () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2 ** 32; };
const ot = { id: 'a', name: 'Flo' };
const mon = (species: string, level: number, item?: string, moves: string[] = []): Mon => createMon({ species, level, item, moves }, ot, rng(level));
const save = (party: Mon[], ring = true): Save => ({
  version: 3, playerId: 'a', name: 'Flo', look: 'hero', colors: {}, createdAt: 1, updatedAt: 1, playSeconds: 0, pos: { map: 'atomia', x: 1, y: 1, dir: 'down' }, home: { map: 'atomia', x: 1, y: 1, dir: 'down' },
  party, box: [], bag: ring ? { [MEGA_RING]: 1 } : {}, money: 0, badges: [], flags: {}, quests: {}, trades: { pending: [], done: [] }, dex: {},
});
const gems = Object.entries(ITEMS).filter(([, i]) => i.mega);

describe('6e génération', () => {
  it('ajoute le type Fée sans ajouter de Pokémon', () => {
    expect(dex.species.get('gardevoir').types).toEqual(['Psychic', 'Fairy']);
    expect(dex.getImmunity('Dragon', ['Fairy'])).toBe(false);
    expect(typeName('Fairy')).toBe('Fée');
    for (const s of dex.species.all()) if (s.num > 0 && s.num <= 649 && !s.forme) expect(levelMoves(s.id, 100)[0], s.id).not.toBe('struggle');
  });
  it('nomme en français toutes les nouvelles attaques et tous les nouveaux talents', () => {
    for (const m of dex.moves.all()) if (m.num > 559 && m.gen === 6) expect(moveName(m.id), m.id).not.toBe(m.id);
    for (const a of dex.abilities.all()) if (a.num > 164 && a.gen === 6) expect(abilityName(a.id), a.id).not.toBe(a.id);
  });
});

describe('méga-évolutions', () => {
  it('les 46 gemmes transforment leur Pokémon, puis il reprend sa forme', () => {
    expect(gems).toHaveLength(46);
    for (const [id, it] of gems) {
      const form = dex.species.get(it.mega!), base = dex.species.get(form.baseSpecies);
      expect(form.isMega && base.num <= 649, id).toBe(true);
      const me = mon(base.id, 60, id, ['protect', 'rest']), b = new BattleSession({ kind: 'wild', save: save([me]), foes: [mon('blissey', 60, undefined, ['splash'])], random: rng(5) });
      b.events.length = 0;
      expect(b.mega, id).toBe(form.id);
      expect(b.act({ move: 'protect', mega: true }), id).toBeNull();
      expect(b.events.find((e): e is Ev & { t: 'look' } => e.t === 'look'), id).toMatchObject({ who: 'me', species: form.id });
      expect(b.mega).toBeNull();
      expect(me.species).toBe(base.id);
      expect(me.item).toBe(id);
    }
  });
  it('il faut le bracelet, et une seule fois par combat', () => {
    const team = () => [mon('gengar', 60, 'gengarite', ['protect']), mon('lucario', 60, 'lucarionite', ['protect'])], foe = () => [mon('blissey', 60, undefined, ['splash'])];
    const none = new BattleSession({ kind: 'wild', save: save(team(), false), foes: foe(), random: rng(1) });
    expect(none.mega).toBeNull();
    expect(none.act({ move: 'protect', mega: true })).toMatch(/impossible/);
    const s = save(team()), b = new BattleSession({ kind: 'wild', save: s, foes: foe(), random: rng(1) });
    expect(b.act({ move: 'protect', mega: true })).toBeNull();
    expect(b.act({ switch: s.party[1].uid })).toBeNull();
    expect(b.mega).toBeNull();
  });
  it('les dresseurs s’en servent aussi', () => {
    const b = new BattleSession({ kind: 'trainer', save: save([mon('blissey', 60, undefined, ['protect'])]), foes: [mon('metagross', 68, 'metagrossite', ['meteormash'])], foeName: 'Marya', random: rng(2) });
    b.act({ move: 'protect' });
    expect(b.events.some(e => e.t === 'look' && e.who === 'foe' && e.species === 'metagrossmega')).toBe(true);
  });
  it('à la Ligue, chacun a six Pokémon dont un seul méga-évolue', () => {
    const league = (trainers as Trainer[]).filter(t => t.id.startsWith('ligue-'));
    expect(league).toHaveLength(5);
    for (const t of league) {
      const team = teamFor(t, 8), stars = team.filter(m => m.item && ITEMS[m.item]?.mega);
      expect([team.length, new Set(team.map(m => m.species)).size, stars.length], t.name).toEqual([6, 6, 1]);
      const b = new BattleSession({ kind: 'trainer', save: save([mon('blissey', 100, undefined, ['protect'])]), foes: [createMon(stars[0], ot, rng(3))], foeName: t.name, random: rng(2) });
      b.act({ move: 'protect' });
      expect(b.events.some(e => e.t === 'look' && e.who === 'foe' && e.species === ITEMS[stars[0].item!].mega), t.name).toBe(true);
    }
  });
  it('un duel avec méga-évolutions reste identique chez les deux joueurs', () => {
    for (let i = 0; i < 40; i++) {
      const r = rng(i * 17 + 3), draw = () => Array.from({ length: 3 }, () => { const [id, it] = gems[Math.floor(r() * gems.length)]; return mon(dex.species.get(dex.species.get(it.mega!).baseSpecies).id, 60, id); });
      const A = draw(), B = draw(), wire: [BattleSession, BattleMsg][] = [];
      const make = (me: 'p1' | 'p2', mine: Mon[], foes: Mon[], other: () => BattleSession) => new BattleSession({ kind: 'player', save: save([]), foes: structuredClone(foes), foeName: 'Autre', seed: [i, 2, 3, 4], duel: { id: 'd', me, team: structuredClone(mine), send: m => wire.push([other(), structuredClone(m)]) } });
      const a: BattleSession = make('p1', A, B, () => b), b: BattleSession = make('p2', B, A, () => a);
      let megas = 0;
      for (let t = 0; t < 4000 && !(a.outcome && b.outcome); t++) {
        const s = r() < 0.5 ? a : b;
        if (s.asking) { const v = s.view, mega = !!s.mega; if (mega) megas++; expect(s.act(v.forced ? { switch: v.switches[0] } : { move: (v.moves.find(m => !m.disabled && m.pp > 0) ?? v.moves[0]).id, mega })).toBeNull(); }
        else if (wire.length) { const [to, m] = wire.shift()!; to.receive(m); }
      }
      expect(megas).toBeGreaterThan(0);
      expect([a.outcome, b.outcome].sort().join(), `duel ${i}`).toMatch(/^(loss,win|tie,tie)$/);
    }
  });
  it('chaque gemme s’obtient quelque part, sauf celles de Mewtwo', () => {
    const found = JSON.stringify([champions, rayons, maps.npcs]);
    expect(gems.map(([id]) => id).filter(id => !found.includes(`"${id}"`)).sort()).toEqual(['mewtwonitex', 'mewtwonitey']);
  });
});
