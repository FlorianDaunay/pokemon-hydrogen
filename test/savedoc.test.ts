import { describe, expect, it } from 'vitest';
import questsJson from '../content/quests.json';
import trainersJson from '../content/trainers.json';
import { allowed, beat, change, evTotal, finish, freshSave, GYMS, legalMoves, minLevel, newMon, problems, setBadge, setQuest, stops } from '../src/editor/savedoc.ts';
import { dex, maxHp } from '../src/game/mons.ts';
import { KINDS, openMap } from '../src/game/places.ts';
import { advanceQuests } from '../src/game/quests.ts';
import type { Quest, Trainer } from '../src/game/types.ts';
import { parseSave } from '../src/save/schema.ts';
import { World } from '../src/world/map.ts';

const quests = questsJson as Quest[], trainers = trainersJson as Trainer[], me = { playerId: 'p', name: 'Flo' };

describe('éditeur de partie', () => {
  it('crée une partie que le jeu accepte telle quelle', () => {
    const s = finish(freshSave());
    expect(parseSave(JSON.parse(JSON.stringify(s)))).toEqual(s);
    expect(problems(s)).toEqual([]);
    expect(s.home.map).toBe('centre@hydrogene');
  });
  it('garde chaque espèce cohérente à tout niveau', () => {
    for (const s of dex.species.all()) {
      if (s.num < 1 || s.num > 649 || s.forme) continue;
      const m = newMon(s.id, 1, me);
      expect(m.level, s.id).toBe(minLevel(s.id));
      expect(m.moves.length, s.id).toBeGreaterThan(0);
      const legal = new Set(legalMoves(s.id, m.level));
      if (m.moves[0].id !== 'struggle') for (const x of m.moves) expect(legal.has(x.id), `${s.id} ${x.id}`).toBe(true);
    }
    expect(minLevel('garchomp')).toBe(48);
  });
  it('remet en ordre ce qui dépend d’un changement', () => {
    const m = newMon('charizard', 60, me);
    change(m, d => { d.moves = [{ id: 'flareblitz', pp: 0 }, { id: 'surf', pp: 0 }, { id: 'flareblitz', pp: 0 }, { id: 'fly', pp: 0 }]; });
    expect(m.moves.map(x => x.id)).not.toContain('surf');
    expect(new Set(m.moves.map(x => x.id)).size).toBe(m.moves.length);
    change(m, d => { d.level = 5; });
    expect(m.level).toBe(36);
    expect(m.hp).toBe(maxHp(m));
    change(m, d => { d.evs = { hp: 255, atk: 255, def: 0, spa: 0, spd: 0, spe: 0 }; });
    change(m, d => { d.evs.spe = 252; });
    expect(evTotal(m)).toBe(510);
    expect(m.evs.spe).toBe(0);
    change(m, d => { d.hp = 0; d.status = 'brn'; });
    expect([m.hp, m.status]).toEqual([0, '']);
    change(m, d => { d.species = 'magnemite'; });
    expect([m.gender, m.species]).toEqual(['N', 'magnemite']);
    expect(['magnetpull', 'sturdy', 'analytic']).toContain(m.ability);
  });
  it('met quêtes, drapeaux, dresseurs et badges d’accord', () => {
    const s = freshSave();
    for (const q of quests) for (let n = 0; n <= q.steps.length; n++) {
      setQuest(s, quests, trainers, q.id, n);
      advanceQuests(quests, s);
      expect(s.quests[q.id], `${q.id} ${n}`).toBe(n);
    }
    expect(s.flags['battu.atomic-lieutenante']).toBe(1);
    beat(s, quests, trainers.find(t => t.id === 'atomic-route2')!, false);
    expect(s.quests.reaction).toBe(0);
    setQuest(s, quests, trainers, 'fission', -1);
    expect(Object.keys(s.flags).filter(f => f.startsWith('fission'))).toEqual([]);
    expect(GYMS).toHaveLength(8);
    setBadge(s, trainers, 'cristallin', true);
    expect([s.badges, s.flags['battu.cristallin']]).toEqual([['cristallin'], 1]);
    setBadge(s, trainers, 'cristallin', false);
    expect([s.badges, s.flags['battu.cristallin']]).toEqual([[], undefined]);
  });
  it('propose des lieux praticables et signale ceux encore fermés', () => {
    const list = stops(), s = freshSave();
    expect(new Set(list.map(p => p.id)).size).toBe(list.length);
    for (const p of list) expect(new World(openMap(p.pos.map)!, KINDS).open(p.pos.x, p.pos.y), p.id).toBe(true);
    s.pos = list.find(p => p.id === 'centre@valence')!.pos;
    expect(allowed(s)).toBe(false);
    for (const g of GYMS.slice(0, 4)) setBadge(s, trainers, g.id, true);
    expect(allowed(s)).toBe(true);
    expect(finish(s).home.map).toBe('centre@valence');
  });
});
